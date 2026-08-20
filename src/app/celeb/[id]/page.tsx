import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import LiveProvider from "@/components/LiveProvider";
import NewsFeed from "@/components/NewsFeed";
import StyleItemCard from "@/components/StyleItemCard";
import { CELEBS, CELEB_BY_ID } from "@/lib/celebs";
import { getCelebNews, getCelebPhoto, getTrending } from "@/lib/feed";
import { getStyleItems } from "@/lib/styleItems";

export const revalidate = 60;

const CATEGORY_LABEL = {
  idol: "아이돌",
  actor: "배우",
  singer: "가수",
  entertainer: "방송인",
} as const;

/** 워치리스트 인물은 정적 경로로 미리 생성 */
export function generateStaticParams() {
  return CELEBS.map((celeb) => ({ id: celeb.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const celeb = CELEB_BY_ID.get(id);
  return {
    title: celeb ? `${celeb.name} 소식 · K-BUZZ` : "K-BUZZ",
    description: celeb
      ? `${celeb.name}의 최신 뉴스와 착용 아이템 정보`
      : undefined,
  };
}

export default async function CelebPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const celeb = CELEB_BY_ID.get(id);
  if (!celeb) notFound();

  const [news, photo, styleItems, trending] = await Promise.all([
    getCelebNews(id),
    getCelebPhoto(celeb.name),
    getStyleItems(id),
    getTrending(10),
  ]);

  return (
    <LiveProvider
      initialItems={news.items}
      initialTrending={trending.items}
      initialSource={news.source}
      initialUpdatedAt={news.updatedAt}
      celebId={celeb.id}
    >
      <div className="min-h-dvh">
        <Header source={news.source} />

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Link
            href="/"
            className="text-xs font-semibold text-white/40 transition-colors hover:text-white"
          >
            ← 전체 속보
          </Link>

          <div className="mt-4 mb-8 flex items-center gap-4">
            <div className="size-20 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-hot-500/25 to-buzz-500/25">
              {photo ? (
                // 외부 이미지 도메인이 매번 달라져 next/image 대신 img를 쓴다
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo}
                  alt={celeb.name}
                  className="size-full object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-2xl font-black text-white/60">
                  {celeb.name.slice(0, 2)}
                </span>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold tracking-widest text-buzz-400">
                {CATEGORY_LABEL[celeb.category]}
                {celeb.group && ` · ${celeb.group}`}
              </p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                {celeb.name}
              </h1>
              <p className="mt-1 text-sm text-white/45">
                최근 소식 {news.items.length}건 · 등록된 착용 아이템{" "}
                {styleItems.length}개
              </p>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <NewsFeed showFilters={false} />

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="rounded-2xl border border-white/8 bg-ink-900/70 p-4">
                <div className="mb-1 flex items-center gap-2">
                  <h2 className="text-sm font-bold tracking-wide">
                    착용 아이템
                  </h2>
                  <span className="rounded-full border border-mint-400/40 bg-mint-400/10 px-2 py-0.5 text-[10px] font-bold text-mint-400">
                    BETA
                  </span>
                </div>
                <p className="mb-3 text-[11px] leading-relaxed text-white/35">
                  기사·화보 속 착장을 아이템 단위로 정리합니다. 현재는 샘플
                  데이터이며, 상품 DB 연동 후 실제 브랜드·가격·구매 링크가
                  들어갑니다.
                </p>

                <div className="flex flex-col gap-2.5">
                  {styleItems.map((item) => (
                    <StyleItemCard key={item.id} item={item} />
                  ))}
                </div>

                {styleItems.length === 0 && (
                  <p className="rounded-xl border border-dashed border-white/12 py-10 text-center text-xs text-white/35">
                    아직 등록된 아이템이 없어요.
                  </p>
                )}
              </div>
            </aside>
          </div>
        </main>
      </div>
    </LiveProvider>
  );
}
