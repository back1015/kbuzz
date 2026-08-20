import { CATEGORY_LABEL, formatPrice } from "@/lib/styleItems";
import type { StyleItem } from "@/lib/types";

/** 2차 확장(멤버 착용 아이템) 미리보기 카드 */
export default function StyleItemCard({ item }: { item: StyleItem }) {
  return (
    <article className="flex gap-3 rounded-2xl border border-white/8 bg-ink-900/70 p-3.5 transition-colors hover:border-white/20">
      <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-ink-700 to-ink-800 text-[10px] font-bold text-white/35">
        {CATEGORY_LABEL[item.category]}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-buzz-400">
          {item.brand}
        </p>
        <p className="truncate text-sm font-bold text-white/90">{item.name}</p>
        <p className="mt-0.5 text-xs text-white/45">
          {formatPrice(item.priceKRW)}
          {item.wornAt && <span className="text-white/30"> · {item.wornAt}</span>}
        </p>
      </div>
    </article>
  );
}
