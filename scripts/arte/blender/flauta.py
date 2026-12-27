"""Flauta doce soprano germânica em três peças. 1 unidade = 2,48 cm (13,32 = 33 cm).

blender -b --factory-startup -P flauta.py -- modo=glb|foto|cena
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F403

# As mesmas medidas de src/three/recorder.ts. O bico olha para -x e os furos para +z (y no app).
FUROS = [-0.9, -0.05, 0.8, 1.72, 2.68, 3.49, 4.42]
POLEGAR = -1.12
PONTA, FIM = -6.6, 6.72
JANELA0, JANELA1, RAMPA1 = -4.1, -3.93, -3.22   # saída do canal, fio do lábio, fim da rampa
MEIA = 0.24                                    # meia largura da janela
raio_tubo = lambda x: np.where(x < 3.95, 0.51 - ((x + 1.9) / 5.85) * 0.055, 0.455)  # noqa: E731
Z_FIO = 0.335                                  # altura do fio do lábio, no meio da saída do canal
ALMA = 0.262


def rho(p):
    return np.hypot(p[1], p[2])


def anel(p, x0, x1, r, q):
    """Tambor torneado entre x0 e x1, com quina q."""
    return corte(rho(p) - r, np.abs(p[0] - (x0 + x1) / 2) - (x1 - x0) / 2, q)


def toro(p, x, r, g):
    return np.hypot(p[0] - x, rho(p) - r) - g


def curva(x, pts):
    """Perfil do torno: Hermite monótona pelos pontos (x, raio), sem quina."""
    X, R = np.array([a for a, _ in pts], np.float32), np.array([b for _, b in pts], np.float32)
    h, s = np.diff(X), np.diff(R) / np.diff(X)
    m = np.zeros_like(R)
    m[1:-1] = np.where(s[1:] * s[:-1] > 0, 2 * s[1:] * s[:-1] / np.where(s[1:] + s[:-1] == 0, 1, s[1:] + s[:-1]), 0)
    m[0], m[-1] = s[0], s[-1]
    i = np.clip(np.searchsorted(X, x, side='right') - 1, 0, len(h) - 1)
    t = np.clip((x - X[i]) / h[i], 0, 1)
    t2, t3 = t * t, t * t * t
    return (2 * t3 - 3 * t2 + 1) * R[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * R[i + 1] + (t3 - t2) * h[i] * m[i + 1]


def furo(p, x, y, r, lado=1, labio=0.045):
    """Furo de dedo: poço reto com a boca caindo em curva, acompanhando a volta do tubo."""
    d = np.hypot(p[0] - x, p[1] - y)
    fundo = np.where(p[2] * lado > 0, d - r, 9.0)
    return fundo


def cavar(d, p, x, y, r, lado=1, labio=0.05):
    return menos(d, furo(p, x, y, r, lado), labio)


# ---- cabeça

def canal(p):
    """Canal de ar: fenda fina e arqueada, da ponta do bico à janela."""
    x, y, z = p
    teto = np.sqrt(np.maximum(0.62 ** 2 - y ** 2, 0)) - 0.62
    meio = 0.355 + 0.012 * np.clip((-4.1 - x) / 2.5, 0, 1)
    alt = 0.024 + 0.016 * np.clip((-4.6 - x) / 2.0, 0, 1)
    larg = MEIA - 0.01 + 0.05 * np.clip((-4.6 - x) / 2.0, 0, 1)
    d = corte(np.abs(z - meio - teto) - alt, np.abs(y) - larg, 0.012)
    return corte(d, x - JANELA0 - 0.02)


def cabeca_bruta(p):
    x, y, z = p
    R = curva(x, [(-6.7, 0.478), (-5.6, 0.505), (-4.9, 0.525), (-2.9, 0.54), (-2.3, 0.54)])
    d = corte(rho(p) - R, PONTA - x, 0.05)
    # O bico: a garganta é um corte curvo por baixo, que deixa uma cunha para os lábios.
    t = np.clip((-4.55 - x) / 2.05, 0, 1)
    base = -0.56 + 0.66 * (1 - (1 - t) ** 2.1)
    return corte(d, base - z, 0.075)


def janela(p):
    """Abertura sobre a alma e rampa do lábio, com as laterais retas de uma flauta de verdade."""
    x, y, z = p
    larg = MEIA + 0.05 * np.clip((x - JANELA1) / (RAMPA1 - JANELA1), 0, 1.2)
    lados = np.abs(y) - larg
    abre = corte(corte(lados, np.abs(x - (JANELA0 + JANELA1) / 2) - (JANELA1 - JANELA0) / 2, 0.012), 0.05 - z)
    inclina = (0.525 - Z_FIO) / (RAMPA1 - JANELA1)
    rampa = (Z_FIO + (x - JANELA1) * inclina - z) / math.hypot(1, inclina)
    rampa = corte(corte(rampa, lados, 0.02), JANELA0 + 0.004 - x)
    return np.minimum(abre, corte(rampa, x - RAMPA1 - 0.4))


def cabeca(p):
    x = p[0]
    d = cabeca_bruta(p)
    d = menos(d, janela(p), 0.014)
    d = menos(d, canal(p), 0.008)
    # Alma do tubo, a partir do bloco.
    alma = corte(rho(p) - 0.31, JANELA0 - x, 0.01)
    # O fio do lábio fica acima da alma: sobra a lâmina fina entre a rampa e o tubo.
    return menos(d, corte(alma, p[2] - Z_FIO + 0.028 + 0.0 * x), 0.01)


CORTE_BICO = -4.72


def bico(p):
    """Capa escura do bico; entra 1 mm por baixo do creme, com sulco na emenda."""
    return corte(cabeca(p), p[0] - CORTE_BICO, 0.018)


def corpo_cabeca(p):
    d = corte(cabeca(p), CORTE_BICO + 0.004 - p[0], 0.018)
    d = corte(d, p[0] + 2.62, 0.02)
    for x in (-3.02, -2.93):
        d = menos(d, toro(p, x, 0.548, 0.022), 0.014)
    return d


# ---- anéis

def anel_cima(p):
    x, r = p[0], rho(p)
    R = curva(x, [(-2.9, 0.56), (-2.8, 0.585), (-2.62, 0.622), (-2.42, 0.634), (-2.2, 0.622), (-2.02, 0.585), (-1.86, 0.535)])
    d = corte((r - R) * 0.9, np.abs(x + 2.35) - 0.45, 0.028)
    for c in (-2.7, -2.06):
        d = menos(d, toro(p, c, 0.622 if c < -2.5 else 0.606, 0.02), 0.01)
    return menos(d, r - 0.47)


def anel_baixo(p):
    x, r = p[0], rho(p)
    R = curva(x, [(3.7, 0.49), (3.78, 0.535), (3.9, 0.572), (4.0, 0.578), (4.1, 0.56), (4.2, 0.51)])
    d = corte((r - R) * 0.9, np.abs(x - 3.94) - 0.225, 0.024)
    for c in (3.82, 4.07):
        d = menos(d, toro(p, c, 0.57, 0.016), 0.01)
    return menos(d, r - 0.4)


# ---- corpo e pé

def corpo(p):
    x, y, z = p
    R = raio_tubo(np.minimum(x, 3.9))
    d = corte(rho(p) - R, np.abs(x - 0.95) - 2.95, 0.02)
    for i, c in enumerate(FUROS[:6]):
        if i == 5:
            # Furo duplo: o maior fica com o dedo, o menor escapa para o sustenido.
            d = cavar(d, p, c, 0.062, 0.073, 1, 0.036)
            d = cavar(d, p, c + 0.02, -0.108, 0.056, 1, 0.032)
        else:
            d = cavar(d, p, c, 0, [0.118, 0.13, 0.128, 0.136, 0.112][i])
    d = cavar(d, p, POLEGAR, 0, 0.12, -1)
    return menos(d, rho(p) - ALMA)


def pe(p):
    x = p[0]
    R = curva(x, [(4.0, 0.455), (4.75, 0.455), (5.1, 0.45), (5.45, 0.458), (5.85, 0.5), (6.2, 0.565), (6.42, 0.598), (6.55, 0.606), (6.72, 0.6)])
    d = corte((rho(p) - R) * 0.97, np.abs(x - 5.4) - 1.32, 0.035)
    d = uniao(d, toro(p, 5.12, 0.45, 0.034), 0.02)
    for c in (6.3, 6.37):
        d = menos(d, toro(p, c, float(curva(np.array([c]), [(5.85, 0.5), (6.2, 0.565), (6.42, 0.598), (6.55, 0.606)])[0]) + 0.004, 0.013), 0.007)
    # O furo do mindinho é girado para o lado, como na flauta de verdade.
    a = 0.16
    q = (x, p[1] * math.cos(a) + p[2] * math.sin(a), p[2] * math.cos(a) - p[1] * math.sin(a))
    d = cavar(d, q, FUROS[6], 0.06, 0.068, 1, 0.034)
    d = cavar(d, q, FUROS[6] + 0.02, -0.1, 0.052, 1, 0.03)
    alma = curva(x, [(4.0, 0.25), (6.0, 0.235), (6.6, 0.255), (6.75, 0.3)])
    return menos(d, rho(p) - alma, 0.03)


def alma(p):
    """Forro escuro do tubo: no tempo real a luz não sabe que lá dentro é fundo."""
    r = rho(p)
    d = corte(np.abs(r - 0.245) - 0.008, np.abs(p[0] - 1.35) - 3.9)
    for i, c in enumerate(FUROS[:6]):
        d = menos(d, furo(p, c, 0, 0.0, 1))
    return d


def montar(fina):
    h = 0.0085 if fina else 0.014
    t = lambda n: None if fina else n  # noqa: E731
    R = 0.7
    creme = material('creme', '#f7ead0', aspero=0.34, verniz=0.6, verniz_aspero=0.12)
    marrom = material('marrom', '#44210f', aspero=0.36, verniz=0.5, verniz_aspero=0.14)
    escuro = material('alma', '#120b07', aspero=0.9, dupla=True)
    if fina:
        translucido(creme, '#f3d9ac', 0.08)
    m = lambda nome, f, a, b, n, hh=h: malhar(nome, f, (a, -R, -R), (b, R, R), hh, t(n))  # noqa: E731
    pecas = {
        'cabeca': [m('bico', bico, -6.62, -4.7, 9000, h * 0.85), m('cabeca-malha', corpo_cabeca, -4.74, -2.6, 12000, h * 0.85)],
        'corpo': [m('corpo-malha', corpo, -2.02, 3.92, 17000)],
        'pe': [m('pe-malha', pe, 4.06, 6.74, 10000)],
        'aneis': [juntar('aneis-malha', [tornear('anel-cima', anel_cima, -2.35, 0.54, *((400, 360) if fina else (72, 88))), tornear('anel-baixo', anel_baixo, 3.94, 0.48, *((400, 360) if fina else (60, 80)))])],
    }
    n = 40
    v = [(x, 0.25 * math.cos(2 * math.pi * k / n), 0.25 * math.sin(2 * math.pi * k / n)) for x in (-2.5, 6.0) for k in range(n)]
    f = [((k + 1) % n, k, n + k, n + (k + 1) % n) for k in range(n)]
    pecas['furos'] = [objeto('alma-malha', v + [(-2.5, 0, 0)], f + [(k, (k + 1) % n, 2 * n) for k in range(n)])]
    if not fina:
        # A parede de dentro fica escondida pelo forro: sai, e sobra textura para o que se vê.
        esconder(pecas['corpo'][0], ALMA + 0.003, -2, 3.9)
        esconder(pecas['pe'][0], 0.253, 4.1, 5.95)
    for nome, obs in pecas.items():
        for o in obs:
            mat = escuro if nome == 'furos' else marrom if nome == 'aneis' or o.name == 'bico' else creme
            o.data.materials.append(mat)
    return pecas


def esconder(ob, r, x0, x1):
    import bmesh
    me = ob.data
    normais = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', normais)
    normais = normais.reshape(-1, 3)
    bm = bmesh.new(); bm.from_mesh(me)
    fora = [f for f in bm.faces if all(math.hypot(v.co.y, v.co.z) < r and x0 < v.co.x < x1 for v in f.verts)]
    idx = {f.index for f in fora}
    fica = np.concatenate([np.full(len(p.vertices), p.index not in idx) for p in me.polygons])
    bmesh.ops.delete(bm, geom=fora, context='FACES')
    bm.to_mesh(me); bm.free()
    me.normals_split_custom_set(normais[fica])


def translucido(m, cor, quanto):
    p = principled(m)
    p.inputs['Subsurface Weight'].default_value = quanto
    p.inputs['Subsurface Radius'].default_value = (0.09, 0.055, 0.03)
    p.inputs['Subsurface Scale'].default_value = 1.0


def estudio(campo, f=1.0):
    """Plástico claro pede luz larga: uma faixa fina de brilho por cima, um painel grande de frente e um fio de contraluz."""
    mundo_hdri('studio_small_09.hdr', 0.4 * f, 200, 0.3)
    luz('faixa', (0, -7.5, 13), (0, 0, 0), 30, 2.2, 15 * f, '#fff8ea', 0.35)
    luz('teto', (0, 4, 14), (0, 0, 0), 30, 5, 3.2 * f, '#ffffff', 0.8)
    luz('contra', (0, 13, 5), (0, 0, 0), 30, 2.2, 7 * f, '#f2f8ff', 0.5)
    luz('frente', (0, -15, 5), (0, 0, 0), 30, 7, 0.2 * f, '#fff6e8', 0.9)
    luz('esquerda', (-15, -4, 5), (0, 0, 0), 5, 7, 3 * f, '#ffffff', 0.6)
    luz('direita', (16, -5, 4), (0, 0, 0), 5, 7, 2.5 * f, '#ffffff', 0.6)
    cartao('campo', (0, -3, -10), (0, 0, 0), 26, 6, campo, 1.0 * f)


def estudio_cena(campo):
    mundo_hdri('studio_small_09.hdr', 0.55, 200, 0.3)
    luz('faixa', (2, 5, 13), (0, 0, 0), 30, 4, 6.5, '#fffaf0', 0.6)
    luz('contra', (6, 14, 5), (0, 0, 0), 30, 3, 6, '#f2f8ff', 0.6)
    luz('frente', (-6, -14, 6), (-3, 0, 0), 16, 8, 2.8, '#fff6e8', 0.9)
    luz('ponta', (-16, 1, 6), (-5, 0, 0), 6, 6, 3, '#ffffff', 0.7)


def main():
    modo = opcao('modo', 'foto')
    limpar()
    fina = modo != 'glb'
    partes = montar(fina)
    if modo == 'glb':
        assar_oclusao([o for v in partes.values() for o in v if v], 1024, 0.5, 'flauta-oclusao', contraste=1.15)
        for nome, obs in partes.items():
            no(nome, obs)
        exportar('flauta')
        return
    am, esc = int(opcao('amostras', '64')), float(opcao('escala', '1'))
    vista = opcao('vista', 'heroi')
    if modo == 'cena':
        # O bico e o lábio em foco, o tubo foge para o fundo; em cima e à direita sobra campo para o texto.
        for obs in partes.values():
            for o in obs:
                o.rotation_euler.x = math.radians(12)
        chao(-0.66, '#0a5f45')
        estudio_cena('#0b7554')
        camera((-9.3, -5.6, 4.7), (-3.55, 0.55, 0.32), 62, foco=(-4.1, 0, 0.45), abertura=float(opcao('f', '0.13')), giro=float(opcao('giro', '0')))
        fotografar(opcao('nome', 'cena-flauta'), int(1600 * esc), int(1000 * esc), am)
        return
    estudio('#0b7554')
    if vista == 'heroi':
        camera((6.5, -21, 16.5), (0.25, 0, 0), 70, giro=4)
        fotografar(opcao('nome', 'flauta'), int(2000 * esc), int(1100 * esc), am)
    elif vista == 'bico':
        camera((-6.5, -4, 9), (-4.0, 0, 0.2), 90)
        fotografar(opcao('nome', 'flauta-bico'), int(1400 * esc), int(900 * esc), am)
    elif vista == 'furos':
        camera((1.5, -7, 8), (2.7, 0, 0.1), 80)
        fotografar(opcao('nome', 'flauta-furos'), int(1400 * esc), int(900 * esc), am)


if __name__ == '__main__':
    main()
