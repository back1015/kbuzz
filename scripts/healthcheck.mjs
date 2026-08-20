/**
 * 배포 후 점검 스크립트.
 *   node scripts/healthcheck.mjs https://kbuzz.vercel.app
 *
 * 홈·API·피드 내용을 실제로 확인해 "떴는데 데이터가 비어 있는" 상태를 잡아낸다.
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const results = [];

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ ok: true, name, ms: Date.now() - started, detail });
  } catch (error) {
    results.push({ ok: false, name, ms: Date.now() - started, detail: error.message });
  }
}

async function json(path) {
  const res = await fetch(`${base}${path}`, { headers: { "cache-control": "no-cache" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

await check("홈 페이지", async () => {
  const res = await fetch(base);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  if (!html.includes("코르티스")) throw new Error("본문에 아티스트명이 없음");
  return `${(html.length / 1024).toFixed(0)}KB`;
});

await check("소식 API", async () => {
  const data = await json("/api/news?limit=40");
  if (!Array.isArray(data.items) || data.items.length === 0) throw new Error("항목 없음");
  const news = data.items.filter((i) => i.kind === "news").length;
  const video = data.items.filter((i) => i.kind === "video").length;
  if (data.source === "mock") throw new Error("샘플 데이터로 동작 중 — 네이버 키를 확인하세요");
  return `뉴스 ${news}건 · 영상 ${video}건 (${data.source})`;
});

await check("멤버 랭킹 API", async () => {
  const data = await json("/api/buzz");
  if (!Array.isArray(data.items) || data.items.length === 0) throw new Error("항목 없음");
  return data.items.map((m) => `${m.rank}.${m.name}`).join(" ");
});

await check("멤버 페이지", async () => {
  const res = await fetch(`${base}/member/martin`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return "OK";
});

await check("썸네일 API", async () => {
  const data = await json(`/api/thumb?url=${encodeURIComponent("https://www.naver.com")}`);
  return data.thumbnail ? "이미지 응답" : "이미지 없음(정상 처리)";
});

await check("설정 진단", async () => {
  const d = await json("/api/diag");
  if (d.hints.length > 0) throw new Error(d.hints.join(" / "));
  return `네이버 ${d.naver.ok ? "OK" : "실패"} · 유튜브 ${d.youtube.videos}건 · 리전 ${d.env.region}`;
});

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "✅" : "❌"} ${r.name.padEnd(14)} ${String(r.ms).padStart(5)}ms  ${r.detail}`);
}
console.log(`\n${results.length - failed.length}/${results.length} 통과 — ${base}`);
process.exit(failed.length ? 1 : 0);
