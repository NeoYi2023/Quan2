@echo off
chcp 65001 > nul
echo 正在按表拆分 Excel 文件...
echo.

REM 切换到项目根目录
cd /d "E:\Work\Cursor"

REM 检查是否在正确目录
if not exist "package.json" (
    echo 错误: 未找到 package.json，请确保脚本在正确位置
    pause
    exit /b 1
)

REM 执行拆分命令
echo 执行: npm run cfg:split
npm run cfg:split

echo.
echo ========================================
echo 拆分完成！
echo 输出目录: Quan3\configs\split\
echo 包含 8 个 Excel 文件: Texts.xlsx, Locations.xlsx, Production.xlsx, Patrols.xlsx, RecruitShop.xlsx, Reputation.xlsx, Drops.xlsx, Units.xlsx
echo ========================================
echo.
echo 窗口将在10秒后自动关闭，或按任意键立即关闭...
timeout /t 10
