"""Traça o mapa de Leonida em vetor, usando o pôster só como referência.

Uso:  python scripts/trace_map.py
Lê   Leonida_Map_Poster.jpg  (só para medir formas; nada da imagem vai para o app)
Gera public/world.json       (costa, lagos, vegetação, cidades, praias, estradas, prédios)
     public/dem/{z}/{x}/{y}.png  (relevo em Terrarium)

Coordenadas em pixels do recorte do pôster (o app converte para lng/lat).
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Polygon
from shapely.ops import linemerge, unary_union
from skimage.morphology import skeletonize

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "Leonida_Map_Poster.jpg"
CROP = (94, 94, 2711, 3747)
OUT = ROOT / "public" / "world.json"
OUT_DEM = ROOT / "public" / "dem"
DECOR = [(120, 90, 550, 630), (270, 2430, 450, 2710), (1790, 2880, 2500, 3520)]  # legenda, rosa dos ventos, selo/título

# ───────────────────────── utilidades de geometria ─────────────────────────
def chaikin(pts, it=2):
    for _ in range(it):
        out = []
        n = len(pts)
        for i in range(n):
            p, q = pts[i], pts[(i + 1) % n]
            out += [(0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]), (0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1])]
        pts = out
    return pts

def polys_from_mask(mask, scale, min_area, simplify, smooth=True):
    """Máscara binária -> lista de shapely Polygons (com buracos), em pixels do recorte."""
    m = (mask > 0).astype(np.uint8)
    cnts, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    if hier is None:
        return []
    hier = hier[0]
    out = []
    for i, c in enumerate(cnts):
        if hier[i][3] != -1 or len(c) < 4:
            continue
        ext = (c[:, 0, :].astype(float) + 0.5) * scale
        holes = []
        j = hier[i][2]
        while j != -1:
            hc = cnts[j]
            if len(hc) >= 4 and cv2.contourArea(hc) * scale * scale >= min_area:
                holes.append((hc[:, 0, :].astype(float) + 0.5) * scale)
            j = hier[j][0]
        p = Polygon(ext, holes).buffer(0)
        if p.area < min_area:
            continue
        p = p.simplify(simplify)
        if smooth:
            p = smooth_poly(p)
        if not p.is_empty:
            out.append(p)
    return out

def smooth_poly(p):
    parts = p.geoms if isinstance(p, MultiPolygon) else [p]
    res = []
    for g in parts:
        if g.is_empty or len(g.exterior.coords) < 4:
            continue
        ext = chaikin(list(g.exterior.coords)[:-1])
        holes = [chaikin(list(h.coords)[:-1]) for h in g.interiors if len(h.coords) >= 4]
        res.append(Polygon(ext, holes).buffer(0))
    return unary_union(res) if res else Polygon()

def enc_poly(p, digits=0):
    """shapely -> [[x0,y0,x1,y1,...], [buraco...]] (inteiros)."""
    def flat(g):
        if isinstance(g, Polygon):
            return [g]
        if hasattr(g, "geoms"):
            return [q for s in g.geoms for q in flat(s)]
        return []
    out = []
    for g in flat(p):
        if g.is_empty or g.area < 1:
            continue
        rings = [g.exterior] + list(g.interiors)
        out.append([[int(round(v)) for xy in r.coords for v in xy] for r in rings])
    return out

def enc_line(l):
    return [int(round(v)) for xy in l.coords for v in xy]

# ───────────────────────── tinta impressa (texto, placas, grade, estradas) ─────────────────────────
def load():
    return np.asarray(Image.open(SRC).convert("RGB").crop(CROP)).astype(np.float32)

def ink(im):
    """Separa o que é 'tinta' impressa por cima do terreno."""
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    lum = im.mean(axis=2)
    sat = im.max(axis=2) - im.min(axis=2)
    white = (lum > 215) & (sat < 30)
    cream = (r > 180) & (g > 170) & (b < r - 25) & (lum > 160)
    shield = ((r > 150) & (g < 90) & (b < 110)) | ((b > 120) & (r < 70) & (g < 110))
    rail = (r > 95) & (r > g + 45) & (r > b + 35) & (lum < 125)
    # letras = componentes pequenos e compactos
    wc = white | cream
    lab, n = nd.label(wc, structure=np.ones((3, 3)))
    objs = nd.find_objects(lab)
    area = nd.sum(wc, lab, range(1, n + 1))
    # creme = letras dos nomes (condados gigantes inclusive); as estradas são brancas/cinza, nunca creme
    # creme esverdeado = letras dos nomes (a areia das praias é creme puxado pro laranja: fica)
    text = cv2.morphologyEx((cream & (g > r + 2)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
    # nomes de condado gigantes: brancos de traço grosso (>= 8 px); pistas de aeroporto são compridas e ficam
    core = cv2.distanceTransform(white.astype(np.uint8), cv2.DIST_L2, 3) >= 4
    cl, cn = nd.label(core, structure=np.ones((3, 3)))
    big = np.zeros_like(white)
    for i, sl in enumerate(nd.find_objects(cl)):
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start
        if 12 <= max(h, w) <= 160 and max(h, w) / max(min(h, w), 1) < 3.5:
            big[sl] |= cl[sl] == i + 1
    big = cv2.dilate(big.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))) > 0
    text |= big & (white | cream)
    for i, sl in enumerate(objs):
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start
        if 8 <= max(h, w) < 75 and area[i] > 18 and area[i] / (h * w) > 0.22:
            text[sl] |= lab[sl] == i + 1
    sh = cv2.morphologyEx(shield.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    text |= cv2.dilate(sh, np.ones((15, 15), np.uint8)) > 0
    text = cv2.dilate(text.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0
    # linhas da grade: linhas de 1 px mais claras que os vizinhos, cruzando o pôster todo
    grid = np.zeros_like(white)
    dc = lum[:, 4:-4] - 0.5 * (lum[:, :-8] + lum[:, 8:])
    dr = lum[4:-4] - 0.5 * (lum[:-8] + lum[8:])
    gcols = np.nonzero((dc > 12).mean(axis=0) > 0.55)[0] + 4
    grows = np.nonzero((dr > 12).mean(axis=1) > 0.55)[0] + 4
    for k in gcols:
        grid[:, max(k - 2, 0):k + 3] = True
    for k in grows:
        grid[max(k - 2, 0):k + 3, :] = True
    # estradas: linhas finas mais claras que o entorno (top-hat), mais as faixas brancas largas
    L8 = np.clip(lum, 0, 255).astype(np.uint8)
    th7 = cv2.morphologyEx(L8, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))).astype(np.float32)
    bg = cv2.blur(lum, (31, 31))
    road = ((th7 > 16) & (sat < 55) & (lum > 140)) | ((lum > 198) & (sat < 36) & (lum > bg + 9)) | ((lum > 228) & (sat < 25))
    road &= ~text
    # a grade é apagada sem cortar as ruas que a cruzam: na faixa da linha vale o que existe dos dois lados
    W_ = road.shape[1]; H_ = road.shape[0]
    for k in gcols:
        if 3 <= k < W_ - 3:
            road[:, k - 2:k + 3] = (road[:, k - 3] & road[:, k + 3])[:, None]
    for k in grows:
        if 3 <= k < H_ - 3:
            road[k - 2:k + 3, :] = (road[k - 3, :] & road[k + 3, :])[None, :]
    for x0, y0, x1, y1 in DECOR:
        road[y0:y1, x0:x1] = False; rail[y0:y1, x0:x1] = False
    # pátios grandes (pistas de aeroporto, docas) saem como área, não como estrada
    paved = cv2.morphologyEx(road.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    pl, pn = nd.label(paved)
    psz = nd.sum(paved, pl, range(1, pn + 1))
    paved = np.isin(pl, np.nonzero(psz >= 500)[0] + 1)
    paved = nd.binary_dilation(paved, iterations=3) & road
    road &= ~paved
    # para classificar o terreno, só some o que não é chão: texto, placas, grade e trilhos (as ruas ficam: são parte da cidade)
    erase = text | grid | paved | rail | cv2.dilate(shield.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    erase = cv2.dilate(erase.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    hw = (lum > 222) & (sat < 28) & ~text
    for k in gcols:
        if 3 <= k < W_ - 3:
            hw[:, k - 2:k + 3] = (hw[:, k - 3] & hw[:, k + 3])[:, None]
    for k in grows:
        if 3 <= k < H_ - 3:
            hw[k - 2:k + 3, :] = (hw[k - 3, :] & hw[k + 3, :])[None, :]
    return dict(road=road, rail=rail, paved=paved, erase=erase, text=text, white=hw)

def clean_image(im, erase):
    """Apaga a tinta e preenche com o terreno em volta (meia resolução)."""
    H, W = erase.shape
    small = cv2.resize(im, (W // 2, H // 2), interpolation=cv2.INTER_AREA).astype(np.uint8)
    m = cv2.resize(erase.astype(np.uint8) * 255, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    m = (m > 40).astype(np.uint8) * 255
    fixed = cv2.inpaint(small, m, 4, cv2.INPAINT_TELEA)
    return cv2.resize(fixed, (W, H), interpolation=cv2.INTER_LINEAR).astype(np.float32)

def water_mask(im):
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    water = (b > g) & (b - r > 60)
    for x0, y0, x1, y1 in DECOR:
        water[y0:y1, x0:x1] = True
    water = cv2.medianBlur(water.astype(np.uint8) * 255, 7) > 127
    land = ~water
    lab, n = nd.label(land)
    idx = np.arange(1, n + 1)
    sizes = nd.sum(land, lab, idx)
    land = np.isin(lab, idx[sizes >= 150])
    wl, wn = nd.label(~land)
    widx = np.arange(1, wn + 1)
    wsizes = nd.sum(~land, wl, widx)
    land |= np.isin(wl, widx[wsizes < 400])
    return land

def cover_classes(im, land, ds=2):
    h, w = im.shape[0] // ds, im.shape[1] // ds
    s = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    r, g, b = s[..., 0], s[..., 1], s[..., 2]
    lum = s.mean(axis=2)
    sat = s.max(axis=2) - s.min(axis=2)
    L = cv2.resize(land.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST) > 0
    cls = np.zeros((h, w), np.uint8)              # 0 mar
    cls[L] = 3                                    # campo/várzea (padrão)
    cls[L & (g > r + 40) & (lum < 135)] = 2       # mata
    cls[L & (g > r + 50) & (lum < 112)] = 1       # mata fechada
    cls[L & (sat < 32) & (lum >= 135)] = 4        # cidade
    cls[L & (r > b + 18) & (r >= g - 10) & (lum > 140)] = 5  # areia
    cls = cv2.medianBlur(cls, 5)
    cls = cv2.medianBlur(cls, 5)
    cls[~L] = 0
    return cls, ds

# ───────────────────────── estradas ─────────────────────────
def highway_band(white):
    """Rodovias: faixas brancas largas (feixe de pistas), compridas e com poucos cruzamentos.
    A malha de ruas da cidade também fecha em bloco, mas tem cruzamento a cada poucos pixels: fica de fora."""
    m8 = white.astype(np.uint8)
    band = cv2.morphologyEx(m8, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    band = cv2.morphologyEx(band, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    bl, bn = nd.label(band)
    if not bn:
        return band > 0
    idx = np.arange(1, bn + 1)
    sk = skeletonize(band > 0).astype(np.uint8)
    K = np.ones((3, 3), np.uint8)
    branch = (sk == 1) & ((cv2.filter2D(sk, -1, K) - sk) >= 3)
    area = nd.sum(band, bl, idx)
    skl = nd.sum(sk, bl, idx)
    nbr = nd.sum(branch, bl, idx)
    width = area / np.maximum(skl, 1)
    keep = idx[(skl >= 40) & (width < 22) & (nbr / np.maximum(skl, 1) < 0.15)]
    return np.isin(bl, keep)

def bridge(sk, text, land, near=14, far=60):
    """Liga pontas soltas à rede mais próxima na direção em que a rua vinha.
    Vãos curtos sempre; vãos longos só quando passam por baixo de texto/placa apagados."""
    from scipy.spatial import cKDTree
    sk = sk.astype(np.uint8).copy()
    K = np.ones((3, 3), np.uint8)
    deg = cv2.filter2D(sk, -1, K) - sk
    ys, xs = np.nonzero(sk)
    pts = np.stack([xs, ys], 1)
    tree = cKDTree(pts)
    on = set(zip(xs.tolist(), ys.tolist()))
    N8 = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]
    ends = [(x, y) for x, y in zip(*np.nonzero((sk == 1) & (deg == 1))[::-1])]
    links = []
    for e in ends:
        # caminho de volta a partir da ponta (direção da rua) e vizinhança a excluir
        seen = {e}; frontier = [e]; path = [e]
        for step in range(28):
            nxt = []
            for p in frontier:
                for dx, dy in N8:
                    q = (p[0] + dx, p[1] + dy)
                    if q in on and q not in seen:
                        seen.add(q); nxt.append(q)
            if not nxt:
                break
            if step < 10:
                path.append(nxt[0])
            frontier = nxt
        if len(path) < 5:
            continue
        d = np.array(e, float) - np.array(path[-1], float)
        n = np.linalg.norm(d)
        if n == 0:
            continue
        d /= n
        best, bs = None, 1e9
        for i in tree.query_ball_point(e, far):
            c = (int(pts[i][0]), int(pts[i][1]))
            if c in seen:
                continue
            v = np.array(c, float) - np.array(e, float)
            dist = np.linalg.norm(v)
            if dist < 1.5:
                continue
            cos = float(v @ d) / dist
            if cos < 0.8:
                continue
            score = dist * (2.2 - cos)
            if score < bs:
                best, bs = (c, dist), score
        if not best:
            continue
        c, dist = best
        num = max(int(dist), 2)
        lx = np.linspace(e[0], c[0], num).round().astype(int)
        ly = np.linspace(e[1], c[1], num).round().astype(int)
        if land[ly, lx].mean() < 0.85:
            continue  # não atravessa baía nem lago
        if dist > near and text[ly, lx].mean() < 0.45:
            continue  # vão longo só por baixo de texto apagado
        links.append((e, c))
    for e, c in links:
        cv2.line(sk, e, c, 1, 1)
    return skeletonize(sk > 0), len(links)

def smooth_line(l, it=1):
    """Chaikin mantendo as pontas: curvas sem 'escadinha' de pixel."""
    c = list(l.coords)
    if len(c) < 3:
        return l
    for _ in range(it):
        out = [c[0]]
        for p, q in zip(c[:-1], c[1:]):
            out += [(0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]), (0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1])]
        out.append(c[-1])
        c = out
    return LineString(c)

def lines_from(mask, min_comp, min_len, extra=None, text=None, land=None):
    m = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    lab, n = nd.label(m, structure=np.ones((3, 3)))
    sizes = nd.sum(m, lab, range(1, n + 1))
    m = np.isin(lab, np.nonzero(sizes >= min_comp)[0] + 1)
    dist = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 3)
    sk = prune(skeletonize(m), 5)
    if text is not None:
        sk, nl = bridge(sk, text, land)
        print("  pontes:", nl)
    K = np.ones((3, 3), np.uint8)
    deg = cv2.filter2D(sk.astype(np.uint8), -1, K) - sk.astype(np.uint8)
    out = []
    for pts in trace_skeleton(sk):
        if len(pts) < 2:
            continue
        ends = [deg[pts[0][1], pts[0][0]] <= 1, deg[pts[-1][1], pts[-1][0]] <= 1]
        if any(ends) and len(pts) < min_len:
            continue  # toco solto
        if all(ends) and len(pts) < 2 * min_len:
            continue  # risquinho isolado
        width = 2 * float(np.median([dist[y, x] for x, y in pts]))
        out.append((LineString(pts), width))
    return out

def roads(mask, white, text, land):
    band = highway_band(white)
    full = mask | band                      # rodovia vira faixa sólida -> uma linha de centro só
    edges = lines_from(full, 40, 12, text=text, land=land)
    kinds = []
    for l, width in edges:
        xy = np.asarray(l.coords, dtype=int)
        inb = band[xy[:, 1], xy[:, 0]].mean()
        kinds.append("hwy" if inb > 0.6 else "main" if width >= 3.4 else "local")
    # suaviza a classificação: trecho curto assume a classe dominante das pontas
    from collections import defaultdict
    at = defaultdict(list)
    for i, (l, _) in enumerate(edges):
        c = l.coords
        for p in (c[0], c[-1]):
            at[(round(p[0]), round(p[1]))].append(i)
    rank = {"hwy": 3, "main": 2, "local": 1}
    for _ in range(2):
        for i, (l, _) in enumerate(edges):
            if l.length >= 30:
                continue
            votes = defaultdict(float)
            for p in (l.coords[0], l.coords[-1]):
                for j in at[(round(p[0]), round(p[1]))]:
                    if j != i:
                        votes[kinds[j]] += edges[j][0].length
            if votes:
                best = max(votes, key=lambda k: (votes[k], rank[k]))
                if votes[best] > 2 * l.length:
                    kinds[i] = best
    groups = {"hwy": [], "main": [], "local": []}
    for (l, _), k in zip(edges, kinds):
        groups[k].append(l)
    out = {}
    for k, ls in groups.items():
        merged = linemerge(MultiLineString(ls)) if ls else MultiLineString()
        parts = merged.geoms if hasattr(merged, "geoms") else [merged]
        out[k] = [smooth_line(g.simplify(0.9)).simplify(0.25) for g in parts if len(g.coords) >= 2]
    return out

# ───────────────────────── relevo ─────────────────────────
def gauss2(shape, cx, cy, sx, sy):
    y, x = np.mgrid[0:shape[0], 0:shape[1]]
    return np.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2)

def terrain(land):
    DS = 4
    h, w = land.shape[0] // DS, land.shape[1] // DS
    L = cv2.resize(land.astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA) > 0
    d_land = nd.distance_transform_edt(L)
    d_water = nd.distance_transform_edt(~L)
    rng = np.random.default_rng(11)
    def fbm(octaves=5):
        acc = np.zeros((h, w))
        amp, tot = 1.0, 0.0
        for o in range(octaves):
            s = 40 / (2 ** o)
            n = nd.gaussian_filter(rng.standard_normal((h, w)), max(s, 0.8))
            acc += amp * n / (n.std() + 1e-9)
            tot += amp
            amp *= 0.55
        return acc / tot
    ridges = 1 - np.abs(fbm())                    # cristas
    def G(cx, cy, s, peak, sy=None):
        return peak * gauss2((h, w), cx / DS, cy / DS, s / DS, (sy or s) / DS)
    mount = (G(1230, 930, 150, 4200, 120) + G(1380, 820, 120, 3400) + G(1080, 840, 110, 2900)
             + G(1000, 1060, 120, 2600) + G(1330, 1060, 110, 2300) + G(1180, 700, 130, 2100)
             + G(1520, 700, 120, 1800) + G(1600, 900, 100, 1500) + G(1260, 900, 300, 1400, 240)
             + G(1770, 990, 90, 900) + G(820, 1450, 160, 500) + G(1260, 1500, 200, 400))
    mount *= 0.55 + 0.9 * ridges
    hills = 260 * np.clip(fbm(4) + 0.3, 0, None)
    elev_land = 50 + 420 * (1 - np.exp(-d_land / 18)) + (mount + hills) * np.clip(d_land / 6, 0, 1)
    # fundo do mar: desce perto da costa e volta a zero longe dela (sem degrau na borda do mundo)
    elev_water = -260 * (1 - np.exp(-d_water / 8)) * np.exp(-d_water / 70)
    elev = np.where(L, elev_land, elev_water)
    elev = nd.gaussian_filter(elev, 1.3)
    elev = np.where(L, np.maximum(elev, 20), np.minimum(elev, -20))
    S = 4096 // DS
    canvas = np.zeros((S, S))
    canvas[:h, :w] = elev
    def encode(e):
        v = np.clip(e + 32768.0, 0, 65535.99)
        R = np.floor(v / 256); Gc = np.floor(v - R * 256); B = np.floor((v - np.floor(v)) * 256)
        return np.stack([R, Gc, B], axis=-1).astype(np.uint8)
    for z, n in ((6, 1), (7, 2)):
        lvl = canvas if n * 512 == S else np.asarray(Image.fromarray(canvas.astype(np.float32), mode="F").resize((512 * n, 512 * n), Image.BILINEAR))
        base = 2 ** (z - 1)
        for tx in range(n):
            for ty in range(n):
                p = OUT_DEM / str(z) / str(base + tx)
                p.mkdir(parents=True, exist_ok=True)
                Image.fromarray(encode(lvl[ty * 512:(ty + 1) * 512, tx * 512:(tx + 1) * 512]), "RGB").save(p / f"{base + ty}.png", optimize=True)
    print(f"relevo: {canvas.min():.0f} a {canvas.max():.0f} m")

# ───────────────────────── prédios ─────────────────────────
def buildings(cls, ds, road_mask, land):
    """Quarteirões = área urbana entre as ruas. Cada um vira um bloco (retângulo girado) com altura."""
    H, W = road_mask.shape
    urban = cv2.resize((cls == 4).astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0
    urban &= land & (road_mask == 0)
    urban = cv2.erode(urban.astype(np.uint8), np.ones((2, 2), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(urban, connectivity=4)
    rng = np.random.default_rng(5)
    def bump(x0, y0, s, peak, x, y):
        return peak * np.exp(-(((x - x0) ** 2 + (y - y0) ** 2) / (2 * s * s)))
    out = []
    for i in range(1, n):
        area = stats[i, cv2.CC_STAT_AREA]
        if area < 10:
            continue
        x, y, w, h = stats[i, :4]
        cx, cy = cent[i]
        hgt = (90 + rng.random() ** 2.2 * 380 + bump(1876, 1957, 90, 4400, cx, cy) * (0.45 + 0.55 * rng.random())
               + bump(1790, 1880, 260, 800, cx, cy) + bump(2330, 1790, 120, 1500, cx, cy) + bump(2320, 1640, 90, 900, cx, cy)
               + bump(750, 1290, 110, 650, cx, cy) + bump(1477, 2535, 110, 450, cx, cy) + bump(1460, 1270, 90, 420, cx, cy)
               + bump(1500, 3100, 90, 300, cx, cy))
        ys, xs = np.nonzero(lab[y:y + h, x:x + w] == i)
        pts = np.stack([xs + x, ys + y], axis=1).astype(np.float32)
        if area > 260:
            # quarteirão grande: vários prédios menores em grade dentro dele
            step = 9
            for gx in range(x, x + w, step):
                for gy in range(y, y + h, step):
                    sub = lab[gy:gy + step, gx:gx + step] == i
                    if sub.mean() < 0.85 or rng.random() < 0.15:
                        continue
                    hh = hgt * (0.35 + 0.8 * rng.random())
                    m = 1.2
                    out.append([gx + m, gy + m, gx + step - m, gy + m, gx + step - m, gy + step - m, gx + m, gy + step - m, int(hh)])
            continue
        (rx, ry), (rw, rh), ang = cv2.minAreaRect(pts)
        rw, rh = max(rw - 0.6, 2.5), max(rh - 0.6, 2.5)
        box = cv2.boxPoints(((rx + 0.5, ry + 0.5), (rw, rh), ang))
        out.append([round(float(v), 1) for v in box.ravel()] + [int(hgt)])
    return out

def prune(sk, n):
    """Remove galhos curtos do esqueleto (pontas com menos de n px) e devolve o resto das linhas longas."""
    sk = sk.copy().astype(np.uint8)
    K = np.ones((3, 3), np.uint8)
    orig = sk.copy()
    for _ in range(n):
        nbrs = cv2.filter2D(sk, -1, K) - sk
        sk[(sk == 1) & (nbrs <= 1)] = 0
    for _ in range(n):
        nbrs = cv2.filter2D(sk, -1, K) - sk
        tips = ((sk == 1) & (nbrs <= 1)).astype(np.uint8)
        grow = cv2.dilate(tips, K) & orig & (1 - sk)
        if not grow.any():
            break
        sk |= grow
    return sk > 0

def trace_skeleton(sk):
    """Esqueleto (pixels) -> polilinhas, quebrando nos cruzamentos."""
    ys, xs = np.nonzero(sk)
    on = set(zip(xs.tolist(), ys.tolist()))
    N8 = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]
    def nb(p):
        x, y = p
        return [(x + dx, y + dy) for dx, dy in N8 if (x + dx, y + dy) in on]
    nodes = {p for p in on if len(nb(p)) != 2}
    seen = set()
    lines = []
    def walk(a, b):
        path = [a, b]
        seen.add((a, b)); seen.add((b, a))
        prev, cur = a, b
        while cur not in nodes:
            nxt = [q for q in nb(cur) if q != prev and (cur, q) not in seen]
            if not nxt:
                break
            q = nxt[0]
            seen.add((cur, q)); seen.add((q, cur))
            path.append(q)
            prev, cur = cur, q
        return path
    for a in nodes:
        for b in nb(a):
            if (a, b) not in seen:
                lines.append(walk(a, b))
    for p in on:
        if p not in nodes and nb(p) and all((p, q) not in seen for q in nb(p)):
            lines.append(walk(p, nb(p)[0]))
    return lines

# ───────────────────────── principal ─────────────────────────
def main():
    raw = load()
    H, W = raw.shape[:2]
    k = ink(raw)
    im = clean_image(raw, k["erase"])
    land = water_mask(im)

    land_u = unary_union(polys_from_mask(land.astype(np.uint8), 1, 90, 0.8))
    print("terra ok")
    bathy = [land_u.buffer(d, quad_segs=4).simplify(3) for d in (14, 40, 95)]

    cls, ds = cover_classes(im, land)
    names = {1: "dense", 2: "forest", 3: "meadow", 4: "urban", 5: "sand"}
    cover = {}
    for c, name in names.items():
        polys = polys_from_mask((cls == c).astype(np.uint8), ds, 120 if c != 5 else 40, 1.8)
        u = unary_union(polys).intersection(land_u) if polys else Polygon()
        cover[name] = enc_poly(u)
    pv = unary_union(polys_from_mask(k["paved"], 1, 120, 1.0, smooth=False)).intersection(land_u)
    cover["paved"] = enc_poly(pv)
    print("cobertura:", {n: len(v) for n, v in cover.items()})

    land_d = cv2.dilate(land.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0   # pontes na beira d'água contam
    rds = roads(k["road"] & land_d, k["white"] & land_d, k["text"], land_d)
    rl = linemerge(MultiLineString([l for l, _ in lines_from(k["rail"] & land, 40, 20)]))
    rails = [smooth_line(g.simplify(1.0)) for g in (rl.geoms if hasattr(rl, "geoms") else [rl]) if g.length > 25]
    print("estradas:", {n: len(v) for n, v in rds.items()}, "trilhos:", len(rails))

    road_mask = cv2.dilate((k["road"] | k["rail"]).astype(np.uint8), np.ones((3, 3), np.uint8))
    bld = buildings(cls, ds, road_mask, land)
    print("prédios:", len(bld))

    terrain(land)

    data = {
        "size": [W, H],
        "land": enc_poly(land_u),
        "bathy": [enc_poly(b) for b in bathy],
        "cover": cover,
        "roads": {n: [enc_line(l) for l in v] for n, v in rds.items()},
        "rail": [enc_line(l) for l in rails],
        "buildings": bld,
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")))
    print(f"world.json: {OUT.stat().st_size // 1024} KB")

if __name__ == "__main__":
    main()
