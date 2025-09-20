@echo off
echo 正在启动调兵遣将游戏服务器...
echo.
echo 服务器启动后，请在浏览器中访问：
echo http://localhost:8000
echo.
echo 按 Ctrl+C 停止服务器
echo.

cd /d "%~dp0"
npx http-server -p 8000 --cors

pause 