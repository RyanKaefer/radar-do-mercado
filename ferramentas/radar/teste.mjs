// Testes do motor de regras. Rodar: node ferramentas/radar/teste.mjs
import { diasNovos, travas } from './cotacao.mjs';
import assert from 'node:assert/strict';
import { pareceTroca, acharTroca, redigirTroca } from './troca.mjs';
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
const xmod = await import('./x.mjs');
const { consultas, lerResposta, textoDoPost } = xmod;
const CONTAS = ['geglobo', 'lancenet', 'SportsCenterBR', 'novaesrocha1', 'futebol_info', 'newscolina', 'fla_infos', 'EuroFootballRu', 'TMtr_news', 'GremioTimeLine', 'venecasagrande', 'jorgenicola', 'UOLEsporte', 'ESPNBrasil', 'gazetaesportiva', 'TNTSportsBR'];
ok('X: consultas cabem no limite e cobrem todas as contas', () => { const Q = consultas(CONTAS); assert.ok(Q.every(q => q.length <= 480)); for (const c of CONTAS) assert.ok(Q.some(q => q.includes('from:' + c + ' ') || q.includes('from:' + c + ')'))); });
ok('X: consulta exclui retweet e resposta', () => assert.match(consultas(['geglobo'])[0], /-is:retweet -is:reply$/));
ok('X: limpa link, emoji e arroba', () => assert.equal(textoDoPost('🚨 Vasco fecha a contratação de Carlos Vinícius para 2027 ⚫⚪ @VascodaGama #Vasco https://t.co/abc'), 'Vasco fecha a contratação de Carlos Vinícius para 2027 VascodaGama Vasco'));
const RESP = { data: [{ id: '2123475210775261539', author_id: '9', created_at: '2026-11-19T18:00:00.000Z', text: 'Vasco fecha a contratação de Carlos Vinícius para 2027 https://t.co/x' }], includes: { users: [{ id: '9', username: 'geglobo', name: 'ge' }] } };
ok('X: resposta vira item do coletor', () => { const [i] = lerResposta(RESP); assert.equal(i.host, '@geglobo'); assert.equal(i.link, 'https://x.com/geglobo/status/2123475210775261539'); assert.equal(i.tipo, 'x'); assert.equal(estagio(i.titulo).st, 3); assert.deepEqual(clubesNoTitulo(i.titulo), ['vas']); });
ok('X: resposta vazia', () => assert.deepEqual(lerResposta({ meta: { result_count: 0 } }), []));
const SEM_CONTAS = { data: RESP.data };
ok('X: nome da conta vem do estado, sem pedir à API', () => { const [i] = lerResposta(SEM_CONTAS, { 9: 'geglobo' }); assert.equal(i.host, '@geglobo'); assert.equal(i.link, 'https://x.com/geglobo/status/2123475210775261539'); });
ok('X: post de conta ainda sem nome fica de fora', () => assert.deepEqual(lerResposta(SEM_CONTAS, {}), []));
ok('X: só pede o nome de conta nova', () => { const { autoresNovos } = xmod; assert.deepEqual(autoresNovos(SEM_CONTAS, {}), ['9']); assert.deepEqual(autoresNovos(SEM_CONTAS, { 9: 'geglobo' }), []); });

// --- foto buscada à parte ---
const { paginaDeJogador, fotoDaWikipedia } = await import('./foto.mjs');
const PAG = { title: 'Álex Arce (futebolista)', description: 'futebolista paraguaio', pageimage: 'Alex_Arce.jpg', thumbnail: { source: 'https://upload.wikimedia.org/a/Alex_Arce.jpg?utm_source=x', width: 800 } };
ok('foto: Wikipédia só se for futebolista com esse nome', () => { assert.ok(paginaDeJogador(PAG, 'Alex Arce')); assert.ok(!paginaDeJogador({ ...PAG, description: 'político paraguaio' }, 'Alex Arce')); assert.ok(!paginaDeJogador({ ...PAG, title: 'Alex Arce Silva' }, 'Alex Arce')); });
ok('foto: Wikipédia sem imagem ou com imagem que não é foto fica de fora', () => { assert.ok(!paginaDeJogador({ ...PAG, thumbnail: undefined }, 'Alex Arce')); assert.ok(!paginaDeJogador({ ...PAG, thumbnail: { source: 'https://upload.wikimedia.org/a/Bandeira.svg', width: 800 } }, 'Alex Arce')); });
const { mesmoClube, escolherDoCadastro } = await import('./foto.mjs');
ok('foto: clube do cadastro bate com o da notícia', () => { assert.ok(mesmoClube('Bragantino', 'Red Bull Bragantino')); assert.ok(mesmoClube('Inter Miami (EUA)', 'Inter Miami CF')); assert.ok(mesmoClube('Avaí', 'Avaí FC')); assert.ok(!mesmoClube('Inter', 'Inter Miami')); assert.ok(!mesmoClube('Goiás', 'Avaí')); });
const CAD = [{ strSport: 'Soccer', strPlayer: 'Telasco Segovia', strTeam: 'Inter Miami', strPosition: 'Central Midfield', strCutout: 'https://x/c.png', strThumb: 'https://x/t.jpg', idPlayer: '1' }];
ok('foto: cadastro com clube atual usa o retrato recortado', () => { const e = escolherDoCadastro(CAD, 'Telasco Segovia', ['Inter Miami', 'Vasco'], ''); assert.equal(e.img, 'https://x/c.png'); assert.ok(e.clubeBate && e.recorte); });
ok('foto: outro clube só vale se a posição conferir', () => { assert.equal(escolherDoCadastro(CAD, 'Telasco Segovia', ['Casa Pia', 'Vasco'], ''), null); assert.equal(escolherDoCadastro(CAD, 'Telasco Segovia', ['Casa Pia', 'Vasco'], 'Goleiro'), null); assert.equal(escolherDoCadastro(CAD, 'Telasco Segovia', ['Casa Pia', 'Vasco'], 'Meia').clubeBate, false); });
ok('foto: homônimo e outro esporte ficam de fora', () => { assert.equal(escolherDoCadastro([{ ...CAD[0], strPlayer: 'Mato Jajalo' }], 'Jajá', ['Remo'], ''), null); assert.equal(escolherDoCadastro([{ ...CAD[0], strSport: 'Basketball' }], 'Telasco Segovia', ['Inter Miami'], ''), null); assert.equal(escolherDoCadastro([{ ...CAD[0], strCutout: '', strThumb: '' }], 'Telasco Segovia', ['Inter Miami'], ''), null); });
const { citaJogador, manchetePoucoUtil, maisDeUmJogador, escolherMaterias, fotoDaPagina, legendaConfirma } = await import('./foto.mjs');
ok('foto em campo: manchete precisa citar o nome inteiro', () => { assert.ok(citaJogador('LDU recusa proposta do Corinthians por Alex Arce', 'Alex Arce')); assert.ok(citaJogador('Andres Gomez perto do Vasco', 'Andrés Gómez')); assert.ok(!citaJogador('Vasco mira venezuelano que é companheiro de Messi', 'Telasco Segovia')); assert.ok(!citaJogador('Alex Arcelino renova', 'Alex Arce')); });
ok('foto em campo: escalação, ausência e jogo ficam de fora', () => { assert.ok(manchetePoucoUtil('Sem Andrés Gómez e com Colidio no banco, Vasco divulga escalação', 'Andrés Gómez')); assert.ok(manchetePoucoUtil('Bragantino 2x1 Fluminense: melhores momentos, com Tiago Volpi', 'Tiago Volpi')); assert.ok(!manchetePoucoUtil('Vasco abre conversas com Tiago Volpi, do Bragantino', 'Tiago Volpi')); });
ok('foto em campo: manchete com dois jogadores fica de fora', () => { assert.ok(maisDeUmJogador('Palmeiras define Danilo e David Neres como primeiros alvos', 'David Neres')); assert.ok(maisDeUmJogador('David Neres e Danilo na mira', 'David Neres')); assert.ok(!maisDeUmJogador('Athletico sonda Raphael Veiga, e Palmeiras define futuro do meia', 'Raphael Veiga'));assert.ok(!maisDeUmJogador('Alvo do Palmeiras, David Neres marca e decide', 'David Neres')); });
const MAT = [{ titulo: 'Alex Arce marca três', link: 'https://a.com/1', data: 5 }, { titulo: 'Alex Arce na mira', link: 'https://a.com/2', data: 9 }, { titulo: 'Alex Arce de novo', link: 'https://desconhecido.com/3', data: 99 }, { titulo: 'LDU vence', link: 'https://a.com/4', data: 99 }];
ok('foto em campo: só fonte confiável sobre o jogador, a mais nova primeiro', () => assert.deepEqual(escolherMaterias(MAT, 'Alex Arce', h => h === 'a.com' ? { n: 'A', w: 30 } : null, u => new URL(u).hostname).map(m => m.link), ['https://a.com/2', 'https://a.com/1']));
const HTML = '<meta property="og:image" content="https://cdn.x/fotos/arce-gol.jpg?w=1200"><figure><img src="https://cdn.x/fotos/arce-gol.jpg" alt="Alex Arce comemora"><figcaption>Arce comemora gol pela LDU. <b>Foto: Fulano/LDU</b></figcaption></figure>';
ok('foto em campo: lê imagem e legenda da matéria', () => { const f = fotoDaPagina(HTML); assert.equal(f.img, 'https://cdn.x/fotos/arce-gol.jpg?w=1200'); assert.ok(f.legendas.some(l => /Arce comemora gol pela LDU/.test(l))); assert.ok(f.legendas.includes('Alex Arce comemora')); });
ok('foto em campo: legenda confirma pelo nome ou sobrenome longo', () => { assert.ok(legendaConfirma(['Segovia em ação pelo Inter Miami'], 'Telasco Segovia')); assert.ok(legendaConfirma(['Tiago Volpi no treino'], 'Tiago Volpi')); assert.ok(!legendaConfirma(['Leila Pereira, presidente do Palmeiras'], 'David Neres')); assert.ok(!legendaConfirma(['Vera Cruz inaugura estádio'], 'Fausto Vera')); assert.ok(!legendaConfirma([], 'Alex Arce')); });
const { janela, fechada } = await import('./rosto.mjs');
const R1 = [{ x: 0.70, y: 0.10, w: 0.08, h: 0.20 }];
ok('enquadramento: foto deitada mantém a altura inteira e segue o jogador', () => { const j = janela(1600, 900, R1); assert.deepEqual([j.top, j.height, j.width], [0, 900, 720]); assert.ok(j.left <= 0.70 * 1600 && j.left + j.width >= 0.78 * 1600); assert.ok(j.left + j.width <= 1600); });
ok('enquadramento: foto em pé mantém a largura inteira', () => { const j = janela(800, 1600, [{ x: 0.4, y: 0.5, w: 0.2, h: 0.1 }]); assert.deepEqual([j.left, j.width, j.height], [0, 800, 1000]); assert.ok(j.top >= 0 && j.top + j.height <= 1600); });
ok('enquadramento: sem rosto, rosto minúsculo ou duas pessoas em destaque não servem', () => { assert.equal(janela(1600, 900, []), null); assert.equal(janela(1600, 900, [{ x: 0.5, y: 0.5, w: 0.01, h: 0.02 }]), null); assert.equal(janela(1600, 900, [R1[0], { x: 0.2, y: 0.1, w: 0.07, h: 0.18 }]), null); assert.ok(janela(1600, 900, [R1[0], { x: 0.2, y: 0.1, w: 0.03, h: 0.07 }])); });
ok('enquadramento: close só do rosto é foto fechada; peito para cima não é', () => { const K = [{ x: 0.35, y: 0.12, w: 0.29, h: 0.74 }], A = [{ x: 0.49, y: 0.14, w: 0.10, h: 0.28 }]; assert.ok(fechada(300, K, janela(615, 300, K))); assert.ok(!fechada(630, A, janela(1200, 630, A))); const P = [{ x: 0.2, y: 0.1, w: 0.6, h: 0.35 }]; assert.ok(fechada(1600, P, janela(800, 1600, P))); });
const umaPalavra = await fotoDaWikipedia('Lescano');
ok('foto: nome de uma palavra só não é buscado', () => assert.equal(umaPalavra, null));

// --- esfriamento ---
const { trazNovidade, abrirEspaco } = await import('./motor.mjs');
const { lerSite } = await import('./site.mjs');
const DD = 86400000, HOJE = Date.UTC(2027, 0, 20, 12);
const visto = (...src) => {
  const auto = { now: HOJE, fora: {}, fotos: {}, fontes: { a: { n: 'A', w: 40 }, b: { n: 'B', w: 30 } }, neg: [{ id: 'zzt>gre', k: 'zzt', to: 'gre', novo: { p: 'Teste', pos: 'Meia', fr: 'pal', to: 'gre' }, src: src.map(([h, dias, st]) => ({ h, d: HOJE - dias * DD, st, t: 'x', u: 'https://a/' })) }] };
  return lerSite(auto).R.find(r => r.k === 'zzt');
};
ok('esfria: nota cheia até 7 dias sem notícia', () => { assert.equal(visto(['a', 0, 1]).cf, 58); assert.equal(visto(['a', 7, 1]).cf, 58); });
ok('esfria: depois disso cai 3 pontos por dia', () => { assert.equal(visto(['a', 8, 1]).cf, 55); assert.equal(visto(['a', 14, 1]).cf, 37); });
ok('esfria: sondagem e negociação saem com 15 dias', () => { assert.ok(!visto(['a', 15, 1])); assert.ok(!visto(['a', 15, 0])); });
ok('esfria: acerto aguenta mais e sai com 30 dias', () => { assert.equal(visto(['a', 10, 2]).cf, 70); assert.equal(visto(['a', 12, 2]).cf, 64); assert.ok(visto(['a', 29, 2]).cf >= 5); assert.ok(!visto(['a', 30, 2])); });
ok('esfria: assinado nunca sai nem perde nota', () => { const r = visto(['a', 60, 3]); assert.equal(r.cf, 100); });
ok('esfria: notícia nova traz de volta', () => { const r = visto(['a', 40, 1], ['b', 0, 1]); assert.equal(r.st, 1); assert.equal(r.fr0, 0); });
ok('esfria: estágio desce quando o relato alto é antigo', () => { assert.equal(visto(['a', 12, 2], ['b', 1, 0]).st, 0); assert.equal(visto(['a', 5, 2], ['b', 1, 0]).st, 2); assert.equal(visto(['a', 30, 3], ['b', 1, 1]).st, 3); });
ok('esfria: o robô continua enxergando a negociação parada', () => assert.ok(lerSite().R.length > lerSite({ now: HOJE + 365 * DD, fontes: {}, neg: [], fora: {}, fotos: {} }).R.length));
const FT = [{ h: 'a', d: HOJE - 5 * DD, st: 1 }];
ok('novidade: mesma fonte só conta se o assunto estava parado', () => { assert.ok(trazNovidade(FT, { h: 'a', st: 1, d: HOJE })); assert.ok(!trazNovidade(FT, { h: 'a', st: 1, d: HOJE - 4 * DD })); assert.ok(trazNovidade(FT, { h: 'a', st: 2, d: HOJE - 4 * DD })); assert.ok(trazNovidade(FT, { h: 'b', st: 0, d: HOJE - 4 * DD })); });
ok('novidade: mesma fonte pode trazer de volta uma retirada', () => { assert.ok(trazNovidade(FT, { h: 'a', st: 1, d: HOJE - 4 * DD }, { d: HOJE - 4.5 * DD })); assert.ok(!trazNovidade(FT, { h: 'a', st: 1, d: HOJE - 4.8 * DD }, { d: HOJE - 4.5 * DD })); });
ok('novidade: lista cheia perde a mais antiga de fonte repetida', () => { const s = [{ h: 'b', d: 1 }, { h: 'a', d: 2 }, { h: 'a', d: 3 }]; abrirEspaco(s, 3); assert.deepEqual(s.map(x => x.d), [1, 3]); const u = [{ h: 'b', d: 1 }, { h: 'a', d: 2 }]; abrirEspaco(u, 2); assert.deepEqual(u.map(x => x.d), [2]); });

// --- manchete em relação à negociação (casos reais de dezembro de 2026) ---
const { avaliar } = await import('./motor.mjs');
const { lerMateria, conferirMateria } = await import('./materia.mjs');
const NC = { fla: 'Flamengo', cor: 'Corinthians', san: 'Santos', cap: 'Athletico-PR', cru: 'Cruzeiro', pal: 'Palmeiras', gre: 'Grêmio', vas: 'Vasco', mir: 'Mirassol', bah: 'Bahia', sao: 'São Paulo', vit: 'Vitória', flu: 'Fluminense', rbb: 'Bragantino', juv: 'Juventude', cam: 'Atlético-MG', for: 'Fortaleza' };
const av = (t, jogador, fr, to, o) => { const r = avaliar(t, { jogador, fr, to, nome: x => NC[x] || String(x).replace(/ \(.*\)$/, '') }, o); return r.ignorar ? 'ignora' : r.desmente ? 'recuo' : r.st + (r.fraco ? 'f' : ''); };
for (const [t, j, fr, to, esp] of [
  ['Yuri Alberto é oferecido ao Flamengo após acordo com o Corinthians', 'Yuri Alberto', 'cor', 'fla', '0'],
  ['Acordo de Yuri Alberto com o Corinthians muda o cenário do mercado para o Flamengo', 'Yuri Alberto', 'cor', 'fla', 'ignora'],
  ['Flamengo recebe sinal verde para avaliar contratação de Yuri Alberto', 'Yuri Alberto', 'cor', 'fla', '0'],
  ['Yuri Alberto entra em pauta no Flamengo, que avalia o centroavante com cautela', 'Yuri Alberto', 'cor', 'fla', '0'],
  ['Bruno Rodrigues se despede de Palmeiras e Cruzeiro e é anunciado pelo Grêmio', 'Bruno Rodrigues', 'pal', 'cru', 'recuo'],
  ['Bruno Rodrigues se despede de Palmeiras e Cruzeiro e é anunciado pelo Grêmio', 'Bruno Rodrigues', 'pal', 'gre', '3'],
  ['Grêmio anuncia contratação de Bruno Rodrigues, ex-Cruzeiro e Palmeiras, até 2029', 'Bruno Rodrigues', 'pal', 'gre', '3'],
  ['Ituano oficializa a chegada do zagueiro Jhonnathan, ex-Santos e Chapecoense', 'Santos', 'cap', 'san', 'ignora'],
  ['Santos apresenta documentos à Prefeitura e prevê retomada de obras na Vila', 'Santos', 'cap', 'san', 'ignora'],
  ['Zenit decide exercer opção de renovação de Douglas Santos até 2028', 'Santos', 'cap', 'san', 'ignora'],
  ['Vasco aceita proposta do Mirassol por Spinelli, mas atacante ainda avalia saída', 'Spinelli', 'vas', 'mir', '1'],
  ['Mirassol apresenta proposta ao Vasco por Spinelli', 'Spinelli', 'vas', 'mir', '1'],
  ['Bahia se acerta com o Internacional e fica perto de anunciar Bruno Gomes', 'Bruno Gomes', 'Internacional (Série B)', 'bah', '2'],
  ['Palmeiras contrata Lucas Barbosa como reforço para 2027', 'Lucas Barbosa', 'rbb', 'pal', '3f'],
  ['Palmeiras encaminha a contratação do atacante Lucas Barbosa, do Bragantino', 'Lucas Barbosa', 'rbb', 'pal', '2'],
  ['Baralhas é sondado pelo São Paulo, mas Vitória descarta venda', 'Baralhas', 'vit', 'sao', 'ignora'],
  ['Mirassol avalia empréstimo do meia Lima, fora dos planos do Fluminense para 2027', 'Lima', 'flu', 'mir', '0'],
  ['Longe de Kaio César, Vasco mira Matheus Gonçalves, ex-Flamengo, para reforçar o ataque', 'Kaio César', 'cor', 'vas', 'recuo'],
  ['Além de Martinelli, Palmeiras tem interesse em outro jogador do Fluminense', 'Martinelli', 'flu', 'pal', 'ignora'],
  ['Clube da Série A encaminha contratação de Bruno Rodrigues, atacante do Cruzeiro', 'Bruno Rodrigues', 'pal', 'cru', 'ignora'],
  ['Proposta do Santos Laguna por Nuno Moreira é de 1,5 milhão de euros', 'Nuno Moreira', 'vas', 'san', 'ignora'],
  ['David Neres perto de deixar o Napoli: Palmeiras negocia', 'David Neres', 'Napoli (ITA)', 'pal', '1'],
  ['Corinthians busca acordo com empresário e Napoli para receber ao menos 50% da venda de André', 'André', 'cor', 'Napoli (ITA)', '1'],
  ['Palmeiras interrompe negociação por Danilo e avalia Hércules', 'Hércules', 'flu', 'pal', '0'],
  ['Palmeiras interrompe negociação por Danilo e avalia Hércules', 'Danilo', 'Botafogo (Série B)', 'pal', 'recuo'],
  // manchete com vários assuntos: o acerto e o valor de um jogador não passam para outro
  ['Palmeiras hoje: contratação de Lucas Barbosa encaminhada, limite de R$ 93 milhões por Danilo, desistência de Kaio e saída de Micael', 'Danilo', 'Botafogo (Série B)', 'pal', 'ignora'],
  // proposta oficial é proposta
  ['Santos faz proposta oficial por Jacy, do Coritiba', 'Jacy', 'cfc', 'san', '1'],
  ['Palmeiras oficializa oferta por Lucas Barbosa, do Bragantino', 'Lucas Barbosa', 'rbb', 'pal', '1'],
  ['Santos oficializa a contratação de Jacy, do Coritiba', 'Jacy', 'cfc', 'san', '3'],
  ['Perto de ser anunciado como reforço, Lucas Barbosa posa com ídolo do Palmeiras', 'Lucas Barbosa', 'rbb', 'pal', '2'],
  ['Yuri Alberto faz exigência para assinar com o Flamengo', 'Yuri Alberto', 'cor', 'fla', '1'],
  ['Yuri Alberto aceita proposta e assina com o Flamengo', 'Yuri Alberto', 'cor', 'fla', '3'],
  ['Santos avança por pré-contrato com Emerson Palmieri', 'Emerson Palmieri', 'Olympique de Marselha (FRA)', 'san', '1'],
  ['Emerson Palmieri acerta pré-contrato com o Santos', 'Emerson Palmieri', 'Olympique de Marselha (FRA)', 'san', '2'],
  // quem vende é o clube atual
  ['Coritiba encaminha venda de Jamerson ao Vitória', 'Jamerson', 'vit', 'cfc', 'ignora'],
  ['Coritiba encaminha venda de Jamerson ao Vitória', 'Jamerson', 'cfc', 'vit', '2'],
  ['Coritiba aceita proposta do Vitória e encaminha venda de Jamerson', 'Jamerson', 'vit', 'cfc', 'ignora'],
]) ok('leitura: ' + j + ' → ' + to + ': ' + t, () => assert.equal(av(t, j, fr, to), esp));
ok('leitura: negociação nova não junta partes soltas da manchete', () => { assert.equal(av('Galo se aproxima de Cadu Santoro, e Cruzeiro aguarda proposta por Otávio', 'Otávio', 'cru', 'cam', { estrito: true }), 'ignora'); assert.equal(av('Palmeiras negocia empréstimo de Roger, joia do Grêmio', 'Roger', 'gre', 'pal', { estrito: true }), '1'); });
ok('leitura: jogador com nome de clube exige a posição', () => { const el = { cap: [['Santos', 'G']] }; assert.equal(jogadorDeElenco('Santos negocia zagueiro com o Athletico-PR', el, ['san', 'cap'], ['san', 'cap']), null); assert.equal(jogadorDeElenco('Goleiro Santos deixa o Athletico-PR', el, ['cap'], ['cap']).nome, 'Santos'); });

// --- texto da matéria ---
const pg = (corpo, data = '2026-12-20T10:00:00Z') => lerMateria(`<script type="application/ld+json">{"datePublished":"${data}"}</script>` + corpo.map(p => `<p>${p}</p>`).join('') + `<p>${'O clube segue o planejamento para a próxima temporada e trabalha no elenco. '.repeat(9)}</p>`);
const cf = (m, st, x = {}) => conferirMateria(m, { jogador: 'Lucas Barbosa', para: ['Palmeiras', 'Verdão'], st, dataFeed: Date.UTC(2026, 11, 20, 12), ...x });
ok('matéria: não cita o jogador ou o destino', () => { assert.equal(cf(pg(['O Palmeiras busca um meia para a temporada.']), 1).ok, false); assert.equal(cf(pg(['Lucas Barbosa é destaque do Bragantino.']), 1).ok, false); });
ok('matéria: antiga que voltou a circular', () => assert.equal(cf(pg(['O Palmeiras negocia com Lucas Barbosa.'], '2026-11-20T10:00:00Z'), 1).ok, false));
ok('matéria: "contrata" só vale assinado com anúncio no texto', () => { assert.equal(cf(pg(['O Palmeiras acertou a compra de Lucas Barbosa.']), 3, { fraco: true }).st, 2); assert.equal(cf(pg(['O Palmeiras anunciou Lucas Barbosa nesta segunda.']), 3, { fraco: true }).st, 3); });
ok('matéria: falta o anúncio', () => assert.equal(cf(pg(['Lucas Barbosa treina no Palmeiras.', 'O clube ainda não anunciou o atacante.']), 3).st, 2));
ok('matéria: ainda sem acordo e sem negociação', () => { assert.equal(cf(pg(['O Palmeiras avançou por Lucas Barbosa, mas ainda não há acordo.']), 2).st, 1); assert.equal(cf(pg(['Não há negociação do Palmeiras com Lucas Barbosa.']), 1).st, 0); });
ok('matéria: cautela vira aviso, não estágio', () => { const r = cf(pg(['O Palmeiras avalia Lucas Barbosa com cautela.']), 0); assert.ok(r.cautela && r.st === 0); });
ok('matéria: nunca aumenta o estágio', () => assert.equal(cf(pg(['O Palmeiras anunciou Lucas Barbosa.']), 0).st, 0));
ok('matéria: acento em HTML e lista', () => { const m = lerMateria('<li>Contrata&ccedil;&atilde;o de Alvari&ntilde;o pelo Botafogo-SP</li>'); assert.match(m.frases[0], /Contratação de Alvariño/); });
ok('matéria: bloqueada, vale a manchete, mas "contrata" cai para acerto', () => { assert.equal(cf({ completa: false }, 1).st, 1); assert.equal(cf({ completa: false }, 3, { fraco: true }).st, 2); });
ok('texto: oferecido, aceite e cautela', () => { assert.equal(redigir({ st: 0, jogador: 'Yuri Alberto', de: 'Corinthians', para: 'Flamengo', titulo: '', forma: 'oferecido', cautela: true }), 'Yuri Alberto, do Corinthians, foi oferecido ao Flamengo. O clube trata o assunto com cautela.'); assert.equal(redigir({ st: 1, jogador: 'Spinelli', de: 'Vasco', para: 'Mirassol', titulo: '', forma: 'aceite' }), 'Vasco aceita a proposta do Mirassol por Spinelli.'); });

// --- origem que não está na manchete (caso Melk, 30/12/2026: anúncio descartado porque o Ceará não está na Série A) ---
const { origemNaMateria } = await import('./materia.mjs');
const motorTodo = await import('./motor.mjs'), { destinoNoTitulo } = motorTodo;
const CO = [['gre', ['Grêmio']], ['juv', ['Juventude']], ['san', ['Santos']], ['sao', ['São Paulo']], ['cor', ['Corinthians']], ['Ceará', ['Ceará']], ['Remo (Série B)', ['Remo']]];
const or = (corpo, jogador, to) => origemNaMateria(pg(corpo, '2026-12-30T21:00:00Z'), { jogador, to, clubes: CO });
for (const [t, esp] of [
  ['Grêmio anuncia contratação de Melk', 'Melk'], ['Grêmio anuncia a contratação de Melk, ex-Ceará', 'Melk'], ['Grêmio oficializa contratação do meia-atacante Melk', 'Melk'],
  ['Grêmio oficializa Melk, destaque do Ceará, e reforça ataque para 2027 com aposta jovem', 'Melk'], ['Destaque na Série B pelo Ceará, Melk é anunciado como novo atleta do Grêmio', 'Melk'],
  ['Grêmio supera três rivais e fica perto de contratar Melk em definitivo', 'Melk'], ['Vasco pode contratar Corinthians', null],
]) ok('nome: ' + t, () => assert.equal(jogadorDesconhecido(t), esp));
ok('origem: destaque, idade e contratado do clube', () => { for (const t of ['Grêmio anuncia contratação de Melk, destaque do Ceará em 2026', 'Grêmio fecha com Melk, meia-atacante de 20 anos do Ceará', 'Grêmio anuncia o jovem meia-atacante Melk, contratado do Ceará']) assert.equal(origemNoTitulo(t, 'Melk'), 'Ceará', t); });
ok('origem: "ex-" e lista de clubes antigos não decidem', () => { assert.equal(origemNoTitulo('Juventude anuncia Vitor Bueno, ex-Santos e São Paulo, para a temporada 2027', 'Vitor Bueno'), null); assert.equal(origemNoTitulo('Grêmio anuncia Melk, destaque do Santos e São Paulo', 'Melk'), null); });
ok('origem na matéria: vínculo recente', () => {
  assert.equal(or(['O Grêmio anunciou, nesta quarta-feira, a contratação de Melk, de 20 anos, que estava no Ceará.'], 'Melk', 'gre'), 'Ceará');
  assert.equal(or(['O Grêmio oficializou a contratação do meia-atacante Melk, destaque do Ceará na temporada de 2026.'], 'Melk', 'gre'), 'Ceará');
  assert.equal(or(['Melk teve a rescisão contratual com o Ceará publicada no BID da CBF.'], 'Melk', 'gre'), 'Ceará');
});
ok('origem na matéria: o clube de outro jogador citado na mesma frase não passa para ele', () => {
  const BA = [...CO, ['bah', ['Bahia']], ['Botafogo (Série B)', ['Botafogo']]];
  const o2 = (corpo, jogador, to) => origemNaMateria(pg(corpo, '2026-12-30T21:00:00Z'), { jogador, to, clubes: BA });
  assert.equal(o2(['Além de Jair, o Botafogo também já encaminhou as contratações do lateral argentino Benedetti, ex-Estudiantes, e do atacante Ademir, que estava no Bahia.'], 'Jair', 'Botafogo (Série B)'), null);
  assert.equal(o2(['Vitor Bueno é o terceiro reforço.', 'O clube já tinha anunciado Edenilson, que estava no Botafogo.', 'Aos 32 anos, o jogador chega após não renovar seu contrato com o Remo.'], 'Vitor Bueno', 'juv'), null);
  assert.equal(o2(['O Juventude anunciou a contratação de Vitor Bueno.', 'Aos 32 anos, o jogador chega ao clube gaúcho sem custos, após não renovar seu contrato com o Remo, e assinou até dezembro.'], 'Vitor Bueno', 'juv'), 'Remo (Série B)');
  assert.equal(o2(['Vitor Bueno defendeu o Remo em 2026.'], 'Vitor Bueno', 'juv'), 'Remo (Série B)');
});
ok('origem na matéria: currículo, dúvida e texto fechado não valem', () => {
  assert.equal(or(['O Juventude anunciou Vitor Bueno.', 'Vitor Bueno passou por Santos e São Paulo.', 'Em 2021, Vitor Bueno deixou o São Paulo.'], 'Vitor Bueno', 'juv'), null);
  assert.equal(or(['Vitor Bueno, que estava no Santos, chega ao Juventude.', 'Vitor Bueno deixou o Remo.'], 'Vitor Bueno', 'juv'), null);
  assert.equal(or(['Fulano, que estava no Santos, conversou com Melk.', 'O Grêmio anunciou Melk.'], 'Vitor Bueno', 'juv'), null);
  assert.equal(origemNaMateria({ completa: false, frases: [] }, { jogador: 'Melk', to: 'gre', clubes: CO }), null);
});
ok('destino: vale o clube depois de "anunciado pelo"', () => { assert.equal(destinoNoTitulo('Artilheiro do Fortaleza em 2026, lateral-direito Maílton é anunciado pelo Vila Nova'), 'vno'); assert.equal(destinoNoTitulo('Destaque na Série B pelo Ceará, Melk é anunciado como novo atleta do Grêmio'), 'gre'); assert.equal(destinoNoTitulo('Grêmio anuncia contratação de Melk'), null); assert.equal(destinoNoTitulo('Ex-Grêmio, Pavón é anunciado em novo clube'), null); });

ok('grafia: acento diferente do site é a mesma pessoa', () => { const { acertarGrafia } = motorTodo; assert.equal(acertarGrafia('Lateral-direito Maílton é anunciado pelo Vila Nova', ['Mailton']), 'Lateral-direito Mailton é anunciado pelo Vila Nova'); assert.equal(acertarGrafia('Juventude anuncia Edenílson', ['Edenilson']), 'Juventude anuncia Edenilson'); assert.equal(acertarGrafia('Vitória vence', ['Vitoria']), 'Vitória vence'); assert.equal(acertarGrafia('Grêmio anuncia Melk', ['Mailton']), 'Grêmio anuncia Melk'); });

// --- jogador de qualquer clube, de qualquer liga ou sem clube ---
{
  const { lerNegocio, exNoTitulo, clubeNoComeco, foraDeCampo, redigir: red, SEM_CLUBE, NAO_INFORMADO, semOrigemReal } = motorTodo;
  const { ehJogador, estaSemClube, outroEsporte } = await import('./materia.mjs'), { homonimo } = await import('./foto.mjs');
  const elencos = { cam: [['Paulo Vitor', 'M']], juv: [['Gabriel Pinheiro', 'D']], sao: [['Bobadilla', 'M']], cor: [['Gui Negão', 'A']], vas: [['Jair', 'M']] };
  const externos = ['Botafogo (Série B)', 'Fortaleza (Série B)', 'Internacional (Série B)', 'Sport', 'Ceará', 'América-MG'];
  const ler = t => lerNegocio(t, { elencos, externos });
  const negocio = (t, nome, to, fr) => ok('negócio: ' + t, () => { const x = ler(t); assert.deepEqual([x.nome, x.to, x.fr || null], [nome, to, fr]); });
  negocio('Grêmio anuncia contratação de Melk', 'Melk', 'gre', null);
  negocio('Vila Nova encaminha a contratação do lateral Rafael Santos, do St. Louis City', 'Rafael Santos', 'vno', 'St. Louis City');
  negocio('Vasco negocia com o atacante Juan Pérez, do Deportivo Rionegro', 'Juan Pérez', 'vas', 'Deportivo Rionegro');
  negocio('Vasco prepara proposta para comprar Telasco Segovia, do Inter Miami', 'Telasco Segovia', 'vas', 'Inter Miami');
  negocio('Krasnodar apresenta proposta por Bobadilla, do São Paulo', 'Bobadilla', 'Krasnodar', 'sao');
  negocio('Grêmio negocia transferência de Ronald para o Santos', 'Ronald', 'san', 'gre');
  negocio('Vila Nova acerta com lateral-direito Ewerthon, que estava no Atlético-GO', 'Ewerthon', 'vno', 'Atlético-GO');
  ok('negócio: nacionalidade entre a posição e o nome', () => { assert.equal(jogadorDesconhecido('Botafogo anuncia a contratação do meia uruguaio Mateo Peralta, ex-Danubio'), 'Mateo Peralta'); assert.equal(jogadorDesconhecido('Botafogo anuncia jovem Mateo Peralta como reforço'), 'Mateo Peralta'); });
  ok('negócio: "ex-Vasco" não é o destino', () => assert.notEqual(ler('Botafogo anuncia Jair, ex-Vasco, como primeiro reforço').to, 'vas'));
  ok('negócio: "Revelação do" não é nome', () => assert.notEqual(jogadorDesconhecido('Revelação do Coritiba negocia com novo clube na Europa'), 'Revelação do Coritiba'));
  ok('negócio: o rival do clube citado não é o clube citado', () => assert.ok(avaliar('Vitor Bueno fecha com adversário do Athletico-PR na Série A', { jogador: 'Vitor Bueno', fr: 'Remo', to: 'cap', nome: x => x }, { estrito: true }).ignorar));
  ok('ex-clube: só quando é um', () => { assert.equal(exNoTitulo('Novorizontino encaminha a contratação do atacante Vinícius, ex-Náutico', 'Vinícius'), 'Náutico'); assert.equal(exNoTitulo('Juventude anuncia Vitor Bueno, ex-Santos e São Paulo', 'Vitor Bueno'), null); });
  ok('clube que o site não conhece', () => { assert.equal(clubeNoComeco('St. Louis City-EUA, da MLS'), 'St. Louis City'); assert.equal(clubeNoComeco('Deportivo Rionegro, da Colômbia'), 'Deportivo Rionegro'); assert.equal(clubeNoComeco('Brasil no ano que vem'), null); });
  ok('origem na matéria: clube desconhecido', () => assert.equal(origemNaMateria(pg(['O Vila Nova anunciou o lateral Rafael Santos, que estava no St. Louis City.'], '2026-12-29T12:00:00Z'), { jogador: 'Rafael Santos', to: 'vno', clubes: CO }), 'St. Louis City'));
  ok('sem clube', () => { assert.ok(estaSemClube(pg(['O Vasco negocia com o atacante João Teste.', 'O jogador está livre no mercado desde julho.']), 'João Teste')); assert.ok(!estaSemClube(pg(['O Vasco negocia com o atacante João Teste.']), 'João Teste')); assert.ok(semOrigemReal(SEM_CLUBE) && semOrigemReal(NAO_INFORMADO)); });
  ok('texto sem origem não inventa clube', () => { const a = { st: 1, jogador: 'João Teste', para: 'Vasco', titulo: 'Vasco negocia com João Teste' }; assert.ok(!/informado/i.test(red({ ...a, de: NAO_INFORMADO }))); assert.ok(/sem clube/.test(red({ ...a, de: SEM_CLUBE }))); });
  ok('é jogador: técnico, base e feminino não', () => { assert.ok(ehJogador(pg(['O Vasco anunciou o atacante João Teste.']), 'João Teste')); assert.ok(!ehJogador(pg(['O Vasco anunciou o técnico João Teste.']), 'João Teste')); assert.ok(!ehJogador(pg(['O Vasco anunciou o goleiro João Teste, de 16 anos.']), 'João Teste')); assert.ok(outroEsporte(pg(['O Vasco reforça o time feminino com a atacante Maria Teste.']))); });
  ok('fora de campo: a posição na manchete vale mais que "base"', () => { assert.ok(foraDeCampo('Fluminense assina contrato com novo patrocinador para o uniforme')); assert.ok(!foraDeCampo('Coritiba encaminha chegada de zagueiro da base do Fluminense')); assert.ok(foraDeCampo('Vasco anuncia técnico ex-zagueiro')); });
  ok('estágio: rescisão no BID não é assinatura', () => { assert.equal(estagio('Melk tem rescisão com Ceará publicada no BID e está perto de reforçar o Grêmio').st, 2); assert.equal(estagio('Melk aparece no BID e é novo jogador do Grêmio').st, 3); });
  ok('foto: homônimo de outro clube não serve', () => { assert.ok(homonimo('Inter encaminha contratação de Vitinho, destaque do Fortaleza', 'Vitinho', 'Internacional')); assert.ok(!homonimo('Vitinho marca e Inter vence', 'Vitinho', 'Internacional')); assert.ok(homonimo('Vitinho marca no Botafogo', 'Vitinho', 'Internacional')); assert.ok(!homonimo('Jair treina no Atlético-MG', 'Jair', 'Atlético-MG')); assert.ok(!homonimo('Bruno Rodrigues treina', 'Bruno Rodrigues', 'Cruzeiro')); });
}

// --- nota de negociação com uma fonte só, e negociação sem foto ---
{
  const DIA = 86400000, now = Date.UTC(2026, 11, 31, 15), F = (h, w) => ({ h, n: h, w, role: 'Portal', net: 'Portal', c: '#475569', url: 'https://' + h });
  const ler = src => lerSite({ now, fontes: { 'menor.x': F('menor.x', 26), 'menor2.x': F('menor2.x', 26), 'grande.x': F('grande.x', 40) }, fora: {}, fotos: {}, trava: {}, neg: [{ id: 'zzz>vas', k: 'zzz', to: 'vas', novo: { p: 'Fulano Teste', pos: 'Meia', fr: 'Clube não informado', to: 'vas' }, src: src.map(([h, st]) => ({ h, st, d: now - DIA / 2, t: 'x', u: 'https://' + h })) }] });
  const r = src => ler(src).R.find(x => x.k === 'zzz');
  ok('nota: um só veículo menor fica em 45, mesmo no acerto', () => { const x = r([['menor.x', 2]]); assert.equal(x.cf, 45); assert.equal(x.tp, 2); assert.ok(r([['menor.x', 0]]).cf < 45); });
  ok('nota: a segunda fonte ou um grande veículo tira o limite', () => { assert.ok(r([['menor.x', 2], ['menor2.x', 2]]).cf > 45); assert.ok(r([['grande.x', 2]]).cf > 45); });
  ok('sem foto e sem origem conhecida: a negociação aparece no site', () => { const d = ler([['menor.x', 1]]); assert.ok(!d.PH.zzz); assert.equal(d.cl(d.R.find(x => x.k === 'zzz').fr).n, 'Clube não informado'); });
}

// --- troca de jogadores ---
const EL = [['Pedro Gabriel', 'D'], ['Marlon', 'D'], ['Caio Paulista', 'D'], ['Amuzu', 'A']];
const tr = f => acharTroca(f, { jogador: 'Luiz Araújo', elenco: EL });
ok('troca: manchetes que pedem para abrir a matéria', () => { for (const t of ['Flamengo pede jovem da base do Grêmio para liberar Luiz Araújo', 'Isso ou negócio desfeito: Flamengo exige joia do Grêmio para liberar Luiz Araújo', 'Flamengo pede jogador em troca para liberar Luiz Araújo para o Grêmio', 'Grêmio aceita condição do Flamengo para contratar Luiz Araújo', 'Grêmio inclui jovem em tentativa de tirar Luiz Araújo do Flamengo']) assert.ok(pareceTroca(t), t); assert.ok(!pareceTroca('Grêmio negocia a contratação de Luiz Araújo, do Flamengo')); });
ok('troca: acha o outro jogador, a posição e o aceite', () => { const x = tr(['Flamengo pede joia para liberar Luiz Araújo', 'O Flamengo solicitou a inclusão do lateral-esquerdo Pedro Gabriel no negócio.', 'A diretoria do Grêmio aceitou os termos.', 'O atacante pediu alguns dias para responder.', 'Marlon e Caio Paulista são os concorrentes na posição.']); assert.deepEqual(x, { nome: 'Pedro Gabriel', letra: 'D', pos: 'Lateral-esquerdo', aceita: true, falta: true }); });
ok('troca: a manchete sozinha basta quando traz o nome', () => assert.equal(tr(['Grêmio aceita liberar Pedro Gabriel ao Flamengo para contratar Luiz Araújo']).nome, 'Pedro Gabriel'));
ok('troca: exigência citando os dois nomes', () => assert.equal(tr(['Grêmio aceita exigência do Flamengo por Luiz Araújo e Pedro Gabriel']).nome, 'Pedro Gabriel'));
ok('troca: pedido sem resposta não vira aceite', () => { const x = tr(['Flamengo pede Pedro Gabriel para liberar Luiz Araújo']); assert.equal(x.aceita, false); assert.equal(x.falta, false); });
ok('troca: recusa, só citação ou dois nomes não viram troca', () => { assert.equal(tr(['Luiz Araújo interessa.', 'O Grêmio não aceita incluir Pedro Gabriel na negociação.']), null); assert.equal(tr(['Grêmio negocia Luiz Araújo.', 'Pedro Gabriel disputa posição com Caio Paulista.']), null); assert.equal(tr(['Flamengo pede Pedro Gabriel para liberar Luiz Araújo', 'Outra ideia é incluir Caio Paulista na negociação.']), null); });
ok('troca: nome curto só com a posição', () => { assert.equal(tr(['Luiz Araújo no Grêmio.', 'O Flamengo pediu a inclusão de Marlon Santos.']), null); assert.equal(tr(['Luiz Araújo no Grêmio.', 'O Flamengo pediu a inclusão do lateral Marlon na troca.']).nome, 'Marlon'); });
ok('troca: texto dos dois cards', () => { const x = redigirTroca({ jogador: 'Luiz Araújo', outro: 'Pedro Gabriel', de: 'Flamengo', para: 'Grêmio', aceita: true, falta: true }); assert.equal(x.principal, 'Flamengo pede Pedro Gabriel para liberar Luiz Araújo, e o Grêmio aceita. Falta a resposta de Luiz Araújo.'); assert.equal(x.outro, 'Flamengo pede Pedro Gabriel, do Grêmio, em troca de Luiz Araújo. O Grêmio aceita. Falta a resposta de Luiz Araújo.'); });
ok('troca: aceitar a condição não é acerto com o jogador', () => { assert.equal(av('Grêmio aceita condição do Flamengo para contratar Luiz Araújo', 'Luiz Araújo', 'fla', 'gre'), '1'); assert.equal(av('Grêmio aceita liberar Pedro Gabriel ao Flamengo para contratar Luiz Araújo', 'Luiz Araújo', 'fla', 'gre'), '1'); });

// --- cotação ---
const bc = (d, v, tipoBoletim = 'Fechamento') => ({ dataHoraCotacao: d + ' 13:05:00.1', cotacaoVenda: v, tipoBoletim });
const tres = (d, e, u, g) => [[bc(d, e)], [bc(d, u)], [bc(d, g)]];
const cotA = { '2026-12-23': [6.04, 5.66, 7.21] };
ok('cotação: guarda o fechamento do dia novo', () => assert.deepEqual(diasNovos(tres('2026-12-24', 6.0765, 5.6779, 7.2609), cotA), { '2026-12-24': [6.0765, 5.6779, 7.2609] }));
ok('cotação: dia já guardado não muda', () => assert.deepEqual(diasNovos(tres('2026-12-23', 6.5, 5.9, 7.5), cotA), {}));
ok('cotação: parcial do dia e moeda faltando ficam de fora', () => { assert.deepEqual(diasNovos([[bc('2026-12-24', 6, 'Intermediário')], [bc('2026-12-24', 5.6)], [bc('2026-12-24', 7.2)]], cotA), {}); assert.deepEqual(diasNovos([], cotA), {}); });
ok('cotação: salto absurdo não entra', () => assert.deepEqual(diasNovos(tres('2026-12-24', 60.7, 5.6, 7.2), cotA), {}));
ok('cotação: só acerto tem dia travado', () => assert.deepEqual(travas([{ k: 'a', to: 'vas', st: 2, ac: '2026-12-10' }, { k: 'b', to: 'vas', st: 1, ac: null }]), { 'a>vas': '2026-12-10' }));
{
  const DIA = 86400000, now = Date.UTC(2026, 11, 25, 15), f = (d, st, o = {}) => ({ h: 'ge.globo.com', d: Date.UTC(2026, 11, d, 15), st, t: 'x', u: 'https://ge.globo.com/' + d, ...o });
  const ler = (src, trava) => lerSite({ now, fontes: {}, fora: {}, fotos: {}, trava, neg: [{ id: 'zzz>vas', k: 'zzz', to: 'vas', novo: { p: 'Fulano Teste', pos: 'Meia', fr: 'fla', to: 'vas' }, src }] }).R.find(r => r.k === 'zzz');
  ok('dia do acerto: vale o primeiro acerto, não a notícia mais nova', () => assert.equal(ler([f(15, 1), f(20, 2), f(23, 2)]).ac, '2026-12-20'));
  ok('dia do acerto: a trava gravada manda', () => assert.equal(ler([f(20, 2), f(23, 3)], { 'zzz>vas': '2026-12-18' }).ac, '2026-12-18'));
  ok('dia do acerto: negócio que travou perde o dia, e o novo acerto traz outro', () => { assert.equal(ler([f(20, 2), f(22, 1, { imp: 1 })]).ac, null); assert.equal(ler([f(20, 2), f(22, 1, { imp: 1 }), f(24, 2)]).ac, '2026-12-24'); });
}

console.log(process.exitCode ? 'Há falhas.' : `${n} testes passaram.`);
