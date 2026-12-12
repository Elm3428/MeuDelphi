@echo off
setlocal
title Delphi 7 REA Studio - Modo Local (InterBase)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale o Node.js LTS em https://nodejs.org/
  pause
  exit /b 1
)

if not exist ".env.local" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env.local" >nul
    echo Arquivo .env.local criado a partir de .env.example.
    echo Edite .env.local se quiser fixar INTERBASE_DATABASE e INTERBASE_PASSWORD.
  )
)

if not exist "node_modules" (
  echo Instalando dependencias pela primeira vez...
  call npm install
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
  )
)

echo.
echo Iniciando Delphi 7 REA Studio em http://localhost:3000 ...
echo Mantenha esta janela aberta enquanto usa o aplicativo.
echo.
start "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:3000"
call npm run dev
endlocal
