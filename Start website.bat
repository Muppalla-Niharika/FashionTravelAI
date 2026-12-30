@echo off
cd /d "%~dp0"
title Fashion Travel AI - keep this window open
echo Your website is running at http://localhost:8080/index.html
echo Keep this window open while you use it.
start "" "http://localhost:8080/index.html"
py -m http.server 8080 || python -m http.server 8080 || npx --yes http-server -p 8080 -c-1
pause
