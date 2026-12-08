// Testes do motor de regras. Rodar: node ferramentas/radar/teste.mjs
import assert from 'node:assert/strict';
import { estagio, clubesNoTitulo, jogadorDeElenco, jogadorDesconhecido, origemNoTitulo, negociacaoExistente, valor, redigir, chave, posicaoDoTitulo } from './motor.mjs';

let n = 0;
const ok = (nome, f) => { try { f(); n++; } catch (e) { console.error('FALHOU:', nome, '\n ', e.message); process.exitCode = 1; } };

// --- estágio ---
const E = [
  ['Vasco anuncia a contratação de Carlos Vinícius', 3],
  ['Zenit oficializa venda de Robert Renan ao Vasco', 3],
  ['Eduardo Ribeiro acerta com o Vila Nova para 2027', 2],
  ['Vasco encaminha a compra de Cuiabano', 2],
  ['Atacante deve ser anunciado pelo Palmeiras nesta semana', 2],
  ['Corinthians recebe proposta do Napoli por André', 1],
  ['Vasco avança na negociação com o Al-Hilal por Kaio César', 1],
  ['Flamengo monitora situação de Yuri Alberto', 0],
  ['Cruzeiro tem interesse em Gregore', 0],
  ['Palmeiras pode acertar com volante do Inter', 1],
];
for (const [t, st] of E) ok('estágio: ' + t, () => assert.equal(estagio(t).st, st));

const D = ['Pai de Jean Lucas desmente ida do meia para o Vasco', 'Athletico desiste de Jajá', 'Yuri Alberto renova com o Corinthians até 2030', 'Negociação esfria e Flamengo recua por atacante'];
for (const t of D) ok('desmentido: ' + t, () => assert.equal(estagio(t).desmente, true));
ok('"não descarta" não é desmentido', () => assert.notEqual(estagio('Santos não descarta proposta por Gabigol').desmente, true));

const I = ['Mercado da bola: veja quem chega e quem sai do Flamengo', 'Vasco vai contratar mais um atacante?', 'Cruzeiro anuncia novo técnico para 2027', 'Santos recusa proposta por lateral', 'Vasco vence o Bahia fora de casa', 'Flamengo sub-20 anuncia reforço'];
for (const t of I) ok('ignora: ' + t, () => assert.ok(estagio(t).ignorar));

// --- clubes ---
ok('dois clubes em ordem', () => assert.deepEqual(clubesNoTitulo('Vasco negocia com o Corinthians por Kaio César'), ['vas', 'cor']));
ok('Santos sobrenome não é clube', () => assert.deepEqual(clubesNoTitulo('Flamengo fecha com Douglas Santos'), ['fla']));
ok('Santos clube', () => assert.deepEqual(clubesNoTitulo('Gabigol deve ficar no Santos'), ['san']));
ok('Santos no começo', () => assert.deepEqual(clubesNoTitulo('Santos negocia com atacante'), ['san']));
ok('Atlético-MG', () => assert.deepEqual(clubesNoTitulo('Atlético-MG acerta com Fausto Vera'), ['cam']));
ok('Vitória substantivo', () => assert.deepEqual(clubesNoTitulo('Palmeiras busca vitória e reforço'), ['pal']));

// --- jogador ---
const ELENCOS = { cor: [['Yuri Alberto', 'A'], ['André', 'M'], ['Hugo Souza', 'G']], vas: [['Cuiabano', 'D'], ['Léo Jardim', 'G']], cam: [['Fred', 'M']] };
ok('elenco: nome composto', () => assert.equal(jogadorDeElenco('Flamengo monitora Yuri Alberto', ELENCOS).nome, 'Yuri Alberto'));
ok('elenco: nome fraco sem contexto', () => assert.equal(jogadorDeElenco('Napoli quer André', ELENCOS), null));
ok('elenco: nome fraco com contexto', () => assert.equal(jogadorDeElenco('Napoli quer André', ELENCOS, ['cor']).nome, 'André'));
ok('desconhecido: posição + nome', () => assert.equal(jogadorDesconhecido('Vila Nova acerta com o lateral Eduardo Ribeiro, do Paysandu'), 'Eduardo Ribeiro'));
ok('desconhecido: contratação de', () => assert.equal(jogadorDesconhecido('Athletico prepara oferta pela contratação de Johan Carbonero'), 'Johan Carbonero'));
ok('desconhecido: não confunde clube', () => assert.equal(jogadorDesconhecido('Vasco negocia com Corinthians'), null));
ok('origem', () => assert.equal(origemNoTitulo('Vila Nova acerta com o lateral Eduardo Ribeiro, do Paysandu', 'Eduardo Ribeiro'), 'Paysandu'));
ok('posição', () => assert.equal(posicaoDoTitulo('Vila Nova acerta com o lateral-direito Eduardo'), 'Lateral-direito'));

// --- negociação existente ---
const R = [{ k: 'and', p: 'André', fr: 'cor', to: 'Napoli (ITA)' }, { k: 'kce', p: 'Kaio César', fr: 'cor', to: 'vas' }, { k: 'ner', p: 'David Neres', fr: 'Napoli (ITA)', to: 'sao' }, { k: 'ner', p: 'David Neres', fr: 'Napoli (ITA)', to: 'pal' }];
const nome = x => x.replace(/ \(.*\)$/, '');
ok('existente: André ao Napoli', () => assert.equal(negociacaoExistente('Napoli aumenta proposta por André', R, nome, ['cor']).k, 'and'));
ok('existente: André sem destino não casa', () => assert.equal(negociacaoExistente('André marca e Corinthians vence', R, nome, ['cor']), null));
ok('existente: escolhe o destino certo', () => assert.equal(negociacaoExistente('Palmeiras faz proposta por David Neres', R, nome).to, 'pal'));

// --- valor, texto e chave ---
ok('valor €', () => assert.equal(valor('Vasco oferece € 6 milhões por atacante'), '€ 6 mi'));
ok('valor por extenso', () => assert.equal(valor('Proposta de 15 milhões de euros por André'), '€ 15 mi'));
ok('valor R$', () => assert.equal(valor('Negócio de R$ 100 milhões'), 'R$ 100 mi'));
ok('texto não copia manchete', () => { const t = 'Vasco faz proposta de € 6 milhões por Kaio César'; const s = redigir({ st: 1, jogador: 'Kaio César', de: 'Corinthians', para: 'Vasco', titulo: t }); assert.notEqual(s, t); assert.match(s, /Vasco fez proposta por Kaio César, do Corinthians\. Valor citado: € 6 mi\./); });
ok('chave livre', () => assert.equal(chave('Eduardo Ribeiro', new Set(['rib'])), 'edu'));

// --- X (API oficial) ---
const { consultas, lerResposta, textoDoPost } = await import('./x.mjs');
const CONTAS = ['geglobo', 'lancenet', 'SportsCenterBR', 'novaesrocha1', 'futebol_info', 'newscolina', 'fla_infos', 'EuroFootballRu', 'TMtr_news', 'GremioTimeLine', 'venecasagrande', 'jorgenicola', 'UOLEsporte', 'ESPNBrasil', 'gazetaesportiva', 'TNTSportsBR'];
ok('X: consultas cabem no limite e cobrem todas as contas', () => { const Q = consultas(CONTAS); assert.ok(Q.every(q => q.length <= 480)); for (const c of CONTAS) assert.ok(Q.some(q => q.includes('from:' + c + ' ') || q.includes('from:' + c + ')'))); });
ok('X: consulta exclui retweet e resposta', () => assert.match(consultas(['geglobo'])[0], /-is:retweet -is:reply$/));
ok('X: limpa link, emoji e arroba', () => assert.equal(textoDoPost('🚨 Vasco fecha a contratação de Carlos Vinícius para 2027 ⚫⚪ @VascodaGama #Vasco https://t.co/abc'), 'Vasco fecha a contratação de Carlos Vinícius para 2027 VascodaGama Vasco'));
const RESP = { data: [{ id: '2123475210775261539', author_id: '9', created_at: '2026-11-19T18:00:00.000Z', text: 'Vasco fecha a contratação de Carlos Vinícius para 2027 https://t.co/x' }], includes: { users: [{ id: '9', username: 'geglobo', name: 'ge' }] } };
ok('X: resposta vira item do coletor', () => { const [i] = lerResposta(RESP); assert.equal(i.host, '@geglobo'); assert.equal(i.link, 'https://x.com/geglobo/status/2123475210775261539'); assert.equal(i.tipo, 'x'); assert.equal(estagio(i.titulo).st, 3); assert.deepEqual(clubesNoTitulo(i.titulo), ['vas']); });
ok('X: resposta vazia', () => assert.deepEqual(lerResposta({ meta: { result_count: 0 } }), []));

console.log(process.exitCode ? 'Há falhas.' : `${n} testes passaram.`);
