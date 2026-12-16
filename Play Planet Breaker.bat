@echo off
rem Double-click to play: starts the local server and opens the game in the browser.
title Planet Breaker - close this window to stop the game
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First start: installing what the game needs...
  call npm.cmd install
)
call npm.cmd run dev -- --open %*
if errorlevel 1 pause
