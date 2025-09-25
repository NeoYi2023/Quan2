@echo off
echo 启动 Quan3 游戏（无需服务器）...
echo.
echo 正在打开游戏页面...
echo.
echo 功能说明:
echo - 右上角显示主角坐标和相机信息
echo - 地图上应该显示: 清泉村(600,600), 柳溪村(1800,1200), 黑石城堡(2400,500)
echo - 点击地图移动主角，坐标会实时更新
echo - 使用滚轮缩放地图
echo - 按空格键切换战斗模式
echo - 按 F12 打开开发者工具查看控制台输出
echo.

REM 打开测试页面验证配置
start "" "test-config-direct.html"

REM 等待2秒后打开游戏
timeout /t 2 /nobreak >nul
start "" "index.html"

echo 游戏已启动！
echo 1. 首先打开了配置测试页面，验证配置解析是否正确
echo 2. 然后打开了游戏页面
echo 3. 如果地图上没有显示村庄，请按 F12 查看控制台输出
echo 4. 预期看到: 清泉村(600,600), 柳溪村(1800,1200), 黑石城堡(2400,500)
pause
