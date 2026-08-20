"use client";

import Script from "next/script";
import { useEffect } from "react";
import type { InstagramPost } from "@/lib/artists";

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

/**
 * 인스타그램 공식 임베드(embed.js)로 큐레이션한 게시물을 보여준다.
 *
 * 인스타그램은 계정 소유자만 API로 자기 게시물을 자동 수집할 수 있다
 * (Basic Display API는 2024-12 종료, Graph API는 계정 소유자의 OAuth 연결
 * 필요) — 우리가 관리하지 않는 공식 계정은 이 방식을 쓸 수 없다. 대신
 * Meta가 2026-06부터 토큰 없이 다시 연 공개 게시물 임베드를 쓴다: 새 게시물
 * URL을 artists.ts의 posts 배열에 추가하면 여기서 그대로 렌더링된다.
 * 최신 게시물이 자동으로 올라오는 피드는 아니다.
 */
export default function InstagramFeed({
  handle,
  posts,
}: {
  handle: string;
  posts: InstagramPost[];
}) {
  const sorted = [...posts].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));

  useEffect(() => {
    window.instgrm?.Embeds.process();
  }, [sorted.length]);

  if (sorted.length === 0) return null;

  return (
    <section className="mb-8">
      <Script
        src="https://www.instagram.com/embed.js"
        strategy="lazyOnload"
        onLoad={() => window.instgrm?.Embeds.process()}
        onReady={() => window.instgrm?.Embeds.process()}
      />

      <div className="mb-4 flex items-center gap-2">
        <h2 className="text-sm font-bold tracking-wide text-white/70">인스타그램</h2>
        <a
          href={`https://www.instagram.com/${handle}/`}
          target="_blank"
          rel="noreferrer noopener"
          className="text-[11px] text-white/35 transition-colors hover:text-white/60"
        >
          @{handle} ↗
        </a>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((post) => (
          <div
            key={post.url}
            className="overflow-hidden rounded-2xl border border-white/8 bg-ink-900/70"
          >
            <blockquote
              className="instagram-media"
              data-instgrm-permalink={post.url}
              data-instgrm-version="14"
              style={{ margin: 0, width: "100%", minWidth: "unset" }}
            >
              <a
                href={post.url}
                target="_blank"
                rel="noreferrer noopener"
                className="block p-4 text-sm text-white/50"
              >
                {post.note ?? "Instagram에서 보기"} ↗
              </a>
            </blockquote>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-white/30">
        공식 계정의 공개 게시물을 직접 골라 임베드합니다 (자동 수집이 아니라 Meta 공식
        embed 위젯으로 표시).
      </p>
    </section>
  );
}
