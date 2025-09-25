@echo off
echo 启动 Quan3 游戏测试坐标显示...
echo.
echo 请在浏览器中访问: http://localhost:8000/index.html
echo.
echo 功能说明:
echo - 右上角会显示主角坐标和相机信息
echo - 主角世界坐标: 主角在地图上的绝对位置
echo - 主角屏幕坐标: 主角在屏幕上的相对位置
echo - 相机位置: 当前视角的中心位置
echo - 缩放级别: 当前地图缩放倍数
echo - 点击地图移动主角，坐标会实时更新
echo - 使用滚轮缩放地图
echo - 按空格键切换战斗模式
echo.
echo 按任意键启动服务器...
pause

python -m http.server 8000
