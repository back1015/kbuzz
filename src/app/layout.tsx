import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "K-BUZZ · 실시간 연예 속보",
  description:
    "지금 가장 뜨거운 연예 뉴스를 실시간으로. 핫 연예인 랭킹부터 스타 착장 정보까지.",
  openGraph: {
    title: "K-BUZZ · 실시간 연예 속보",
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
