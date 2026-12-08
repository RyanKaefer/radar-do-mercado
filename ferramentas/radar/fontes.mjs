// Fontes confiáveis e feeds varridos pelo coletor.
// Peso (w) segue a escala do site: 36 = grande veículo, 30 = jornal/rádio regional forte,
// 26 = portal regional, 20 = site de torcida. Domínio fora desta tabela (e fora das fontes
// que o site já usa) é IGNORADO: é a validação de "fonte confiável".

export const CONFIAVEIS = {
  'ge.globo.com': ['ge', 36, 'Portal da Globo'],
  'globo.com': ['O Globo', 36, 'Jornal'],
  'uol.com.br': ['UOL', 36, 'Portal nacional'],
  'espn.com.br': ['ESPN', 36, 'Canal esportivo'],
  'lance.com.br': ['Lance!', 36, 'Jornal esportivo'],
  'terra.com.br': ['Terra', 36, 'Portal nacional'],
  'gazetaesportiva.com': ['Gazeta Esportiva', 36, 'Jornal esportivo'],
  'estadao.com.br': ['Estadão', 36, 'Jornal'],
  'folha.uol.com.br': ['Folha de S.Paulo', 36, 'Jornal'],
  'cnnbrasil.com.br': ['CNN Brasil', 36, 'Canal de notícias'],
  'band.uol.com.br': ['Band', 36, 'Emissora'],
  'band.com.br': ['Band', 36, 'Emissora'],
  'r7.com': ['R7', 30, 'Portal nacional'],
  'itatiaia.com.br': ['Rádio Itatiaia', 30, 'Rádio'],
  'otempo.com.br': ['O Tempo', 30, 'Jornal'],
  'em.com.br': ['Estado de Minas', 30, 'Jornal'],
  'gauchazh.clicrbs.com.br': ['GZH', 30, 'Jornal'],
  'correiodopovo.com.br': ['Correio do Povo', 30, 'Jornal'],
  'odia.ig.com.br': ['O Dia', 30, 'Jornal'],
  'placar.com.br': ['Placar', 30, 'Revista'],
  'trivela.com.br': ['Trivela', 30, 'Portal esportivo'],
  'goal.com': ['Goal', 30, 'Portal esportivo'],
  'opovo.com.br': ['O Povo', 30, 'Jornal'],
  'correio24horas.com.br': ['Correio', 30, 'Jornal'],
  'umdoisesportes.com.br': ['UmDois Esportes', 30, 'Portal esportivo'],
  'bemparana.com.br': ['Bem Paraná', 26, 'Jornal'],
  'tupi.fm': ['Super Rádio Tupi', 26, 'Rádio'],
  'metropoles.com': ['Metrópoles', 30, 'Portal nacional'],
  'jogada10.com.br': ['Jogada10', 26, 'Portal esportivo'],
  'netvasco.com.br': ['NetVasco', 20, 'Site de notícias do Vasco'],
  'vasconoticias.com.br': ['Vasco Notícias', 20, 'Site de notícias do Vasco'],
  'colunadofla.com': ['Coluna do Fla', 20, 'Site de notícias do Flamengo'],
  'meutimao.com.br': ['Meu Timão', 20, 'Site de notícias do Corinthians'],
  'nossopalestra.com.br': ['Nosso Palestra', 20, 'Site de notícias do Palmeiras'],
  'arenarubronegra.com': ['Arena Rubro-Negra', 20, 'Site de notícias do Vitória'],
};

// Contas do X seguidas além das que o site já usa como fonte. Mesma escala de peso.
// Conta que não existir simplesmente não devolve nada (e não custa nada).
export const CONTAS_X = {
  '@venecasagrande': ['Venê Casagrande', 30, 'Jornalista'],
  '@jorgenicola': ['Jorge Nicola', 30, 'Jornalista'],
  '@UOLEsporte': ['UOL Esporte', 36, 'Portal nacional, no X'],
  '@ESPNBrasil': ['ESPN Brasil', 36, 'Canal esportivo, no X'],
  '@gazetaesportiva': ['Gazeta Esportiva', 36, 'Jornal esportivo, no X'],
  '@TNTSportsBR': ['TNT Sports Brasil', 36, 'Canal esportivo, no X'],
};

export const CORES =['#6d28d9', '#1e40af', '#b91c1c', '#0891b2', '#475569', '#15803d', '#c2410c', '#be185d', '#0f766e', '#7c3aed'];

// Caminho de cada clube no ge (feed próprio, com link real e foto da matéria)
export const GE = {
  cap: 'athletico-pr', cam: 'atletico-mg', bah: 'bahia', rbb: 'bragantino', cor: 'corinthians',
  cfc: 'coritiba', cru: 'cruzeiro', fla: 'flamengo', flu: 'fluminense', for: 'fortaleza',
  gre: 'gremio', juv: 'juventude', mir: 'mirassol', nov: 'novorizontino', pal: 'palmeiras',
  san: 'santos', sao: 'sao-paulo', vas: 'vasco', vno: 'vila-nova', vit: 'vitoria',
};

// Como cada clube aparece nas manchetes. A primeira forma é a usada nas buscas.
export const APELIDOS = {
  cap: ['Athletico', 'Athletico-PR', 'Athletico Paranaense', 'Furacão'],
  cam: ['Atlético-MG', 'Atlético Mineiro', 'Galo'],
  bah: ['Bahia'],
  rbb: ['Bragantino', 'Red Bull Bragantino', 'RB Bragantino'],
  cor: ['Corinthians', 'Timão'],
  cfc: ['Coritiba', 'Coxa'],
  cru: ['Cruzeiro'],
  fla: ['Flamengo'],
  flu: ['Fluminense'],
  for: ['Fortaleza'],
  gre: ['Grêmio'],
  juv: ['Juventude'],
  mir: ['Mirassol'],
  nov: ['Novorizontino'],
  pal: ['Palmeiras', 'Verdão'],
  san: ['Santos', 'Peixe'],
  sao: ['São Paulo', 'Tricolor Paulista'],
  vas: ['Vasco', 'Vasco da Gama'],
  vno: ['Vila Nova'],
  vit: ['Vitória'],
};

const q = s => encodeURIComponent(s);
export function feeds() {
  const L = [];
  for (const [id, slug] of Object.entries(GE)) L.push({ tipo: 'ge', clube: id, url: `https://ge.globo.com/rss/ge/futebol/times/${slug}/` });
  for (const [id, ap] of Object.entries(APELIDOS)) {
    L.push({ tipo: 'bing', clube: id, url: `https://www.bing.com/news/search?q=${q(ap[0] + ' reforço contratação')}&format=rss&setlang=pt-br&cc=BR&qft=${q('sortbydate="1"')}` });
    L.push({ tipo: 'google', clube: id, url: `https://news.google.com/rss/search?q=${q(`"${ap[0]}" (contratação OR reforço OR negocia OR proposta) when:2d`)}&hl=pt-BR&gl=BR&ceid=BR:pt-419` });
  }
  L.push({ tipo: 'feed', clube: null, url: 'https://www.gazetaesportiva.com/feed/' });
  return L;
}
