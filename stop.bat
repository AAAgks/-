@echo off
chcp 65001 >nul

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8081" ^| findstr "LISTENING"') do (
    echo 关闭端口 8080 上的进程 PID:%%a
    taskkill /f /pid %%a
)
echo 服务已停止
pause
