/**
 * 아주 단순한 인메모리 rate limiter (서버리스 인스턴스 단위).
 *
 * Vercel Hobby 플랜에는 WAF/rate-limit 설정이 없어서, 최소한의 방어선으로
 * "같은 클라이언트가 같은 API를 짧은 시간에 반복 호출"하는 것만 걸러낸다.
 * 인스턴스가 여러 개 떠 있으면 인스턴스마다 카운터가 따로 돌기 때문에
 * 완벽한 상한은 아니지만, 스크립트로 한 엔드포인트를 두들기는 흔한 어뷰징은 막는다.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 5000; // 메모리가 무한정 늘어나지 않도록 상한

const globalRef = globalThis as unknown as { __kbuzzRateLimit?: Map<string, Bucket> };
const buckets: Map<string, Bucket> =
  globalRef.__kbuzzRateLimit ?? (globalRef.__kbuzzRateLimit = new Map());

/**
 * @param key 버킷 식별자 (예: `thumb:1.2.3.4`) — 라우트별로 접두어를 다르게 줘서 분리한다
 * @param limit 윈도우 안에서 허용할 최대 요청 수
 * @param windowMs 윈도우 길이
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; remaining: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    if (buckets.size >= MAX_BUCKETS) {
      // Map은 삽입 순서를 유지하므로 가장 오래된 항목부터 정리한다
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }

  if (bucket.count >= limit) {
    return { ok: false, remaining: 0 };
  }

  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count };
}

/** 요청에서 클라이언트를 식별할 키를 뽑는다 (Vercel 프록시 기준 x-forwarded-for 첫 번째 값) */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}
