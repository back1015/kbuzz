"use client";

import { useEffect, useState } from "react";
import { formatClock, formatRelative } from "@/lib/time";

/**
 * 서버에서는 고정된 시각(HH:mm)을, 마운트 후에는 상대 시간을 보여준다.
 * 이렇게 해야 SSR 결과와 클라이언트 렌더가 어긋나지 않는다.
 */
export default function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const [label, setLabel] = useState(() => formatClock(iso));

  useEffect(() => {
    const update = () => setLabel(formatRelative(iso));
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, [iso]);

  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {label}
    </time>
  );
}
