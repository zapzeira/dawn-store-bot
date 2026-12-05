@echo off
setlocal
title DAWN STORE - Atualizador
cd /d "%~dp0"

echo.
echo ==========================================
echo        DAWN STORE BOT - ATUALIZACAO
echo ==========================================
echo.

git pull --ff-only origin main
if errorlevel 1 goto erro

if not exist "node_modules" (
  echo Instalando dependencias...
  call npm ci
  if errorlevel 1 goto erro
)

echo.
echo Conferindo os arquivos...
call npm run check
if errorlevel 1 goto erro

echo.
echo Atualizacao concluida. Iniciando o bot...
echo Para parar o bot, pressione Ctrl+C.
echo.
call npm start
goto fim

:erro
echo.
echo ERRO: a atualizacao ou a validacao falhou.
echo Confira a mensagem acima. Nenhum arquivo de estoque foi alterado por este script.
pause
exit /b 1

:fim
pause
endlocal
