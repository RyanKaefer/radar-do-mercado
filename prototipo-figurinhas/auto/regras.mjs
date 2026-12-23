// Regras do gerador: quais canais ele acompanha e quando um vídeo é mesmo daquele jogo.
export const CANAIS = {
  // nota = quanto a capa e os quadros do canal costumam servir para figurinha
  UCgCKagVhzGnZcuP9bSMgMCg: ['ge tv', 3], UC3KHYFWeB0WimMBfm3NEahQ: ['UOL Esporte', 3], UC8RrjoT8ovQ43Le7qvHuoMA: ['Metrópoles Esportes', 3], 'UCmCHSxqI2jF3leCsMS9q-fg': ['Lance!', 3],
  'UCH-BU-Os3JSo2L8lBQxE8KA': ['Xsports', 2], UCZiYbVptd3PVPf4f6eR6UaQ: ['CazéTV', 2], UCrPubyb1MgLylECvdEf9FRA: ['R7 ESPORTES', 2], 'UCs-6sCz2LJm1PrWQN4ErsPw': ['TNT Sports Brasil', 2], UC6RD83p2Hlum9aURp3pASeQ: ['Prime Video Sport Brasil', 2], UCeCITRe4KHrRbzwqtZFDRFA: ['Voz do Esporte', 1],
  UCmMOm_vcK9P9NuFWDxbr5Gg: ['Murizeira', 3], UCRABKHStwZUL7QgDqxYHucw: ['Futebol Gols', 2], UC896QaWKoSGdZTmy9rHyU_g: ['Esporte na Band', 2],
  // canais dos clubes
  UC0uRT_armQXqds_rjTjqJ0g: ['SantosTV', 2], 'UCOa-WaNwQaoyFHLCDk7qKIw': ['Flamengo TV', 2], UCHKbUAiKHsWCCZrkDY_PZ8Q: ['Grêmio FBPA', 2], UCZD5qcen7lbLPFTjfvdLFcw: ['Vasco TV', 2], 'UCy7aeNy60EVhMwBziYsET-A': ['Cruzeiro Sports', 2], 'UC0BhAOfmm1tJaJkPyTM9D_g': ['GaloTV', 2],
  'UCAAPXtnzlg9krw6MtNbfR-g': ['Fluminense Football Club', 2], UCqRraVICLr0asn90cAvkIZQ: ['Corinthians TV', 2], UCbCD35_3aBxTYcpm8M2LviA: ['TV Coxa', 2], UCcqRCjHozEb9CQHwf_cffdQ: ['TV BAHÊA', 2], UCUN1ASH969TSwnuUUU56TmA: ['Athletico Paranaense', 2], UC0x9Ypk2Z1lUdR4a88jMC2Q: ['Massa Bruta TV', 2],
};
export const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const APELIDO = { cap: ['athletico', 'cap'], cam: ['atletico mg', 'atletico mineiro', 'atletico', 'galo'], rbb: ['bragantino'], vas: ['vasco'], cha: ['chapecoense', 'chape'], int: ['internacional', 'inter'], sao: ['sao paulo', 'spfc'], cfc: ['coritiba', 'coxa'] };
const FORA = /\b(palpites?|pre jogo|escalac\w+|coletiva|jogo completo|ao vivo|aovivo|bastidores|reacts?|reagindo|reac\w+|narracao|radio|pes|efootball|fifa|gameplay|simula\w+|sub ?(1[0-9]|20)|feminin[oa]|treino|volei|basquete|podcast)\b/;
const fala = (s, t, T) => (APELIDO[t] || [limpo(T[t][0])]).some(n => ` ${s} `.includes(` ${n} `));

// g = jogo; tt = título; quando = data de publicação (ISO) ou nada, se não souber. Devolve null ou { nota, autor }
export function doJogo(g, tt, canal, quando, T, notaCanal = 0) {
  const s = limpo(tt); if (!fala(s, g.h, T) || !fala(s, g.a, T) || FORA.test(s)) return null;
  if (quando) { const d = (Date.parse(quando) - Date.parse(g.data || g.dia)) / 36e5; if (d < 0 || d > 120) return null; }
  const placar = new RegExp(`\\b(${g.gh} ?x ?${g.ga}|${g.ga} ?x ?${g.gh})\\b`).test(s), time = Object.values(T).some(t => t[0] === g.quem) || / x /i.test(g.quem);
  const sobre = !time && limpo(g.quem).split(' ').filter(p => p.length > 3).some(p => ` ${s} `.includes(` ${p} `)), gol = /\bgols?\b|hat trick/.test(s);
  const outra = /\b(\d+) ?a? rodada\b/.exec(s); if (outra && g.r && +outra[1] !== g.r) return null;
  if (!placar && !(gol && sobre)) return null;
  return { nota: notaCanal + (sobre ? 3 : 0) + (placar ? 1 : 0), autor: sobre };
}
// O título fala de dois clubes da lista? É o que o vigia guarda; a conferência do jogo certo vem depois, em doJogo.
export const citaDois = (tt, T) => { const s = limpo(tt); return !FORA.test(s) && Object.keys(T).filter(t => fala(s, t, T)).length >= 2; };
