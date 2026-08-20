"use client";

import { useEffect, useState } from "react";
import { useLive } from "./LiveProvider";

const POLL_LABEL = {
  text: "60초 갱신",
  className: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
};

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

function useSecondsLeft(target: number | null, enabled: boolean): number | null {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled || target == null) {
      setLeft(null);
      return;
    }

    const tick = () => setLeft(Math.max(0, Math.ceil((target - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [target, enabled]);

  return left;
}

/** 헤더의 실시간 연결 상태 표시 */
export default function LiveBadge() {
  const { status, configuredMode, pollCount, nextPollAt } = useLive();
  const isPolling = status === "polling" || status === "offline";
  const secondsLeft = useSecondsLeft(nextPollAt, isPolling);

  // 폴링이 원래 설정이면 정상 동작이므로 경고색을 쓰지 않는다
  const healthyPoll = configuredMode === "poll" && status === "polling";
  const { text, className } = healthyPoll ? POLL_LABEL : (LABEL[status] ?? LABEL.connecting);

  return (
    <span
      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${className}`}
      title={
        status === "live"
          ? "서버와 실시간(SSE)으로 연결되어 있습니다. 새 기사가 즉시 반영됩니다."
          : healthyPoll
            ? `60초마다 새 기사를 확인합니다. 다음 확인까지 ${secondsLeft ?? 0}초, 이 탭에서 ${pollCount}회 확인했습니다.`
            : status === "polling"
              ? `실시간 연결이 끊겨 60초마다 확인 중입니다. 다음 확인까지 ${secondsLeft ?? 0}초, 이 탭에서 ${pollCount}회 확인했습니다.`
              : status === "offline"
                ? `서버에 연결할 수 없습니다. 이 탭에서 ${pollCount}회 시도했습니다.`
                : undefined
      }
    >
      <span
        className={`size-1.5 rounded-full ${
          status === "live"
            ? "bg-hot-500 animate-pulse-dot"
            : healthyPoll
              ? "bg-emerald-400"
              : "bg-white/40"
        }`}
      />
      {text}
      {isPolling && (
        <span className="font-mono font-medium tabular-nums opacity-80">
          {pollCount}회
          {secondsLeft != null ? ` · ${secondsLeft}초` : ""}
        </span>
      )}
    </span>
  );
}
