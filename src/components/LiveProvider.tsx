"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DataSource, NewsItem, TrendingCeleb } from "@/lib/types";

export type LiveStatus = "connecting" | "live" | "polling" | "offline";

interface LivePayloadLike {
  items: NewsItem[];
  trending: TrendingCeleb[];
  newIds: string[];
  updatedAt: string;
  source: DataSource;
  type?: string;
}

interface LiveValue {
  items: NewsItem[];
  trending: TrendingCeleb[];
  /** 방금 도착한 기사 id (4초 후 자동으로 비워짐) */
  newIds: string[];
  status: LiveStatus;
  source: DataSource;
  updatedAt: string;
  /** 수동 새로고침 (폴백 모드나 사용자 요청 시) */
  refresh: () => Promise<void>;
}

const LiveContext = createContext<LiveValue | null>(null);

export function useLive(): LiveValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive는 LiveProvider 안에서만 사용할 수 있습니다.");
  return ctx;
}

interface Props {
  children: React.ReactNode;
  initialItems: NewsItem[];
  initialTrending: TrendingCeleb[];
  initialSource: DataSource;
  initialUpdatedAt: string;
  /** 인물 페이지에서 해당 인물 기사만 걸러내기 위한 필터 */
  celebId?: string;
}

const MAX_ITEMS = 60;
const HIGHLIGHT_MS = 4000;
const FALLBACK_POLL_MS = 60_000;
/** 이 횟수만큼 연속 실패하면 SSE를 포기하고 폴링으로 내려간다 */
const MAX_SSE_RETRY = 3;

export default function LiveProvider({
  children,
  initialItems,
  initialTrending,
  initialSource,
  initialUpdatedAt,
  celebId,
}: Props) {
  const [items, setItems] = useState(initialItems);
  const [trending, setTrending] = useState(initialTrending);
  const [newIds, setNewIds] = useState<string[]>([]);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [mode, setMode] = useState<"sse" | "poll">("sse");
  const [source, setSource] = useState(initialSource);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);

  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 지금까지 본 기사 id — "새로 온 기사" 판별용 (렌더와 무관하므로 ref) */
  const seenIds = useRef(new Set(initialItems.map((item) => item.id)));

  /** 인물 페이지에서는 스트림의 전체 피드 중 해당 인물 기사만 골라 병합한다 */
  const merge = useCallback(
    (incoming: NewsItem[]) => {
      const filtered = celebId
        ? incoming.filter((item) => item.celebIds.includes(celebId))
        : incoming;

      setItems((prev) => {
        if (!celebId) return filtered.slice(0, MAX_ITEMS);

        const byId = new Map(prev.map((item) => [item.id, item]));
        for (const item of filtered) byId.set(item.id, item);
        return [...byId.values()]
          .sort(
            (a, b) =>
              new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
          )
          .slice(0, MAX_ITEMS);
      });

      return filtered;
    },
    [celebId],
  );

  const apply = useCallback(
    (payload: LivePayloadLike) => {
      const visible = merge(payload.items);
      setTrending(payload.trending);
      setUpdatedAt(payload.updatedAt);
      setSource(payload.source);

      const visibleIds = new Set(visible.map((item) => item.id));
      const fresh =
        payload.type === "snapshot"
          ? []
          : payload.newIds.filter((id) => visibleIds.has(id));

      for (const item of payload.items) seenIds.current.add(item.id);

      if (fresh.length > 0) {
        setNewIds(fresh);
        if (highlightTimer.current) clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setNewIds([]), HIGHLIGHT_MS);
      }
    },
    [merge],
  );

  /** 수동 새로고침 / 폴링 폴백에서 쓰는 REST 경로 */
  const refresh = useCallback(async () => {
    try {
      const [newsRes, trendingRes] = await Promise.all([
        fetch(celebId ? `/api/news?celeb=${celebId}&limit=40` : "/api/news?limit=40", {
          cache: "no-store",
        }),
        fetch("/api/trending?limit=10", { cache: "no-store" }),
      ]);
      if (!newsRes.ok || !trendingRes.ok) throw new Error("fetch 실패");

      const news = await newsRes.json();
      const trend = await trendingRes.json();

      apply({
        items: news.items,
        trending: trend.items,
        newIds: (news.items as NewsItem[])
          .filter((item) => !seenIds.current.has(item.id))
          .map((item) => item.id),
        updatedAt: news.updatedAt,
        source: news.source,
      });
      setStatus("polling");
    } catch {
      setStatus("offline");
    }
  }, [apply, celebId]);

  /** SSE 연결 — 서버가 새 기사를 감지하는 즉시 push 받는다 */
  useEffect(() => {
    if (mode !== "sse") return;

    if (!("EventSource" in window)) {
      const fallback = setTimeout(() => setMode("poll"), 0);
      return () => clearTimeout(fallback);
    }

    let retries = 0;
    const es = new EventSource("/api/stream");

    const onPayload = (event: Event) => {
      retries = 0;
      setStatus("live");
      try {
        apply(JSON.parse((event as MessageEvent).data) as LivePayloadLike);
      } catch (error) {
        console.error("[live] 페이로드 파싱 실패", error);
      }
    };

    es.addEventListener("snapshot", onPayload);
    es.addEventListener("update", onPayload);
    es.onopen = () => {
      retries = 0;
      setStatus("live");
    };
    es.onerror = () => {
      retries += 1;
      // EventSource는 스스로 재연결한다. 계속 실패할 때만 폴링으로 내려간다.
      if (retries >= MAX_SSE_RETRY) {
        es.close();
        setStatus("polling");
        setMode("poll");
      } else {
        setStatus("connecting");
      }
    };

    return () => es.close();
  }, [mode, apply]);

  /** 폴백 폴링 — SSE가 막힌 환경(일부 프록시/구형 브라우저)에서만 동작 */
  useEffect(() => {
    if (mode !== "poll") return;

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, FALLBACK_POLL_MS);

    return () => clearInterval(timer);
  }, [mode, refresh]);

  useEffect(() => {
    return () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    };
  }, []);

  const value = useMemo<LiveValue>(
    () => ({ items, trending, newIds, status, source, updatedAt, refresh }),
    [items, trending, newIds, status, source, updatedAt, refresh],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
