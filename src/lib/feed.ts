/**
 * 서버 데이터 레이어.
 * 서버 컴포넌트와 route handler가 동일한 함수를 쓰도록 한 곳에 모아둔다.
 */
import { CELEBS, CELEB_BY_ID, FEED_QUERIES } from "./celebs";
import { mockNaverItems } from "./mock";
import { dedupeNews, toNewsItem } from "./normalize";
import { hasNaverKeys, searchImage, searchNews } from "./naver";
import type { DataSource, NewsItem, TrendingCeleb } from "./types";

interface FeedResult {
  items: NewsItem[];
  source: DataSource;
  updatedAt: string;
}

/** 전체 속보 피드 (여러 쿼리를 합쳐 중복 제거) */
export async function getFeed(): Promise<FeedResult> {
  const now = Date.now();

  if (!hasNaverKeys) {
    return {
      items: dedupeNews(mockNaverItems(now).map((raw) => toNewsItem(raw, now))),
      source: "mock",
      updatedAt: new Date(now).toISOString(),
    };
  }

  const results = await Promise.allSettled(
    FEED_QUERIES.map((q) => searchNews(q, 50, "date")),
  );

  const raw = results.flatMap((r) => (r.status === "fulfilled" ? r.value.items : []));

  if (raw.length === 0) {
    // 키가 잘못됐거나 쿼터 초과 — 화면이 비지 않도록 폴백
    return {
      items: dedupeNews(mockNaverItems(now).map((item) => toNewsItem(item, now))),
      source: "mock",
      updatedAt: new Date(now).toISOString(),
    };
  }

  return {
    items: dedupeNews(raw.map((item) => toNewsItem(item, now))),
    source: "naver",
    updatedAt: new Date(now).toISOString(),
  };
}

/** 특정 연예인 뉴스 (키가 있으면 이름으로 직접 검색, 없으면 피드에서 필터) */
export async function getCelebNews(celebId: string): Promise<FeedResult> {
  const celeb = CELEB_BY_ID.get(celebId);
  const now = Date.now();

  if (celeb && hasNaverKeys) {
    try {
      const res = await searchNews(celeb.name, 30, "date");
      return {
        items: dedupeNews(res.items.map((item) => toNewsItem(item, now))),
        source: "naver",
        updatedAt: new Date(now).toISOString(),
      };
    } catch {
      // 아래 폴백으로
    }
  }

  const feed = await getFeed();
  return { ...feed, items: feed.items.filter((n) => n.celebIds.includes(celebId)) };
}

/** 최근성 가중치: 반감기 6시간 */
function recencyWeight(publishedAt: string, now: number): number {
  const ageHours = Math.max(0, (now - new Date(publishedAt).getTime()) / 3_600_000);
  return Math.pow(0.5, ageHours / 6);
}

/** 직전 순위 스냅샷 (프로세스 메모리). 운영 단계에서는 Redis 등으로 교체. */
const previousRanks = new Map<string, number>();
let previousRankAt = 0;
const RANK_SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;

export async function getTrending(limit = 10): Promise<{
  items: TrendingCeleb[];
  source: DataSource;
  updatedAt: string;
}> {
  const { items: news, source, updatedAt } = await getFeed();
  const now = Date.now();

  const bucket = new Map<string, { score: number; mentions: number; news: NewsItem[] }>();

  for (const item of news) {
    const weight = recencyWeight(item.publishedAt, now);
    for (const id of item.celebIds) {
      const entry = bucket.get(id) ?? { score: 0, mentions: 0, news: [] };
      entry.score += weight * (item.isBreaking ? 1.5 : 1);
      entry.mentions += 1;
      entry.news.push(item);
      bucket.set(id, entry);
    }
  }

  const max = Math.max(...[...bucket.values()].map((b) => b.score), 1);

  const ranked = [...bucket.entries()]
    .map(([id, entry]) => {
      const latest = entry.news[0];
      return {
        celeb: CELEB_BY_ID.get(id) ?? CELEBS[0],
        score: Math.round((entry.score / max) * 100),
        mentions: entry.mentions,
        topHeadline: latest?.title,
        latestAt: latest?.publishedAt,
      };
    })
    .sort((a, b) => b.score - a.score || b.mentions - a.mentions)
    .slice(0, limit)
    .map((entry, index) => {
      const rank = index + 1;
      const before = previousRanks.get(entry.celeb.id);
      return {
        ...entry,
        rank,
        rankDelta: before === undefined ? null : before - rank,
      } satisfies TrendingCeleb;
    });

  // 일정 주기마다 순위 스냅샷을 갱신해 등락 화살표를 계산한다
  if (now - previousRankAt > RANK_SNAPSHOT_INTERVAL_MS) {
    previousRanks.clear();
    ranked.forEach((r) => previousRanks.set(r.celeb.id, r.rank));
    previousRankAt = now;
  }

  return { items: ranked, source, updatedAt };
}

/** 연예인 프로필 이미지 (네이버 이미지 검색). 키가 없으면 null */
export async function getCelebPhoto(celebName: string): Promise<string | null> {
  if (!hasNaverKeys) return null;
  try {
    const res = await searchImage(`${celebName} 프로필`, 3);
    return res.items[0]?.thumbnail ?? null;
  } catch {
    return null;
  }
}
