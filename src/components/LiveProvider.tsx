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
import { sanitizeFeedItems } from "@/lib/normalize";
import type { DataSource, FeedItem, MemberBuzz } from "@/lib/types";

export type LiveStatus = "connecting" | "live" | "polling" | "offline";

interface LivePayloadLike {
  items: FeedItem[];
  buzz: MemberBuzz[];
  newIds: string[];
  updatedAt: string;
  source: DataSource;
  type?: string;
}

interface LiveValue {
  items: FeedItem[];
  buzz: MemberBuzz[];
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
  initialItems: FeedItem[];
  initialBuzz: MemberBuzz[];
  initialSource: DataSource;
  initialUpdatedAt: string;
  /** 멤버 페이지에서 해당 멤버 소식만 걸러내기 위한 필터 */
  memberId?: string;
}

const MAX_ITEMS = 60;
const HIGHLIGHT_MS = 4000;
const FALLBACK_POLL_MS = 60_000;
/** 이 횟수만큼 연속 실패하면 SSE를 포기하고 폴링으로 내려간다 */
const MAX_SSE_RETRY = 3;

export default function LiveProvider({
  children,
  initialItems,
  initialBuzz,
  initialSource,
  initialUpdatedAt,
  memberId,
}: Props) {
  const [items, setItems] = useState(() => sanitizeFeedItems(initialItems));
  const [buzz, setBuzz] = useState(initialBuzz);
  const [newIds, setNewIds] = useState<string[]>([]);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [mode, setMode] = useState<"sse" | "poll">("sse");
  const [source, setSource] = useState(initialSource);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);

  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 지금까지 본 기사 id — "새로 온 기사" 판별용 (렌더와 무관하므로 ref) */
  const seenIds = useRef(new Set(initialItems.map((item) => item.id)));

  /** 멤버 페이지에서는 스트림의 전체 피드 중 해당 멤버 소식만 골라 병합한다 */
  const merge = useCallback(
    (incoming: FeedItem[]) => {
      const filtered = memberId
        ? incoming.filter((item) => item.memberIds.includes(memberId))
        : incoming;

      setItems((prev) => {
        if (!memberId) return filtered.slice(0, MAX_ITEMS);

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
    [memberId],
  );

  const apply = useCallback(
    (payload: LivePayloadLike) => {
      // 서버 코드가 바뀌는 순간(배포·HMR) 구버전 형태가 섞여 올 수 있어 경계에서 정리한다
      const items = sanitizeFeedItems(payload.items);
      const visible = merge(items);
      setBuzz(Array.isArray(payload.buzz) ? payload.buzz : []);
      setUpdatedAt(payload.updatedAt);
      setSource(payload.source);

      const visibleIds = new Set(visible.map((item) => item.id));
      const fresh =
        payload.type === "snapshot"
          ? []
          : (payload.newIds ?? []).filter((id) => visibleIds.has(id));

      for (const item of items) seenIds.current.add(item.id);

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
      const [newsRes, buzzRes] = await Promise.all([
        fetch(memberId ? `/api/news?member=${memberId}&limit=40` : "/api/news?limit=40", {
          cache: "no-store",
        }),
        fetch("/api/buzz", { cache: "no-store" }),
      ]);
      if (!newsRes.ok || !buzzRes.ok) throw new Error("fetch 실패");

      const news = await newsRes.json();
      const trend = await buzzRes.json();

      apply({
        items: sanitizeFeedItems(news.items),
        buzz: trend.items,
        newIds: sanitizeFeedItems(news.items)
          .filter((item) => !seenIds.current.has(item.id))
          .map((item) => item.id),
        updatedAt: news.updatedAt,
        source: news.source,
      });
      setStatus("polling");
    } catch {
      setStatus("offline");
    }
  }, [apply, memberId]);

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
    () => ({ items, buzz, newIds, status, source, updatedAt, refresh }),
    [items, buzz, newIds, status, source, updatedAt, refresh],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
