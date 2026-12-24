// Cópia de segurança das contas, sempre criptografada.
// O servidor só tem a chave pública (copia-chave-publica.pem), que fecha o arquivo e não abre. A chave que
// abre fica só com o Ryan: quem pegar uma cópia, ou o servidor, não consegue ler as contas nela.
//
// Quem busca: a tarefa diária do repositório privado radar-backup, que se identifica com o documento que o
// próprio GitHub assina para ela. Por isso não existe senha de backup guardada em lugar nenhum.
// Para restaurar: restaurar.mjs.
//
// Arquivo: "RADARCOPIA1\n" | tamanho da chave (2 bytes) | chave AES fechada com RSA | iv (12) | conteúdo | selo (16)
// Conteúdo: gzip de uma linha JSON por registro. A última linha diz quantos registros foram.

import {createCipheriv, createDecipheriv, constants, privateDecrypt, publicEncrypt, randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGzip, gunzipSync} from 'node:zlib';

const MARCA = Buffer.from('RADARCOPIA1\n');
const RSA = {padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256'};
const LOTE = 50; // contas por consulta: com o progresso, cada uma pode ter 200 KB
// Tudo que não é a conta em si: figurinhas e sócios. Reserva de cadeira não entra, porque vale só uma hora.
const FIGURINHAS = [
  ['fig_rodadas', 'SELECT r, decisoes, recebido_em, avisado_em, publicado_em, versao FROM fig_rodadas ORDER BY r'],
  ['fig_cartas', 'SELECT * FROM fig_cartas ORDER BY id'],
  ['fig_album', 'SELECT * FROM fig_album ORDER BY usuario_id'],
  ['fig_votos', 'SELECT * FROM fig_votos ORDER BY usuario_id, r'],
  ['fig_anuncios', 'SELECT * FROM fig_anuncios ORDER BY id'],
  ['socios', 'SELECT * FROM socios ORDER BY usuario_id'],
  ['socio_pagamentos', 'SELECT * FROM socio_pagamentos ORDER BY id']
];
export const chavePublica = () => readFileSync(new URL('./copia-chave-publica.pem', import.meta.url), 'utf8');

async function* linhas(db) {
  const linha = o => JSON.stringify(o) + '\n';
  yield linha({t: 'inicio', em: new Date().toISOString()});
  let usuarios = 0, sessoes = 0;
  for (let ultimo = 0; ;) {
    const {rows} = await db.query('SELECT * FROM usuarios WHERE id > $1 ORDER BY id LIMIT ' + LOTE, [ultimo]);
    for (const r of rows) { usuarios++; yield linha({t: 'usuarios', r}); }
    if (rows.length < LOTE) break;
    ultimo = rows.at(-1).id;
  }
  // Sem isto, quem clicou em "Sair" voltaria a ter o acesso antigo valendo depois de uma restauração.
  for (const r of (await db.query('SELECT * FROM sessoes_encerradas WHERE expira_em > now()')).rows) { sessoes++; yield linha({t: 'sessoes_encerradas', r}); }
  // Figurinhas: o que já foi aprovado e o álbum de cada um. Os rascunhos estão no repositório do Radar.
  let figurinhas = 0;
  for (const [t, sql] of FIGURINHAS) {
    for (let pula = 0; ; pula += LOTE) {
      const {rows} = await db.query(`${sql} LIMIT ${LOTE} OFFSET ${pula}`);
      for (const r of rows) { figurinhas++; yield linha({t, r}); }
      if (rows.length < LOTE) break;
    }
  }
  yield linha({t: 'fim', usuarios, sessoes, figurinhas});
}

/** Escreve a cópia em `saida` aos poucos, sem juntar tudo na memória. */
export async function escreverCopia(db, saida, publica = chavePublica()) {
  const chave = randomBytes(32), iv = randomBytes(12);
  const fechada = publicEncrypt({key: publica, ...RSA}, chave);
  const tam = Buffer.alloc(2);
  tam.writeUInt16BE(fechada.length);
  const cifra = createCipheriv('aes-256-gcm', chave, iv);
  await pipeline(Readable.from(linhas(db)), createGzip(), async function* (partes) {
    yield Buffer.concat([MARCA, tam, fechada, iv]);
    for await (const p of partes) yield cifra.update(p);
    yield cifra.final();
    yield cifra.getAuthTag();
  }, saida);
}

/** Abre uma cópia. Falha se o arquivo foi mexido, cortado ou se a chave é outra. */
export function abrirCopia(arquivo, privada) {
  if (!arquivo.subarray(0, MARCA.length).equals(MARCA)) throw new Error('Este arquivo não é uma cópia do Radar.');
  let p = MARCA.length;
  const tam = arquivo.readUInt16BE(p); p += 2;
  const chave = privateDecrypt({key: privada, ...RSA}, arquivo.subarray(p, p += tam));
  const abre = createDecipheriv('aes-256-gcm', chave, arquivo.subarray(p, p += 12));
  abre.setAuthTag(arquivo.subarray(-16));
  const texto = gunzipSync(Buffer.concat([abre.update(arquivo.subarray(p, -16)), abre.final()])).toString('utf8');
  const regs = texto.trimEnd().split('\n').map(l => JSON.parse(l));
  const fim = regs.at(-1), de = t => regs.filter(x => x.t === t).map(x => x.r);
  const out = {em: regs[0].em, usuarios: de('usuarios'), sessoes: de('sessoes_encerradas'), figurinhas: Object.fromEntries(FIGURINHAS.map(([t]) => [t, de(t)]))};
  if (fim.t !== 'fim' || fim.usuarios !== out.usuarios.length || fim.sessoes !== out.sessoes.length || (fim.figurinhas ?? 0) !== Object.values(out.figurinhas).flat().length) throw new Error('A cópia está incompleta.');
  return out;
}

/** Põe a cópia num banco vazio. Nunca escreve por cima de contas que já existem. */
export async function restaurarCopia(db, copia) {
  if ((await db.query('SELECT 1 AS x FROM usuarios LIMIT 1')).rows.length) throw new Error('O banco já tem contas. A restauração só roda num banco vazio.');
  await db.query('BEGIN');
  try {
    for (const u of copia.usuarios) await db.query('INSERT INTO usuarios SELECT * FROM jsonb_populate_record(NULL::usuarios, $1::jsonb)', [JSON.stringify(u)]);
    for (const s of copia.sessoes) await db.query('INSERT INTO sessoes_encerradas SELECT * FROM jsonb_populate_record(NULL::sessoes_encerradas, $1::jsonb)', [JSON.stringify(s)]);
    // conta apagada no meio da cópia: o álbum dela não tem mais dono
    const contas = new Set(copia.usuarios.map(u => u.id));
    for (const [t] of FIGURINHAS) for (const x of copia.figurinhas?.[t] ?? []) {
      if (t === 'socio_pagamentos') { if (!contas.has(x.usuario_id)) x.usuario_id = null; } // o registro do pagamento fica
      else if (x.usuario_id !== undefined && !contas.has(x.usuario_id)) continue;
      await db.query(`INSERT INTO ${t} SELECT * FROM jsonb_populate_record(NULL::${t}, $1::jsonb)`, [JSON.stringify(x)]);
    }
    await db.query(`SELECT setval(pg_get_serial_sequence('usuarios', 'id'), GREATEST((SELECT max(id) FROM usuarios), 1))`);
    await db.query('COMMIT');
  } catch (e) { await db.query('ROLLBACK'); throw e; }
}
