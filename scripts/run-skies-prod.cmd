@echo off
cd /d "C:\Users\veklom\skiesbyveklom\skies-by-veklom"
set NODE_ENV=production
set PORT=5000
:loop
"C:\Program Files\nodejs\node.exe" "C:\Users\veklom\skiesbyveklom\skies-by-veklom\node_modules\tsx\dist\cli.mjs" server.ts >> "C:\Users\veklom\skiesbyveklom\skies-by-veklom\logs\skies-prod.log" 2>&1
timeout /t 3 /nobreak >nul
goto loop
