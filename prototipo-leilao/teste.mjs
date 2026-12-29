// node --test prototipo-leilao/teste.mjs        (regras)
// node prototipo-leilao/teste.mjs simular 150 [0 a 2]   (equilíbrio: leilões inteiros só com bots; o número roda um caso só, para abrir vários ao mesmo tempo)
import test from 'node:test';
import assert from 'node:assert/strict';
import {criar, agir, andar, visao, faltam, maximo, abertas, custoChapeu, forca, entrosamento, premios, andamento, naTela, previsao, efeito, HABS, barra, qualidade, forcaBot, TEMPO, podeTatica, TATICAS, TAM, escala, REGRAS, FUNCAO, quemSai, trocaVale, tabela} from './motor.js';
import {TURMA, criarBots, pensar, melhora} from './bots.js';
import {JOGADORES} from './dados.js';

const nova = (n = 4, sem = 1, humano = false, tatica) => criar({sem, jogadores: JOGADORES, tecnicos: TURMA.concat(TURMA).slice(0, n).map((b, i) => ({nome: b.nome + (i > 6 ? ' 2' : ''), esc: b.esc, tatica, bot: humano && i === 0 ? null : b}))});
// espera: quanto tempo a janela de trocas fica aberta antes de ir para o leilão
function roda(S, {ate = 'fim', olhar, espera = 0} = {}) {
  const B = criarBots(); let t = S.agora, voltas = 0, abriu = null;
  while (S.fase !== ate) {
    t += 50; andar(S, t); pensar(S, B); olhar?.(S);
    if (S.fase === 'trocas' && S.fase !== ate) { abriu ??= t; if (t - abriu >= espera) agir(S, 0, {tipo: 'segue'}); }
    if (['missoes', 'pre', 'pos'].includes(S.fase) && S.fase !== ate) agir(S, 0, {tipo: 'segue'});
    if (++voltas > 2e5) throw new Error('travou na fase ' + S.fase);
  }
  return S;
}
function confere(S) {
  const vistos = new Set();
  for (const t of S.t) {
    assert.ok(t.grana >= 0, 'dinheiro negativo');
    assert.ok(t.grana >= faltam(S, t), 'ficou sem dinheiro para as vagas');
    assert.ok(t.time.length <= TAM);
    assert.ok(Object.values(abertas(S, t)).every(v => v >= 0), 'vaga estourada');
    for (const x of t.time) { assert.ok(!vistos.has(x.j.i), 'jogador em dois times'); vistos.add(x.j.i); }
  }
  const gasto = S.t.reduce((s, t) => s + t.time.reduce((a, x) => a + x.preco, 0), 0), caixa = S.t.reduce((s, t) => s + t.grana, 0);
  return {gasto, caixa};
}

if (process.argv[2] === 'simular') {
  const N = +process.argv[3] || 300;
  for (const n of [4, 6, 8].filter((_, i) => process.argv[4] == null || i === +process.argv[4])) {
    const tit = {}, z = {ms: 0, lotes: 0, chap: 0, miss: 0, caixa: 0, feira: 0, enc: 0, pen: 0, gols: 0, jogos: 0, melhor: 0, max: 0, over: 0};
    for (let i = 0; i < N; i++) {
      const S = roda(nova(n, 1000 + i), {ate: 'trocas'}), antes = S.agora; z.verba = (z.verba || 0) + S.t.reduce((s, t) => s + t.grana, 0) / n; const f0 = S.t.map(t => forca(S, t).total); roda(S, {ate: 'missoes', espera: 45000}); z.jan = (z.jan || 0) + S.agora - antes; z.tro = (z.tro || 0) + S.jan.trocas.length; z.vj = (z.vj || 0) + S.hist.filter(h => h.tipo === 'janela').length; z.lj = (z.lj || 0) + S.jan.fila.length; z.sobe = (z.sobe || 0) + S.t.reduce((s, t, i) => s + t.f.total - f0[i], 0) / n;
      z.ms += S.agora; z.lotes += S.hist.filter(h => !['feira', 'janela'].includes(h.tipo)).length; z.chap += S.t.filter(t => !t.chapeu).length; z.miss += S.t.filter(t => t.res.ok).length;
      z.caixa += S.t.reduce((s, t) => s + t.grana, 0) / n; z.feira += S.hist.filter(h => h.tipo === 'feira').length; z.enc += S.sobra.length; z.max += Math.max(...S.hist.map(h => h.preco));
      const f = S.t.slice().sort((a, b) => b.f.total - a.f.total)[0].id;
      roda(S); tit[S.t[S.camp.campeao].nome] = (tit[S.t[S.camp.campeao].nome] || 0) + 1; if (S.camp.campeao === f) z.melhor++; if (S.pen) z.pen++;
      S.t.forEach(t => { z.gols += t.gp; z.jogos += (t.v + t.e + t.d) / 2; });
    }
    console.log(`\n${n} técnicos: leilão ${(z.ms / N / 60000).toFixed(1)} min, ${(z.lotes / N).toFixed(1)} vendas, chapéus ${(z.chap / N).toFixed(1)}/${n}, missões ${(z.miss / N).toFixed(1)}/${n}, sobra R$ ${(z.caixa / N).toFixed(0)}, feira ${(z.feira / N).toFixed(1)}, compra mais cara ${(z.max / N).toFixed(0)}, gols/jogo ${(z.gols / z.jogos).toFixed(2)}, final nos pênaltis ${(z.pen / N * 100).toFixed(0)}%, melhor time campeão ${(z.melhor / N * 100).toFixed(0)}%`);
    console.log(`janela: ${(z.jan / N / 60000).toFixed(1)} min com 45 s de trocas, ${(z.tro / N).toFixed(1)} trocas, ${(z.vj / N).toFixed(1)} de ${(z.lj / N).toFixed(1)} lotes vendidos, caixa na abertura ${(z.verba / N).toFixed(0)}, nota do time +${(z.sobe / N).toFixed(2)}`);
    console.log(Object.entries(tit).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N * 100).toFixed(0)}%`).join(' · '));
  }
} else if (!process.argv[2]) {
  test('todo gol na tela nasce de uma jogada do time que marcou', () => {
    let gols = 0;
    for (let i = 0; i < 25; i++) {
      const S = nova([4, 6][i % 2], 700 + i, true); agir(S, 0, {tipo: 'missao', id: S.t[0].opcoes[0]}); roda(S, {ate: 'pre'});
      let ant = null;
      roda(S, {olhar: s => {
        if (s.fase !== 'jogo') { ant = null; return; }
        const g = naTela(s), pl = g.ga + '-' + g.gb;
        if (g.lance) assert.equal(g.posse, g.lance.t, 'chance de um time com a bola no outro');
        if (ant && ant.g === g && ant.pl !== pl) {
          assert.ok(ant.l && ant.l.tipo === 'gol', 'placar mudou sem jogada');
          assert.equal(ant.l.t === g.a ? 1 : 0, g.ga - +ant.pl.split('-')[0], 'gol para o time errado'); gols++;
        }
        ant = {g, pl, l: g.lance};
      }});
    }
    assert.ok(gols > 60);
  });
  test('impedimento: o VAR anula ou confirma, e gol anulado nunca entra no placar', () => {
    const z = {imp: 0, anula: 0, conf: 0, gol: 0, jogos: 0};
    for (let i = 0; i < 40; i++) {
      const S = nova(4, 400 + i, true); agir(S, 0, {tipo: 'missao', id: S.t[0].opcoes[0]}); roda(S, {ate: 'pre'}); let ant = null; const vistos = new Set();
      roda(S, {olhar: s => {
        if (!['jogo', 'pos', 'fim'].includes(s.fase)) { ant = null; return; }
        const g = naTela(s), pl = g.ga + g.gb; if (!vistos.has(g)) { vistos.add(g); z.jogos++; }
        if (ant && ant.g === g && ant.l && ant.l !== g.lance) {
          const {l} = ant; assert.equal(pl - ant.pl, l.tipo === 'gol' && !l.anula ? 1 : 0, 'placar errado depois da jogada');
          if (l.var) { assert.ok(l.checando, 'decidiu sem checar'); assert.ok(l.cm >= 4 && l.cm <= 42 && l.q && l.q !== l.p); z[l.anula ? 'anula' : 'conf']++; } else if (l.tipo === 'imp') z.imp++;
          if (l.tipo === 'gol' && !l.anula) z.gol++;
        } else if (ant && ant.g === g) assert.equal(pl, ant.pl);
        ant = {g, pl, l: g.lance};
      }});
      for (const g of vistos) assert.equal(g.ev.filter(e => e.tipo === 'gol').length, g.ga + g.gb);
    }
    console.log('por jogo na tela:', Object.entries(z).map(([k, v]) => k + ' ' + (v / z.jogos).toFixed(2)).join(', '));
    assert.ok(z.imp > 20 && z.anula > 5 && z.conf > 5);
  });
  test('habilidade: sai na compra, uma em cada quatro, e vai junto no chapéu', () => {
    let com = 0, tot = 0, rou = 0; const v = {};
    for (let i = 0; i < 60; i++) {
      const S = nova(4, 2000 + i); let ant = null;
      roda(S, {ate: 'missoes', olhar: s => { const L = s.lote; if (s.fase === 'chapeu' && L !== ant) { ant = L; const x = s.t[L.chapeu.por].time.at(-1); assert.equal(x.j, L.j); assert.equal(x.hab, L.hab); if (L.hab) rou++; } }});
      for (const t of S.t) for (const x of t.time) { tot++; if (x.hab) { com++; v[x.hab] = (v[x.hab] || 0) + 1; assert.ok(HABS[x.hab].p[x.j.s], 'habilidade de outro setor'); } }
    }
    assert.ok(Math.abs(com / tot - REGRAS.habil) < .03, 'proporção ' + com / tot); assert.equal(Object.keys(v).length, 6); assert.ok(rou > 3);
    console.log('habilidades:', JSON.stringify(v), 'roubadas com habilidade:', rou);
  });
  test('habilidade: os gols simulados batem com a conta da barra', () => {
    const S = nova(4, 51); roda(S, {ate: 'pre'}); const [A, B] = [S.t[0], S.t[1]]; [A, B].forEach(t => t.time.forEach(x => (x.hab = null)));
    const mede = () => { let g = 0, e = 0; for (let k = 0; k < 2600; k++) { const C = S.camp; C.jogos = [{a: 2, b: 3, m: 90, ga: 0, gb: 0, ev: [], fim: true, bola: 0, posse: 2, lance: null}, {a: 0, b: 1, m: 0, ga: 0, gb: 0, ev: [], bola: 0, posse: 0, lance: null, xa: 0, xb: 0, fim: false}]; C.final = false; S.fase = 'jogo'; S.ate = S.agora; S.t.forEach(t => (t.postura = 'normal')); while (S.fase === 'jogo') andar(S, S.agora + 5000); g += C.jogos[1].ga; } return g / 2600; };
    const base = mede(), a = A.time.filter(x => x.j.s === 'A' || x.j.s === 'M'), ef = [];
    for (const [f, n] of [[() => (a.at(-1).hab = 'bici'), 'bici'], [() => { a.at(-1).hab = 'garcom'; }, 'garcom'], [() => { a.at(-1).hab = null; B.time.find(x => x.j.s === 'D').hab = 'carrinho'; }, 'carrinho'], [() => { B.time.forEach(x => (x.hab = x.j.s === 'G' ? 'paredao' : null)); }, 'paredao']]) { f(); const m = mede() / base, c = efeito(A, B); ef.push(`${n} x${c.toFixed(2)}`); assert.ok(Math.abs(m - c) < .11, `${n}: simulado ${m.toFixed(3)}, conta ${c.toFixed(3)}`); }
    console.log('efeito nos gols:', ef.join(', '));
  });
  test('os botões da partida mudam o jogo de verdade', () => {
    const z = [0, 0, 0], N = 10; // vale para qualquer confronto; o tamanho do efeito é a média, porque muda com a diferença entre os times
    for (let i = 0; i < N; i++) {
      const S = nova(4, 33 + i); roda(S, {ate: 'pre'}); S.fase = 'jogo'; // times montados de verdade: quem fica parado sai fraco demais para medir
      const g = S.camp.jogos.find(g => g.a === 0 || g.b === 0), eu = g.a === 0 ? 0 : 2, com = (p, m, meu, dele) => { S.t.forEach(t => (t.postura = 'normal')); agir(S, 0, {tipo: 'postura', p}); g.m = m; [g.ga, g.gb] = eu ? [dele, meu] : [meu, dele]; const r = previsao(S, g); assert.ok(Math.abs(r[0] + r[1] + r[2] - 1) < 1e-9); return eu ? r.reverse() : r; };
      const d = [com('segurar', 60, 1, 0)[0] - com('normal', 60, 1, 0)[0], com('normal', 60, 0, 1)[2] - com('atacar', 60, 0, 1)[2], com('segurar', 60, 0, 1)[2] - com('atacar', 60, 0, 1)[2]];
      const parelho = Math.abs(forca(S, S.t[g.a]).total - forca(S, S.t[g.b]).total) < 5; // contra um time muito melhor, se abrir todo pode sair caro
      d.forEach((v, k) => { assert.ok(v > (parelho ? 0 : -.03), ['segurar protege quem ganha', 'para cima ajuda quem perde', 'segurar perdendo é pior'][k]); z[k] += v / N; });
    }
    assert.ok(z[0] > .05 && z[1] > .04 && z[2] > .1, z.map(v => v.toFixed(3)).join(' '));
  });
  test('tática: define as vagas e só troca se o elenco couber', () => {
    for (const [n, x] of Object.entries(TATICAS)) { assert.equal(1 + x.D + x.M + x.A, TAM); assert.equal(n, x.l.map(k => k.n).join('-')); }
    for (const n of ['4-2-3-1', '4-3-3', '4-1-4-1', '4-2-1-3', '4-2-4', '3-4-3', '5-2-3']) assert.ok(TATICAS[n].l.some(k => k.v[0] === 'PE' && k.v.at(-1) === 'PD') && FUNCAO.PE.s === 'A', n + ': ponta é atacante');
    for (const n of ['3-5-2', '3-4-3', '3-4-1-2', '3-4-2-1']) { assert.equal(TATICAS[n].D, 5, n + ': ala é lateral'); assert.ok(TATICAS[n].l[1].v.includes('AE')); }
    const S = ateLance(nova(4, 3), 'normal'), T = S.t[0]; T.tatica = '4-3-3';
    JOGADORES.filter(j => j.s === 'A' && j !== S.lote.j).slice(0, 3).forEach(j => T.time.push({j, preco: 1})); assert.ok(podeTatica(S, T, '4-2-3-1'));
    assert.ok(!agir(S, 0, {tipo: 'tatica', v: '4-4-2'})); assert.ok(!agir(S, 0, {tipo: 'tatica', v: '2-2-6'}));
    assert.ok(agir(S, 0, {tipo: 'tatica', v: '3-4-3'})); assert.deepEqual(abertas(S, T), {G: 1, D: 5, M: 2, A: 0});
    roda(S, {ate: 'feira'}); assert.ok(!podeTatica(S, T, '4-3-3'));
  });
  test('trocar de tática no meio do leilão não quebra a conta', () => {
    for (let i = 0; i < 40; i++) {
      const S = nova(4, 900 + i), l = Object.keys(TATICAS); let k = 0;
      roda(S, {ate: 'missoes', olhar: s => { if (++k % 7 === 0) agir(s, k % 4, {tipo: 'tatica', v: l[k % l.length]}); if (['martelo', 'chapeu', 'feira'].includes(s.fase)) confere(s); }});
      assert.ok(S.t.every(t => t.time.length === TAM && Object.values(abertas(S, t)).every(v => v === 0)));
      assert.ok(S.t.every(t => escala(t).flat().every(v => v.x)), 'vaga sem jogador no desenho');
    }
  });
  test('cem partidas inteiras fecham sem quebrar regra', () => {
    for (let i = 0; i < 100; i++) {
      const n = [4, 6, 8][i % 3], S = nova(n, i);
      roda(S, {ate: 'trocas', olhar: s => { if (s.fase === 'martelo' || s.fase === 'chapeu') confere(s); }});
      const {gasto, caixa} = confere(S);
      assert.ok(S.t.every(t => t.time.length === TAM), 'time incompleto');
      assert.equal(gasto + caixa, n * (REGRAS.grana + REGRAS.verba) + multas(S), 'dinheiro sumiu ou apareceu');
      roda(S);
      assert.ok(S.camp.campeao != null);
      assert.ok(S.t.every(t => t.v + t.e + t.d === n - 1));
      assert.ok(premios(S).caro.preco > 0);
    }
  });
  const multas = S => S.hist.filter(h => h.chapeu).reduce((s, h) => s + h.preco - h.chapeu.antes, 0);

  const ateLance = (S, tipo) => { let t = S.agora; if (S.fase === 'missao') S.t.forEach(x => agir(S, x.id, {tipo: 'missao', id: x.opcoes[0]})); while (S.fase !== 'lance' || S.lote.tipo !== tipo) { t += 100; andar(S, t); if (S.il > 25) throw new Error('não achei lote ' + tipo); } return S; };
  test('lance: só sobe, não passa do teto e líder não cobre a si mesmo', () => {
    const S = ateLance(nova(4, 5, false, '4-3-3'), 'normal'), T = S.t[0];
    assert.equal(maximo(S, T), 190);
    assert.ok(!agir(S, 0, {tipo: 'lance', v: 191}));
    assert.ok(agir(S, 0, {tipo: 'lance', v: 10}));
    assert.ok(!agir(S, 0, {tipo: 'lance', v: 12}));
    assert.ok(!agir(S, 1, {tipo: 'lance', v: 10}));
    assert.ok(!agir(S, 1, {tipo: 'lance', v: NaN}));
    assert.ok(agir(S, 1, {tipo: 'passar'}));
    assert.ok(!agir(S, 1, {tipo: 'lance', v: 30}), 'passou, passou');
  });
  test('chapéu: devolve o dinheiro com a multa e só vale uma vez', () => {
    const S = ateLance(nova(4, 5, false, '4-3-3'), 'normal');
    agir(S, 0, {tipo: 'lance', v: 40}); [1, 2, 3].forEach(i => agir(S, i, {tipo: 'passar'}));
    andar(S, S.agora + 1200); assert.equal(S.fase, 'martelo'); assert.equal(S.t[0].grana, 160);
    assert.equal(custoChapeu(40), 52); assert.equal(custoChapeu(1), 4);
    assert.ok(!agir(S, 0, {tipo: 'chapeu'}), 'o dono não rouba dele mesmo');
    assert.ok(agir(S, 2, {tipo: 'chapeu'}));
    assert.equal(S.t[0].grana, 212); assert.equal(S.t[2].grana, 148); assert.equal(S.t[0].time.length, 0); assert.equal(S.t[2].time.length, 1);
    assert.ok(!agir(S, 1, {tipo: 'chapeu'}), 'não tem chapéu do chapéu');
    assert.equal(S.t[2].chapeu, false);
  });
  test('às cegas: maior envelope leva, e ninguém vê o do outro', () => {
    const S = ateLance(nova(4, 5, false, '4-3-3'), 'cegas');
    agir(S, 0, {tipo: 'envelope', v: 30}); agir(S, 1, {tipo: 'envelope', v: 41}); agir(S, 2, {tipo: 'envelope', v: 0});
    assert.ok(!agir(S, 0, {tipo: 'envelope', v: 99}), 'envelope não se troca');
    const v = visao(S, 0); assert.equal(v.lote.meu, 30); assert.ok(!JSON.stringify(v).includes('41,"em"')); assert.equal(v.lote.ordem, null); assert.deepEqual(v.lote.enviou, [0, 1, 2]);
    agir(S, 3, {tipo: 'envelope', v: 41});
    andar(S, S.agora + 600); assert.equal(S.fase, 'revela');
    andar(S, S.agora + 5000); assert.equal(S.lote.dono, 1, 'empate: quem mandou primeiro'); assert.equal(S.lote.preco, 41);
  });
  test('preço caindo: baixa sozinho e o primeiro que aperta leva', () => {
    const S = ateLance(nova(4, 5, false, '4-3-3'), 'queda'), a = S.lote.lance;
    andar(S, S.agora + S.lote.passo * 3); assert.equal(S.lote.lance, a - 3);
    assert.ok(agir(S, 3, {tipo: 'pega'})); assert.equal(S.lote.preco, a - 3); assert.ok(!agir(S, 1, {tipo: 'pega'}));
  });
  test('entrosamento soma por colega do mesmo clube, com limite', () => {
    const S = nova(4, 3), T = S.t[0], l = JOGADORES.filter(j => j.c === 'fla' && j.s !== 'G').slice(0, 5);
    T.missao = 'gringos'; l.forEach(j => T.time.push({j, preco: 1}));
    assert.equal(entrosamento(T, l[0]), REGRAS.entrosaMax); T.time.length = 2; assert.equal(entrosamento(T, l[0]), REGRAS.entrosa);
    assert.ok(forca(S, T).ent === REGRAS.entrosa);
  });
  test('a missão dos outros fica escondida até o fim do leilão', () => {
    const S = ateLance(nova(4, 9), 'normal'), v = visao(S, 0);
    assert.ok(v.missao); assert.ok(v.t.every(t => !('missao' in t) && !('opcoes' in t) && t.res === null)); assert.ok(v.t.slice(1).every(t => t.f === null));
    roda(S, {ate: 'missoes'}); assert.ok(visao(S, 0).t.every(t => t.res.n)); assert.equal(andamento(S, S.t[1]).ok, S.t[1].res.ok);
  });
  test('janela: trocas e leilão mantêm 11 em cada time, ninguém em dois, e a conta fecha', () => {
    let tro = 0, vend = 0, vit = 0;
    for (let i = 0; i < 40; i++) {
      const n = [4, 6, 8][i % 3], S = roda(nova(n, 3000 + i), {ate: 'trocas'}); let cx = S.t.reduce((s, t) => s + t.grana, 0), livres = 0; const vagas0 = S.t.map(t => JSON.stringify(abertas(S, t)));
      roda(S, {ate: 'missoes', espera: 40000, olhar: s => { confere(s); assert.ok(s.t.every(t => t.time.length === TAM)); }});
      for (const h of S.hist.filter(h => h.tipo === 'janela')) { vend++; if (h.de == null) livres += h.preco; else vit++; }
      assert.equal(S.t.reduce((s, t) => s + t.grana, 0) + livres, cx, 'só o lote sem dono tira dinheiro da mesa'); assert.deepEqual(S.t.map(t => JSON.stringify(abertas(S, t))), vagas0); tro += S.jan.trocas.length;
    }
    console.log(`em 40 janelas: ${tro} trocas, ${vend} vendas, ${vit} de jogador que já tinha time`); assert.ok(tro > 40 && vend > 80 && vit > 10);
  });
  test('troca: só do mesmo setor, com dinheiro no caixa, e só quem recebeu pode aceitar', () => {
    const S = roda(nova(4, 77), {ate: 'trocas'}), [A, B] = S.t, x = A.time.find(k => k.j.s === 'D'), y = B.time.find(k => k.j.s === 'D'), z = B.time.find(k => k.j.s === 'M'), ga = A.grana, gb = B.grana, o = {tipo: 'propor', para: 1, da: x.j.i, quer: y.j.i, din: 5};
    assert.ok(!agir(S, 0, {...o, quer: z.j.i})); assert.ok(!agir(S, 0, {...o, din: ga + 1})); assert.ok(!agir(S, 0, {...o, din: -gb - 1})); assert.ok(!agir(S, 0, {...o, din: .5})); assert.ok(!agir(S, 0, {...o, din: NaN})); assert.ok(!agir(S, 0, {...o, para: 0})); for (const para of [9, -1, 'length', '__proto__', null, 1.5]) assert.ok(!agir(S, 0, {...o, para})); assert.ok(!agir(S, 2, o));
    assert.ok(agir(S, 0, o)); const {n} = S.jan.props[0]; assert.equal(visao(S, 1).jan.props.length, 1); assert.equal(visao(S, 2).jan.props.length, 0, 'proposta é só dos dois');
    assert.ok(!agir(S, 0, {tipo: 'aceitar', n})); assert.ok(!agir(S, 2, {tipo: 'aceitar', n})); agir(S, 0, {tipo: 'vitrine', j: x.j.i});
    assert.ok(agir(S, 1, {tipo: 'aceitar', n})); assert.ok(A.time.some(k => k.j === y.j && k.hab === y.hab) && B.time.some(k => k.j === x.j)); assert.equal(A.grana, ga - 5); assert.equal(B.grana, gb + 5); assert.equal(S.jan.vit[0], undefined); assert.equal(S.jan.props.length, 0);
    agir(S, 0, {...o, da: y.j.i, quer: x.j.i, din: 0}); andar(S, S.agora + REGRAS.prazoProposta + 10); assert.equal(S.jan.props.length, 0, 'proposta vence');
  });
  test('leilão da janela: quem vence paga e manda um do mesmo setor para o vendedor', () => {
    const S = roda(nova(4, 78, false), {ate: 'trocas'}), V = S.t[1], j = V.time.find(k => k.j.s === 'D').j, meu = S.t[0].time.filter(k => k.j.s === 'D').at(-1).j, g1 = V.grana, g0 = S.t[0].grana = 60; // caixa certo para o lance, seja qual for o sorteio
    agir(S, 1, {tipo: 'vitrine', j: j.i}); agir(S, 0, {tipo: 'segue'}); assert.equal(S.lote.j, j); andar(S, S.agora + 2500); assert.equal(S.fase, 'lance'); const v = S.lote.lance + 1;
    assert.ok(!agir(S, 1, {tipo: 'lance', v})); assert.ok(agir(S, 0, {tipo: 'libera', j: meu.i})); assert.equal(quemSai(S.t[0], 'D').j, meu); assert.ok(agir(S, 0, {tipo: 'lance', v})); andar(S, S.agora + 20000);
    assert.equal(S.fase, 'martelo'); assert.ok(S.t[0].time.some(k => k.j === j) && V.time.some(k => k.j === meu)); assert.equal(S.t[0].grana, g0 - v); assert.equal(V.grana, g1 + v); assert.ok(!agir(S, 2, {tipo: 'chapeu'}), 'na janela não tem chapéu');
  });
  test('segundo tempo: intervalo, troca de lado e saída do outro time', () => {
    const S = nova(4, 61, true); agir(S, 0, {tipo: 'missao', id: S.t[0].opcoes[0]}); roda(S, {ate: 'pre'}); let pausas = 0, tempos = new Set(), ant = null; const vistos = new Set();
    roda(S, {olhar: s => { if (s.fase !== 'jogo') return; const g = naTela(s); tempos.add(g.tempo); if (g.pausa) { assert.equal(g.m, 45); assert.equal(g.lance, null); if (ant !== g) pausas++; ant = g; } else if (ant === g && !vistos.has(g)) { vistos.add(g); assert.equal(g.tempo, 2); assert.equal(g.posse, g.b); } }});
    assert.deepEqual([...tempos], [1, 2]); assert.ok(pausas >= 3 && vistos.size === pausas);
  });
  test('impedimento: quem cobra fica com a bola, e a chance do outro espera', () => {
    let n = 0; for (let i = 0; i < 30; i++) { const S = nova(4, 5200 + i, true); agir(S, 0, {tipo: 'missao', id: S.t[0].opcoes[0]}); roda(S, {ate: 'pre'}); let at = null;
      roda(S, {olhar: s => { if (s.fase !== 'jogo') return (at = null); const g = naTela(s); if (at?.g === g && at.l && !g.lance && (at.l.tipo === 'imp' || at.l.anula)) { at = {g, m: g.m, t: at.l.contra}; n++; return; } if (at?.t != null) { if (at.g === g && g.m - at.m <= 14 && g.m < 87 && !(g.m >= 45 && at.m < 46)) { assert.equal(g.posse, at.t, 'perdeu a bola na cobrança'); if (g.m - at.m < 7) assert.equal(g.lance, null); } else at = null; } if (!at || at.t == null || g.lance) at = {g, l: g.lance}; }}); }
    assert.ok(n > 40, 'poucos impedimentos: ' + n);
  });
  test('uma pessoa parada não trava a partida', () => {
    const S = nova(4, 21, true); agir(S, 0, {tipo: 'missao', id: S.t[0].opcoes[0]}); roda(S); assert.equal(S.t[0].time.length, TAM);
  });
}
if (process.argv[2] === 'parado') { // quem fica parado o leilão inteiro não pode se dar bem
  let tit = 0, pos = 0; const N = 150;
  for (let i = 0; i < N; i++) { const S = nova(4, 5000 + i, true); agir(S, 0, {tipo: 'missao', id: S.t[0].opcoes[0]}); roda(S, {ate: 'missoes'}); pos += S.t.slice().sort((a, b) => b.f.total - a.f.total).findIndex(t => t.id === 0) + 1; roda(S); if (S.camp.campeao === 0) tit++; }
  console.log(`parado: campeão em ${(tit / N * 100).toFixed(0)}%, posição média do time ${(pos / N).toFixed(1)} de 4`);
}

// ---------- pênaltis
function naFinal(sem = 5, humano = false) { // final empatada aos 90, pronta para os pênaltis
  const S = roda(nova(4, sem), {ate: 'pre'}), C = S.camp; C.final = true; C.jogos = [{a: 0, b: 1, m: 90, ga: 1, gb: 1, ev: [], fim: true, acabou: true, bola: 0, posse: 0, lance: null, xa: 0, xb: 0, tempo: 2}];
  if (humano) S.t[0].bot = null; S.fase = 'jogo'; S.ate = S.agora; andar(S, S.agora); assert.equal(S.fase, 'penalti'); return S;
}
test('pênalti: a barra premia quem para no verde e pune o resto', () => {
  const taxa = f => { let g = 0; const n = 1500, S = naFinal(9, true), P = S.pen; for (let i = 0; i < n; i++) { Object.assign(P, {bate: 0, pega: 1, ca: [], cb: [], na: 0, nb: 0, canto: null, pulo: null, f: null, q: null, res: null, j: P.oa[i % P.oa.length]}); const b = barra(P); agir(S, 1, {tipo: 'penalti', l: i % 3}); assert.ok(agir(S, 0, {tipo: 'penalti', l: Math.floor(S.r() * 3), f: f(b, S, P)})); if (P.res === 'gol') g++; } return g / n; };
  const verde = taxa(b => b.c), amarelo = taxa(b => b.c - b.v - .03), fraco = taxa(b => b.c - b.a - .1), forte = taxa(b => b.c + b.a + .05), bot = taxa((b, S, P) => forcaBot(S, P));
  console.log('gols por pênalti: verde', verde.toFixed(2), 'amarelo', amarelo.toFixed(2), 'fraco', fraco.toFixed(2), 'forte', forte.toFixed(2), 'bot', bot.toFixed(2));
  assert.ok(verde > .82 && amarelo > .6 && amarelo < verde - .06 && fraco < .55 && forte < .35 && bot > .6 && bot < .82);
});
test('pênalti: craque tem o verde maior, a pressão aperta e ninguém vê o canto antes', () => {
  const S = naFinal(7, true), P = S.pen, b = (o, n) => barra({...P, bate: P.a, res: null, ca: Array(n).fill(1), j: {i: 1, o}});
  assert.ok(b(85, 0).v > b(68, 0).v && b(80, 4).v < b(80, 3).v && b(80, 3).ms < b(80, 0).ms); for (const o of [50, 70, 95]) for (let n = 0; n < 12; n++) { const x = b(o, n); assert.ok(x.c - x.a > .3 && x.c + x.a < .97); }
  assert.equal(agir(S, 0, {tipo: 'penalti', l: 5, f: .5}), false); assert.ok(agir(S, 0, {tipo: 'penalti', l: 2, f: 7})); assert.equal(S.pen.f, 1); assert.equal(agir(S, 0, {tipo: 'penalti', l: 1, f: .7}), false, 'não muda depois de chutar');
  const v = visao(S, 1).pen; assert.equal(v.canto, null); assert.equal(v.f, null); assert.equal(visao(S, 0).pen.canto, 2);
});
test('pênalti: disputa termina mesmo com quem não toca em nada', () => { for (let i = 1; i < 12; i++) { const S = naFinal(i, true); roda(S); assert.equal(S.fase, 'fim'); assert.notEqual(S.pen.na, S.pen.nb); assert.equal(S.camp.campeao, S.pen.na > S.pen.nb ? S.pen.a : S.pen.b); } });
