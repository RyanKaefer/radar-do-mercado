# Monta as imagens do jogo (img/): tiras de rosto, escudos e o tom de pele e cabelo dos bonecos. Rodar depois de gerar.mjs:
#   python prototipo-leilao/rostos.py
# Cada jogador sai em dois tamanhos: na tira do clube (r01.jpg, 176 px por rosto) e num retrato próprio (p01-00.jpg, até 384 px), usado onde o rosto aparece grande.
# O retrato vem da foto original do site do clube, guardada em grandes.json (clube-posição na tira de fotos/esc -> arquivo em img/).
# Foto nova: pôr <clube>-<posição>.png, no mesmo enquadramento do retrato de 96 px, numa pasta e rodar com GRANDES=<pasta>. Sem foto grande, vale o retrato de 96 px.
# Quem mudou de clube usa novas/<sigla>.jpg (rosto já recortado em quadrado, com a camisa do clube novo; <sigla> é a do negócio no Radar).
# Sem ela, vale a foto grande do Radar, recortada no rosto com a marcação abaixo.
import io, json, re, os, colorsys, shutil
from PIL import Image, ImageChops, ImageStat
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI); Z = 176; G = 384
# foto: (centro do rosto, alto da cabeça, queixo), numa foto de 200 x 250
ROSTO = dict(kjo=(148,5,118),ped=(101,45,100),bid=(102,12,118),rre=(98,22,88),cui=(98,0,98),fbr=(98,6,122),hhe=(105,8,78),mar=(66,52,138),yur=(112,18,142),gab=(108,5,90),
 ker=(0,0,0),bar=(95,14,92),ara=(98,8,72),phe=(92,70,102),mor=(104,8,72),sca=(103,14,88),pla=(100,2,172),jac=(98,52,104),fra=(100,12,132),ter=(108,12,78),emi=(105,5,125),mos=(102,62,152),ale=(98,24,60),
 can=(98,24,74),mem=(108,2,118),tar=(102,4,116),vol=(108,0,88),bba=(100,8,86),fan=(100,22,116),kan=(82,24,116),nun=(94,2,110),rmn=(118,2,74),kay=(100,66,112),bro=(100,12,104),mou=(104,0,60),ccz=(98,10,64),
 crr=(94,28,104),dud=(96,16,86),mdc=(100,8,128),ryu=(108,22,84),leo=(108,0,128),edu=(100,0,136),myk=(98,30,108),pat=(96,0,94),pau=(94,6,98),fab=(101,22,60),neg=(96,8,82),pel=(100,14,112),pga=(98,0,134),
 rau=(100,24,138),jam=(108,2,184),ldn=(98,20,108),als=(104,8,76),pei=(102,4,106),dnt=(102,2,94),xav=(106,28,88),car=(106,50,106),hbo=(102,22,110),ser=(108,30,128),**{'and':(98,12,106)})
src = open(os.path.join(AQUI, 'dados.js'), encoding='utf8').read()
C = json.loads(re.search(r'CLUBES=(\{.*?\});', src).group(1)); J = json.loads(re.search(r'JOGADORES=(\[.*\]);', src).group(1))
F = {x['i']: x for x in json.load(open(os.path.join(AQUI, 'fontes.json'), encoding='utf8'))}
abre = lambda *p: Image.open(os.path.join(RAIZ, 'fotos', *p)).convert('RGB')
tira = {c: abre('esc', c + '.jpg') for c in C}
def retrato(c, i): return tira[c].crop((i * 96, 0, i * 96 + 96, 96))
def recorte(k):
    im = abre(k + '.jpg'); e = im.width / 200; x, t, q = ROSTO[k]; h = (q - t) * e; l = h * 1.75; X = x * e - l / 2; Y = t * e - h * .3
    l = min(l, im.width); X = max(0, min(im.width - l, X)); Y = max(0, min(im.height - l, Y))
    return im.crop((int(X), int(Y), int(X + l), int(Y + l))), l
def clareia(im): # rosto no escuro (estúdio preto) some no círculo pequeno: sobe só a sombra
    m = ImageStat.Stat(im.crop((int(im.width*.3), int(im.height*.2), int(im.width*.7), int(im.height*.68))).convert('L')).mean[0]
    if m >= 84: return im
    g = max(.5, (m / 100) ** .75)
    return im.point([int(255 * (v / 255) ** g) for v in range(256)] * 3)
PELE = ['#f1c9a8', '#e3b08a', '#cf9670', '#b57a55', '#96603f', '#754730', '#573424', '#432820']
lum = lambda p: .3 * p[0] + .59 * p[1] + .11 * p[2]
def tons(im):
    im = im.resize((96, 96), Image.LANCZOS); px = im.load()
    rosto = sorted((px[x, y] for x in range(38, 58) for y in range(30, 50)), key=lum); L = lum(rosto[int(len(rosto) * .72)])
    pele = min(range(8), key=lambda i: abs(L - [205, 184, 163, 141, 120, 99, 80, 62][i]))
    fundo = px[4, 6]; topo = next((y for y in range(2, 40) if sum(abs(a - b) for a, b in zip(px[48, y], fundo)) > 60), 12)
    cab = sorted((px[x, y] for x in range(42, 55) for y in range(topo + 2, topo + 7)), key=lum); h = cab[len(cab) // 2]
    if lum(h) > L * .86 and lum(h) > 70:
        s = colorsys.rgb_to_hsv(*[v / 255 for v in h])[1]
        cabelo = '#d9d4ca' if s < .16 else '#cfae72' if lum(h) > L * 1.12 else ''   # vazio = careca ou raspado
    else: cabelo = '#17120f' if lum(h) < 52 else '#33231a' if lum(h) < 92 else '#5e4027'
    return pele, cabelo
# nomes neutros (img/r01.jpg, img/e01.png): bloqueador de anúncio e filtro de rede barram arquivo chamado "cam", que é a sigla do Atlético-MG
IMG = os.path.join(AQUI, 'img'); os.makedirs(IMG, exist_ok=True); NUM = {c: f'{i + 1:02d}' for i, c in enumerate(C)}
GR = os.path.join(AQUI, 'grandes.json'); PASTA = os.environ.get('GRANDES', '')
VELHAS = {k: open(os.path.join(IMG, v), 'rb').read() for k, v in (json.load(open(GR, encoding='utf8')) if os.path.exists(GR) else {}).items()}
def grande(c, i): # (imagem, bytes já prontos). Confere com o retrato de 96 px: se a tira do clube mudou de ordem, a foto velha não serve
    k = f'{c}-{i}'; novo = os.path.join(PASTA, k + '.png'); pronto = None
    if PASTA and os.path.exists(novo): im = Image.open(novo).convert('RGB')
    elif k in VELHAS: pronto = VELHAS[k]; im = Image.open(io.BytesIO(pronto)).convert('RGB')
    else: return None, None
    p = lambda x: x.resize((24, 24), Image.BOX).convert('L')
    dif = ImageStat.Stat(ImageChops.difference(p(im), p(clareia(retrato(c, i)) if pronto else retrato(c, i)))).mean[0]
    if dif > 14: print('foto grande não bate com o retrato:', k, round(dif)); return None, None
    return im, pronto
por = {}; origem = {}; mapa = {}; prontos = {}
for f in os.listdir(IMG):
    if re.fullmatch(r'p\d\d-\d\d\.jpg', f): os.remove(os.path.join(IMG, f))
for j in J:
    f = F[j['i']]; l = por.setdefault(j['c'], []); j['f'] = [len(l)]; arq = f"p{NUM[j['c']]}-{len(l):02d}.jpg"; im = pronto = None
    nova = os.path.join(AQUI, 'novas', f"{f.get('foto')}.jpg")
    if f['de'] != j['c'] and os.path.exists(nova): im = Image.open(nova).convert('RGB'); origem[j['n']] = 'camisa nova'
    elif f['de'] != j['c'] and f.get('foto') in ROSTO: im = recorte(f['foto'])[0]; origem[j['n']] = 'recorte'
    if im is None:
        im, pronto = grande(f['de'], f['f'])
        if im: mapa[f"{f['de']}-{f['f']}"] = arq
    if im is None: im = retrato(f['de'], f['f']); origem[j['n']] = 'só 96 px'
    if not pronto: im = clareia(im)
    if 'k' not in j: j['k'] = tons(im) # quem já tem tom fica com ele
    l.append(im.resize((Z, Z), Image.LANCZOS))
    if im.width > G: im = im.resize((G, G), Image.LANCZOS)
    if pronto: open(os.path.join(IMG, arq), 'wb').write(pronto)
    else: im.save(os.path.join(IMG, arq), quality=84, optimize=True, progressive=True)
json.dump(mapa, open(GR, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
for c, l in por.items():
    W = Image.new('RGB', (Z * len(l), Z))
    for i, im in enumerate(l): W.paste(im, (i * Z, 0))
    W.save(os.path.join(IMG, f'r{NUM[c]}.jpg'), quality=84, optimize=True, progressive=True); C[c]['nf'] = len(l); C[c]['x'] = NUM[c]
for c in C:
    shutil.copyfile(os.path.join(RAIZ, 'escudos', c + '.png'), os.path.join(IMG, f'e{NUM[c]}.png')); shutil.copyfile(os.path.join(RAIZ, 'escudos', 'hd', c + '.png'), os.path.join(IMG, f'g{NUM[c]}.png'))
D = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(AQUI, 'dados.js'), 'w', encoding='utf8', newline='\n').write(f'// Gerado por gerar.mjs e rostos.py. Não editar à mão.\nexport const PELE={D(PELE)};\nexport const CLUBES={D(C)};\nexport const JOGADORES={D(J)};\n')
print(len(J), 'rostos |', len(mapa), 'com foto original |', origem, '|', round(sum(os.path.getsize(os.path.join(IMG, f)) for f in os.listdir(IMG)) / 1e6, 2), 'MB')
