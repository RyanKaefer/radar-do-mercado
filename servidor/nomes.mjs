// Palavrões e ofensas mais comuns, para o nome da camisa (sócio) e o nome de torcedor (ranking).
// `dentro` vale em qualquer parte do nome; `inteiras`, só como palavra sozinha, porque aparecem dentro de nomes normais.
const FEIAS = {dentro: 'caralh buceta bucet porra foder fodas fodid putinh piroca pirok xoxota arrombad merda viado viadinh boiola bixona traveco macaco macaca crioul hitler nazis estupr pedofil punhet boquete cuzao cuzinh vagabund bosta'.split(' '), inteiras: 'cu puta putas puto pau rola gozo gozei bicha nazi'.split(' ')};
// No nome de torcedor as palavras vêm grudadas ("RolaABola"): estas só contam quando são o nome inteiro.
const DUVIDOSAS = new Set(['pau', 'rola', 'gozo', 'gozei']);
const limpo = n => n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457]/g, d => ({0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't'})[d]);

/** Nome da camisa: palavras separadas por espaço. */
export function ofensivo(n) {
  const s = limpo(n), junto = s.replace(/[^a-z]/g, '');
  return FEIAS.dentro.some(p => junto.includes(p)) || s.split(/[^a-z]+/).some(p => FEIAS.inteiras.includes(p)) || FEIAS.inteiras.includes(junto);
}

/** Nome de torcedor: sem espaço, então as palavras são separadas por maiúscula, número, ponto ou _ ("PutaQue", "cu_1903"). */
export function torcedorOfensivo(n) {
  const partes = n.normalize('NFD').replace(/\p{M}/gu, '').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toLowerCase().split(/[^a-z]+/);
  const s = limpo(n), junto = s.replace(/[^a-z]/g, '');
  return FEIAS.dentro.some(p => junto.includes(p)) || FEIAS.inteiras.includes(junto) || [...partes, ...s.split(/[^a-z]+/)].some(p => FEIAS.inteiras.includes(p) && !DUVIDOSAS.has(p));
}
