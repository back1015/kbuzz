"use client";

import { useLive } from "./LiveProvider";

const LABEL: Record<string, { text: string; className: string }> = {
  live: { text: "LIVE", className: "border-hot-500/30 bg-hot-500/10 text-hot-400" },
  connecting: {
    text: "연결 중",
    className: "border-white/15 bg-white/5 text-white/50",
  },
  polling: {
    text: "폴링 모드",
    className: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  },
  offline: { text: "오프라인", className: "border-white/15 bg-white/5 text-white/40" },
};

/** 헤더의 실시간 연결 상태 표시 */
export default function LiveBadge() {
  const { status } = useLive();
  const { text, className } = LABEL[status] ?? LABEL.connecting;

  return (
    <span
      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${className}`}
      title={
        status === "live"
          ? "서버와 실시간(SSE)으로 연결되어 있습니다. 새 기사가 즉시 반영됩니다."
          : status === "polling"
            ? "실시간 연결이 끊겨 60초마다 확인하는 방식으로 동작 중입니다."
            : undefined
      }
    >
      <span
        className={`size-1.5 rounded-full ${
          status === "live" ? "bg-hot-500 animate-pulse-dot" : "bg-white/40"
        }`}
      />
      {text}
    </span>
  );
}
