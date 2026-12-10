@echo off
chcp 65001 >nul
title Instalando o Espião de anúncios da Bluma
rem Instala o que falta, cria o atalho na área de trabalho e abre a interface.
rem Funciona tanto na pasta do pacote quanto dentro do repositório (espiao\instalar).
cd /d "%~dp0"
if not exist "espiao\cli.mjs" cd /d "%~dp0..\.."
if not exist "espiao\cli.mjs" (
  echo Não achei a pasta do espião. Descompacte o pacote inteiro e rode este arquivo de dentro dele.
  pause
  exit /b 1
)

set "PATH=%PATH%;%ProgramFiles%\nodejs;%LOCALAPPDATA%\Microsoft\WinGet\Links;%APPDATA%\npm"
for /d %%P in ("%LOCALAPPDATA%\Programs\Python\Python3*") do set "PATH=%PATH%;%%P;%%P\Scripts"

echo.
echo [1/6] Node.js
where node >nul 2>nul || winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
where node >nul 2>nul || (
  echo Não consegui instalar o Node.js. Instale pelo site nodejs.org e rode este arquivo de novo.
  pause
  exit /b 1
)

echo.
echo [2/6] Python e ffmpeg (para transcrever e cortar os vídeos)
where python >nul 2>nul || winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
where ffmpeg >nul 2>nul || winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
for /d %%P in ("%LOCALAPPDATA%\Programs\Python\Python3*") do set "PATH=%PATH%;%%P;%%P\Scripts"

echo.
echo [3/6] Bibliotecas do espião
call npm install --no-audit --no-fund
call npx playwright install chromium

echo.
echo [4/6] Transcritor de áudio (faster-whisper)
python -m pip install --upgrade faster-whisper

echo.
echo [5/6] Claude Code (faz as análises usando o seu plano)
where claude >nul 2>nul || call npm install -g @anthropic-ai/claude-code

echo.
echo [6/6] Atalho na área de trabalho
node espiao\atalho\criar-atalho.mjs

echo.
echo Pronto! Abrindo a interface no navegador...
echo Da próxima vez, é só usar o atalho "Espião Bluma" na área de trabalho.
start "Espião Bluma" node espiao\ui\servidor.mjs --abrir
timeout /t 8 >nul
