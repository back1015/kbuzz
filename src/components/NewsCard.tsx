import Link from "next/link";
import NewsThumb from "./NewsThumb";
import TimeAgo from "./TimeAgo";
import { MEMBER_BY_ID } from "@/lib/artists";
import type { FeedItem } from "@/lib/types";

const TAG_STYLE: Record<string, string> = {
  컴백: "border-buzz-400/40 bg-buzz-500/15 text-buzz-400",
  신곡: "border-buzz-400/40 bg-buzz-500/15 text-buzz-400",
  차트: "border-mint-400/40 bg-mint-400/10 text-mint-400",
  수상: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  논란: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  패션: "border-hot-400/40 bg-hot-500/15 text-hot-400",
};

export default function NewsCard({
  item,
  rank,
  isNew = false,
}: {
  item: FeedItem;
  rank?: number;
  isNew?: boolean;
}) {
  // 정규화를 거치지만, 카드 한 장 때문에 페이지가 죽지 않도록 여기서도 방어한다
  const members = (item.memberIds ?? []).map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
  const tags = item.tags ?? [];
  const isVideo = item.kind === "video";

  return (
    <article
      className={`group animate-rise rounded-2xl border bg-ink-900/70 p-4 transition-all hover:border-white/20 hover:bg-ink-800/80 sm:p-5 ${
        isNew
          ? "border-hot-500/70 shadow-[0_0_0_1px_rgba(255,45,117,0.35),0_8px_30px_-12px_rgba(255,45,117,0.5)]"
          : "border-white/8"
      }`}
    >
      {isNew && (
        <span className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-hot-400">
          <span className="size-1.5 rounded-full bg-hot-500 animate-pulse-dot" />
          방금 도착
        </span>
      )}

      <div className="flex gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/45">
            {typeof rank === "number" && (
              <span className="font-mono text-sm font-bold text-white/25">
                {String(rank).padStart(2, "0")}
              </span>
            )}
            {item.isBreaking && !isVideo && (
              <span className="rounded bg-hot-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                속보
              </span>
            )}
            {isVideo && (
              <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                영상
              </span>
            )}
            <span className="font-medium text-white/60">{item.source}</span>
            <span className="text-white/20">·</span>
            <TimeAgo iso={item.publishedAt} />
          </div>

          <h2 className="text-[15px] font-bold leading-snug text-white/95 sm:text-base">
            <Link
              href={item.link}
              target="_blank"
              rel="noreferrer noopener"
              className="decoration-hot-400/60 underline-offset-4 group-hover:underline"
            >
              {item.title}
            </Link>
          </h2>

          {item.summary && (
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/50">
              {item.summary}
            </p>
          )}

          {(members.length > 0 || tags.length > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {members.map((member) => (
                <Link
                  key={member!.id}
                  href={`/member/${member!.id}`}
                  className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-hot-400/50 hover:text-hot-400"
                >
                  #{member!.name}
                </Link>
              ))}
              {tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    TAG_STYLE[tag] ?? "border-white/10 bg-white/5 text-white/45"
                  }`}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <Link
          href={item.link}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`${item.title} 열기`}
          className="relative shrink-0 self-start"
        >
          <NewsThumb
            src={item.thumbnail}
            link={item.link}
            source={item.source}
            title={item.title}
            skipLazyFetch={isVideo}
          />
          {isVideo && (
            <span className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="grid size-8 place-items-center rounded-full bg-black/60 backdrop-blur-sm">
                <span className="ml-0.5 border-y-[6px] border-l-[10px] border-y-transparent border-l-white" />
              </span>
            </span>
          )}
        </Link>
      </div>
    </article>
  );
}
