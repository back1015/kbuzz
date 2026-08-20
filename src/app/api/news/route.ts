import { NextResponse } from "next/server";
import { getFeed, getMemberFeed } from "@/lib/feed";
import type { FeedItem, IssueTag } from "@/lib/types";

export const revalidate = 60;

/**
 * GET /api/news?member=martin&kind=video&tag=컴백&limit=40
 * 네이버 API 키는 서버에만 존재하므로 클라이언트는 이 라우트만 호출한다.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const member = searchParams.get("member");
  const kind = searchParams.get("kind");
  const tag = searchParams.get("tag");
  const limit = Number(searchParams.get("limit") ?? 40);

  try {
    const feed = member ? await getMemberFeed(member) : await getFeed();
    let items: FeedItem[] = feed.items;

    if (kind === "news" || kind === "video") items = items.filter((i) => i.kind === kind);
    if (tag) items = items.filter((i) => i.tags.includes(tag as IssueTag));

    return NextResponse.json({
      items: items.slice(0, Number.isFinite(limit) ? limit : 40),
      updatedAt: feed.updatedAt,
      source: feed.source,
    });
  } catch (error) {
    console.error("[api/news]", error);
    return NextResponse.json({ error: "소식을 불러오지 못했습니다." }, { status: 502 });
  }
}
