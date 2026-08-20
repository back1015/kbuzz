"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import NewsCard from "./NewsCard";
import { useLive } from "./LiveProvider";
import type { IssueTag } from "@/lib/types";

const FILTERS: Array<{ label: string; tag: IssueTag | "전체" }> = [
  { label: "전체", tag: "전체" },
  { label: "컴백", tag: "컴백" },
  { label: "드라마", tag: "드라마" },
  { label: "열애 · 결혼", tag: "열애" },
  { label: "논란", tag: "논란" },
  { label: "화보", tag: "화보" },
  { label: "공항패션", tag: "공항패션" },
];

export default function NewsFeed({ showFilters = true }: { showFilters?: boolean }) {
  const { items, newIds, status, refresh } = useLive();
  const [filter, setFilter] = useState<IssueTag | "전체">("전체");
  const [query, setQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);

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
      const tagOk =
        filter === "전체" ||
        item.tags.includes(filter) ||
        (filter === "열애" && item.tags.includes("결혼"));
      const queryOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return tagOk && queryOk;
    });
  }, [items, filter, query]);

  async function handleRefresh() {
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
            ? "새 기사가 올라오는 즉시 자동 반영됩니다"
            : status === "polling"
              ? "실시간 연결 끊김 · 60초마다 확인 중"
              : status === "offline"
                ? "서버에 연결할 수 없습니다"
                : "연결 중…"}
        </span>

        {status !== "live" && (
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="rounded-full border border-white/12 px-3 py-1 text-xs text-white/55 transition-colors hover:border-white/25 hover:text-white"
          >
            {isRefreshing ? "새로고침 중…" : "새로고침"}
          </button>
        )}

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="키워드 검색 (예: 컴백, 아이유)"
          className="ml-auto w-full rounded-full border border-white/12 bg-ink-900/70 px-4 py-2 text-sm outline-none transition-colors placeholder:text-white/30 focus:border-buzz-400/60 sm:w-64"
        />
      </div>

      {showFilters && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.tag}
              type="button"
              onClick={() => setFilter(f.tag)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === f.tag
                  ? "border-transparent bg-gradient-to-r from-hot-500 to-buzz-500 text-white"
                  : "border-white/12 text-white/55 hover:border-white/25 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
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
