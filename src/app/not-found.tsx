import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="text-6xl font-black text-white/10">404</p>
        <h1 className="mt-4 text-xl font-bold">아직 등록되지 않은 페이지예요</h1>
        <p className="mt-2 text-sm text-white/45">
          등록되지 않은 멤버이거나, 주소가 잘못되었습니다.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-gradient-to-r from-hot-500 to-buzz-500 px-5 py-2.5 text-sm font-bold"
        >
          코르티스 소식으로
        </Link>
      </div>
    </main>
  );
}
