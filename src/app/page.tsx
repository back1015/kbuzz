import BreakingTicker from "@/components/BreakingTicker";
import Header from "@/components/Header";
import LiveProvider from "@/components/LiveProvider";
import NewsFeed from "@/components/NewsFeed";
import TrendingRail from "@/components/TrendingRail";
import { getFeed, getTrending } from "@/lib/feed";
import { formatDate } from "@/lib/time";

/** 60초마다 서버 캐시를 갱신 (클라이언트는 폴링으로 추가 갱신) */
export const revalidate = 60;

export default async function HomePage() {
  const [feed, trending] = await Promise.all([getFeed(), getTrending(10)]);
  const breaking = feed.items.filter((n) => n.isBreaking).slice(0, 8);
  const ticker = breaking.length > 0 ? breaking : feed.items.slice(0, 8);

  return (
    <LiveProvider
      initialItems={feed.items}
      initialTrending={trending.items}
      initialSource={feed.source}
      initialUpdatedAt={feed.updatedAt}
    >
      <div className="min-h-dvh">
        <Header source={feed.source} />
        <BreakingTicker items={ticker} />

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-widest text-hot-400">
              {formatDate(feed.updatedAt)} 기준
            </p>
            <h1 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">
              지금 가장 시끄러운
              <span className="bg-gradient-to-r from-hot-500 to-buzz-400 bg-clip-text text-transparent">
                {" "}
                연예 소식
              </span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/45">
              속보 {breaking.length}건 · 전체 {feed.items.length}건을 실시간으로
              모았습니다. 인물 태그를 누르면 그 사람의 소식만 모아볼 수 있어요.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <NewsFeed />
            <TrendingRail />
          </div>
        </main>

        <footer className="mx-auto max-w-6xl px-4 pb-12 pt-4 text-xs text-white/25 sm:px-6">
          K-BUZZ · 토이 프로젝트 · 뉴스 원문의 저작권은 각 언론사에 있습니다.
        </footer>
      </div>
    </LiveProvider>
  );
}
