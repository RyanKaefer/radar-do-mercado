// Liga a API das contas.
//
// Variáveis (no Railway: serviço da API → Variables):
//   DATABASE_URL          Postgres do Railway (referência ${{Postgres.DATABASE_URL}}). Sem ela, usa um banco local em ./dados-local
//   SESSION_SECRET        texto aleatório de 32+ caracteres; trocar derruba todas as sessões
//   GOOGLE_CLIENT_ID      ID do cliente OAuth (Google Cloud → APIs e serviços → Credenciais). Vazio = sem botão do Google
//   SITE_URL              endereço do site, para os links dos e-mails (padrão: o domínio próprio)
//   ORIGENS               sites extras que podem chamar a API, separados por vírgula (ex.: um domínio próprio)
//   RESEND_API_KEY        chave do Resend para mandar o e-mail de "Esqueci minha senha" (opcional)
//   EMAIL_FROM            remetente verificado no Resend, ex.: Radar do Brasileirão <no-reply@seudominio.com.br>
//   GITHUB_RADAR_TOKEN    chave do GitHub que só aciona as tarefas (Actions) do radar-do-mercado; sem ela, vale só o agendamento do GitHub
//   DONO_EMAIL            e-mail da conta que aprova as figurinhas e recebe o aviso; sem ela, ninguém aprova
//   MERCADOPAGO_TOKEN     Access Token do Mercado Pago (o de teste ou o de produção). Sem ele, o Sócio do Radar não vende
//   MERCADOPAGO_SEGREDO   assinatura secreta dos avisos (Mercado Pago → Suas integrações → Webhooks, evento Order)
//   SOCIO_ABERTO          1 = venda aberta para todos (precisa das duas de cima). Sem ela, só a conta do dono compra, para testar
//   SO_CLOUDFLARE         1 = só atende o que vem pelo Cloudflare (api.radardobrasileirao.com.br). Se der problema, apague a variável
//   ELENCO_URL            endereço do elenco do Leilão, só para testar no computador (no ar, é o do site)
//   PORT                  o Railway define sozinho; no computador é 8787

import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRemoteJWKSet, jwtVerify} from 'jose';
import {abrirBanco} from './banco.mjs';
import {criarApp} from './app.mjs';
import {criarRadar} from './radar.mjs';
import {doGithub} from './figurinhas.mjs';
import {criarMercadoPago} from './mercadopago.mjs';
import {criarElenco} from './elenco.mjs';

const env = process.env;
const producao = !!(env.RAILWAY_ENVIRONMENT || env.NODE_ENV === 'production');
const porta = Number(env.PORT) || 8787;

let segredo = env.SESSION_SECRET || '';
if (segredo.length < 32) {
  if (producao) {
    console.error('Falta SESSION_SECRET (32 caracteres ou mais) nas variáveis do Railway.');
    process.exit(1);
  }
  segredo = 'so-no-computador-segredo-de-teste-nao-usar-no-ar';
}

// O ID do Google é público (vai para o navegador). Ele só funciona em radardobrasileirao.com.br.
const googleClientId = (env.GOOGLE_CLIENT_ID || (producao ? '773358222566-8t1lfl0o9lpejg6l46j0lkmqj7o4k5l6.apps.googleusercontent.com' : '')).trim();
const jwksGoogle = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const verificarGoogle = async cred => (await jwtVerify(cred, jwksGoogle, {
  issuer: ['https://accounts.google.com', 'accounts.google.com'],
  audience: googleClientId
})).payload;

// Cópia de segurança: o GitHub assina um documento para cada tarefa, dizendo de qual repositório ela é.
const jwksGithub = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
const verificarCopia = async tok => {
  const {payload: p} = await jwtVerify(tok, jwksGithub, {issuer: 'https://token.actions.githubusercontent.com', audience: 'radar-backup'});
  return p.repository === 'RyanKaefer/radar-backup' && p.repository_owner_id === '183779820' && p.ref === 'refs/heads/main';
};

const siteUrl = (env.SITE_URL || (producao ? 'https://radardobrasileirao.com.br/' : 'http://127.0.0.1:8766/')).trim();
const origens = [new URL(siteUrl).origin, 'https://radardobrasileirao.com.br', 'https://www.radardobrasileirao.com.br', 'https://ryankaefer.github.io',
  ...(env.ORIGENS || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean)];

const remetente = (env.EMAIL_FROM || 'Radar do Brasileirão <contato@radardobrasileirao.com.br>').trim();
let enviarEmail;
if (env.RESEND_API_KEY) {
  enviarEmail = async ({para, assunto, html, texto}) => {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json'},
      body: JSON.stringify({from: remetente, to: [para], subject: assunto, html, text: texto})
    });
    if (!r.ok) throw new Error(`Resend respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`);
  };
} else if (!producao) {
  // No computador o e-mail aparece no terminal, para dar para testar a recuperação de senha.
  enviarEmail = async ({para, assunto, texto}) => console.log(`\n[e-mail para ${para}] ${assunto}\n${texto}\n`);
}

const db = await abrirBanco({url: env.DATABASE_URL, pasta: env.DATABASE_URL ? undefined : fileURLToPath(new URL('./dados-local', import.meta.url))});
const radar = criarRadar({chave: producao ? (env.GITHUB_RADAR_TOKEN || '').trim() : ''});
// Sócio do Radar. Só abre para todos com a chave e a assinatura dos avisos.
const [mpToken, mpSegredo] = ['MERCADOPAGO_TOKEN', 'MERCADOPAGO_SEGREDO'].map(k => (env[k] || '').trim());
const socio = {mp: mpToken && mpSegredo ? criarMercadoPago({token: mpToken, segredo: mpSegredo}) : undefined, vendedor: 'Radar do Brasileirão, contato@radardobrasileirao.com.br', aberto: env.SOCIO_ABERTO === '1' && !!(mpToken && mpSegredo)};
const elenco = criarElenco({url: env.ELENCO_URL || (producao ? 'https://radardobrasileirao.com.br/leilao/dados.js' : '')});
const lidar = criarApp({salas: {elenco}, radar, socio, db, segredo, googleClientId, verificarGoogle, siteUrl, origens, producao, enviarEmail, verificarCopia, donoEmail: (env.DONO_EMAIL || '').trim(), buscarRascunho: producao ? doGithub() : undefined, soCloudflare: env.SO_CLOUDFLARE === '1'});

const servidor = http.createServer(lidar);
// Quem abre conexão e manda o pedido a conta-gotas não segura o servidor por minutos.
servidor.headersTimeout = 15_000;
servidor.requestTimeout = 30_000;
servidor.listen(porta, () => {
  console.log(`API das contas no ar na porta ${porta} (${producao ? 'produção' : 'computador'})`);
  console.log(`Sites liberados: ${origens.join(', ')}${producao ? '' : ' e localhost'}`);
  console.log(`Radar de hora em hora: ${radar.iniciar() ? 'ligado' : 'desligado'}`);
  if (producao) lidar.figurinhas.iniciar();
  elenco.iniciar();
  console.log(`Figurinhas: ${env.DONO_EMAIL ? 'aprovação ligada' : 'sem dono (falta DONO_EMAIL)'}`);
  console.log(`Sócio: ${socio.aberto ? 'venda aberta' : socio.mp ? 'só o dono compra (teste)' : 'desligado'}`);
  console.log(`Google: ${googleClientId ? 'ligado' : 'desligado'} · E-mail: ${enviarEmail ? 'ligado' : 'desligado'}`);
});
