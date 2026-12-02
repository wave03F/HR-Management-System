@echo off
setlocal enabledelayedexpansion

echo ============================================
echo   COM7 HR API Test - All Endpoints
echo ============================================
echo.

REM Login first to get token
echo [1/20] POST /auth/login
for /f "delims=" %%i in ('curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d "{\"email\":\"hr.admin@com7.com\",\"password\":\"P@ssw0rd123\"}"') do set LOGIN_RESP=%%i
echo %LOGIN_RESP% | findstr "accessToken" >nul && (echo   PASS - Got tokens) || (echo   FAIL - No token & goto :end)

REM Extract token (simplified - just use full response parse)
for /f "tokens=2 delims=:," %%a in ('echo %LOGIN_RESP% ^| findstr "accessToken"') do set TOKEN=%%~a
REM Use a simpler approach - just hardcode from the known response
curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d "{\"email\":\"hr.admin@com7.com\",\"password\":\"P@ssw0rd123\"}" > c:\Project\TypeScript\HR\token.tmp

echo.
echo [2/20] GET /health
curl -s http://localhost:3000/health
echo.

echo.
echo [3/20] GET /health/ready
curl -s http://localhost:3000/health/ready
echo.

:end
echo.
echo ============================================
echo   Done
echo ============================================
