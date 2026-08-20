import Link from "next/link";
import LiveBadge from "./LiveBadge";
import { PRIMARY_ARTIST } from "@/lib/artists";
import type { DataSource } from "@/lib/types";

export default function Header({ source }: { source: DataSource }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-hot-500 to-buzz-500 text-lg font-black shadow-lg shadow-hot-500/25">
            K
          </span>
          <span className="text-lg font-extrabold tracking-tight">
            K-BUZZ
            <span className="ml-2 hidden text-xs font-medium text-white/45 sm:inline">
              {PRIMARY_ARTIST.name} 실시간 소식
            </span>
          </span>
        </Link>

        <span className="ml-auto">
          <LiveBadge />
        </span>

        <span
          className="hidden rounded-full border border-white/10 px-3 py-1.5 text-[11px] font-medium text-white/45 sm:inline"
          title={
            source === "naver"
              ? "네이버 뉴스 검색 API에서 실시간 수집 중"
              : "API 키가 없어 샘플 데이터로 동작 중입니다 (.env.local 설정 시 실시간 전환)"
          }
        >
          {source === "naver" ? "NAVER NEWS" : "SAMPLE MODE"}
        </span>
      </div>
    </header>
  );
}
