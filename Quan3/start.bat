@echo off
setlocal
set PORT=8000
pushd %~dp0
python -m http.server %PORT%
popd
endlocal
