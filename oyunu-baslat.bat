@echo off
chcp 65001 >nul
title WebDND - Canli Oyun Sunucusu (Cloudflare Tunnel)
cd /d "%~dp0"

echo ============================================================
echo   WebDND Canli Oyun Sunucusu ve Paylasim Linki Baslatiliyor
echo ============================================================
echo.

call npm run host

echo.
echo Sunucu kapatildi. Cikmak icin bir tusa basin...
pause >nul
