// 파일 수정 후 자동 포맷팅 (PostToolUse: Write|Edit)
// prettier로 공백·따옴표·줄바꿈 같은 스타일을 통일하고, eslint --fix로 이 config에서
// 자동 수정 가능한 나머지 규칙(주로 react/import 관련)을 마저 정리한다.
// eslint-config-next만으로는 스타일 규칙이 거의 없어(auto-fixable 규칙 부재) prettier를
// 함께 쓴다 — 하나만으로는 대부분의 변경에서 아무것도 고쳐지지 않기 때문이다.
// .ts/.tsx/.js/.jsx/.json/.css만 대상으로 하고, .prettierignore로 생성 폴더는 제외한다.
import { spawnSync } from "node:child_process";

let data = "";
process.stdin.on("data", (c) => (data += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    process.exit(0);
  }

  const filePath = input?.tool_response?.filePath || input?.tool_input?.file_path || "";
  const isCode = /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(filePath);
  const isStylable = isCode || /\.(json|css)$/.test(filePath);
  if (!isStylable) process.exit(0);

  const shell = process.platform === "win32";

  // prettier 먼저 (공백·따옴표·줄바꿈), 그다음 eslint --fix (남은 규칙 위반 자동 수정 시도).
  // 둘 다 실패해도 hook은 막지 않는다 — 포맷팅은 편의 기능이지 게이트가 아니며,
  // 남은 문제는 kbuzz-integration-check(빌드/린트 실행)가 별도로 잡는다.
  spawnSync("npx", ["prettier", "--write", filePath], { cwd: process.cwd(), shell });
  if (isCode) {
    spawnSync("npx", ["eslint", "--fix", filePath], { cwd: process.cwd(), shell });
  }

  process.exit(0);
});
