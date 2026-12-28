"""Medalhas em cloisonné. O desenho chapado vira relevo: filete de latão em cada troca de cor, esmalte que sobe
perto do filete, raiado gravado por baixo do vidro e borda maciça. `off` é a mesma peça em ardósia, antes da cor.

Uso: blender -b --factory-startup -P medalhas.py -- so=som,trio [so_off=1] amostras=128
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import pecas  # noqa: E402  (também põe a pasta de cima no caminho)
import comum as c  # noqa: E402
from pecas import Nos, direcao, opcao  # noqa: E402

IDS = ['som', 'dia5', 'musica1', 'semana1', 'estrela', 'musica5', 'ouvido', 'livre', 'dia20', 'semana4', 'trio', 'hora10', 'musica20', 'dia100', 'recital', 'dueto', 'tema', 'licoes']
N = 1200
FILETE, BORDA = 6.5, 30.0  # meia largura do filete e largura da borda, em milésimos


def distancia(alvo):
    """Distância de cada ponto ao alvo mais próximo, em milésimos (salto de inundação)."""
    h, w = alvo.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.int32)
    px, py = np.where(alvo, xx, -9999), np.where(alvo, yy, -9999)
    d = np.where(alvo, 0, 1 << 30).astype(np.int64)
    p = 64  # só interessa o que está perto
    while p:
        for dy in (-p, 0, p):
            for dx in (-p, 0, p):
                if dx == dy == 0:
                    continue
                y0, y1, x0, x1 = max(0, dy), h + min(0, dy), max(0, dx), w + min(0, dx)
                sy, sx = slice(y0 - dy, y1 - dy), slice(x0 - dx, x1 - dx)
                ty, tx = slice(y0, y1), slice(x0, x1)
                qx, qy = px[sy, sx], py[sy, sx]
                nd = np.where(qx < 0, 1 << 30, (qx - xx[ty, tx]).astype(np.int64) ** 2 + (qy - yy[ty, tx]).astype(np.int64) ** 2)
                m = nd < d[ty, tx]
                d[ty, tx] = np.where(m, nd, d[ty, tx]); px[ty, tx] = np.where(m, qx, px[ty, tx]); py[ty, tx] = np.where(m, qy, py[ty, tx])
        p //= 2
    return np.minimum(np.sqrt(d).astype(np.float32) * 1000 / N, 200)


def borrar(a, s):
    r = int(s * 3) + 1
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
    for eixo in (0, 1):
        p = np.pad(a, [(r, r) if e == eixo else (0, 0) for e in (0, 1)], mode='edge')
        a = sum(k[i] * np.take(p, range(i, i + a.shape[eixo]), eixo) for i in range(2 * r + 1))
    return a.astype(np.float32)


def contorno(j):
    """Distância com sinal ao contorno, positiva por dentro."""
    g = (np.arange(N) + 0.5) * 1000 / N
    x, y = np.meshgrid(g, g)
    if 'union' in j:
        d = None
        for cx, cy, r in j['union']:
            q = r - np.hypot(x - cx, y - cy)
            # União com raio: o encontro dos círculos fica com cava, não com risco.
            d = q if d is None else np.maximum(d, q) + np.maximum(26 - np.abs(d - q), 0) ** 2 / 104
        return d.astype(np.float32)
    # O campo é liso: basta calcular em um terço da grade e interpolar.
    k = N // 3
    g = (np.arange(k) + 0.5) * 1000 / k
    x, y = np.meshgrid(g, g)
    P = np.array(j['path'], np.float32); Q = np.roll(P, -1, 0)
    melhor, dentro = np.full((k, k), 1e9, np.float32), np.zeros((k, k), bool)
    for (ax, ay), (bx, by) in zip(P, Q):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
        melhor = np.minimum(melhor, (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2)
        cruza = (ay > y) != (by > y)
        if by != ay:
            dentro ^= cruza & (x < (bx - ax) * (y - ay) / (by - ay) + ax)
    d = np.where(dentro, 1, -1) * np.sqrt(melhor)
    fino = (np.arange(N) + 0.5) / 3 - 0.5
    d = np.stack([np.interp(fino, range(k), d[:, i]) for i in range(k)], 1)
    return np.stack([np.interp(fino, range(k), d[i]) for i in range(N)], 0).astype(np.float32)


def suave(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def ler(id_):
    im = bpy.data.images.load(os.path.join(c.TMP, f'medalha-{id_}.png'))
    im.colorspace_settings.name = 'Non-Color'
    a = np.empty(N * N * 4, np.float32); im.pixels.foreach_get(a)
    cor = a.reshape(N, N, 4)[::-1, :, :3]
    with open(os.path.join(c.TMP, f'medalha-{id_}.json')) as f:
        return cor, contorno(json.load(f))


def calcular(id_):
    """A conta é demorada e não muda com a luz: fica guardada em ARTE_TMP. `refazer=1` ignora a cópia."""
    arq = os.path.join(c.TMP, f'medalha-{id_}.npz')
    if opcao('refazer') and id_ not in _feitas or not os.path.exists(arq) or os.path.getmtime(arq) < os.path.getmtime(os.path.join(c.TMP, f'medalha-{id_}.png')):
        co, quads, at, cor = _calcular(id_)
        np.savez(arq, co=co, quads=quads, cor=cor, **at)
        _feitas.add(id_)
    z = np.load(arq)
    return z['co'], z['quads'], {k: z[k] for k in ('metal', 'veio', 'fundo')}, z['cor']


_feitas = set()


def _calcular(id_):
    cor, sd = ler(id_)
    cod = np.round(cor * 255).astype(np.int32)
    # Cores quase iguais (serrilhado das letras) não contam como troca.
    rot = (cod[..., 0] // 12) * 1000000 + (cod[..., 1] // 12) * 1000 + cod[..., 2] // 12
    metal = (cor[..., 0] > 0.7) & (cor[..., 1] < 0.35) & (cor[..., 2] > 0.7)
    troca = np.zeros((N, N), bool)
    troca[:-1] |= rot[:-1] != rot[1:]; troca[:, :-1] |= rot[:, :-1] != rot[:, 1:]
    d_fio = borrar(distancia(troca), 1.3)
    d_metal = borrar(distancia(~metal), 1.3)  # fundo dentro do latão desenhado
    d_borda = np.abs(sd - BORDA)              # filete que fecha a borda
    fio = np.minimum(d_fio, 1e3)
    em_metal = np.maximum(np.maximum(suave((FILETE + 1.2 - fio) / 2.4), metal), suave((BORDA + 1.2 - sd) / 2.4))

    g = (np.arange(N) + 0.5) / N * 2 - 1
    x, y = np.meshgrid(g, -g)
    r2 = x * x + y * y
    lado = np.minimum(np.minimum(fio - FILETE, sd - BORDA), 200)
    esmalte = 0.012 * np.exp(-np.maximum(lado, 0) / 7)                           # menisco
    arame = 0.016 + 0.012 * np.sqrt(np.clip(1 - (fio / FILETE) ** 2, 0, 1))
    # Peça de latão lapidada: aresta redonda e depois água reta até a crista, para nunca sobrar um plano escuro.
    macico = 0.02 + 0.034 * (1 - (1 - np.clip(d_metal / 14, 0, 1)) ** 2) + 0.075 * np.clip(d_metal / 110, 0, 1)
    t = np.clip(sd / BORDA, 0, 1)
    borda = 0.03 + 0.052 * np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1)) ** 0.8   # cordão da borda
    h = np.where(fio < FILETE, np.maximum(arame, esmalte), esmalte)
    h = np.where(metal, np.maximum(macico, h * (d_metal < 3)), h)
    h = np.where(sd < BORDA, borda, h)
    h = borrar(h, 0.9) + 0.06 * (1 - r2)                                         # a chapa inteira é levemente abaulada

    # Raiado gravado na chapa, visto através do esmalte.
    ang = np.arctan2(y, x); raio = np.sqrt(r2)
    veio = np.sin(ang * 96 + 5 * np.sin(raio * 9)) * suave(raio / 0.12)
    # Esmalte mais fundo no meio da célula e mais ralo no filete.
    fundo = suave(lado / 46)

    dentro = sd > -1.2
    vert = np.zeros((N + 1, N + 1), bool)
    cel = dentro
    vert[:-1, :-1] |= cel; vert[1:, :-1] |= cel; vert[:-1, 1:] |= cel; vert[1:, 1:] |= cel

    def canto(a):
        p = np.pad(a, 1, mode='edge')
        return (p[:-1, :-1] + p[1:, :-1] + p[:-1, 1:] + p[1:, 1:]) / 4
    H, S = canto(h), canto(sd)
    gx, gy = np.meshgrid(np.arange(N + 1) / N * 2 - 1, 1 - np.arange(N + 1) / N * 2)
    # Os vértices de fora escorregam até o contorno: a silhueta sai lisa, sem degrau de pixel.
    dy, dx = np.gradient(S); m = np.maximum(np.hypot(dx, dy), 1e-6)
    leva = np.where(S < 0, -S / 500, 0)
    gx = gx + dx / m * leva; gy = gy - dy / m * leva
    idx = -np.ones((N + 1, N + 1), np.int64); idx[vert] = np.arange(vert.sum())
    a, b, e, f = idx[:-1, :-1][cel], idx[1:, :-1][cel], idx[1:, 1:][cel], idx[:-1, 1:][cel]
    quads = np.stack([a, b, e, f], 1)
    co = np.stack([gx[vert], gy[vert], H[vert]], 1).astype(np.float32)
    # Parede e fundo: arestas de um lado só descem até a mesa.
    ar = np.concatenate([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]])
    chave = np.sort(ar, 1) @ np.array([len(co), 1])
    _, ini, cont = np.unique(chave, return_index=True, return_counts=True)
    solta = ar[ini[cont == 1]]
    n0 = len(co); usados = np.unique(solta); novo = -np.ones(n0, np.int64)
    camadas = [(-0.012, 0.0), (-0.06, 0.004), (-0.085, -0.012)]
    tudo, faces = [co], [quads]
    antes = np.arange(n0)
    centro = co[usados][:, :2]
    base = n0
    for dz, abre in camadas:
        novo = np.zeros(n0, np.int64); novo[usados] = base + np.arange(len(usados))
        k = co[usados].copy()
        k[:, :2] = centro * (1 + abre); k[:, 2] = k[:, 2] * 0 + 0.045 + dz
        tudo.append(k); faces.append(np.stack([antes[solta[:, 1]], antes[solta[:, 0]], novo[solta[:, 0]], novo[solta[:, 1]]], 1))
        antes = novo; base += len(usados)
    co, quads = np.concatenate(tudo), np.concatenate(faces)
    atributos = {}
    for nome, arr, extra in (('metal', em_metal, 1.0), ('veio', veio, 0.0), ('fundo', fundo, 0.0)):
        v = np.full(len(co), extra, np.float32); v[:n0] = canto(arr.astype(np.float32))[vert]
        atributos[nome] = v
    lin = np.where(cor <= 0.04045, cor / 12.92, ((cor + 0.055) / 1.055) ** 2.4)
    v = np.ones((len(co), 4), np.float32); v[:n0, :3] = np.stack([canto(lin[..., i]) for i in range(3)], -1)[vert]
    return co.astype(np.float32), quads.astype(np.int32), atributos, v


def modelar(id_, off):
    co, quads, atributos, cor = calcular(id_)
    me = bpy.data.meshes.new(id_)
    me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel())
    me.loops.add(len(quads) * 4); me.loops.foreach_set('vertex_index', quads.ravel())
    me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, len(quads) * 4, 4, dtype=np.int32))
    me.update(); me.validate(); me.shade_smooth()
    for nome, v in atributos.items():
        me.attributes.new(nome, 'FLOAT', 'POINT').data.foreach_set('value', v)
    me.attributes.new('cor', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', cor.ravel())
    ob = bpy.data.objects.new(id_, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(pedra() if off else esmaltado())
    ob.location.z = 0.04
    return ob


def esmaltado():
    n = Nos('cloisonne')
    at = {k: n.no('Attribute', saida=s, props={'attribute_name': k}) for k, s in (('metal', 2), ('veio', 2), ('fundo', 2), ('cor', 0))}
    mancha = n.no('TexNoise', Vector=n.coord(), Scale=3.2, Detail=5.0, Roughness=0.6)
    fina = n.no('TexNoise', Vector=n.coord(), Scale=60.0, Detail=2.0)
    # Mais fundo é mais escuro e mais saturado; o pó do esmalte deixa nuvens leves.
    ralo = n.mistura(0.05, at['cor'], '#ffffff')
    cheio = n.mistura(n.faixa(mancha, 0.35, 0.7, 0.0, 0.32), at['cor'], n.mistura(1.0, at['cor'], at['cor'], 'MULTIPLY'))
    esm = n.mistura(at['fundo'], ralo, cheio)
    brilho_veio = n.faixa(at['veio'], -1, 1, 0.9, 1.06)
    esm = n.mistura(1.0, esm, n.no('CombineColor', Red=brilho_veio, Green=brilho_veio, Blue=brilho_veio), 'MULTIPLY')
    n.bsdf(Base_Color=n.mistura(at['metal'], esm, '#eabd63'), Metallic=n.conta('MAXIMUM', at['metal'], 0.05),
           Roughness=n.mistura(at['metal'], '#a4a4a4', n.mistura(n.faixa(mancha, 0.3, 0.7, 0, 1), '#686868', '#8c8c8c')),
           Coat_Weight=n.conta('SUBTRACT', 1.0, at['metal']), Coat_Roughness=0.025, Coat_IOR=1.6,
           Normal=n.relevo(n.conta('MULTIPLY', at['veio'], n.conta('SUBTRACT', 1.0, at['metal'])), 0.006, 0.17),
           Coat_Normal=n.relevo(fina, 0.0015, 0.12))
    return n.m


def pedra():
    """Ainda por ganhar: a mesma peça talhada em ardósia, com as arestas gastas de tanto passar a mão."""
    n = Nos('pedra')
    fundo = n.no('Attribute', saida=2, props={'attribute_name': 'fundo'}); metal = n.no('Attribute', saida=2, props={'attribute_name': 'metal'})
    g = n.no('TexNoise', Vector=n.coord(), Scale=22.0, Detail=6.0, Roughness=0.7)
    veio = n.no('TexNoise', Vector=n.coord((1, 3, 1)), Scale=2.4, Detail=6.0, Distortion=0.6)
    base = n.mistura(n.faixa(veio, 0.35, 0.65, 0, 1), '#4b474a', '#5f5a5c')
    base = n.mistura(fundo, '#3a3639', base)
    n.bsdf(Base_Color=n.mistura(metal, base, '#8f8885'), Roughness=n.mistura(metal, '#d0d0d0', '#7a7a7a'), Specular_IOR_Level=0.4, Normal=n.relevo(g, 0.006, 0.35))
    return n.m


def fotografar(id_, off):
    """Medalha deitada, vista quase de cima. A luz é própria: uma faixa clara atravessa o esmalte e o resto fica escuro, para a cor respirar."""
    nome = id_ + ('-off' if off else '')
    d = direcao(3, 69)
    pecas.fotografar(nome, direcao=d, cheio=0.9, lado=320, exposicao=0.0 if not off else -0.1, estudio='medalha')


for id_ in (opcao('so') or ','.join(IDS)).split(','):
    for off in ((True,) if opcao('so_off') else (False,) if opcao('so_on') else (False, True)):
        c.limpar(); pecas._feitos.clear()
        modelar(id_, off)
        fotografar(id_, off)
