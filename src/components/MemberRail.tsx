"use client";

import Link from "next/link";
import TimeAgo from "./TimeAgo";
import { useLive } from "./LiveProvider";
import { PRIMARY_ARTIST } from "@/lib/artists";

function RankDelta({ delta }: { delta: number | null }) {
  if (delta === null) return <span className="text-[10px] font-bold text-mint-400">NEW</span>;
  if (delta === 0) return <span className="text-[10px] text-white/25">–</span>;
  const up = delta > 0;
  return (
    <span className={`text-[10px] font-bold ${up ? "text-hot-400" : "text-sky-400"}`}>
      {up ? "▲" : "▼"}
      {Math.abs(delta)}
    </span>
  );
}

/** 멤버별 언급량 랭킹 + 아티스트 활동 기록 */
export default function MemberRail() {
  const { buzz } = useLive();

  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
      <div className="rounded-2xl border border-white/8 bg-ink-900/70 p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-hot-500 animate-pulse-dot" />
          <h2 className="text-sm font-bold tracking-wide">멤버별 언급량</h2>
        </div>

        <ol className="flex flex-col">
          {buzz.map((entry) => (
            <li key={entry.memberId}>
              <Link
                href={`/member/${entry.memberId}`}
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
                      {entry.name}
                    </span>
                    <RankDelta delta={entry.rankDelta} />
                  </span>
                  <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-white/8">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-hot-500 to-buzz-500"
                      style={{ width: `${Math.max(entry.score, 3)}%` }}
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

        <p className="mt-2 px-1 text-[11px] leading-relaxed text-white/30">
          최근 소식에서 멤버 이름이 언급된 횟수에 시간 가중치(반감기 12시간)를 적용합니다.
        </p>
      </div>

      <div className="rounded-2xl border border-white/8 bg-ink-900/70 p-4">
        <h2 className="mb-3 text-sm font-bold tracking-wide">활동 기록</h2>
        <ol className="flex flex-col gap-3">
          {[...PRIMARY_ARTIST.highlights].reverse().map((h) => (
            <li key={h.date} className="flex gap-3">
              <span className="mt-1 w-16 shrink-0 font-mono text-[11px] text-white/30">
                {h.date.slice(2).replace(/-/g, ".")}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white/85">{h.title}</span>
                {h.detail && (
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-white/40">
                    {h.detail}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
