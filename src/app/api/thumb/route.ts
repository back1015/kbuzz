import { NextResponse } from "next/server";
import { fetchOgImage } from "@/lib/og";

export const runtime = "nodejs";

/**
 * GET /api/thumb?url=<기사 URL>
 * 뷰포트에 들어온 카드만 이 라우트를 호출해 대표 이미지를 가져온다.
 * (피드 상단 몇 건은 서버가 미리 채워두므로 여기까지 오지 않는다)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("url");

  if (!target) {
    return NextResponse.json({ error: "url 파라미터가 필요합니다." }, { status: 400 });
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
