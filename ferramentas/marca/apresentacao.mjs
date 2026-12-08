// Monta marca/apresentacao.html (manual rápido da marca) com os SVGs embutidos.
import { writeFileSync } from 'node:fs';
import { files, COR, M } from './build.mjs';

const inl = (n, cls = '') => files[n].replace('<svg ', `<svg class="${cls}" `).replace(/ width="[^"]+" height="[^"]+"/, '');
const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${M.nome} · Marca</title>
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link href="https://fonts.googleapis.com/css2?family=Sofia+Sans:wght@400;600;800&family=Sofia+Sans+Extra+Condensed:ital,wght@0,800;1,900&display=swap" rel="stylesheet">
<style>
:root{--bg:#0d0d0f;--surf:#17171a;--line:#2a2a2f;--ink:#f2f2f2;--mut:#a1a1a8;--red:#d4143a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Sofia Sans",system-ui,sans-serif}
.w{max-width:1120px;margin:0 auto;padding:0 32px}
h2{font:800 15px "Sofia Sans Extra Condensed",sans-serif;text-transform:uppercase;letter-spacing:.12em;color:var(--mut);margin:0 0 18px;display:flex;gap:10px}
h2 b{color:var(--red)}
section{padding:56px 0;border-top:1px solid var(--line)}
.hero{display:grid;place-items:center;min-height:420px;background:radial-gradient(circle at 50% 45%,#1d1d22 0,var(--bg) 60%)}
.hero svg{width:min(560px,80vw);height:auto}
.lead{max-width:640px;color:var(--mut);margin:0}
.lead strong{color:var(--ink)}
.g{display:grid;gap:16px}.g2{grid-template-columns:repeat(2,1fr)}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr)}
.tile{border:1px solid var(--line);border-radius:14px;padding:36px;display:grid;place-items:center;min-height:220px;position:relative}
.tile svg{width:100%;max-width:300px;height:auto;max-height:160px}
.tile small{position:absolute;left:14px;bottom:10px;font-size:12px;color:var(--mut)}
.tile.lt{background:#f4f4f2;border-color:#f4f4f2}.tile.lt small{color:#666}
.tile.rd{background:var(--red);border-color:var(--red)}.tile.rd small{color:#ffffffcc}
.tile.ph{background:linear-gradient(135deg,#3a1018,#0d0d0f 60%,#102a3a)}
.sizes{display:flex;align-items:flex-end;gap:28px;flex-wrap:wrap}
.sizes figure{margin:0;display:grid;justify-items:center;gap:8px;font-size:12px;color:var(--mut)}
.sw{border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.sw div{height:110px}.sw p{margin:0;padding:12px 14px;font-size:14px}.sw p b{display:block;font:800 18px "Sofia Sans Extra Condensed",sans-serif;text-transform:uppercase;letter-spacing:.03em}
.hdr{border:1px solid var(--line);border-radius:14px;overflow:hidden}
.hdr .bar{display:flex;align-items:center;gap:26px;height:62px;padding:0 22px;border-bottom:1px solid var(--line)}
.hdr .bar svg{height:34px;width:auto}
.hdr nav{display:flex;gap:18px;font:700 16px "Sofia Sans Extra Condensed",sans-serif;text-transform:uppercase;letter-spacing:.03em}
.hdr .strip{display:grid;grid-template-columns:1fr 1fr;font:700 15px "Sofia Sans Extra Condensed",sans-serif;text-transform:uppercase}
.hdr .strip div{padding:9px 22px}.hdr .strip div:first-child{background:#050506;text-align:right}.hdr .strip div:last-child{background:var(--red)}
.tab{display:flex;align-items:center;gap:8px;width:220px;padding:8px 12px;background:#2b2b30;border-radius:10px 10px 0 0;font-size:13px}
ul.rules{margin:0;padding-left:18px;color:var(--mut)}ul.rules li{margin:6px 0}ul.rules strong{color:var(--ink)}
.cons{position:relative}.cons svg{width:100%;height:auto}
@media(max-width:760px){.g2,.g3,.g4{grid-template-columns:1fr}}
</style></head><body>
<div class="hero">${inl('radar-logo.svg')}</div>
<div class="w">
<section><h2><b>01</b> Conceito</h2>
<p class="lead">O <strong>R vira um radar</strong>. A curva da letra é a tela, o <strong>ponto vermelho</strong> no centro é o jogador na mira e as <strong>duas ondas</strong> são o sinal saindo: a notícia chegando antes de todo mundo. As letras são desenhadas sob medida, com as mesmas hastes e arcos, e o A em arco repete a forma das ondas. A inclinação de 8° dá velocidade, como nas camisas e nos placares. RADAR é um palíndromo: o sinal sai do último R, o da ponta, e vai para fora.</p>
</section>
<section><h2><b>02</b> Versões</h2>
<div class="g g2">
<div class="tile">${inl('radar-logo.svg')}<small>Principal · fundo escuro</small></div>
<div class="tile lt">${inl('radar-logo-fundo-claro.svg')}<small>Fundo claro</small></div>
<div class="tile ph">${inl('radar-logo-branco.svg')}<small>Uma cor · branco (sobre fotos)</small></div>
<div class="tile lt">${inl('radar-logo-preto.svg')}<small>Uma cor · preto (impressão, carimbo)</small></div>
</div></section>
<section><h2><b>03</b> Símbolo e ícone</h2>
<div class="g g4">
<div class="tile">${inl('radar-simbolo.svg')}<small>Símbolo</small></div>
<div class="tile lt">${inl('radar-simbolo-fundo-claro.svg')}<small>Símbolo · fundo claro</small></div>
<div class="tile rd">${inl('radar-simbolo-branco.svg')}<small>Símbolo · branco</small></div>
<div class="tile" style="background:#1b1b1f">${inl('radar-icone.svg', 'ic')}<small>Ícone de app</small></div>
</div>
<div class="sizes" style="margin-top:28px">
${[180, 96, 64, 48, 32, 16].map(s => `<figure>${inl(s >= 64 ? 'radar-icone.svg' : 'favicon.svg').replace('<svg ', `<svg style="width:${s}px;height:${s}px" `)}<figcaption>${s}px</figcaption></figure>`).join('')}
<figure><div class="tab">${inl('favicon.svg').replace('<svg ', '<svg style="width:16px;height:16px" ')}${M.nome}</div><figcaption>aba do navegador</figcaption></figure>
</div>
<p class="lead" style="margin-top:18px">Abaixo de 48 px o favicon usa uma onda só, mais grossa, para não virar borrão.</p>
</section>
<section><h2><b>04</b> Cores</h2>
<div class="g g4">
<div class="sw"><div style="background:${COR.vermelho}"></div><p><b>Vermelho Radar</b>#D4143A · RGB 212 20 58</p></div>
<div class="sw"><div style="background:${COR.grafite}"></div><p><b>Grafite</b>#0D0D0F · RGB 13 13 15</p></div>
<div class="sw"><div style="background:#fff"></div><p><b>Branco</b>#FFFFFF</p></div>
<div class="sw"><div style="background:${COR.cinza}"></div><p><b>Cinza apoio</b>#A1A1A8</p></div>
</div></section>
<section><h2><b>05</b> No site</h2>
<div class="g g2" style="margin-bottom:16px"><div class="tile">${inl('radar-logo-horizontal.svg')}<small>Horizontal · cabeçalho</small></div><div class="tile lt">${inl('radar-logo-horizontal-fundo-claro.svg')}<small>Horizontal · fundo claro</small></div></div>
<div class="hdr"><div class="bar">${inl('radar-logo-horizontal.svg')}<nav><span>Notícias</span><span>Clubes</span><span>Jogadores</span></nav></div>
<div class="strip"><div>Janela aberta</div><div>Quentes do dia</div></div></div>
</section>
<section><h2><b>06</b> Regras de uso</h2>
<ul class="rules">
<li><strong>Área de respiro:</strong> deixe em volta da logo, no mínimo, a altura da faixa “${M.sub}”.</li>
<li><strong>Tamanho mínimo:</strong> logo principal com 90 px de largura (24 mm impresso). Horizontal com 28 px de altura. Abaixo disso, use o símbolo.</li>
<li><strong>O vermelho é do sinal:</strong> ponto, ondas e faixa. As letras ficam brancas no escuro e grafite no claro.</li>
<li><strong>Não faça:</strong> trocar a fonte, esticar, mudar a inclinação, colocar sombra ou contorno, nem usar o vermelho sobre fundo vermelho.</li>
</ul></section>
</div></body></html>`;
writeFileSync(new URL('../../' + M.pasta + 'apresentacao.html', import.meta.url), html);
console.log('apresentacao ok');
