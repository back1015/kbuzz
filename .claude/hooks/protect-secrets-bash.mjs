// 시크릿 파일에 대한 Bash 명령 차단 (PreToolUse: Bash)
// cat/rm/mv 등으로 .env*, .key, .pem 파일 내용이 노출되거나 삭제/이동되는 것을 막는다.
let data = "";
process.stdin.on("data", (c) => (data += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    process.exit(0);
  }

  const command = input?.tool_input?.command || "";
  const pattern = /(^|[\s/"'])(\.env(?:\.[A-Za-z0-9_-]+)?|[A-Za-z0-9_.-]+\.(?:key|pem))(?=[\s"'/]|$)/gi;
  const matches = [...command.matchAll(pattern)].map((m) => m[2]);
  const onlyExample = matches.length > 0 && matches.every((m) => m.toLowerCase() === ".env.example");

  if (matches.length > 0 && !onlyExample) {
    const found = [...new Set(matches.filter((m) => m.toLowerCase() !== ".env.example"))];
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `이 명령이 보호된 시크릿 파일(${found.join(", ")})을 참조합니다. 셸 명령을 통한 읽기/삭제/이동이 차단됩니다.`,
        },
      }),
    );
  }
  process.exit(0);
});
