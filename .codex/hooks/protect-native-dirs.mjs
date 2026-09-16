// ios/, android/ 네이티브 폴더 보호 (PreToolUse: Edit|Write|Bash)
// React Native/Expo류 프로젝트에서 네이티브 프로젝트 파일을 직접 고치면
// 다음 prebuild/eas build 때 덮어써지거나 네이티브 설정과 JS 설정이 어긋난다.
// Config Plugin(app.json/app.config.js의 plugins)으로 고치는 것이 정석이라 그쪽을 안내한다.
// K-BUZZ 자체는 순수 Next.js라 ios/android가 없지만, 향후 네이티브 래퍼가 붙을 가능성과
// 사용자 요청에 따라 범용 규칙으로 구성해 둔다.
const GUIDANCE =
  "ios/android 폴더는 네이티브 빌드가 생성·관리합니다. 직접 수정하면 다음 prebuild/build 때 덮어써집니다. " +
  "설정 변경이 필요하면 app.json/app.config.js의 Config Plugin을 사용하세요.";

let data = "";
process.stdin.on("data", (c) => (data += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    process.exit(0);
  }

  const toolName = input?.tool_name || "";
  const segments = (p) => p.split(/[\\/]/).filter(Boolean);
  const NATIVE_DIRS = ["ios", "android"];

  let hit = false;
  let source = "";

  if (toolName === "Edit" || toolName === "Write") {
    const filePath = input?.tool_input?.file_path || "";
    const parts = segments(filePath);
    const found = NATIVE_DIRS.find((d) => parts.includes(d));
    if (found) {
      hit = true;
      source = filePath;
    }
  } else if (toolName === "Bash") {
    const command = input?.tool_input?.command || "";
    const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundary = "(?:^|[\\s\"'/])";
    const found = NATIVE_DIRS.find((d) =>
      new RegExp(boundary + escapeRegExp(d) + "(?:[\\s\"'/\\\\]|$)").test(command),
    );
    if (found) {
      hit = true;
      source = command;
    }
  }

  if (hit) {
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `${source} — ${GUIDANCE}`,
        },
      }),
    );
  }
  process.exit(0);
});
