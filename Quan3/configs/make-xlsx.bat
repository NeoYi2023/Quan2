@echo off
chcp 65001 > nul
echo 正在生成单 Sheet Excel 模板...
echo.

REM 切换到项目根目录
cd /d "E:\Work\Cursor"

REM 检查是否在正确目录
if not exist "package.json" (
    echo 错误: 未找到 package.json，请确保脚本在正确位置
    pause
    exit /b 1
)

REM 执行生成命令
echo 执行: npm run cfg:make-xlsx
npm run cfg:make-xlsx

echo.
echo ========================================
echo 生成完成！
echo 输出文件: Quan3\configs\example-data.xlsx
echo ========================================
echo.
echo 窗口将在10秒后自动关闭，或按任意键立即关闭...
timeout /t 10
