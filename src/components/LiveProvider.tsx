"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { compareFeedItems, sanitizeFeedItems } from "@/lib/normalize";
import type { DataSource, FeedItem, MemberBuzz } from "@/lib/types";

export type LiveStatus = "connecting" | "live" | "polling" | "offline";

/** 폴링이 원래 설정인지(정상), SSE 실패로 내려온 것인지(비정상) 구분 */
export type LiveMode = "sse" | "poll";

interface LivePayloadLike {
  items: FeedItem[];
  buzz: MemberBuzz[];
  newIds: string[];
  updatedAt: string;
  source: DataSource;
  type?: string;
}

interface LiveValue {
  items: FeedItem[];
  buzz: MemberBuzz[];
  /** 방금 도착한 기사 id (4초 후 자동으로 비워짐) */
  newIds: string[];
  status: LiveStatus;
  /** 이 배포에서 의도한 갱신 방식 */
  configuredMode: LiveMode;
  source: DataSource;
  updatedAt: string;
  /** 수동 새로고침 (폴백 모드나 사용자 요청 시) */
  refresh: () => Promise<void>;
  /** 이 탭에서 REST 폴링을 시도한 횟수 (성공·실패 포함) */
  pollCount: number;
  /** 다음 자동 폴링 시각. SSE이거나 폴링이 아니면 null */
  nextPollAt: number | null;
}

const LiveContext = createContext<LiveValue | null>(null);

export function useLive(): LiveValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive는 LiveProvider 안에서만 사용할 수 있습니다.");
  return ctx;
}

interface Props {
  children: React.ReactNode;
  initialItems: FeedItem[];
  initialBuzz: MemberBuzz[];
  initialSource: DataSource;
  initialUpdatedAt: string;
  /** 멤버 페이지에서 해당 멤버 소식만 걸러내기 위한 필터 */
  memberId?: string;
}

/**
 * 갱신 방식.
 *
 * Vercel Hobby는 함수 메모리가 2GB로 고정이고, 무료 한도는 Provisioned Memory
 * 360 GB-hr → 인스턴스가 살아있을 수 있는 시간이 월 180시간뿐이다.
 * SSE는 연결이 열려 있는 내내 인스턴스를 붙잡으므로 탭 하나만 종일 켜둬도 한도를 넘긴다.
 * 그래서 프로덕션 기본값은 폴링, 로컬 개발은 SSE로 둔다.
 * 상시 실행 서버(직접 호스팅 등)에 올릴 때는 NEXT_PUBLIC_LIVE_MODE=sse 로 켜면 된다.
 */
const LIVE_MODE: "sse" | "poll" =
  process.env.NEXT_PUBLIC_LIVE_MODE === "sse"
    ? "sse"
    : process.env.NEXT_PUBLIC_LIVE_MODE === "poll"
      ? "poll"
      : process.env.NODE_ENV === "production"
        ? "poll"
        : "sse";

const MAX_ITEMS = 60;
const HIGHLIGHT_MS = 4000;
const FALLBACK_POLL_MS = 60_000;
/** 이 횟수만큼 연속 실패하면 SSE를 포기하고 폴링으로 내려간다 */
const MAX_SSE_RETRY = 3;

export default function LiveProvider({
  children,
  initialItems,
  initialBuzz,
  initialSource,
  initialUpdatedAt,
  memberId,
}: Props) {
  const [items, setItems] = useState(() => sanitizeFeedItems(initialItems));
  const [buzz, setBuzz] = useState(initialBuzz);
  const [newIds, setNewIds] = useState<string[]>([]);
  const [status, setStatus] = useState<LiveStatus>(
    LIVE_MODE === "poll" ? "polling" : "connecting",
  );
  const [mode, setMode] = useState<"sse" | "poll">(LIVE_MODE);
  const [source, setSource] = useState(initialSource);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [pollCount, setPollCount] = useState(0);
  const [nextPollAt, setNextPollAt] = useState<number | null>(null);
  const lastRefreshAt = useRef(Date.now());
  const scheduleNextPoll = useRef<() => void>(() => {});

  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 지금까지 본 기사 id — "새로 온 기사" 판별용 (렌더와 무관하므로 ref) */
  const seenIds = useRef(new Set(initialItems.map((item) => item.id)));
  /**
   * refresh() 호출 순번. 인터벌 폴링과 "탭 재포커스 시 즉시 갱신"이 겹치면
   * (예: Vercel 콜드 스타트로 먼저 시작한 요청이 늦게 끝나는 경우) 두 요청이
   * 동시에 떠 있다가 나중에 시작한(더 최신) 요청이 먼저 끝나 화면을 갱신한
   * 뒤, 먼저 시작한(더 오래된) 요청이 뒤늦게 끝나며 그 결과로 다시 덮어써서
   * "방금 갱신했는데 탭을 옮기면 그 이전 데이터로 되돌아가는" 것처럼 보이는
   * 문제가 있었다. 이 순번으로 "가장 마지막에 시작된 요청"의 응답만 반영하고
   * 늦게 도착한 예전 요청의 응답은 버린다.
   */
  const requestSeq = useRef(0);

  /** 멤버 페이지에서는 스트림의 전체 피드 중 해당 멤버 소식만 골라 병합한다 */
  const merge = useCallback(
    (incoming: FeedItem[]) => {
      const filtered = memberId
        ? incoming.filter((item) => item.memberIds.includes(memberId))
        : incoming;

      setItems((prev) => {
        if (!memberId) return filtered.slice(0, MAX_ITEMS);

        const byId = new Map(prev.map((item) => [item.id, item]));
        for (const item of filtered) byId.set(item.id, item);
        return [...byId.values()].sort(compareFeedItems).slice(0, MAX_ITEMS);
      });

      return filtered;
    },
    [memberId],
  );

  const apply = useCallback(
    (payload: LivePayloadLike) => {
      // 서버 코드가 바뀌는 순간(배포·HMR) 구버전 형태가 섞여 올 수 있어 경계에서 정리한다
      const items = sanitizeFeedItems(payload.items);
      const visible = merge(items);
      setBuzz(Array.isArray(payload.buzz) ? payload.buzz : []);
      setUpdatedAt(payload.updatedAt);
      setSource(payload.source);

      const visibleIds = new Set(visible.map((item) => item.id));
      const fresh =
        payload.type === "snapshot"
          ? []
          : (payload.newIds ?? []).filter((id) => visibleIds.has(id));

      for (const item of items) seenIds.current.add(item.id);

      if (fresh.length > 0) {
        setNewIds(fresh);
        if (highlightTimer.current) clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setNewIds([]), HIGHLIGHT_MS);
      }
    },
    [merge],
  );

  /** 수동 새로고침 / 폴링 폴백에서 쓰는 REST 경로 */
  const refresh = useCallback(async () => {
    const seq = ++requestSeq.current;
    lastRefreshAt.current = Date.now();
    setPollCount((n) => n + 1);
    scheduleNextPoll.current();
    try {
      const [newsRes, buzzRes] = await Promise.all([
        fetch(memberId ? `/api/news?member=${memberId}&limit=40` : "/api/news?limit=40", {
          cache: "no-store",
        }),
        fetch("/api/buzz", { cache: "no-store" }),
      ]);
      if (!newsRes.ok || !buzzRes.ok) throw new Error("fetch 실패");

      const news = await newsRes.json();
      const trend = await buzzRes.json();

      // 이 요청이 떠 있는 동안 더 최신 refresh()가 시작됐다면, 이 응답은
      // 이미 낡은 것이니 화면에 반영하지 않고 버린다 (늦게 도착한 옛 데이터가
      // 방금 반영된 새 데이터를 덮어쓰는 것을 막는다).
      if (seq !== requestSeq.current) return;

      apply({
        items: sanitizeFeedItems(news.items),
        buzz: trend.items,
        newIds: sanitizeFeedItems(news.items)
          .filter((item) => !seenIds.current.has(item.id))
          .map((item) => item.id),
        updatedAt: news.updatedAt,
        source: news.source,
      });
      setStatus("polling");
    } catch {
      if (seq !== requestSeq.current) return;
      setStatus("offline");
    }
  }, [apply, memberId]);

  /** SSE 연결 — 서버가 새 기사를 감지하는 즉시 push 받는다 */
  useEffect(() => {
    if (mode !== "sse") return;

    if (!("EventSource" in window)) {
      const fallback = setTimeout(() => setMode("poll"), 0);
      return () => clearTimeout(fallback);
    }

    let retries = 0;
    const es = new EventSource("/api/stream");

    const onPayload = (event: Event) => {
      retries = 0;
      setStatus("live");
      try {
        apply(JSON.parse((event as MessageEvent).data) as LivePayloadLike);
      } catch (error) {
        console.error("[live] 페이로드 파싱 실패", error);
      }
    };

    es.addEventListener("snapshot", onPayload);
    es.addEventListener("update", onPayload);
    es.onopen = () => {
      retries = 0;
      setStatus("live");
    };
    es.onerror = () => {
      retries += 1;
      // EventSource는 스스로 재연결한다. 계속 실패할 때만 폴링으로 내려간다.
      if (retries >= MAX_SSE_RETRY) {
        es.close();
        setStatus("polling");
        setMode("poll");
      } else {
        setStatus("connecting");
      }
    };

    return () => es.close();
  }, [mode, apply]);

  /**
   * 폴링 — 설정값이 poll이거나 SSE가 막힌 환경에서 동작.
   *
   * 인터벌만 있으면 (1) 페이지에 처음 들어왔을 때 SSR 스냅샷이 캐시 경계에
   * 걸려 오래된 데이터일 수 있는데도 첫 자동 갱신까지 60초를 그대로 기다리고,
   * (2) 탭이 백그라운드에 있는 동안은 갱신을 건너뛰고 다시 돌아왔을 때도
   * 다음 tick까지는 예전 화면 그대로 보인다 — 두 경우 다 사용자 입장에서는
   * "새로고침을 눌러야만 갱신되는" 것처럼 느껴진다. 그래서 이 effect가 붙는
   * 시점(마운트 + SSE→poll 전환)과 탭이 다시 보이는 시점에 즉시 한 번씩
   * 갱신한다(단, 방금 갱신했으면 중복 호출은 건너뛴다).
   */
  useEffect(() => {
    if (mode !== "poll") {
      setNextPollAt(null);
      scheduleNextPoll.current = () => {};
      return;
    }

    const REFRESH_ON_FOCUS_MIN_GAP_MS = 5_000;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const arm = () => {
      if (timer) clearTimeout(timer);
      const at = Date.now() + FALLBACK_POLL_MS;
      setNextPollAt(at);
      timer = setTimeout(() => {
        if (document.visibilityState === "visible") {
          void refresh();
        } else {
          arm();
        }
      }, FALLBACK_POLL_MS);
    };

    scheduleNextPoll.current = arm;

    // 마운트되자마자 한 번 갱신한다. page.tsx는 `revalidate = 60`짜리 ISR
    // 페이지라 60초 캐시 경계에 걸리면 SSR이 심어준 초기 데이터가 이미
    // 오래된 것일 수 있다. 그 상태에서 다음 자동 폴링까지 그대로 60초를
    // 기다리면 "URL로 처음 들어가면 새로고침 버튼을 눌러야만 최신 소식이
    // 보인다"는 것처럼 느껴진다. refresh()가 내부에서 scheduleNextPoll을
    // 호출해 다음 폴링도 알아서 다시 잡아준다.
    void refresh();

    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastRefreshAt.current >= REFRESH_ON_FOCUS_MIN_GAP_MS
      ) {
        void refresh();
      } else if (document.visibilityState === "visible") {
        arm();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      if (timer) clearTimeout(timer);
      scheduleNextPoll.current = () => {};
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [mode, refresh]);

  useEffect(() => {
    return () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    };
  }, []);

  const value = useMemo<LiveValue>(
    () => ({
      items,
      buzz,
      newIds,
      status,
      configuredMode: LIVE_MODE,
      source,
      updatedAt,
      refresh,
      pollCount,
      nextPollAt,
    }),
    [items, buzz, newIds, status, source, updatedAt, refresh, pollCount, nextPollAt],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
