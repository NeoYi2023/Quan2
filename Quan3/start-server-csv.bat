@echo off
chcp 65001 > nul
echo 🚀 启动 Quan3 游戏服务器（支持CSV配置加载）
echo.
echo 功能说明:
echo - 通过HTTP服务器运行，支持CSV配置文件加载
echo - 优先读取 Locations.xlsx 表中的坐标
echo - 支持热重载配置修改
echo.
echo 访问地址: http://localhost:8000/index.html
echo.
echo 按任意键启动服务器...
pause

echo 正在启动HTTP服务器...
python -m http.server 8000
