// 시크릿 파일 보호 (PreToolUse: Read|Edit|Write)
// .env*, .key, .pem 파일은 실제 자격증명(네이버 API 키, 인증서 등)을 담을 수 있어
// 읽기/수정을 모두 차단한다. .env.example만 예외(진짜 값이 없는 템플릿이므로).
let data = "";
process.stdin.on("data", (c) => (data += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    process.exit(0); // 파싱 실패 시 안전하게 통과
  }

  const filePath = input?.tool_input?.file_path || input?.tool_input?.path || "";
  const base = filePath.split(/[\\/]/).pop() || "";

  const isEnvFile = /^\.env(\..+)?$/.test(base);
  const isKeyOrPem = /\.(key|pem)$/i.test(base);
  const isAllowed = base === ".env.example";

  if ((isEnvFile || isKeyOrPem) && !isAllowed) {
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `${base}은(는) 보호 대상 시크릿 파일입니다. 읽기/수정이 차단됩니다. 필요하면 사용자에게 직접 요청하세요.`,
        },
      }),
    );
  }
  process.exit(0);
});
