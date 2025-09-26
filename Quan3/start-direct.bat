@echo off
chcp 65001 >nul
echo Starting Quan3 Game Test...
echo.
echo Please open in browser: index.html
echo Press F12 to open developer tools and check console output
echo.
echo Features:
echo - Top-right corner shows player coordinates and camera info
echo - Player world coordinates: absolute position on map
echo - Player screen coordinates: relative position on screen
echo - Camera position: current view center
echo - Zoom level: current map zoom multiplier
echo - Click map to move player, coordinates update in real-time
echo - Use mouse wheel to zoom map
echo - Press Space to switch to battle mode
echo - Press F12 to open developer tools and check console output
echo.

REM Open test page to verify configuration
start "" "test-config-direct.html"

REM Wait 2 seconds then open game
timeout /t 2 /nobreak >nul
start "" "index.html"

echo Game started!
echo 1. First opened configuration test page to verify parsing
echo 2. Then opened game page
echo 3. If villages don't appear on map, press F12 to check console
echo 4. Expected to see: Village1(600,600), Village2(1800,1200), Castle1(2400,500)
pause