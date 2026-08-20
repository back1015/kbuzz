import { NextResponse } from "next/server";
import { getCelebNews, getFeed } from "@/lib/feed";

export const revalidate = 60;

/**
 * GET /api/news?celeb=iu&tag=컴백&limit=30
 * 네이버 API 키는 서버에만 존재하므로 클라이언트는 이 라우트만 호출한다.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const celeb = searchParams.get("celeb");
  const tag = searchParams.get("tag");
  const limit = Number(searchParams.get("limit") ?? 40);

  try {
    const feed = celeb ? await getCelebNews(celeb) : await getFeed();
    let items = feed.items;
    if (tag) items = items.filter((n) => n.tags.includes(tag as never));

    return NextResponse.json({
      items: items.slice(0, Number.isFinite(limit) ? limit : 40),
      updatedAt: feed.updatedAt,
      source: feed.source,
    });
  } catch (error) {
    console.error("[api/news]", error);
    return NextResponse.json({ error: "뉴스를 불러오지 못했습니다." }, { status: 502 });
  }
}
