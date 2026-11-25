@echo off
chcp 65001 >nul
setlocal
rem 橙知 一键门禁：类型检查 + lint + 构建（有 Maven 时加跑测试）
rem 参数透传：-SkipBuild  跳过 vite build
rem            -SkipTest   跳过后端测试
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0lib\verify.ps1" %*
exit /b %errorlevel%
