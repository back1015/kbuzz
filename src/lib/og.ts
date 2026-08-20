/**
 * 기사 페이지에서 대표 이미지(og:image)를 뽑아오는 유틸 (서버 전용).
 *
 * 네이버 뉴스 검색 API는 썸네일을 주지 않기 때문에, 기사 원문 페이지의
 * 메타 태그를 직접 읽어 카드 이미지를 채운다.
 *
 * 비용을 줄이기 위해:
 *  - HTML 전체가 아니라 앞부분(64KB)만 읽고 끊는다. og 태그는 <head>에 있다.
 *  - 3초 타임아웃. 느린 언론사 하나가 피드 전체를 붙잡지 않도록.
 *  - URL 단위로 6시간 캐시. 같은 기사를 두 번 긁지 않는다.
 */

const TIMEOUT_MS = 3000;
const MAX_BYTES = 64 * 1024;
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE = 800;

interface CacheEntry {
  value: string | null;
  at: number;
}

const globalRef = globalThis as unknown as { __ogCache?: Map<string, CacheEntry> };
const cache: Map<string, CacheEntry> = globalRef.__ogCache ?? (globalRef.__ogCache = new Map());

/**
 * 사설 IP·비 HTTP 스킴 차단 (URL이 외부 API에서 오므로 최소한의 방어).
 *
 * 169.254.0.0/16은 클라우드 메타데이터 엔드포인트(169.254.169.254)를 포함하므로
 * 특히 중요하다 — 빠뜨리면 이 라우트가 실행 환경의 자격 증명을 읽어오는
 * SSRF 통로가 될 수 있다. IPv6 사설/링크로컬 대역과 IPv4-매핑 주소도 함께 막는다.
 *
 * (DNS rebinding처럼 이 검사 이후 시점에 다른 IP로 바뀌는 공격까지는 막지 못한다 —
 *  이건 이 정도 규모 프로젝트에서 감내하는 잔여 리스크로 남겨둔다.)
 */
function isFetchableUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) || // 링크로컬 — 169.254.169.254 클라우드 메타데이터 포함
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === "0.0.0.0" ||
      host === "[::1]" ||
      host === "::1" ||
      host === "[::]" ||
      host === "::" ||
      /^\[?f[cd][0-9a-f]{0,2}:/i.test(host) || // fc00::/7 (ULA)
      /^\[?fe[89ab][0-9a-f]:/i.test(host) || // fe80::/10 (링크로컬)
      /^\[?::ffff:127\./i.test(host) || // IPv4-매핑 루프백
      /^\[?::ffff:10\./i.test(host) ||
      /^\[?::ffff:192\.168\./i.test(host) ||
      /^\[?::ffff:169\.254\./i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const META_PATTERNS = [
  /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
  /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
  /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
];

export function extractOgImage(html: string, baseUrl: string): string | null {
  for (const pattern of META_PATTERNS) {
    const match = html.match(pattern);
    if (!match?.[1]) continue;

    const raw = match[1].trim().replace(/&amp;/g, "&");
    try {
      // 상대 경로(`/img/a.jpg`)나 프로토콜 생략(`//cdn/a.jpg`) 형태를 절대 URL로
      const resolved = new URL(raw, baseUrl).toString();
      if (resolved.startsWith("http")) return resolved;
    } catch {
      /* 다음 패턴 시도 */
    }
  }
  return null;
}

/** HTML 앞부분만 읽고 연결을 끊는다 (<head>만 필요하므로) */
async function readHead(response: Response): Promise<string> {
  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let html = "";
  let received = 0;

  try {
    while (received < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      html += decoder.decode(value, { stream: true });
      // </head>까지 왔으면 더 읽을 이유가 없다
      if (html.includes("</head>")) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  return html;
}

const REQUEST_HEADERS = {
  // 일부 언론사는 봇 UA를 막는다. 일반 브라우저 UA로 요청.
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml",
  "Accept-Language": "ko-KR,ko;q=0.9",
};

const MAX_REDIRECTS = 5;

/**
 * redirect: "follow"는 fetch 내부에서 리다이렉트를 자동으로 따라가는데,
 * 이때 각 hop이 isFetchableUrl() 재검사를 받지 않는다. 즉 news.example.com처럼
 * 검사를 통과하는 URL이 169.254.169.254 같은 내부 주소로 리다이렉트하도록
 * 꾸며지면 우리 서버가 그걸 대신 읽어서 응답 본문에 실어 돌려주는 SSRF가 된다.
 * 그래서 리다이렉트를 직접 한 hop씩 따라가며 매번 재검사한다.
 */
async function fetchWithValidatedRedirects(
  initialUrl: string,
  signal: AbortSignal,
): Promise<Response | null> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
    if (!isFetchableUrl(currentUrl)) return null;

    const response = await fetch(currentUrl, {
      signal,
      redirect: "manual",
      headers: REQUEST_HEADERS,
      cache: "no-store",
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      try {
        currentUrl = new URL(location, currentUrl).toString();
      } catch {
        return null;
      }
      continue;
    }

    return response;
  }

  return null; // 리다이렉트가 너무 많다 — 포기
}

export async function fetchOgImage(pageUrl: string): Promise<string | null> {
  if (!isFetchableUrl(pageUrl)) return null;

  const cached = cache.get(pageUrl);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetchWithValidatedRedirects(pageUrl, controller.signal);

    if (
      !response ||
      !response.ok ||
      !(response.headers.get("content-type") ?? "").includes("html")
    ) {
      remember(pageUrl, null);
      return null;
    }

    const html = await readHead(response);
    const image = extractOgImage(html, response.url || pageUrl);
    remember(pageUrl, image);
    return image;
  } catch {
    // 타임아웃·네트워크 오류는 조용히 실패시키고 플레이스홀더로 넘긴다
    remember(pageUrl, null);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function remember(key: string, value: string | null) {
  if (cache.size >= MAX_CACHE) {
    // 가장 오래된 항목부터 제거 (Map은 삽입 순서를 유지한다)
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { value, at: Date.now() });
}

/** 동시 요청 수를 제한해 한 번에 몰아치지 않게 한다 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  });

  await Promise.all(runners);
  return results;
}

export function cacheSize(): number {
  return cache.size;
}
