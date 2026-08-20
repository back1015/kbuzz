import { NextResponse } from "next/server";
import { PRIMARY_ARTIST } from "@/lib/artists";
import { getFeed } from "@/lib/feed";
import { hasNaverKeys, probeNaver } from "@/lib/naver";
import { fetchChannelVideos } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/diag — 배포 진단.
 *
 * "떴는데 샘플 데이터로 도는" 상황의 원인을 좁히기 위한 엔드포인트다.
 * 키가 아예 없는 것인지, 값이 틀린 것인지, 쿼터를 넘긴 것인지 구분한다.
 * **키 값 자체는 절대 응답에 담지 않는다** (설정 여부와 상태 코드만).
 */
export async function GET() {
  const [naver, videos, feed] = await Promise.all([
    probeNaver(),
    fetchChannelVideos(PRIMARY_ARTIST.youtube.channelId),
    getFeed(),
  ]);

  const hints: string[] = [];
  if (!hasNaverKeys) {
    hints.push(
      "네이버 환경변수가 비어 있습니다. NAVER API HUB(네이버 클라우드 플랫폼)에서 발급한 Client ID/Secret을 Vercel → Settings → Environment Variables 에 NAVER_CLIENT_ID / NAVER_CLIENT_SECRET 으로 추가한 뒤 재배포하세요.",
    );
  } else if (!naver.ok) {
    if (naver.status === 401 || naver.status === 403) {
      hints.push(
        "키 값이 올바르지 않거나 API HUB 애플리케이션에 검색 API가 추가되지 않았습니다. 개발자센터(openapi.naver.com)의 옛 키는 신규 발급분과 호환되지 않습니다.",
      );
    } else if (naver.status === 429) {
      hints.push("네이버 API 일일 호출 한도(25,000회)를 초과했습니다.");
    } else {
      hints.push(
        `네이버 호출이 실패했습니다(${naver.endpoint}): ${naver.message ?? "원인 불명"}`,
      );
    }
  }
  if (videos.length === 0) {
    hints.push("유튜브 RSS를 읽지 못했습니다. 채널 ID를 확인하세요.");
  }

  return NextResponse.json({
    env: {
      naverClientId: process.env.NAVER_CLIENT_ID ? "설정됨" : "없음",
      naverClientSecret: process.env.NAVER_CLIENT_SECRET ? "설정됨" : "없음",
      liveMode: process.env.NEXT_PUBLIC_LIVE_MODE || "(자동: 프로덕션=poll)",
      nodeEnv: process.env.NODE_ENV,
      region: process.env.VERCEL_REGION ?? "(로컬)",
    },
    naver,
    youtube: {
      ok: videos.length > 0,
      channelId: PRIMARY_ARTIST.youtube.channelId,
      videos: videos.length,
      latest: videos[0]?.title ?? null,
    },
    feed: {
      source: feed.source,
      news: feed.items.filter((i) => i.kind === "news").length,
      videos: feed.items.filter((i) => i.kind === "video").length,
    },
    hints,
    checkedAt: new Date().toISOString(),
  });
}
