# Escolhe, recorta e enquadra sozinho as melhores imagens de cada jogo.
# Uso: python auto/escolher.py PASTA MODELO.onnx [parte total]     (parte/total divide os jogos entre processos)
# Lê PASTA/candidatas.json e grava PASTA/opcoes-<id>.json com até 4 opções por figurinha, da melhor para a pior.
import sys, os, json, base64, io, time, numpy as np, onnxruntime as ort
from PIL import Image, ImageFilter
from scipy import ndimage as nd
W, H = 1280, 720
# Capas têm letreiro e placar sempre no mesmo lugar: [x0, y0, x1, y1] é a parte da imagem que só tem foto.
CAPA = {'ge tv': (.515, .08, 1, 1), 'UOL Esporte': (.46, 0, 1, 1), 'Metrópoles Esportes': (.40, .10, 1, 1), 'Lance!': (.50, .10, 1, 1), 'TNT Sports Brasil': (.50, 0, 1, 1), 'CazéTV': (.44, 0, 1, 1), 'R7 ESPORTES': (.48, 0, 1, 1),
        'Massa Bruta TV | Red Bull Bragantino': (0, 0, .52, 1), 'Massa Bruta TV': (0, 0, .52, 1)}
QUADRO = {'Futebol Gols': (.08, .16, .90, 1)}                      # vídeo com tarja em volta
PLACAR = (0, 0, .30, .17)                                         # canto do placar da transmissão
SERVE = {'ge tv', 'UOL Esporte', 'Metrópoles Esportes', 'Lance!', 'Xsports', 'CazéTV', 'R7 ESPORTES', 'TNT Sports Brasil', 'Prime Video Sport Brasil', 'Voz do Esporte', 'Murizeira', 'Futebol Gols', 'Esporte na Band', 'SantosTV', 'Flamengo TV', 'Grêmio FBPA', 'Vasco TV',
         'Cruzeiro Sports', 'GaloTV', 'GaloTV | Atlético', 'Fluminense Football Club', 'Corinthians TV', 'TV Coxa', 'TV Coxa | Coritiba', 'TV BAHÊA', 'TV BAHÊA - TV oficial do Esporte Clube Bahia', 'Athletico Paranaense', 'Massa Bruta TV', 'Massa Bruta TV | Red Bull Bragantino'}
VERDES = {'pal', 'cfc', 'cha', 'juv', 'mir'}
MAX_MODELO = 7                                                    # quantas imagens por jogo passam pelo recorte (é a parte lenta)

def hsv(a):
    a = a.astype(np.float32) / 255; mx, mn = a.max(-1), a.min(-1); d = mx - mn + 1e-6; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, np.where(mx > 0, d / (mx + 1e-6), 0), mx
def pele(a):
    a = a.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]; y = .299 * r + .587 * g + .114 * b; cb = 128 + .564 * (b - y); cr = 128 + .713 * (r - y)
    return (cr > 137) & (cr < 175) & (cb > 85) & (cb < 126) & (y > 45) & (y < 235)
def familia(a):
    """Cor de cada ponto em nove famílias, para comparar com a camisa do clube sem ligar para sombra."""
    h, s, v = hsv(a); r = np.full(h.shape, 8); r[(h < 16) | (h > 335)] = 2; r[(h >= 16) & (h < 38)] = 3; r[(h >= 38) & (h < 68)] = 4; r[(h >= 68) & (h < 170)] = 5; r[(h >= 170) & (h < 262)] = 6; r[(h >= 262) & (h <= 335)] = 7
    r[(s < .24) & (v > .5)] = 0; r[v < .24] = 1; r[(s < .24) & (v <= .5) & (v >= .24)] = 8; return r
CORES = {}
def camisa(t, a, M, by0, by1):
    """Quanto do tronco dos jogadores recortados tem as cores do clube da figurinha (0 a 1)."""
    m = M & ~pele(a); m[:by0 + int((by1 - by0) * .28)] = False; m[by0 + int((by1 - by0) * .85):] = False; r = familia(a)[m]
    return float((r == CORES[t][0]).mean() + .5 * np.isin(r, CORES[t][1:]).mean()) if r.size > 500 else 0   # a cor principal vale o dobro: separa Palmeiras de Coritiba
def area(f):
    x0, y0, x1, y1 = (CAPA.get(f['cr'], (0, 0, 1, 1)) if f['q'] == 'maxresdefault' else QUADRO.get(f['cr'], (0, 0, 1, 1)))
    return int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)

def barata(im, f):
    """Nota rápida, sem modelo: descarta plano aberto, vinheta, tela escura e imagem borrada."""
    x0, y0, x1, y1 = area(f); a = np.asarray(im.crop((x0, y0, x1, y1)).resize((max(1, (x1 - x0) // 4), (y1 - y0) // 4))); h, s, v = hsv(a)
    grama = ((h > 65) & (h < 160) & (s > .25) & (v > .15)).mean(); q = (a // 32).reshape(-1, 3); _, n = np.unique(q[:, 0] * 64 + q[:, 1] * 8 + q[:, 2], return_counts=True); chapado = np.sort(n)[-2:].sum() / len(q)
    pl = pele(a); l, k = nd.label(nd.binary_opening(pl, iterations=1)); maior = max(nd.sum(pl, l, range(1, k + 1)), default=0) / pl.size if k else 0
    c = np.asarray(im.crop((x0, y0, x1, y1)).convert('L')).astype(np.float32); nit = np.abs(nd.laplace(nd.gaussian_filter(c, 1.2))).mean()
    ruim = v.mean() < .10 or maior < .0025 or (chapado > .72 and grama < .4)
    return -9 if ruim else min(maior, .06) * 60 + min(nit, 6) * .25 - max(0, grama - .55) * 4 + f['nota'] * .35 + (.8 if f['q'] == 'maxresdefault' and f['cr'] in CAPA else 0)

class Recorte:
    def __init__(s, modelo, n):
        o = ort.SessionOptions(); o.intra_op_num_threads = n; o.enable_cpu_mem_arena = False; o.enable_mem_pattern = False; s.S = ort.InferenceSession(modelo, o, providers=['CPUExecutionProvider']); s.e = s.S.get_inputs()[0].name
    def __call__(s, im):
        x = np.asarray(im.resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255; x = ((x - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
        y = s.S.run(None, {s.e: x})[-1][0, 0]; y = 1 / (1 + np.exp(-np.clip(y, -30, 30))); return np.asarray(Image.fromarray((y * 255).astype('uint8')).resize(im.size, Image.LANCZOS)).astype(np.float32) / 255

def fundo(al, ar):
    """Pedaço da imagem sem jogador nenhum, para virar o fundo desfocado. O campo de escolha é só a parte de foto."""
    x0, y0, x1, y1 = ar; m = nd.binary_dilation(al > .05, iterations=14); I = np.pad(m.astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0))); melhor = None
    for z in (.5, .4, .32, .25, .18, .13, .1):
        h = int(z * H); w = int(h * .82)
        for y in range(y0, max(y0 + 1, y1 - h), 16):
            for x in range(x0, max(x0 + 1, x1 - w), 16):
                if x + w > W or y + h > H: continue
                p = (I[y + h, x + w] - I[y, x + w] - I[y + h, x] + I[y, x]) / (w * h); placar = x < PLACAR[2] * W and y < PLACAR[3] * H
                n = p * 100 + (6 if placar else 0) - z * 3
                if melhor is None or n < melhor[0]: melhor = (n, p, x, y, w, h)
        if melhor and melhor[1] < .002: break
    n, p, x, y, w, h = melhor; return [round((x + w / 2) / W, 4), round((y + h / 2) / H, 4), round(h / H, 4)], p

def analisa(im, f, g, R, pasta):
    ar = x0, y0, x1, y1 = area(f); a = np.asarray(im); al = np.zeros((H, W), np.float32); cache = f"{pasta}/mask-{f['arq'][:-4]}.png"
    if os.path.exists(cache): al = np.asarray(Image.open(cache)).astype(np.float32) / 255
    else: al[y0:y1, x0:x1] = R(im.crop(ar)); Image.fromarray((al * 255).round().astype('uint8')).save(cache)
    l, n = nd.label(al > .5)
    if not n: return None
    sz = nd.sum(al > .5, l, range(1, n + 1)); mai = sz.max(); fica = [i + 1 for i, q in enumerate(sz) if q > max(2500, mai * .12)]
    al *= nd.binary_dilation(np.isin(l, fica), iterations=8); M = al > .5; Y, X = np.where(M)
    if len(X) < 12000: return None
    bx0, bx1, by0, by1 = X.min(), X.max() + 1, Y.min(), Y.max() + 1; bw, bh = bx1 - bx0, by1 - by0; e = 5
    corta = dict(cima=by0 <= y0 + e, baixo=by1 >= y1 - e, esq=bx0 <= x0 + e, dir=bx1 >= x1 - e)
    # cabeça = parte de cima do maior jogador; rosto de frente mostra pele ali, nuca não
    p = l == int(np.argmax(sz) + 1); py = np.where(p.any(1))[0]; topo = p.copy(); topo[py[0] + int((py[-1] - py[0]) * .30):] = False; tp = topo.sum(); rosto = (pele(a) & topo).sum() / max(1, tp)
    c = np.asarray(im.convert('L')).astype(np.float32); nit = np.abs(nd.laplace(nd.gaussian_filter(c, 1.2)))[nd.binary_erosion(M, iterations=6)].mean() if M.sum() else 0
    duvida = ((al > .1) & (al < .9)).sum() / max(1, len(X)); pessoas = len(fica)
    # enquadra na janela de 600 x 690 da carta
    k = (600 if corta['baixo'] else 555) / bh; k = min(k, 660 / bw if not (corta['esq'] or corta['dir']) else 900 / bw); k = min(k, 2.3); base = 700 if corta['baixo'] else 645
    dy = base - by1 * k; cx = np.average(X) ; dx = 300 - cx * k
    if bw * k <= 640: dx = np.clip(dx, 572 - bx1 * k if not corta['dir'] else -1e9, 28 - bx0 * k if not corta['esq'] else 1e9) if bw * k <= 544 else 300 - (bx0 + bx1) / 2 * k
    if corta['esq'] and bx0 * k + dx > -14: dx = -14 - bx0 * k
    if corta['dir'] and bx1 * k + dx < 614: dx = 614 - bx1 * k
    if corta['cima'] and by0 * k + dy > -8 and not corta['baixo']: dy = -8 - by0 * k
    cam = camisa(g['c'], a, M, by0, by1); capa = f['q'] == 'maxresdefault' and f['cr'] in CAPA
    vis = M & (np.arange(W)[None] * k + dx > 0) & (np.arange(W)[None] * k + dx < 600) & (np.arange(H)[:, None] * k + dy > 0); dentro = vis.sum() / len(X); cheio = vis.sum() * k * k / (600 * 690); alto = by0 * k + dy
    fd, sujo = fundo(al, ar); h, s, v = hsv(a[M][None]); lum = float(v.mean())
    nota = f['nota'] * .30 + min(rosto, .5) * 5 + min(nit, 5) * .45 - min(duvida, .5) * 7 - abs(pessoas - 1.4) * .35 + min(cheio, .5) * 4 - (1 - dentro) * 5 - (3 if corta['cima'] else 0) - (1.2 if corta['esq'] and corta['dir'] else 0) - max(0, k - 1.25) * 1.6 - sujo * 25 - max(0, alto - 240) / 90 + (1 if f['autor'] else 0) + min(cam, .7) * 5 - (3 if cam < .2 else 0) - (1 if capa and corta['esq'] else 0)
    return dict(nota=float(nota), arq=f['arq'], v=f['v'], q=f['q'], cr=f['cr'], x=round(float((300 - dx) / (W * k)), 4), y=round(float((363 - dy) / (H * k)), 4), z=round(float(690 / (H * k)), 4), fd=fd, verde=int(not ({g['h'], g['a']} & VERDES)),
                luz=round(float(np.clip(1.05 + (.55 - lum) * .5, .9, 1.2)), 2), det=dict(camisa=round(cam, 2), rosto=round(float(rosto), 2), nit=round(float(nit), 1), duvida=round(float(duvida), 2), pessoas=pessoas, cheio=round(float(cheio), 2), dentro=round(float(dentro), 2), k=round(float(k), 2), sujo=round(float(sujo), 3), corta=''.join(q[0] for q in corta if corta[q]))), al

def principal():
    pasta, modelo = sys.argv[1:3]; parte, total = map(int, sys.argv[3:5] or (0, 1)); J = json.load(open(f'{pasta}/candidatas.json', encoding='utf8'))[parte::total]; R = Recorte(modelo, min(8, os.cpu_count() or 4))
    for t, q in json.load(open(f'{pasta}/lances.json', encoding='utf8'))['T'].items(): CORES[t] = list(dict.fromkeys(int(familia(np.array([[[int(c[i:i + 2], 16) for i in (1, 3, 5)]]], 'uint8'))[0, 0]) for c in q[6]))
    for g in J:
        t = time.time(); L = []; dig = []
        for f in g['fotos']:
            if f['cr'] not in SERVE: continue
            im = Image.open(f"{pasta}/{f['arq']}").convert('RGB').resize((W, H), Image.LANCZOS); n = barata(im, f)
            if n > -5: L.append((n, f, im))
        L.sort(key=lambda q: -q[0]); usa = []
        for n, f, im in L:   # imagem repetida em outro vídeo entra uma vez só
            d = np.asarray(im.convert('L').resize((17, 16))).astype(int); d = d[:, 1:] > d[:, :-1]
            if any((d ^ o).mean() < .13 for o in dig): continue
            dig.append(d); usa.append((f, im))
            if len(usa) == MAX_MODELO: break
        O = [o for o in (analisa(im, f, g, R, pasta) for f, im in usa) if o]; O.sort(key=lambda o: -o[0]['nota']); fim = []
        for o, al in O[:4]:
            z = np.zeros((H, W, 4), 'uint8'); z[..., 3] = (al * 255).round(); b = io.BytesIO(); Image.fromarray(z).save(b, 'WEBP', quality=70, alpha_quality=92, exact=True); o['mascara'] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); fim.append(o)
        json.dump(fim, open(f"{pasta}/opcoes-{g['id']}.json", 'w', encoding='utf8'), ensure_ascii=False)
        print(g['id'], g['tt'], f'{len(L)} servem, {len(usa)} recortadas, {time.time() - t:.0f}s', *(f"\n   {o['nota']:.1f} {o['cr']} {o['q']} {o['det']}" for o, _ in O), flush=True)
if __name__ == '__main__':
    if sys.argv[1] == '--prova':   # o modelo carrega e recorta nesta máquina? (imagem lisa)
        m = Recorte(sys.argv[2], min(8, os.cpu_count() or 4))(Image.new('RGB', (1280, 720), (90, 90, 90))); assert m.shape == (720, 1280), m.shape; print('Recorte funcionando.')
    else: principal()
