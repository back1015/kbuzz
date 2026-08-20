/**
 * 라이브 허브 (서버 전용 싱글턴).
 *
 * 접속자가 몇 명이든 네이버 API는 **서버에서 한 번만** 호출한다.
 *  - 첫 구독자가 붙으면 폴러 시작, 마지막 구독자가 떠나면 정지
 *  - 새 기사가 감지되면 연결된 모든 클라이언트에 즉시 push
 *
 * 결과적으로 API 호출량은 접속자 수와 무관하게 60초에 1회로 고정되고,
 * 화면 반영은 "폴링 주기만큼 기다림" 없이 즉시가 된다.
 */
import { computeMemberBuzz, getFeed } from "./feed";
import { mockLiveDrop } from "./mock";
import { hasNaverKeys } from "./naver";
import { dedupeItems, toFeedItem } from "./normalize";
import { fetchOgImage, mapWithConcurrency } from "./og";
import type { FeedItem, MemberBuzz, DataSource } from "./types";

export interface LivePayload {
  type: "snapshot" | "update";
  items: FeedItem[];
  buzz: MemberBuzz[];
  /** 이번 갱신에서 새로 들어온 기사 id — 클라이언트가 하이라이트에 사용 */
  newIds: string[];
  updatedAt: string;
  source: DataSource;
}

type Subscriber = (payload: LivePayload) => void;

/** 실데이터는 60초, 샘플 모드는 20초 (키 없이도 라이브 동작을 확인할 수 있게) */
const POLL_INTERVAL_MS = hasNaverKeys ? 60_000 : 20_000;
const MAX_ITEMS = 60;

interface HubState {
  /** 페이로드 스키마 버전 (다르면 캐시를 버린다) */
  version: number;
  subscribers: Set<Subscriber>;
  timer: NodeJS.Timeout | null;
  latest: LivePayload | null;
  /** 샘플 모드에서 가짜 속보를 순서대로 흘려보내기 위한 카운터 */
  tick: number;
  /** 허브가 처음 뜬 시각 (샘플 기사 발행 시각 계산용) */
  startedAt: number;
}

/**
 * 페이로드 형태가 바뀔 때마다 올려야 하는 값.
 *
 * 허브를 globalThis에 두는 이유는 개발 모드 HMR에서 중복 생성을 막기 위해서인데,
 * 그 대가로 **코드를 고쳐도 예전 형태의 캐시가 살아남는다**. 실제로 필드 이름을
 * celebIds → memberIds 로 바꿨을 때 옛 payload가 그대로 push돼 화면이 터졌다.
 * 버전이 다르면 캐시를 통째로 버린다.
 */
const HUB_VERSION = 2;

const globalRef = globalThis as unknown as { __kbuzzHub?: HubState };

function createHub(): HubState {
  return {
    version: HUB_VERSION,
    subscribers: new Set(),
    timer: null,
    latest: null,
    tick: 0,
    startedAt: Date.now(),
  };
}

function resolveHub(): HubState {
  const existing = globalRef.__kbuzzHub;
  if (existing && existing.version === HUB_VERSION) return existing;

  // 구버전 허브가 남아 있으면 타이머까지 정리하고 새로 만든다
  if (existing?.timer) clearInterval(existing.timer);
  return (globalRef.__kbuzzHub = createHub());
}

const hub: HubState = resolveHub();

async function collect(): Promise<LivePayload> {
  const feed = await getFeed();
  const now = Date.now();
  let items = feed.items;

  // 샘플 모드에서는 주기마다 새 소식 한 건을 흘려보내 라이브 동작을 보여준다
  if (feed.source === "mock") {
    const drops = Array.from({ length: hub.tick }, (_, i) =>
      // 발행 시각을 허브 시작 시점 기준으로 고정해야 id와 "N분 전" 표시가 흔들리지 않는다
      mockLiveDrop(i, hub.startedAt + (i + 1) * POLL_INTERVAL_MS),
    );
    items = dedupeItems([...drops.map((raw) => toFeedItem(raw, now)), ...items]).sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );
  }

  items = items.slice(0, MAX_ITEMS);
  items = await withThumbnails(items);

  const knownIds = new Set(hub.latest?.items.map((i) => i.id) ?? []);
  const newIds = hub.latest ? items.filter((i) => !knownIds.has(i.id)).map((i) => i.id) : [];

  return {
    type: hub.latest ? "update" : "snapshot",
    items,
    buzz: computeMemberBuzz(items, now),
    newIds,
    updatedAt: feed.updatedAt,
    source: feed.source,
  };
}

/** 화면 최상단에 보일 기사들만 미리 대표 이미지를 채운다 (나머지는 스크롤 시 지연 로딩) */
const PREFETCH_THUMBS = 12;

async function withThumbnails(items: FeedItem[]): Promise<FeedItem[]> {
  const head = items.slice(0, PREFETCH_THUMBS);

  const thumbs = await mapWithConcurrency(head, 6, (item) =>
    // 영상은 유튜브 썸네일이 이미 있고, 뉴스만 og:image를 조회한다
    item.thumbnail ? Promise.resolve(item.thumbnail) : fetchOgImage(item.link),
  );

  head.forEach((item, index) => {
    item.thumbnail = thumbs[index] ?? null;
  });

  return items;
}

async function poll() {
  try {
    hub.tick += 1;
    const payload = await collect();
    hub.latest = payload;
    if (payload.newIds.length > 0) {
      for (const send of hub.subscribers) send(payload);
    }
  } catch (error) {
    console.error("[liveHub] poll 실패", error);
  }
}

function start() {
  if (hub.timer) return;
  hub.timer = setInterval(() => void poll(), POLL_INTERVAL_MS);
}

function stop() {
  if (!hub.timer) return;
  clearInterval(hub.timer);
  hub.timer = null;
}

/** 구독. 붙는 즉시 현재 스냅샷을 한 번 받고, 이후 변경분을 push 받는다. */
export async function subscribe(send: Subscriber): Promise<() => void> {
  if (!hub.latest) hub.latest = await collect();

  send({ ...hub.latest, type: "snapshot", newIds: [] });
  hub.subscribers.add(send);
  start();

  return () => {
    hub.subscribers.delete(send);
    if (hub.subscribers.size === 0) stop();
  };
}

export function subscriberCount(): number {
  return hub.subscribers.size;
}

export { POLL_INTERVAL_MS };
