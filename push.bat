@echo off
chcp 65001 >nul
cd /d "%~dp0"
title K-BUZZ push

echo === 푸시할 커밋 ===
git --no-pager log origin/main..HEAD --oneline
if errorlevel 1 goto fail

git push -u origin main
if errorlevel 1 goto fail

echo.
echo [OK] 푸시 완료
timeout /t 4 >nul
exit /b 0

:fail
echo.
echo [!] 푸시 실패 - 위 메시지를 Claude 에게 그대로 붙여넣어 주세요.
pause
exit /b 1
