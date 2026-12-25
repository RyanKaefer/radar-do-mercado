// Lê os dados que já estão no index.html (clubes, fontes, negociações, elencos),
// para o motor trabalhar sempre em cima do que o site mostra.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Sem parâmetro, só a base escrita à mão. Com os dados do radar, o mesmo que o visitante vê (já com o esfriamento). */
export function lerSite(auto) {
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const a = html.indexOf('const C=[');
  const b = html.indexOf('\nconst S={');
  if (a < 0 || b < 0) throw new Error('Não achei o bloco de dados no index.html');
  const codigo = html.slice(a, b) + '\n;({C,CM,EXT,J,PH,R,ESC,EF,NOW,FX,ST,TN,SC,TETO,cl,hl,slug})';
  const ctx = vm.createContext({ window: auto ? { RADAR_AUTO: auto } : {}, Date, Math, Set, Object, JSON });
  const d = vm.runInContext(codigo, ctx, { timeout: 5000 });
  return d;
}
