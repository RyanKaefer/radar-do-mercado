#!/usr/bin/env bash
# Separa em _site só os arquivos que vão ao ar e liga a trava de segurança das páginas.
# Usado pelo GitHub Pages (.github/workflows/pages.yml) e pelo Cloudflare (ferramentas/cloudflare/wrangler.jsonc).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir _site
cp -r index.html privacidade.html termos.html dados fotos escudos marca marca-brasileirao _site/
mkdir _site/projecao && cp projecao/dados.js _site/projecao/
mkdir _site/boas-vindas && cp boas-vindas/*.js boas-vindas/*.mp4 boas-vindas/*.mp3 _site/boas-vindas/
mkdir _site/figurinhas
(cd prototipo-figurinhas && cp index.html aprovar.html estilo.css aprovar.css clubes.js escudos.js conta.js arte.js som.js app.js aprovar.js ../_site/figurinhas/)
mkdir _site/socio
cp -r prototipo-socio/index.html prototipo-socio/estadio.js prototipo-socio/estadio _site/socio/
sed -i 's#\.\./prototipo-figurinhas/clubes\.js#../figurinhas/clubes.js#' _site/socio/index.html
grep -q '"\.\./figurinhas/clubes\.js"' _site/socio/index.html
mkdir _site/leilao
(cd prototipo-leilao && cp -r index.html estilo.css tela.js motor.js bots.js dados.js elenco.js online.js campo3d.js perto.js modelos.js som.js img modelos sons ../_site/leilao/)
# o jogo se chamava Chapéu: links antigos (e convites com ?sala=) vão para o endereço novo
mkdir _site/chapeu && cp ferramentas/chapeu-antigo/* _site/chapeu/
cp ferramentas/cloudflare/_headers ferramentas/cloudflare/_redirects _site/ # só o Cloudflare usa
node ferramentas/teste-seguranca.mjs
node ferramentas/csp.mjs _site
node ferramentas/paginas.mjs _site # páginas de negociação e de clube, mapa do site e 404
