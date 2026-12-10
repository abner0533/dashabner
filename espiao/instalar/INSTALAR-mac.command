#!/bin/bash
# Instala o que falta, cria o atalho na área de trabalho e abre a interface do espião da Bluma.
cd "$(dirname "$0")" || exit 1
[ -f espiao/cli.mjs ] || cd ../.. || exit 1
if [ ! -f espiao/cli.mjs ]; then
  echo "Não achei a pasta do espião. Descompacte o pacote inteiro e rode este arquivo de dentro dele."
  read -r -p "Enter para fechar"; exit 1
fi

if ! command -v brew >/dev/null 2>&1; then
  echo "[1/6] Instalando o Homebrew (o Mac vai pedir a sua senha)"
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null || /usr/local/bin/brew shellenv)"
fi

echo "[2/6] Node.js, Python e ffmpeg"
command -v node >/dev/null 2>&1 || brew install node
command -v python3 >/dev/null 2>&1 || brew install python
command -v ffmpeg >/dev/null 2>&1 || brew install ffmpeg

echo "[3/6] Bibliotecas do espião"
npm install --no-audit --no-fund && npx playwright install chromium

echo "[4/6] Transcritor de áudio (faster-whisper)"
python3 -m pip install --user --upgrade faster-whisper || python3 -m pip install --user --break-system-packages --upgrade faster-whisper

echo "[5/6] Claude Code (faz as análises usando o seu plano)"
command -v claude >/dev/null 2>&1 || npm install -g @anthropic-ai/claude-code

echo "[6/6] Atalho na área de trabalho"
node espiao/atalho/criar-atalho.mjs

echo
echo "Pronto! Abrindo a interface no navegador. Deixe esta janela aberta enquanto usa o espião."
echo "Da próxima vez, é só usar o atalho \"Espião Bluma\" na área de trabalho."
node espiao/ui/servidor.mjs --abrir
