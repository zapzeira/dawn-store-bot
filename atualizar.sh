#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "=========================================="
echo "       DAWN STORE BOT - ATUALIZACAO"
echo "=========================================="

git pull --ff-only origin main

if [ ! -d node_modules ]; then
  echo "Instalando dependencias..."
  npm ci
fi

echo "Conferindo os arquivos..."
npm run check

echo "Atualizacao concluida. Iniciando o bot..."
echo "Para parar o bot, pressione Ctrl+C."
npm start
