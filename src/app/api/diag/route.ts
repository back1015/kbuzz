import { NextResponse } from "next/server";
import { PRIMARY_ARTIST } from "@/lib/artists";
import { getFeed } from "@/lib/feed";
import { hasNaverKeys, probeNaver } from "@/lib/naver";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { fetchChannelVideos } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * probeNaver()는 진단 목적상 일부러 cache: "no-store"로 네이버를 직접 찌른다.
 * 이 라우트 자체에 캐시가 없으면 이 엔드포인트를 반복 호출하는 것만으로
 * 네이버 API 일일 한도(25,000회)를 외부에서 소진시킬 수 있다.
 * 진단용이라 실시간성이 중요하지 않으므로 짧게 결과를 재사용한다.
 */
const DIAG_CACHE_MS = 30_000;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;

let cached: { body: Record<string, unknown>; at: number } | null = null;

export async function GET(request: Request) {
  const { ok } = rateLimit(`diag:${clientKey(request)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!ok) {
    return NextResponse.json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도하세요." }, { status: 429 });
  }

  if (cached && Date.now() - cached.at < DIAG_CACHE_MS) {
    return NextResponse.json(cached.body);
  }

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

  const body = {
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
  };

  cached = { body, at: Date.now() };
  return NextResponse.json(body);
}
