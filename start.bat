@echo off
chcp 65001 >nul
title 优选商城

set JAVA_HOME=D:\java jdk\jdk-25.0.1
set PATH=%JAVA_HOME%\bin;%PATH%

echo.
echo   🛒 优选商城启动中...

:: 检查端口 8080 是否被占用
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8081" ^| findstr "LISTENING" 2^>nul') do (
    echo   检测到端口 8080 被占用(PID:%%a)，正在释放...
    taskkill /f /pid %%a >nul 2>&1
    timeout /t 2 /nobreak >nul
)

cd /d "%~dp0"
echo   http://localhost:8081
echo.
mvn spring-boot:run

pause
