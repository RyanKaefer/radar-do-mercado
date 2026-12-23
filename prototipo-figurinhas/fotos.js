// Imagem real de cada momento: quadro do vídeo que o próprio YouTube serve (i.ytimg.com). Nada fica copiado aqui.
// v = vídeo, q = quadro, x/y = centro do recorte e z = altura do recorte (de 0 a 1), cr = canal.
// verde = tira do jogador o reflexo do gramado.
// Toda imagem precisa de fd sem o jogador: com ele no fundo, a carta inclinada mostra o jogador duplicado.
// cresce = o jogador fica um pouco maior nas versões especiais.
// luz = clareia ou escurece o jogador.
// fd = pedaço da imagem [x, y, z] que vira o fundo desfocado; com ele o jogador pode ser posto em qualquer tamanho (z maior que 1 = menor na carta).
window.FOTOS = {
  '38-1': { verde: 1, v: 'RFLmPbUjZpU', q: 'maxresdefault', x: .56, y: .575, z: .85, fd: [.84, .35, .5], cresce: 1, m: "27'", cr: 'Murizeira' },
  '38-2': { verde: 1, v: 'YVNzBRvv8ME', q: 'maxres2', x: .54, y: .5, z: .97, fd: [.25, .17, .3], cresce: 1, quem: 'Cruzeiro', cr: 'ge tv' },
  '38-3': { v: 'GeYbKvPqqTY', q: 'maxres3', x: .4, y: .557, z: .95, fd: [.6, .5, .4], m: "90+5'", cr: 'Futebol Gols' },
  '38-4': { verde: 1, v: 'kMQX-Xiqflc', q: 'maxres1', x: .4975, y: .503, z: 1.213, fd: [.88, .7, .5], m: "36'", cr: 'Metrópoles Esportes' },
  '38-5': { verde: 1, luz: .9, v: 'gBOXAKnMjpk', q: 'maxres1', x: .521, y: .526, z: 1, fd: [.78, .2, .4], quem: 'Yuri Alberto', m: "73'", cr: 'Murizeira' },
  '38-6': { verde: 1, v: '3aymxK5EqJ8', q: 'maxres1', x: .54, y: .5, z: 1.03, fd: [.86, .5, .5], m: "2'", cr: 'Lance!' },
  '38-7': { v: '5sWhkC3-EjI', q: 'maxres3', x: .475, y: .585, z: .82, fd: [.2, .4, .4], quem: 'Santiago Sosa', m: "53'", cr: 'Futebol Gols' },
  '38-8': { verde: 1, luz: 1.12, v: 'G-PcpuRUkKM', q: 'maxresdefault', x: .705, y: .4375, z: 1.205, fd: [.72, .11, .2], m: "68'", cr: 'ge tv' },
  '38-9': { v: 'GqJdXwthKJ4', q: 'maxresdefault', x: .695, y: .44, z: 1.2, fd: [.5, .75, .5], quem: 'Bragantino', m: "56'", cr: 'Metrópoles Esportes' },
  '38-10': { v: 'kOKazkCLSOc', q: 'maxresdefault', x: .71, y: .56, z: 1.2, fd: [.9, .12, .24], cr: 'UOL Esporte' },
};
