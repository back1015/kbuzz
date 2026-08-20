import { NextResponse } from "next/server";
import { fetchOgImage } from "@/lib/og";
import { clientKey, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

/** 클라이언트 1명이 1분에 이 이상 요청하면 스크립트성 호출로 보고 막는다 */
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;

/**
 * GET /api/thumb?url=<기사 URL>
 * 뷰포트에 들어온 카드만 이 라우트를 호출해 대표 이미지를 가져온다.
 * (피드 상단 몇 건은 서버가 미리 채워두므로 여기까지 오지 않는다)
 *
 * 이 라우트는 사실상 "아무 URL이나 서버가 대신 가져와주는" 엔드포인트라
 * 남용하면 우리 서버를 익명 프록시처럼 쓸 수 있다. og.ts의 사설 IP 차단에
 * 더해, 같은 클라이언트의 과다 호출을 막는 rate limit을 둔다.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("url");

  if (!target) {
    return NextResponse.json({ error: "url 파라미터가 필요합니다." }, { status: 400 });
  }

  const { ok } = rateLimit(`thumb:${clientKey(request)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!ok) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, { status: 429 });
  }

  const thumbnail = await fetchOgImage(target);

  return NextResponse.json(
    { thumbnail },
    {
      headers: {
        // 결과가 없어도 잠시 캐시해 같은 기사를 반복해서 긁지 않게 한다
        "Cache-Control": thumbnail
          ? "public, max-age=3600, s-maxage=21600"
          : "public, max-age=600",
      },
    },
  );
}
