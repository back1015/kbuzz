import { NextResponse } from "next/server";
import { getTrending } from "@/lib/feed";

export const revalidate = 60;

/** GET /api/trending?limit=10 — 최근 기사 언급량 기반 실시간 핫 랭킹 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Number(searchParams.get("limit") ?? 10);

  try {
    const trending = await getTrending(Number.isFinite(limit) ? limit : 10);
    return NextResponse.json(trending);
  } catch (error) {
    console.error("[api/trending]", error);
    return NextResponse.json({ error: "랭킹을 불러오지 못했습니다." }, { status: 502 });
  }
}
