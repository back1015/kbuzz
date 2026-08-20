"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  /** 서버가 미리 채워둔 대표 이미지 (없으면 뷰포트 진입 시 직접 가져온다) */
  src?: string | null;
  /** 기사 링크 — 지연 로딩 시 이 주소의 og:image를 요청한다 */
  link: string;
  source: string;
  title: string;
  /** 유튜브 영상처럼 이미 썸네일이 정해진 경우 지연 로딩을 건너뛴다 */
  skipLazyFetch?: boolean;
}

/** 제목을 기준으로 플레이스홀더 색을 정해, 카드마다 다른 색이 나오게 한다 */
function hueFrom(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}

export default function NewsThumb({ src, link, source, title, skipLazyFetch }: Props) {
  const [url, setUrl] = useState<string | null>(src ?? null);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const requested = useRef(Boolean(src) || Boolean(skipLazyFetch));

  useEffect(() => {
    if (requested.current || !boxRef.current) return;

    // 화면에 들어온 카드만 요청한다. 피드 전체를 한꺼번에 긁으면 낭비가 크다.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || requested.current) return;
        requested.current = true;
        observer.disconnect();

        fetch(`/api/thumb?url=${encodeURIComponent(link)}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.thumbnail) setUrl(data.thumbnail as string);
            else setFailed(true);
          })
          .catch(() => setFailed(true));
      },
      { rootMargin: "300px" },
    );

    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, [link]);

  const hue = hueFrom(title);
  const showImage = url && !failed;

  return (
    <div
      ref={boxRef}
      className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-white/8 bg-ink-800 sm:h-24 sm:w-36"
      style={
        showImage
          ? undefined
          : {
              background: `linear-gradient(135deg, hsl(${hue} 45% 22%), hsl(${(hue + 40) % 360} 50% 12%))`,
            }
      }
    >
      {showImage ? (
        // 외부 도메인이 매 기사마다 달라 next/image 대신 img를 쓴다.
        // 상당수 언론사가 referer 기반 핫링크 차단을 두고 있어 referrer는 보내지 않는다.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center px-1 text-center text-[10px] font-bold text-white/45">
          {source}
        </span>
      )}
    </div>
  );
}
