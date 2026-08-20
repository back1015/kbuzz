import Link from "next/link";
import type { NewsItem } from "@/lib/types";

/** 상단 속보 흐름 티커. 같은 목록을 두 번 이어 붙여 무한 루프처럼 보이게 한다. */
export default function BreakingTicker({ items }: { items: NewsItem[] }) {
  if (items.length === 0) return null;
  const loop = [...items, ...items];

  return (
    <div className="flex items-center gap-3 border-b border-white/10 bg-ink-900/60 py-2.5">
      <span className="ml-4 shrink-0 rounded-md bg-hot-500 px-2 py-1 text-[11px] font-black tracking-wider sm:ml-6">
        속보
      </span>
      <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_92%,transparent)]">
        <div className="flex w-max animate-ticker gap-10 whitespace-nowrap hover:[animation-play-state:paused]">
          {loop.map((item, i) => (
            <Link
              key={`${item.id}-${i}`}
              href={item.link}
              target="_blank"
              rel="noreferrer noopener"
              className="text-sm text-white/70 transition-colors hover:text-white"
            >
              <span className="mr-2 text-hot-400">●</span>
              {item.title}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
