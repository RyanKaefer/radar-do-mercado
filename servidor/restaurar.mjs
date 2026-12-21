// Confere ou restaura uma cópia de segurança das contas (o arquivo .radar baixado do repositório radar-backup).
//
//   node restaurar.mjs copia.radar CHAVE-BACKUP-RADAR.pem             só confere, num banco de teste na memória
//   node restaurar.mjs copia.radar CHAVE-BACKUP-RADAR.pem --gravar    grava no banco de DATABASE_URL, que precisa estar vazio

import {readFileSync} from 'node:fs';
import {abrirBanco} from './banco.mjs';
import {abrirCopia, restaurarCopia} from './copia.mjs';

const [arquivo, chave, opcao] = process.argv.slice(2);
if (!arquivo || !chave) { console.error('Uso: node restaurar.mjs <copia.radar> <chave.pem> [--gravar]'); process.exit(1); }
const gravar = opcao === '--gravar';
if (gravar && !process.env.DATABASE_URL) { console.error('Falta DATABASE_URL com o endereço do banco novo.'); process.exit(1); }

const copia = abrirCopia(readFileSync(arquivo), readFileSync(chave, 'utf8'));
console.log(`Cópia de ${new Date(copia.em).toLocaleString('pt-BR')}: ${copia.usuarios.length} contas, ${copia.usuarios.filter(u => u.progresso).length} com progresso salvo.`);
const db = await abrirBanco(gravar ? {url: process.env.DATABASE_URL} : {});
// Num banco de verdade as conexões são várias; a transação precisa de uma só.
const con = db.connect ? await db.connect() : db;
await restaurarCopia(con, copia);
const n = Number((await con.query('SELECT count(*) AS n FROM usuarios')).rows[0].n);
console.log(gravar ? `Pronto: ${n} contas gravadas no banco.` : `Tudo certo: ${n} contas voltaram num banco de teste. Nada foi alterado no ar.`);
process.exit(0);
