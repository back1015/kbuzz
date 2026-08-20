import { NextResponse } from "next/server";
import { MEMBER_BY_ID } from "@/lib/artists";
import { getMemberFeed } from "@/lib/feed";
import { getStyleItems } from "@/lib/styleItems";

export const revalidate = 60;

/** GET /api/member/[id] — 멤버 프로필 + 소식 + 착용 아이템(확장 예정) */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const member = MEMBER_BY_ID.get(id);
  if (!member) {
    return NextResponse.json({ error: "등록되지 않은 멤버입니다." }, { status: 404 });
  }

  const [feed, styleItems] = await Promise.all([getMemberFeed(id), getStyleItems(id)]);

  return NextResponse.json({
    member,
    items: feed.items,
    styleItems,
    source: feed.source,
    updatedAt: feed.updatedAt,
  });
}
