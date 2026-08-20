import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import LiveProvider from "@/components/LiveProvider";
import NewsFeed from "@/components/NewsFeed";
// 착용 아이템 섹션은 아직 목업 데이터라 일단 비활성화.
// 실데이터를 어떤 방식으로 가져올지(수동 큐레이션 / 제휴 API 등) 정해지면
// 아래 import + StyleItemCard 관련 블록을 되살린다.
// import StyleItemCard from "@/components/StyleItemCard";
import { MEMBER_BY_ID, PRIMARY_ARTIST } from "@/lib/artists";
import { computeMemberBuzz, getFeed, getMemberFeed } from "@/lib/feed";
// import { getStyleItems } from "@/lib/styleItems";

export const revalidate = 60;

/** 멤버 페이지는 정적 경로로 미리 생성 */
export function generateStaticParams() {
  return PRIMARY_ARTIST.members.map((member) => ({ id: member.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = MEMBER_BY_ID.get(id);
  return {
    title: member ? `${member.name} · ${PRIMARY_ARTIST.name} | K-BUZZ` : "K-BUZZ",
    description: member ? `${PRIMARY_ARTIST.name} ${member.name}의 최신 소식` : undefined,
  };
}

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = MEMBER_BY_ID.get(id);
  if (!member) notFound();

  const [memberFeed, fullFeed] = await Promise.all([
    getMemberFeed(id),
    getFeed(),
    // getStyleItems(id), // 착용 아이템 비활성화 중 — 되살릴 때 Promise.all에 다시 추가
  ]);
  const buzz = computeMemberBuzz(fullFeed.items);
  const rank = buzz.find((b) => b.memberId === id);

  return (
    <LiveProvider
      initialItems={memberFeed.items}
      initialBuzz={buzz}
      initialSource={memberFeed.source}
      initialUpdatedAt={memberFeed.updatedAt}
      memberId={member.id}
    >
      <div className="min-h-dvh">
        <Header source={memberFeed.source} />

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Link
            href="/"
            className="text-xs font-semibold text-white/40 transition-colors hover:text-white"
          >
            ← {PRIMARY_ARTIST.name} 전체 소식
          </Link>

          <div className="mt-4 mb-8 flex items-center gap-4">
            <div className="grid size-20 shrink-0 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-hot-500/25 to-buzz-500/25 text-2xl font-black text-white/80">
              {member.name}
            </div>

            <div>
              <p className="text-xs font-semibold tracking-widest text-buzz-400">
                {PRIMARY_ARTIST.name} · {PRIMARY_ARTIST.nameEn}
                {member.role && ` · ${member.role}`}
              </p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">{member.name}</h1>
              <p className="mt-1 text-sm text-white/45">
                최근 소식 {memberFeed.items.length}건
                {rank && ` · 멤버 언급량 ${rank.rank}위`}
              </p>
            </div>
          </div>

          <div className="grid gap-8">
            <NewsFeed showFilters={false} />

            {/*
              착용 아이템 섹션 — 목업 데이터라 실데이터 확보 전까지 비활성화.
              되살릴 때: 위 import 주석 해제 + Promise.all에 getStyleItems(id) 추가 +
              styleItems 변수 복원 + 아래 aside를 grid에 다시 넣고
              grid-cols를 `lg:grid-cols-[1fr_320px]`로 되돌린다.

              <aside className="lg:sticky lg:top-24 lg:self-start">
                <div className="rounded-2xl border border-white/8 bg-ink-900/70 p-4">
                  <div className="mb-1 flex items-center gap-2">
                    <h2 className="text-sm font-bold tracking-wide">착용 아이템</h2>
                    <span className="rounded-full border border-mint-400/40 bg-mint-400/10 px-2 py-0.5 text-[10px] font-bold text-mint-400">
                      BETA
                    </span>
                  </div>
                  <p className="mb-3 text-[11px] leading-relaxed text-white/35">
                    기사·화보·영상 속 착장을 아이템 단위로 정리합니다. 현재는 샘플
                    데이터이며, 상품 DB 연동 후 실제 브랜드·가격·구매 링크가 들어갑니다.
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
            */}
          </div>
        </main>
      </div>
    </LiveProvider>
  );
}
