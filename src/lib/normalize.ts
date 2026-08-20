import type { FeedItem, IssueTag } from "./types";
import { matchMembers } from "./artists";

/** 네이버 API 응답은 <b> 태그와 HTML 엔티티가 섞여 온다 */
export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const PRESS_BY_DOMAIN: Record<string, string> = {
  "topstarnews.net": "톱스타뉴스",
  "mydaily.co.kr": "마이데일리",
  "sportsseoul.com": "스포츠서울",
  "sportsworldi.com": "스포츠월드",
  "stardailynews.co.kr": "스타데일리뉴스",
  "osen.co.kr": "OSEN",
  "tvreport.co.kr": "TV리포트",
  "xportsnews.com": "엑스포츠뉴스",
  "newsen.com": "뉴스엔",
  "isplus.com": "일간스포츠",
  "sportschosun.com": "스포츠조선",
  "sportsdonga.com": "스포츠동아",
  "hankooki.com": "한국일보",
  "sportshankook.co.kr": "스포츠한국",
  "topdaily.kr": "톱데일리",
  "fntimes.com": "한국금융신문",
  "nc.press": "뉴스컬처",
  "bntnews.co.kr": "bnt뉴스",
  "mediafine.co.kr": "미디어파인",
  "asiatime.co.kr": "아시아타임즈",
  "inews24.com": "아이뉴스24",
  "metroseoul.co.kr": "메트로신문",
  "hankyung.com": "한국경제",
  "mk.co.kr": "매일경제",
  "chosun.com": "조선일보",
  "donga.com": "동아일보",
  "joongang.co.kr": "중앙일보",
  "hani.co.kr": "한겨레",
  "khan.co.kr": "경향신문",
  "ohmynews.com": "오마이뉴스",
  "dailian.co.kr": "데일리안",
  "heraldcorp.com": "헤럴드경제",
  "newsis.com": "뉴시스",
  "yna.co.kr": "연합뉴스",
  "news1.kr": "뉴스1",
  "sbs.co.kr": "SBS",
  "kbs.co.kr": "KBS",
  "imbc.com": "MBC",
  "jtbc.co.kr": "JTBC",
  "naver.com": "네이버뉴스",
};

export function pressFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const key = Object.keys(PRESS_BY_DOMAIN).find((d) => host.endsWith(d));
    if (key) return PRESS_BY_DOMAIN[key];
    const core = host.split(".")[0];
    return core.toUpperCase();
  } catch {
    return "기타";
  }
}

const TAG_RULES: Array<{ tag: IssueTag; words: string[] }> = [
  { tag: "컴백", words: ["컴백", "컴백일", "새 앨범", "미니앨범", "정규"] },
  { tag: "신곡", words: ["신곡", "타이틀곡", "발매", "선공개", "뮤직비디오", "MV"] },
  { tag: "차트", words: ["차트", "빌보드", "초동", "써클차트", "1위", "순위"] },
  { tag: "수상", words: ["수상", "시상식", "후보", "어워즈", "AWARDS", "대상", "VMA"] },
  { tag: "광고", words: ["모델", "앰버서더", "광고", "캠페인", "브랜드", "발탁", "협업"] },
  { tag: "방송", words: ["출연", "예능", "방송", "라디오", "인터뷰", "음악방송"] },
  { tag: "공연", words: ["콘서트", "공연", "투어", "무대", "팬미팅", "팝업", "페스티벌"] },
  { tag: "화보", words: ["화보", "포토", "매거진", "비주얼", "포토콜"] },
  { tag: "패션", words: ["패션", "착용", "스타일링", "공항", "룩"] },
  { tag: "해외", words: ["해외", "글로벌", "미국", "일본", "월드투어", "빌보드"] },
  { tag: "논란", words: ["논란", "의혹", "해명", "사과", "법적 대응"] },
];

export function detectTags(text: string): IssueTag[] {
  const upper = text.toUpperCase();
  return TAG_RULES.filter((rule) =>
    rule.words.some((w) => upper.includes(w.toUpperCase())),
  ).map((r) => r.tag);
}

const BREAKING_WINDOW_MS = 30 * 60 * 1000;

export interface RawNaverNewsItem {
  title: string;
  originallink: string;
  link: string;
  description: string;
  pubDate: string;
}

/** 네이버 원본 응답 → 앱 도메인 모델 */
export function toFeedItem(raw: RawNaverNewsItem, now = Date.now()): FeedItem {
  const title = stripHtml(raw.title);
  const summary = stripHtml(raw.description);
  const publishedMs = new Date(raw.pubDate).getTime();
  const text = `${title} ${summary}`;

  return {
    id: hashId(raw.originallink || raw.link || title),
    kind: "news",
    title,
    summary,
    link: raw.link || raw.originallink,
    originalLink: raw.originallink || raw.link,
    source: pressFromUrl(raw.originallink || raw.link),
    publishedAt: new Date(publishedMs).toISOString(),
    memberIds: matchMembers(text),
    tags: detectTags(text),
    isBreaking: now - publishedMs <= BREAKING_WINDOW_MS,
    thumbnail: null,
  };
}

/** 링크 기반의 안정적인 짧은 id */
export function hashId(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** 같은 사건을 다룬 중복 기사 정리 (제목 유사도 기반의 아주 단순한 버전) */
export function dedupeItems(items: FeedItem[]): FeedItem[] {
  const seen = new Map<string, FeedItem>();
  for (const item of items) {
    // 영상은 제목이 겹쳐도 별개로 취급한다
    const key =
      item.kind === "video"
        ? item.id
        : item.title.replace(/[^가-힣a-zA-Z0-9]/g, "").slice(0, 18);
    const prev = seen.get(key);
    if (!prev || new Date(item.publishedAt) > new Date(prev.publishedAt)) {
      seen.set(key, item);
    }
  }
  return [...seen.values()].sort(compareFeedItems);
}

/**
 * publishedAt 내림차순, 같은 시각이면 id로 타이브레이크.
 *
 * 네이버 검색 API의 pubDate는 초 단위라 같은 초에 올라온 기사가 흔하다.
 * 타이브레이크가 없으면 배열 정렬은 "안정적"이라도 정렬 *이전* 입력 순서가
 * 매 요청마다 (여러 검색어 결과 병합·업스트림 응답 순서 변동으로) 달라질 수 있어,
 * 새로고침할 때마다 같은 시각의 기사들 순서가 뒤바뀌는 것처럼 보인다.
 * id는 기사 원문 링크 기반 해시라 같은 기사면 항상 같은 값이므로, 이걸로
 * 순서를 고정하면 내용이 실제로 안 바뀌는 한 화면도 안 바뀐다.
 */
export function compareFeedItems(a: FeedItem, b: FeedItem): number {
  const byTime = new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  if (byTime !== 0) return byTime;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * 외부에서 들어온 피드 페이로드를 화면이 믿을 수 있는 형태로 정리한다.
 *
 * SSE/REST로 받은 데이터는 서버 코드가 바뀌는 순간(배포·HMR) 구버전 형태가
 * 섞여 들어올 수 있다. 그때 카드 한 장이 `undefined.map()`으로 터지면
 * 페이지 전체가 죽으므로, 경계에서 한 번 걸러낸다.
 */
export function sanitizeFeedItems(input: unknown): FeedItem[] {
  if (!Array.isArray(input)) return [];

  return input.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const item = raw as Partial<FeedItem> & Record<string, unknown>;

    if (typeof item.id !== "string" || typeof item.title !== "string") return [];

    const publishedAt =
      typeof item.publishedAt === "string" && !Number.isNaN(Date.parse(item.publishedAt))
        ? item.publishedAt
        : new Date().toISOString();

    return [
      {
        id: item.id,
        kind: item.kind === "video" ? "video" : "news",
        title: item.title,
        summary: typeof item.summary === "string" ? item.summary : "",
        link: typeof item.link === "string" ? item.link : "#",
        originalLink:
          typeof item.originalLink === "string" ? item.originalLink : (item.link ?? "#"),
        source: typeof item.source === "string" ? item.source : "기타",
        publishedAt,
        memberIds: Array.isArray(item.memberIds)
          ? item.memberIds.filter((id): id is string => typeof id === "string")
          : [],
        tags: Array.isArray(item.tags) ? (item.tags as FeedItem["tags"]) : [],
        isBreaking: item.isBreaking === true,
        thumbnail: typeof item.thumbnail === "string" ? item.thumbnail : null,
        videoId: typeof item.videoId === "string" ? item.videoId : undefined,
      } satisfies FeedItem,
    ];
  });
}
