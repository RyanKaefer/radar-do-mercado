// Carrega chaves locais de arquivos *.env desta pasta (nunca vão ao repositório).
// Na nuvem as chaves vêm dos segredos do GitHub e este arquivo não acha nada, o que é o esperado.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = path.dirname(fileURLToPath(import.meta.url));
for (const f of fs.readdirSync(pasta).filter(x => /\.env$/i.test(x))) {
  for (const linha of fs.readFileSync(path.join(pasta, f), 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
