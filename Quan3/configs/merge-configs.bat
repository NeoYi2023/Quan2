@echo off
chcp 65001 > nul
echo 正在合并拆分文件回 CSV...
echo.

REM 切换到项目根目录
cd /d "E:\Work\Cursor"

REM 检查是否在正确目录
if not exist "package.json" (
    echo 错误: 未找到 package.json，请确保脚本在正确位置
    echo.
    echo 按任意键退出...
    pause >nul
    exit /b 1
)

REM 执行合并命令
echo 执行: npm run cfg:merge
npm run cfg:merge

echo.
echo ========================================
echo 合并完成！
echo 输出文件: Quan3\configs\merged-data.csv
echo ========================================
echo.
echo 按任意键关闭窗口...
pause >nul
