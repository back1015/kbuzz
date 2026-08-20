"use client";

import Link from "next/link";
import TimeAgo from "./TimeAgo";
import { useLive } from "./LiveProvider";

function RankDelta({ delta }: { delta: number | null }) {
  if (delta === null) {
    return <span className="text-[10px] font-bold text-mint-400">NEW</span>;
  }
  if (delta === 0) {
    return <span className="text-[10px] text-white/25">–</span>;
  }
  const up = delta > 0;
  return (
    <span className={`text-[10px] font-bold ${up ? "text-hot-400" : "text-sky-400"}`}>
      {up ? "▲" : "▼"}
      {Math.abs(delta)}
    </span>
  );
}

export default function TrendingRail() {
  const { trending } = useLive();

  return (
    <aside className="lg:sticky lg:top-24">
      <div className="rounded-2xl border border-white/8 bg-ink-900/70 p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-hot-500 animate-pulse-dot" />
          <h2 className="text-sm font-bold tracking-wide">실시간 핫 연예인</h2>
        </div>

        <ol className="flex flex-col">
          {trending.map((entry) => (
            <li key={entry.celeb.id}>
              <Link
                href={`/celeb/${entry.celeb.id}`}
                className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/5"
              >
                <span
                  className={`w-5 shrink-0 text-center font-mono text-sm font-black ${
                    entry.rank <= 3 ? "text-hot-500" : "text-white/30"
                  }`}
                >
                  {entry.rank}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-white/90 group-hover:text-white">
                      {entry.celeb.name}
                    </span>
                    <RankDelta delta={entry.rankDelta} />
                  </span>
                  <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-white/8">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-hot-500 to-buzz-500"
                      style={{ width: `${Math.max(entry.score, 6)}%` }}
                    />
                  </span>
                </span>

                <span className="shrink-0 text-right text-[11px] text-white/35">
                  {entry.mentions}건
                  {entry.latestAt && (
                    <>
                      <br />
                      <TimeAgo iso={entry.latestAt} />
                    </>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ol>

        {trending.length === 0 && (
          <p className="py-8 text-center text-xs text-white/35">집계 중이에요.</p>
        )}
      </div>

      <p className="mt-3 px-1 text-[11px] leading-relaxed text-white/30">
        최근 기사 언급량에 시간 가중치(반감기 6시간)를 적용합니다. 순위 등락은 5분
        간격 스냅샷과 비교한 값입니다.
      </p>
    </aside>
  );
}
