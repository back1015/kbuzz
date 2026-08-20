import BreakingTicker from "@/components/BreakingTicker";
import Header from "@/components/Header";
import InstagramFeed from "@/components/InstagramFeed";
import LiveProvider from "@/components/LiveProvider";
import MemberRail from "@/components/MemberRail";
import NewsFeed from "@/components/NewsFeed";
import { PRIMARY_ARTIST } from "@/lib/artists";
import { computeMemberBuzz, getFeed } from "@/lib/feed";
import { formatDate } from "@/lib/time";

/** 60초마다 서버 캐시를 갱신 (클라이언트는 SSE로 즉시 갱신) */
export const revalidate = 60;

function daysSince(dateStr: string): number {
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
}

export default async function HomePage() {
  const feed = await getFeed();
  const buzz = computeMemberBuzz(feed.items);

  const artist = PRIMARY_ARTIST;
  const breaking = feed.items.filter((n) => n.isBreaking).slice(0, 8);
  const ticker = breaking.length > 0 ? breaking : feed.items.slice(0, 8);
  const videoCount = feed.items.filter((i) => i.kind === "video").length;

  return (
    <LiveProvider
      initialItems={feed.items}
      initialBuzz={buzz}
      initialSource={feed.source}
      initialUpdatedAt={feed.updatedAt}
    >
      <div className="min-h-dvh">
        <Header source={feed.source} />
        <BreakingTicker items={ticker} />

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <section className="mb-8">
            <p className="text-xs font-semibold tracking-widest text-hot-400">
              {formatDate(feed.updatedAt)} 기준 · 데뷔 {daysSince(artist.debutDate)}일째
            </p>

            <h1 className="mt-2 flex flex-wrap items-baseline gap-x-3 text-3xl font-black leading-tight sm:text-4xl">
              {artist.name}
              <span className="bg-gradient-to-r from-hot-500 to-buzz-400 bg-clip-text text-xl font-black text-transparent sm:text-2xl">
                {artist.nameEn}
              </span>
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/55">
              {artist.description}
            </p>

            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/45">
              <span className="flex gap-1.5">
                <dt className="text-white/30">소속사</dt>
                <dd className="font-semibold text-white/70">{artist.agency}</dd>
              </span>
              <span className="flex gap-1.5">
                <dt className="text-white/30">데뷔</dt>
                <dd className="font-semibold text-white/70">{artist.debutDate}</dd>
              </span>
              <span className="flex gap-1.5">
                <dt className="text-white/30">팬덤</dt>
                <dd className="font-semibold text-white/70">{artist.fandom}</dd>
              </span>
              <span className="flex gap-1.5">
                <dt className="text-white/30">멤버</dt>
                <dd className="font-semibold text-white/70">
                  {artist.members.map((m) => m.name).join(" · ")}
                </dd>
              </span>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              {artist.official.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-full border border-white/12 px-3 py-1.5 text-xs font-semibold text-white/60 transition-colors hover:border-white/30 hover:text-white"
                >
                  {link.label} ↗
                </a>
              ))}
            </div>

            <p className="mt-5 text-sm text-white/40">
              속보 {breaking.length}건 · 영상 {videoCount}건 · 전체 {feed.items.length}건
            </p>
          </section>

          <InstagramFeed handle={artist.instagram.handle} posts={artist.instagram.posts} />

          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <NewsFeed />
            <MemberRail />
          </div>
        </main>

        <footer className="mx-auto max-w-6xl gap-1 px-4 pb-12 pt-4 text-xs leading-relaxed text-white/25 sm:px-6">
          <p>K-BUZZ · 코르티스 소식을 모아 보는 개인 토이 프로젝트</p>
          <p className="mt-1">
            뉴스 검색 결과 제공: 네이버 · 영상 출처: {artist.name} 공식 유튜브 채널
          </p>
          <p className="mt-1">
            기사와 영상의 저작권은 각 언론사·채널에 있으며, 제목과 요약만 표시하고
            원문으로 연결합니다.
          </p>
        </footer>
      </div>
    </LiveProvider>
  );
}
