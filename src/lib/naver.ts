/**
 * 네이버 검색 API 클라이언트 (서버 전용).
 *
 * ⚠️ 2026년 6월, 네이버 검색 API는 개발자센터(openapi.naver.com)에서
 *    **NAVER API HUB**(네이버 클라우드 플랫폼)로 이관됐다.
 *      - 도메인: openapi.naver.com → naverapihub.apigw.ntruss.com
 *      - 인증 헤더: X-Naver-Client-Id/Secret → X-NCP-APIGW-API-KEY-ID/KEY
 *      - 신규 발급은 API HUB에서만 가능 (개발자센터 신규 신청은 2026-07-31 종료)
 *    요청 파라미터와 응답 구조는 그대로다.
 *
 * 키는 route handler / 서버 컴포넌트에서만 읽으며 클라이언트 번들에 포함되지 않는다.
 */
import type { RawNaverNewsItem } from "./normalize";

const BASE = "https://naverapihub.apigw.ntruss.com/search/v1";

/**
 * API HUB에서 발급한 Client ID / Client Secret.
 * 예전 이름(NAVER_CLIENT_ID/SECRET)도 그대로 받아들여 기존 설정을 깨지 않는다.
 */
export const NAVER_CLIENT_ID =
  process.env.NAVER_API_HUB_KEY_ID ?? process.env.NAVER_CLIENT_ID ?? "";
export const NAVER_CLIENT_SECRET =
  process.env.NAVER_API_HUB_KEY ?? process.env.NAVER_CLIENT_SECRET ?? "";
export const hasNaverKeys = Boolean(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET);

/** 응답 캐시 시간(초). 검색 API는 일 25,000회 제한이라 캐싱이 필수. */
const REVALIDATE_SEC = 60;

export function buildSearchUrl(
  path: string,
  params: Record<string, string | number>,
): URL {
  const url = new URL(`${BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  return url;
}

export function authHeaders(): Record<string, string> {
  return {
    "X-NCP-APIGW-API-KEY-ID": NAVER_CLIENT_ID,
    "X-NCP-APIGW-API-KEY": NAVER_CLIENT_SECRET,
  };
}

async function call<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const res = await fetch(buildSearchUrl(path, params), {
    headers: authHeaders(),
    next: { revalidate: REVALIDATE_SEC },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`NAVER API HUB ${path} ${res.status}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export interface NaverNewsResponse {
  lastBuildDate: string;
  total: number;
  items: RawNaverNewsItem[];
}

export function searchNews(query: string, display = 50, sort: "sim" | "date" = "date") {
  return call<NaverNewsResponse>("news", { query, display, sort, format: "json" });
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

/**
 * 키 설정이 맞는지 확인하는 진단용 호출.
 * 실패해도 예외를 던지지 않고 상태 코드와 메시지를 그대로 돌려준다.
 * (키가 없을 때와 키가 틀렸을 때를 구분하기 위해 필요하다)
 */
export async function probeNaver(): Promise<{
  ok: boolean;
  status: number | null;
  message?: string;
  total?: number;
  endpoint: string;
}> {
  const endpoint = `${BASE}/news`;

  if (!hasNaverKeys) {
    return {
      ok: false,
      status: null,
      endpoint,
      message:
        "환경변수가 비어 있습니다. NAVER API HUB에서 발급한 Client ID/Secret을 NAVER_CLIENT_ID / NAVER_CLIENT_SECRET 에 넣어주세요.",
    };
  }

  try {
    const res = await fetch(buildSearchUrl("news", { query: "테스트", display: 1 }), {
      headers: authHeaders(),
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text();
      return { ok: false, status: res.status, endpoint, message: body.slice(0, 200) };
    }

    const data = (await res.json()) as { total?: number };
    return { ok: true, status: res.status, endpoint, total: data.total };
  } catch (error) {
    return { ok: false, status: null, endpoint, message: (error as Error).message };
  }
}
