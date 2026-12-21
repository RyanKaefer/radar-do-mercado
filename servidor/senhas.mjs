// Contas de senha (bcrypt) em linhas separadas do Node. Conferir uma senha gasta quase 0,1 s de processador:
// feito na linha principal, um monte de logins juntos deixava a API inteira sem responder.
// A fila tem tamanho máximo: passou disso, recusa na hora em vez de acumular espera.

import {Worker, isMainThread, parentPort} from 'node:worker_threads';
import bcrypt from 'bcryptjs';

if (!isMainThread && parentPort) {
  parentPort.on('message', ({senha, hash, custo}) => {
    try { parentPort.postMessage({ok: hash ? bcrypt.compareSync(senha, hash) : bcrypt.hashSync(senha, custo)}); }
    catch (e) { parentPort.postMessage({erro: e.message}); }
  });
}

export class FilaCheia extends Error {}

export function criarSenhas({custo, fios = 2, maxFila = 60}) {
  const fila = [], livres = [];
  let abertos = 0;

  function abrir() {
    abertos++;
    const f = {w: new Worker(new URL(import.meta.url)), t: null};
    const fim = (erro, v) => { const t = f.t; f.t = null; if (t) erro ? t.no(erro) : t.ok(v); };
    f.w.unref();
    f.w.on('message', m => { f.w.unref(); fim(m.erro && new Error(m.erro), m.ok); livres.push(f); andar(); });
    f.w.on('error', e => fim(e));
    f.w.on('exit', () => { abertos--; fim(new Error('a linha das senhas parou')); const i = livres.indexOf(f); if (i >= 0) livres.splice(i, 1); andar(); });
    return f;
  }
  function andar() {
    while (fila.length) {
      const f = livres.pop() || (abertos < fios ? abrir() : null);
      if (!f) return;
      f.t = fila.shift();
      f.w.ref();
      f.w.postMessage(f.t.dados);
    }
  }
  const pedir = dados => new Promise((ok, no) => {
    if (fila.length >= maxFila) return no(new FilaCheia('fila de senhas cheia'));
    fila.push({dados, ok, no});
    andar();
  });
  return {
    gerar: senha => pedir({senha, custo}),
    conferir: (senha, hash) => pedir({senha, hash})
  };
}
