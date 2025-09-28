#!/bin/bash
echo "启动 Quan3 本地服务器..."
echo "访问地址: http://localhost:8000"
echo "按 Ctrl+C 停止服务器"
python3 -m http.server 8000

