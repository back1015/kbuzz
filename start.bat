@echo off
chcp 65001 >nul
cd /d "%~dp0"
title K-BUZZ dev server

where npm >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js 가 설치되어 있지 않습니다. https://nodejs.org 에서 LTS 설치 후 다시 실행해 주세요.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/3] 의존성 설치 중... 처음 한 번만 1~2분 걸립니다.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [!] 설치에 실패했습니다.
    pause
    exit /b 1
  )
) else (
  echo [1/3] 의존성 확인 완료.
)

echo [2/3] 잠시 후 브라우저가 자동으로 열립니다. http://localhost:3000
start "" /min cmd /c "timeout /t 10 >nul & start http://localhost:3000"

echo [3/3] 개발 서버 시작. 종료하려면 이 창에서 Ctrl+C 를 누르세요.
call npm run dev
pause
