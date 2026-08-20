import type { IssueTag, NewsItem } from "./types";
import { matchCelebs } from "./celebs";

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
  { tag: "컴백", words: ["컴백", "신곡", "앨범", "발매", "타이틀곡", "쇼케이스"] },
  { tag: "열애", words: ["열애", "핑크빛", "연인", "교제"] },
  { tag: "결혼", words: ["결혼", "혼인", "웨딩", "예비신부", "예비신랑", "2세"] },
  { tag: "논란", words: ["논란", "의혹", "해명", "사과", "법적 대응", "고소", "퇴출", "탈퇴"] },
  { tag: "복귀", words: ["복귀", "제대", "전역", "돌아온"] },
  { tag: "시상식", words: ["시상식", "대상", "수상", "어워즈", "AWARDS"] },
  { tag: "드라마", words: ["드라마", "출연 확정", "캐스팅", "종영", "첫 방송", "영화"] },
  { tag: "예능", words: ["예능", "출연", "라디오", "토크쇼"] },
  { tag: "화보", words: ["화보", "포토", "비주얼", "매거진", "인터뷰"] },
  { tag: "공항패션", words: ["공항", "출국", "입국", "패션", "착용", "스타일링"] },
  { tag: "해외", words: ["월드투어", "콘서트", "빌보드", "해외", "일본", "미국"] },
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
export function toNewsItem(raw: RawNaverNewsItem, now = Date.now()): NewsItem {
  const title = stripHtml(raw.title);
  const summary = stripHtml(raw.description);
  const publishedMs = new Date(raw.pubDate).getTime();
  const text = `${title} ${summary}`;

  return {
    id: hashId(raw.originallink || raw.link || title),
    title,
    summary,
    link: raw.link || raw.originallink,
    originalLink: raw.originallink || raw.link,
    press: pressFromUrl(raw.originallink || raw.link),
    publishedAt: new Date(publishedMs).toISOString(),
    celebIds: matchCelebs(text),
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
export function dedupeNews(items: NewsItem[]): NewsItem[] {
  const seen = new Map<string, NewsItem>();
  for (const item of items) {
    const key = item.title.replace(/[^가-힣a-zA-Z0-9]/g, "").slice(0, 18);
    const prev = seen.get(key);
    if (!prev || new Date(item.publishedAt) > new Date(prev.publishedAt)) {
      seen.set(key, item);
    }
  }
  return [...seen.values()].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
}
