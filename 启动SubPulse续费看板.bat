@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "node_modules\" (
  echo [SubPulse] 还没有安装依赖。请先安装 Node.js，再在这个文件夹里执行 npm install
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo [SubPulse] 首次运行，正在构建本地应用...
  call npm.cmd run build
)
if not exist "dist\index.html" (
  echo [SubPulse] 构建没有成功，请看上面的报错
  pause
  exit /b 1
)

echo [SubPulse] 正在启动本地桌面看板服务 (http://127.0.0.1:4178)...
start "SubPulse Server" /min cmd /c "npm.cmd run preview -- --host 127.0.0.1 --port 4178"

timeout /t 2 /nobreak >nul

set "APP_URL=http://127.0.0.1:4178"
set "EDGE_PATH=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
set "EDGE_PATH_64=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME_PATH=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
set "CHROME_PATH_86=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"

if exist "%EDGE_PATH%" (
  start "" "%EDGE_PATH%" --app=%APP_URL% --window-size=1360,860
) else if exist "%EDGE_PATH_64%" (
  start "" "%EDGE_PATH_64%" --app=%APP_URL% --window-size=1360,860
) else if exist "%CHROME_PATH%" (
  start "" "%CHROME_PATH%" --app=%APP_URL% --window-size=1360,860
) else if exist "%CHROME_PATH_86%" (
  start "" "%CHROME_PATH_86%" --app=%APP_URL% --window-size=1360,860
) else (
  start "" "%APP_URL%"
)

exit
