import { NextResponse } from "next/server";
import { CELEB_BY_ID } from "@/lib/celebs";
import { getCelebNews, getCelebPhoto } from "@/lib/feed";
import { getStyleItems } from "@/lib/styleItems";

export const revalidate = 60;

/** GET /api/celeb/[id] — 프로필 + 뉴스 + 착용 아이템(확장 예정) */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const celeb = CELEB_BY_ID.get(id);
  if (!celeb) {
    return NextResponse.json({ error: "등록되지 않은 인물입니다." }, { status: 404 });
  }

  const [news, photo, styleItems] = await Promise.all([
    getCelebNews(id),
    getCelebPhoto(celeb.name),
    getStyleItems(id),
  ]);

  return NextResponse.json({
    celeb,
    photo,
    news: news.items,
    styleItems,
    source: news.source,
    updatedAt: news.updatedAt,
  });
}
