/**
 * 유튜브 공식 채널의 최신 업로드 수집 (서버 전용).
 *
 * YouTube Data API는 키 발급과 쿼터 관리가 필요해서, 키 없이 쓸 수 있는
 * 채널 RSS(`/feeds/videos.xml`)를 사용한다. 최근 15개까지 내려오며
 * 제목·업로드 시각·썸네일·설명이 들어 있다. (조회수는 제공되지 않음)
 */
import type { FeedItem } from "./types";
import { matchMembers } from "./artists";
import { detectTags } from "./normalize";

const TIMEOUT_MS = 4000;
const TTL_MS = 5 * 60 * 1000;

export interface YoutubeVideo {
  videoId: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnail: string;
  channelTitle: string;
}

interface CacheEntry {
  value: YoutubeVideo[];
  at: number;
}

const globalRef = globalThis as unknown as { __ytCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = globalRef.__ytCache ?? (globalRef.__ytCache = new Map());

function unescapeXml(input: string): string {
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function pick(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return match ? unescapeXml(match[1].trim()) : "";
}

/** 채널 RSS(Atom) 파싱 */
export function parseChannelFeed(xml: string): YoutubeVideo[] {
  const channelTitle = pick(xml.split("<entry>")[0] ?? "", "title") || "YouTube";
  const entries = xml.split("<entry>").slice(1);

  return entries
    .map((entry) => {
      const videoId = pick(entry, "yt:videoId");
      if (!videoId) return null;

      const thumbMatch = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/);

      return {
        videoId,
        title: pick(entry, "media:title") || pick(entry, "title"),
        description: pick(entry, "media:description").slice(0, 240),
        publishedAt: new Date(pick(entry, "published")).toISOString(),
        // media:thumbnail이 없어도 유튜브 썸네일 주소는 규칙이 고정이라 조합할 수 있다
        thumbnail: thumbMatch?.[1] ?? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        channelTitle,
      } satisfies YoutubeVideo;
    })
    .filter((video): video is YoutubeVideo => video !== null);
}

export async function fetchChannelVideos(channelId: string): Promise<YoutubeVideo[]> {
  const cached = cache.get(channelId);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      {
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; KBUZZ/1.0)" },
        // no-store를 쓰면 이 fetch 때문에 페이지 전체가 동적 렌더로 강등된다.
        // 5분 재검증으로 두면 Next 데이터 캐시를 타면서 ISR도 유지된다.
        next: { revalidate: 300 },
      },
    );
    if (!response.ok) throw new Error(`YouTube RSS ${response.status}`);

    const videos = parseChannelFeed(await response.text());
    cache.set(channelId, { value: videos, at: Date.now() });
    return videos;
  } catch (error) {
    console.error("[youtube] RSS 수집 실패", error);
    // 이전 캐시라도 있으면 그걸 쓴다 (일시적 오류로 영상 섹션이 비지 않도록)
    return cached?.value ?? [];
  } finally {
    clearTimeout(timer);
  }
}

const BREAKING_WINDOW_MS = 30 * 60 * 1000;

/** 유튜브 영상 → 피드 아이템 */
export function toFeedItem(video: YoutubeVideo, now = Date.now()): FeedItem {
  const text = `${video.title} ${video.description}`;
  const publishedMs = new Date(video.publishedAt).getTime();

  return {
    id: `yt_${video.videoId}`,
    kind: "video",
    title: video.title,
    summary: video.description,
    link: `https://www.youtube.com/watch?v=${video.videoId}`,
    originalLink: `https://www.youtube.com/watch?v=${video.videoId}`,
    source: video.channelTitle,
    publishedAt: video.publishedAt,
    memberIds: matchMembers(text),
    tags: detectTags(text),
    isBreaking: now - publishedMs <= BREAKING_WINDOW_MS,
    thumbnail: video.thumbnail,
    videoId: video.videoId,
  };
}
