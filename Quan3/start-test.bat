@echo off
echo 启动 Quan3 游戏测试...
echo.
echo 请在浏览器中访问: http://localhost:8000/index.html
echo 按 F12 打开开发者工具查看控制台输出
echo.
echo 按任意键启动服务器...
pause

cd /d "E:\Work\Cursor\Quan3"
python -m http.server 8000




