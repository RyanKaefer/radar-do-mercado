#!/usr/bin/env bash
# Separa em _site só os arquivos que vão ao ar e liga a trava de segurança das páginas.
# Usado pelo GitHub Pages (.github/workflows/pages.yml) e pelo Cloudflare (ferramentas/cloudflare/wrangler.jsonc).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir _site
cp -r index.html privacidade.html dados fotos escudos marca marca-brasileirao _site/
mkdir _site/projecao && cp projecao/dados.js _site/projecao/
mkdir _site/boas-vindas && cp boas-vindas/*.js boas-vindas/*.mp4 boas-vindas/*.mp3 _site/boas-vindas/
mkdir _site/figurinhas
(cd prototipo-figurinhas && cp index.html aprovar.html estilo.css aprovar.css clubes.js escudos.js conta.js arte.js som.js app.js aprovar.js ../_site/figurinhas/)
cp ferramentas/cloudflare/_headers _site/ # só o Cloudflare usa
node ferramentas/teste-seguranca.mjs
node ferramentas/csp.mjs _site
