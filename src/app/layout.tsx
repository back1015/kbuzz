import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "K-BUZZ · 코르티스 실시간 소식",
  description:
    "코르티스(CORTIS)의 뉴스·속보·유튜브 최신 업로드를 실시간으로 모아 봅니다.",
  openGraph: {
    title: "K-BUZZ · 코르티스 실시간 소식",
    description: "지금 가장 뜨거운 연예 뉴스를 실시간으로.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
