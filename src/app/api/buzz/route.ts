import { NextResponse } from "next/server";
import { computeMemberBuzz, getFeed } from "@/lib/feed";

export const revalidate = 60;

/** GET /api/buzz — 멤버별 언급량 랭킹 */
export async function GET() {
  try {
    const feed = await getFeed();
    return NextResponse.json({
      items: computeMemberBuzz(feed.items),
      updatedAt: feed.updatedAt,
      source: feed.source,
    });
  } catch (error) {
    console.error("[api/buzz]", error);
    return NextResponse.json({ error: "랭킹을 불러오지 못했습니다." }, { status: 502 });
  }
}
