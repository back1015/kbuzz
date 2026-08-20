/**
 * 네이버 검색 API 클라이언트 (서버 전용).
 * 클라이언트 번들에 키가 노출되지 않도록 route handler / 서버 컴포넌트에서만 import 한다.
 */
import type { RawNaverNewsItem } from "./normalize";

const BASE = "https://openapi.naver.com/v1/search";

export const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID ?? "";
export const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET ?? "";
export const hasNaverKeys = Boolean(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET);

/** 응답 캐시 시간(초). 네이버 API는 일 25,000회 제한이라 캐싱이 필수. */
const REVALIDATE_SEC = 60;

async function call<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const url = new URL(`${BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const res = await fetch(url, {
    headers: {
      "X-Naver-Client-Id": NAVER_CLIENT_ID,
      "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
    },
    next: { revalidate: REVALIDATE_SEC },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Naver ${path} ${res.status}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export interface NaverNewsResponse {
  lastBuildDate: string;
  total: number;
  items: RawNaverNewsItem[];
}

export function searchNews(query: string, display = 50, sort: "sim" | "date" = "date") {
  return call<NaverNewsResponse>("news.json", { query, display, sort });
}

export interface NaverImageItem {
  title: string;
  link: string;
  thumbnail: string;
  sizeheight: string;
  sizewidth: string;
}

export function searchImage(query: string, display = 5) {
  return call<{ items: NaverImageItem[] }>("image", { query, display, sort: "sim" });
}
