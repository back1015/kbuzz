// 세션 종료 시 변경 파일 요약 (Stop)
// git diff --stat으로 워킹 트리 변경분을, --stat과 별도로 스테이지 변경분도 합쳐 보여준다.
// git 저장소가 아니거나 변경이 없으면 조용히 아무 것도 표시하지 않는다.
import { spawnSync } from "node:child_process";

const shell = process.platform === "win32";

function run(args) {
  const r = spawnSync("git", args, { cwd: process.cwd(), encoding: "utf-8", shell });
  if (r.status !== 0) return "";
  return (r.stdout || "").trim();
}

// git 저장소가 아니면 조용히 종료
const insideRepo = run(["rev-parse", "--is-inside-work-tree"]);
if (insideRepo !== "true") process.exit(0);

const unstaged = run(["diff", "--stat"]);
const staged = run(["diff", "--stat", "--cached"]);
const branch = run(["branch", "--show-current"]) || "(detached)";

if (!unstaged && !staged) {
  // 변경 없음 — 알릴 내용이 없으므로 조용히 종료
  process.exit(0);
}

const lines = [`세션 종료 — 브랜치 \`${branch}\` 변경 요약`];
if (staged) lines.push("", "**스테이지됨:**", "```", staged, "```");
if (unstaged) lines.push("", "**미스테이지:**", "```", unstaged, "```");

console.log(JSON.stringify({ systemMessage: lines.join("\n") }));
process.exit(0);
