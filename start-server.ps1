# 调兵遣将游戏服务器启动脚本
Write-Host "正在启动调兵遣将游戏服务器..." -ForegroundColor Green
Write-Host ""
Write-Host "服务器启动后，请在浏览器中访问：" -ForegroundColor Yellow
Write-Host "http://localhost:8000" -ForegroundColor Cyan
Write-Host ""
Write-Host "按 Ctrl+C 停止服务器" -ForegroundColor Red
Write-Host ""

# 切换到脚本所在目录
Set-Location $PSScriptRoot

# 启动HTTP服务器
try {
    npx http-server -p 8000 --cors
} catch {
    Write-Host "启动服务器失败: $_" -ForegroundColor Red
    Write-Host "请确保已安装Node.js和npm" -ForegroundColor Yellow
    Read-Host "按任意键退出"
} 