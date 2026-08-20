/**
 * 서버 데이터 레이어.
 * 서버 컴포넌트와 route handler가 동일한 함수를 쓰도록 한 곳에 모아둔다.
 */
import { MEMBER_BY_ID, PRIMARY_ARTIST, mentionsArtist } from "./artists";
import { mockNaverItems, mockVideos } from "./mock";
import { dedupeItems, toFeedItem } from "./normalize";
import { hasNaverKeys, searchNews } from "./naver";
import { fetchChannelVideos, toFeedItem as videoToFeedItem } from "./youtube";
import type { DataSource, FeedItem, MemberBuzz } from "./types";

interface FeedResult {
  items: FeedItem[];
  source: DataSource;
  updatedAt: string;
}

/** 아티스트 관련 뉴스 (여러 검색어를 합쳐 중복 제거) */
export async function getNews(): Promise<FeedResult> {
  const now = Date.now();

  if (!hasNaverKeys) {
    return {
      items: dedupeItems(mockNaverItems(now).map((raw) => toFeedItem(raw, now))),
      source: "mock",
      updatedAt: new Date(now).toISOString(),
    };
  }

  const results = await Promise.allSettled(
    PRIMARY_ARTIST.newsQueries.map((query) => searchNews(query, 50, "date")),
  );
  const raw = results.flatMap((r) => (r.status === "fulfilled" ? r.value.items : []));

  if (raw.length === 0) {
    return {
      items: dedupeItems(mockNaverItems(now).map((item) => toFeedItem(item, now))),
      source: "mock",
      updatedAt: new Date(now).toISOString(),
    };
  }

  // "CORTIS" 검색에는 동명의 해외 기사가 섞이므로 아티스트 언급을 한 번 더 확인한다
  const items = dedupeItems(
    raw
      .map((item) => toFeedItem(item, now))
      .filter((item) => mentionsArtist(`${item.title} ${item.summary}`)),
  );

  return { items, source: "naver", updatedAt: new Date(now).toISOString() };
}

/** 공식 유튜브 채널 최신 업로드 */
export async function getVideos(): Promise<FeedItem[]> {
  const now = Date.now();
  const videos = await fetchChannelVideos(PRIMARY_ARTIST.youtube.channelId);

  // 네트워크가 막혀 있거나 채널이 비어 있으면 샘플 영상으로 화면을 채운다
  if (videos.length === 0) return mockVideos(now).map((v) => videoToFeedItem(v, now));

  return videos.map((video) => videoToFeedItem(video, now));
}

/** 뉴스 + 영상 통합 피드 (최신순) */
export async function getFeed(): Promise<FeedResult> {
  const [news, videos] = await Promise.all([getNews(), getVideos()]);

  const items = [...news.items, ...videos].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );

  return { items, source: news.source, updatedAt: news.updatedAt };
}

/** 최근성 가중치: 반감기 12시간 (한 팀만 다루므로 뉴스가 적어 여유를 둔다) */
function recencyWeight(publishedAt: string, now: number): number {
  const ageHours = Math.max(0, (now - new Date(publishedAt).getTime()) / 3_600_000);
  return Math.pow(0.5, ageHours / 12);
}

/** 직전 순위 스냅샷 (프로세스 메모리). 운영 단계에서는 Redis 등으로 교체. */
const previousRanks = new Map<string, number>();
let previousRankAt = 0;
const RANK_SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;

/** 멤버별 언급량 랭킹 */
export function computeMemberBuzz(items: FeedItem[], now = Date.now()): MemberBuzz[] {
  const bucket = new Map<string, { score: number; mentions: number; items: FeedItem[] }>();

  for (const item of items) {
    const weight = recencyWeight(item.publishedAt, now);
    for (const memberId of item.memberIds) {
      const entry = bucket.get(memberId) ?? { score: 0, mentions: 0, items: [] };
      entry.score += weight * (item.kind === "video" ? 1.2 : 1);
      entry.mentions += 1;
      entry.items.push(item);
      bucket.set(memberId, entry);
    }
  }

  const max = Math.max(...[...bucket.values()].map((b) => b.score), 1);

  const ranked = PRIMARY_ARTIST.members
    .map((member) => {
      const entry = bucket.get(member.id);
      const latest = entry?.items[0];
      return {
        memberId: member.id,
        name: member.name,
        score: entry ? Math.round((entry.score / max) * 100) : 0,
        mentions: entry?.mentions ?? 0,
        topHeadline: latest?.title,
        latestAt: latest?.publishedAt,
      };
    })
    .sort((a, b) => b.score - a.score || b.mentions - a.mentions)
    .map((entry, index) => {
      const rank = index + 1;
      const before = previousRanks.get(entry.memberId);
      return {
        ...entry,
        rank,
        rankDelta: before === undefined ? null : before - rank,
      } satisfies MemberBuzz;
    });

  if (now - previousRankAt > RANK_SNAPSHOT_INTERVAL_MS) {
    previousRanks.clear();
    ranked.forEach((r) => previousRanks.set(r.memberId, r.rank));
    previousRankAt = now;
  }

  return ranked;
}

/** 특정 멤버가 언급된 소식만 */
export async function getMemberFeed(memberId: string): Promise<FeedResult> {
  if (!MEMBER_BY_ID.has(memberId)) {
    return { items: [], source: "mock", updatedAt: new Date().toISOString() };
  }
  const feed = await getFeed();
  return { ...feed, items: feed.items.filter((item) => item.memberIds.includes(memberId)) };
}
