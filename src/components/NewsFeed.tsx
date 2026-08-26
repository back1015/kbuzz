"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import NewsCard from "./NewsCard";
import { useLive } from "./LiveProvider";
import { PRIMARY_ARTIST } from "@/lib/artists";
import type { IssueTag } from "@/lib/types";

type KindFilter = "전체" | "news" | "video";

const KIND_FILTERS: Array<{ label: string; value: KindFilter }> = [
  { label: "전체", value: "전체" },
  { label: "뉴스", value: "news" },
  { label: "영상", value: "video" },
];

const TAG_FILTERS: IssueTag[] = ["컴백", "신곡", "차트", "수상", "공연", "광고", "패션"];

export default function NewsFeed({ showFilters = true }: { showFilters?: boolean }) {
  const { items, newIds, status, configuredMode, refresh } = useLive();
  const [kind, setKind] = useState<KindFilter>("전체");
  const [tag, setTag] = useState<IssueTag | null>(null);
  const [member, setMember] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  /** 마지막으로 수동 새로고침을 "실행한" 시각 — 연타 방지용 */
  const lastManualRefreshAt = useRef(0);

  const newIdSet = useMemo(() => new Set(newIds), [newIds]);

  /**
   * 새 기사는 클릭 없이 바로 위에 꽂힌다.
   * 다만 사용자가 아래를 읽는 중이라면 문서가 늘어난 만큼 스크롤을 보정해
   * 보고 있던 카드가 밀려 내려가지 않게 한다.
   */
  const lastHeight = useRef(0);
  const hasNew = newIds.length > 0;

  useLayoutEffect(() => {
    const height = document.documentElement.scrollHeight;
    const delta = height - lastHeight.current;
    if (lastHeight.current > 0 && hasNew && delta > 0 && window.scrollY > 120) {
      window.scrollTo({ top: window.scrollY + delta });
    }
    lastHeight.current = height;
  }, [items, hasNew]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const kindOk = kind === "전체" || item.kind === kind;
      const tagOk = !tag || (item.tags ?? []).includes(tag);
      const memberOk = !member || (item.memberIds ?? []).includes(member);
      const queryOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return kindOk && tagOk && memberOk && queryOk;
    });
  }, [items, kind, tag, member, query]);

  /**
   * 버튼은 요청이 떠 있는 동안 disabled로 막지만, 응답이 아주 빠르면(캐시 히트 등)
   * disabled가 풀리자마자 또 눌러서 사실상 연타가 가능하다. 최소 간격을 하나 더
   * 둬서, 매 클릭이 그대로 서버 요청(Vercel 함수 호출)으로 이어지는 걸 막는다.
   * (네이버 쪽 실제 검색 호출은 서버가 60초 캐싱하므로 API 쿼터에는 영향 없지만,
   * 함수 호출 자체는 매번 발생하므로 무의미한 연타는 줄이는 게 낫다.)
   */
  const REFRESH_COOLDOWN_MS = 3_000;

  async function handleRefresh() {
    if (isRefreshing) return;
    if (Date.now() - lastManualRefreshAt.current < REFRESH_COOLDOWN_MS) return;
    lastManualRefreshAt.current = Date.now();

    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  }

  return (
    <section className="min-w-0">
      {/* 새 기사 도착 알림 — 누를 필요는 없고, 무슨 일이 있었는지만 알려준다 */}
      {hasNew && (
        <div className="pointer-events-none fixed inset-x-0 top-32 z-50 flex justify-center px-4">
          <span className="animate-rise rounded-full border border-hot-500/40 bg-ink-900/95 px-4 py-2 text-sm font-bold text-hot-400 shadow-xl backdrop-blur">
            새 소식 {newIds.length}건 도착
          </span>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-bold tracking-wide text-white/70">실시간 피드</h2>

        <span className="text-[11px] text-white/35">
          {status === "live"
            ? "새 소식이 올라오는 즉시 자동 반영됩니다"
            : status === "polling"
              ? configuredMode === "poll"
                ? `60초마다 새 소식을 확인합니다`
                : `실시간 연결 끊김 · 60초마다 확인 중`
              : status === "offline"
                ? "서버에 연결할 수 없습니다"
                : "연결 중…"}
        </span>

        {status !== "live" && (
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="cursor-pointer rounded-full border border-white/12 px-3 py-1 text-xs text-white/55 transition-colors hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-white/12 disabled:hover:text-white/55"
          >
            {isRefreshing ? "새로고침 중…" : "새로고침"}
          </button>
        )}

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="키워드 검색 (예: 컴백, 팝업)"
          className="ml-auto w-full rounded-full border border-white/12 bg-ink-900/70 px-4 py-2 text-sm outline-none transition-colors placeholder:text-white/30 focus:border-buzz-400/60 sm:w-64"
        />
      </div>

      {showFilters && (
        <div className="mb-4 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {KIND_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setKind(f.value)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  kind === f.value
                    ? "border-transparent bg-gradient-to-r from-hot-500 to-buzz-500 text-white"
                    : "border-white/12 text-white/55 hover:border-white/25 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-white/10" />

            {PRIMARY_ARTIST.members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMember(member === m.id ? null : m.id)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  member === m.id
                    ? "border-transparent bg-white/90 text-ink-900"
                    : "border-white/12 text-white/55 hover:border-white/25 hover:text-white"
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TAG_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTag(tag === t ? null : t)}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  tag === t
                    ? "bg-buzz-500/25 text-buzz-400"
                    : "text-white/35 hover:text-white/70"
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {filtered.map((item, index) => (
          <NewsCard
            key={item.id}
            item={item}
            rank={index + 1}
            isNew={newIdSet.has(item.id)}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="rounded-2xl border border-dashed border-white/12 py-16 text-center text-sm text-white/40">
          조건에 맞는 소식이 아직 없어요.
        </p>
      )}
    </section>
  );
}
