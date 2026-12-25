// Banco de dados das contas.
// No Railway: Postgres, pela variável DATABASE_URL.
// No computador (sem DATABASE_URL): PGlite, um Postgres de verdade que roda dentro do Node e guarda
// os dados na pasta indicada (ou só na memória, nos testes). Os dois respondem a db.query(sql, params).

export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id               SERIAL PRIMARY KEY,
  nome             TEXT NOT NULL,
  nome_chave       TEXT NOT NULL UNIQUE,          -- nome em minúsculas: "Ryan" e "ryan" são o mesmo
  email            TEXT UNIQUE,                    -- sempre em minúsculas
  email_verificado BOOLEAN NOT NULL DEFAULT false, -- true quando veio do Google ou de um link enviado por e-mail
  senha_hash       TEXT,                           -- null em conta só do Google
  google_id        TEXT UNIQUE,
  versao_sessao    INTEGER NOT NULL DEFAULT 0,     -- sobe ao trocar a senha: derruba os outros aparelhos
  nome_trocado_em  TIMESTAMPTZ,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now(),
  progresso        JSONB,                          -- o mesmo objeto que o site guarda no navegador
  progresso_em     TIMESTAMPTZ,
  fav              TEXT,
  -- Ranking e perfil público. Quem soma é o servidor; os totais que o navegador manda não entram aqui.
  cs_max           INTEGER NOT NULL DEFAULT 0,     -- Chute o Craque: maior sequência de dias
  cs_vitorias      INTEGER NOT NULL DEFAULT 0,
  cs_chutes        INTEGER NOT NULL DEFAULT 0,     -- soma de chutes nas vitórias (para a média)
  dj_nota          REAL NOT NULL DEFAULT 0,        -- Diretor de Futebol: melhor nota numa janela fechada
  dj_dias          INTEGER NOT NULL DEFAULT 0,     -- maior número de dias no cargo
  dj_partidas      INTEGER NOT NULL DEFAULT 0,
  dj_vitorias      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS usuarios_rank_cs ON usuarios (cs_max DESC, cs_vitorias DESC);
CREATE INDEX IF NOT EXISTS usuarios_rank_dj ON usuarios (dj_nota DESC, dj_dias DESC);

-- Colunas de depois. Aceitam null para uma cópia de segurança antiga ainda poder ser restaurada.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS cs_atual INTEGER; -- sequência de dias em andamento
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS cs_ultimo TEXT;   -- último dia vencido (2026-12-21); '' = nenhum
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS diretor JSONB;    -- partida do Diretor em andamento
-- Contas de antes desta mudança (cs_ultimo ainda null) continuam a sequência de onde ela estava. Só uma vez:
-- conta nova já nasce com ''.
UPDATE usuarios SET
  cs_atual = LEAST(cs_max, CASE WHEN progresso#>>'{g,st,cur}' ~ '^[0-9]{1,6}$' THEN (progresso#>>'{g,st,cur}')::int ELSE 0 END),
  cs_ultimo = CASE WHEN progresso#>>'{g,st,last}' ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    AND progresso#>>'{g,st,last}' <= to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') THEN progresso#>>'{g,st,last}' ELSE '' END
  WHERE cs_ultimo IS NULL;
ALTER TABLE usuarios ALTER COLUMN cs_ultimo SET DEFAULT '';

CREATE TABLE IF NOT EXISTS tokens (
  hash       TEXT PRIMARY KEY,                     -- só o SHA-256 do token; o token mesmo vai no e-mail
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo       TEXT NOT NULL,                        -- senha ou email
  expira_em  TIMESTAMPTZ NOT NULL,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tokens_usuario ON tokens (usuario_id, tipo);

-- Sessões encerradas pelo botão "Sair": o token delas não vale mais, mesmo dentro dos 60 dias.
CREATE TABLE IF NOT EXISTS sessoes_encerradas (
  sid       TEXT PRIMARY KEY,
  expira_em TIMESTAMPTZ NOT NULL
);

-- Figurinhas (ver figurinhas.mjs). O rascunho espera a aprovação do dono; só as aprovadas viram fig_cartas.
CREATE TABLE IF NOT EXISTS fig_rodadas (
  r            INTEGER PRIMARY KEY,
  rascunho     JSONB,                              -- fica fora da cópia de segurança: volta do repositório
  decisoes     JSONB NOT NULL DEFAULT '{}',
  recebido_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
  avisado_em   TIMESTAMPTZ,
  publicado_em TIMESTAMPTZ,
  versao       INTEGER NOT NULL DEFAULT 0          -- sobe a cada publicação: o navegador busca os recortes de novo
);
CREATE TABLE IF NOT EXISTS fig_cartas (
  id      TEXT PRIMARY KEY,                        -- "3-7": rodada 3, figurinha 7
  r       INTEGER NOT NULL,
  n       INTEGER NOT NULL,
  dados   JSONB NOT NULL,
  mascara TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fig_cartas_r ON fig_cartas (r, n);
CREATE TABLE IF NOT EXISTS fig_album (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  dados      JSONB NOT NULL,
  versao     INTEGER NOT NULL DEFAULT 0,
  mudou_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS fig_votos (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  r          INTEGER NOT NULL,
  carta      TEXT NOT NULL,
  PRIMARY KEY (usuario_id, r)
);
CREATE INDEX IF NOT EXISTS fig_votos_r ON fig_votos (r, carta);
-- Anúncios abertos do mercado. A repetida anunciada sai do álbum e fica guardada aqui até a troca ou a desistência.
CREATE TABLE IF NOT EXISTS fig_anuncios (
  id         TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  carta      TEXT NOT NULL,
  versao     TEXT NOT NULL,
  quer       JSONB NOT NULL DEFAULT '[]',          -- figurinhas aceitas; vazio = qualquer uma que falte a quem anunciou
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fig_anuncios_de ON fig_anuncios (usuario_id);

-- Sócio do Radar (ver socios.mjs). Excluir a conta libera a cadeira; o registro do pagamento fica, sem a conta.
CREATE TABLE IF NOT EXISTS socios (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  numero     INTEGER NOT NULL UNIQUE,
  setor      INTEGER NOT NULL,
  cadeira    INTEGER NOT NULL,                     -- 0 a 299: fila * 30 + coluna
  nome       TEXT NOT NULL,                        -- o que vai nas costas da camisa
  clube      TEXT NOT NULL,
  corpo      TEXT NOT NULL,
  tom        INTEGER NOT NULL,
  vale_ate   TIMESTAMPTZ NOT NULL,
  desde      TIMESTAMPTZ NOT NULL,
  UNIQUE (setor, cadeira)
);
CREATE TABLE IF NOT EXISTS socio_reservas (        -- cadeira separada enquanto a pessoa paga
  setor      INTEGER NOT NULL,
  cadeira    INTEGER NOT NULL,
  usuario_id INTEGER NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
  ate        TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (setor, cadeira)
);
CREATE TABLE IF NOT EXISTS socio_pagamentos (
  id         TEXT PRIMARY KEY,                     -- o código que vai para o Mercado Pago
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  situacao   TEXT NOT NULL DEFAULT 'aberto',       -- aberto, analise, pago, devolvido, recusado, vencido
  plano      TEXT NOT NULL,
  centavos   INTEGER NOT NULL,
  ate        TEXT,                                 -- temporada: o último dia
  dias       INTEGER,                              -- mês: quantos dias
  setor      INTEGER NOT NULL,
  cadeira    INTEGER NOT NULL,
  torcedor   JSONB NOT NULL,
  forma      TEXT NOT NULL,                        -- pix ou cartao
  mp_id      TEXT UNIQUE,                          -- o número do pedido no Mercado Pago
  criado_em  TIMESTAMPTZ NOT NULL,
  pago_em    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS socio_pagamentos_de ON socio_pagamentos (usuario_id);
`;

export async function abrirBanco({url, pasta} = {}) {
  let db;
  if (url) {
    const {default: pg} = await import('pg');
    const ssl = /sslmode=require|\.rlwy\.net|\.railway\.app/.test(url) && !/\.railway\.internal/.test(url)
      ? {rejectUnauthorized: false}
      : undefined;
    db = new pg.Pool({connectionString: url, max: 5, ssl, connectionTimeoutMillis: 8000, statement_timeout: 10000});
    // Sem isto, uma conexão parada que cai (banco reiniciando) derruba a API inteira.
    db.on('error', e => console.error('[banco] conexão perdida:', e.message));
    // O banco pode estar reiniciando junto com a API: tenta por cerca de 1 minuto antes de desistir.
    for (let i = 1; ; i++) {
      try { await db.query('SELECT 1'); break; } catch (e) {
        if (i >= 12) throw e;
        console.log(`[banco] ainda sem resposta (${e.code || e.message}), tentativa ${i}`);
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  } else {
    const {PGlite} = await import('@electric-sql/pglite');
    db = pasta ? new PGlite(pasta) : new PGlite();
  }
  // Vários comandos de uma vez: o PGlite usa exec; o pg aceita em query quando não há parâmetros.
  if (db.exec) await db.exec(ESQUEMA);
  else await db.query(ESQUEMA);
  return db;
}
