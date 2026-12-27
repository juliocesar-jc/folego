"""Treinos prontos, formas de trazer música, estados vazios e o disco de ouro."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

import comum as c
from pecas import (AMARELO, AZUL, CREME, LARANJA, MENTA, TINTA, VERDE, VERMELHO, Nos, R, acetinado, aco, arco, assentar, bloco, chanfrar, chapa, couro, direcao, disco, em_roda, engrossar,
                   filete, folha, fosco, furar, laca, latao, madeira, malha, metal, mover, papel, parafuso, ret, suavizar, tecido, todas, torneado, torno, tubo, vidro)
from treino import bolacha


def suave(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def ampulheta():
    """Aquecer. Areia laranja a meio caminho, vidro soprado com parede de verdade."""
    meio = 2.1

    def raio(z):
        d = abs(z - meio) / 1.42
        return 0.075 + 0.66 * suave(d / 0.62) - 0.2 * suave((d - 0.62) / 0.38) ** 1.4
    zs = np.linspace(meio - 1.42, meio + 1.42, 121)
    fora = [(raio(z), z) for z in zs]
    torno('vidro', fora + [(r - 0.045, z) for r, z in fora[::-1]] + [fora[0]], vidro(), 128)
    n = Nos('areia')
    g = n.no('TexNoise', Vector=n.coord(), Scale=70.0, Detail=2.0)
    areia = n.bsdf(Base_Color=n.mistura(n.faixa(g, 0.35, 0.65, 0, 1), '#d2541c', '#ff9a4f'), Roughness=0.85, Normal=n.relevo(g, 0.02, 0.8)).m
    # Embaixo o monte sobe em cone; em cima a areia afunda no meio.
    zs = np.linspace(meio - 1.4, meio - 0.72, 30)
    torno('monte', [(0, zs[0])] + [(raio(z) - 0.05, z) for z in zs] + [(0.4, meio - 0.62, 0.2), (0.12, meio - 0.46, 0.1), (0, meio - 0.42)], areia, 128)
    zs = np.linspace(meio - 0.04, meio + 0.62, 40)
    torno('resto', [(0, zs[0])] + [(raio(z) - 0.05, z) for z in zs] + [(0.36, meio + 0.5, 0.2), (0, meio + 0.34)], areia, 128)
    torno('fio', [(0, meio - 0.45), (0.018, meio - 0.45), (0.026, meio), (0, meio)], areia, 24)
    nog = madeira('nogueira', 'x')
    for s in (0, 1):
        z = s * 3.52
        torno('tampa', [(0, z), (1.16, z, 0.04), (1.2, z + 0.1, 0.06), (1.12, z + 0.26, 0.08), (0.9, z + 0.32, 0.04), (0, z + 0.32)] if not s else
              [(0, z), (0.9, z, 0.04), (1.12, z + 0.06, 0.08), (1.2, z + 0.22, 0.06), (1.16, z + 0.32, 0.04), (0, z + 0.32)], nog, 200)
        torno('gola', [(0, 0.3 if not s else 3.4), (0.66, 0.3 if not s else 3.4, 0.03), (0.66, 0.42 if not s else 3.54, 0.03), (0, 0.42 if not s else 3.54)], latao(), 160)
    torno('cinta', [(0.07, meio - 0.09), (0.15, meio - 0.09, 0.04), (0.15, meio + 0.09, 0.04), (0.07, meio + 0.09), (0.07, meio - 0.09)], latao(), 96)
    col = torno('coluna', [(0, 0.3), (0.13, 0.3, 0.02), (0.13, 0.42, 0.03), (0.08, 0.5, 0.05), (0.065, 1.4, 0.4), (0.1, 1.95, 0.2), (0.14, 2.03, 0.05), (0.14, 2.17, 0.05), (0.1, 2.25, 0.2), (0.065, 2.8, 0.4), (0.08, 3.34, 0.05), (0.13, 3.42, 0.03), (0.13, 3.54, 0.02), (0, 3.54)], latao(), 64)
    em_roda(col, 3, 0.94, 12)


def diapasao():
    """Nota limpa. Diapasão de aço sobre a caixa de ressonância, como nos gabinetes de acústica."""
    l, p, a, e = 2.9, 1.3, 0.86, 0.09
    caixa = bloco('caixa', (l, p, a), acetinado(AZUL), 0, (0, 0, a / 2 + 0.16))
    furar(caixa, bloco('oco', (l, p - 2 * e, a - 2 * e), fosco('#15130f', 0.8), 0, (e * 1.4, 0, a / 2 + 0.16)))
    chanfrar(caixa, 0.03)
    # O oco é madeira crua: a boca fica escura lá no fundo.
    forro = bloco('forro', (l - 0.1, p - 2 * e + 0.002, a - 2 * e + 0.002), madeira('bordo', 'x', 0.1), 0, (0.04, 0, a / 2 + 0.16))
    furar(forro, bloco('oco2', (l, p - 2 * e - 0.05, a - 2 * e - 0.05), madeira('bordo', 'x', 0.1), 0, (0.12, 0, a / 2 + 0.16)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            mover(torno('pe', [(0, 0), (0.12, 0, 0.03), (0.14, 0.1, 0.04), (0.1, 0.17), (0, 0.17)], fosco('#191b1a', 0.6), 64), (sx * 1.2, sy * 0.46, 0))
    topo = a + 0.16
    torno('flange', [(0, topo), (0.3, topo, 0.02), (0.3, topo + 0.06, 0.03), (0.17, topo + 0.1, 0.05), (0.15, topo + 0.32, 0.03), (0, topo + 0.32)], latao(), 128)
    torno('cabo', [(0, topo), (0.085, topo), (0.075, topo + 0.75), (0, topo + 0.75)], aco(0.12), 96)
    # Garfo: dois braços paralelos e a curva em U, com a quina quebrada.
    w, t, h = 0.44, 0.17, 2.35
    m = t / 2
    # Pontas arredondadas: o topo reto viraria um pedaço branco no reflexo.
    u = [(-w, w)] + arco(0, w, w, 180, 360, 40)[1:-1] + [(w, w)] + arco(w - m, h, m, 0, 180, 16) + [(w - t, w)] + arco(0, w, w - t, 360, 180, 40)[1:-1] + [(-w + t, w)] + arco(-w + m, h, m, 0, 180, 16)
    g = chapa('garfo', u, 0.26, metal('#aeb7bd', 0.13), 0.028)
    mover(g, (0, 0, topo + 0.66), (90, 0, 0))
    mover(chapa('placa', ret(0.9, 0.3, 0.08), 0.03, latao(), 0.01), (-0.5, -p / 2 - 0.012, a / 2 + 0.16), (90, 0, 0))
    for x in (-0.87, -0.13):
        parafuso(0.035, (x, -p / 2 - 0.032, a / 2 + 0.16), (90, 0, 0))


def blocos():
    """Montar do zero. Blocos de bordo com tinta acetinada, empilhados sem capricho demais."""
    def tinta(cor):
        return acetinado(cor)
    bordo = madeira('bordo', 'x', 0.35)
    ponte = chapa('ponte', [(-1.25, 0), (-0.52, 0)] + [(x, y) for x, y in arco(0, 0, 0.52, 180, 0, 40)][1:-1] + [(0.52, 0), (1.25, 0), (1.25, 0.98), (-1.25, 0.98)], 0.96, bordo, 0.04)
    mover(ponte, (0, 0, 0), (90, 0, 0))
    mover(bloco('cubo', (0.96, 0.96, 0.96), tinta(AMARELO), 0.05), (-0.7, 0.02, 1.47), (0, 0, 7))
    torno('cil', [(0, 0), (0.44, 0, 0.05), (0.44, 0.96, 0.05), (0, 0.96)], tinta(VERMELHO), 160).location = (0.62, -0.02, 0.985)
    tri = chapa('telhado', [(-0.72, 0), (0.72, 0), (0, 0.78)], 0.9, tinta(VERDE), 0.045)
    mover(tri, (-0.66, 0.0, 1.955), (90, 0, 4))
    mover(bloco('solto', (0.72, 0.72, 0.72), tinta(AZUL), 0.045), (1.5, -1.0, 0.362), (0, 0, 28))
    bola = torno('bola', [(0.4 * math.cos(R(q)) if abs(q) < 90 else 0, 0.4 + 0.4 * math.sin(R(q))) for q in range(-90, 91, 4)], tinta(LARANJA), 128)
    mover(bola, (-0.95, -1.12, 0))
    # Nota gravada no cubo, como letra de bloco de criança.
    cab = [(0.17 * math.cos(R(q)) * math.cos(R(20)) - 0.12 * math.sin(R(q)) * math.sin(R(20)), 0.17 * math.cos(R(q)) * math.sin(R(20)) + 0.12 * math.sin(R(q)) * math.cos(R(20))) for q in range(0, 360, 8)]
    nota = [chapa('cabeca', cab, 0.05, tinta(TINTA), 0.012), mover(chapa('haste', ret(0.055, 0.5, 0.01, 0.145, 0.27), 0.05, tinta(TINTA), 0.012))]
    nota.append(chapa('bandeira', filete([(0.12, 0.52), (0.17, 0.52), (0.33, 0.28, 0.1), (0.27, 0.08), (0.27, 0.24, 0.06), (0.12, 0.34)], 8, True), 0.05, tinta(TINTA), 0.012))
    mover(nota, (-0.04, -0.485, -0.2), (90, 0, 0)); mover(nota, (-0.7, 0.02, 1.47), (0, 0, 7))
    return dict(direcao=direcao(27, 20))


def prancheta():
    """Colar tablatura. Prancha de carvalho, folha impressa e garra de latão com mola."""
    L, A = 2.35, 3.3
    chapa('prancha', ret(L, A, 0.16), 0.1, madeira('carvalho', 'y', 0.4), 0.03)
    folha('tras', lambda u, v: ((u - 0.5) * 1.98 + 0.04 + (v - 0.5) * 0.09, -1.5 + v * 2.86, 0.062), 12, 12, papel('#ece1c6'), 0.01)
    folha('folha', lambda u, v: ((u - 0.5) * 2.0 - 0.02, -1.42 + v * 2.86, 0.078 + 0.2 * max(0, 0.32 - v - 0.25 * (1 - u)) ** 1.6 * 2), 40, 40, papel(CREME, 'tablatura', aspero=0.6), 0.01)
    # Garra: base de cantos redondos, rolete da mola e alavanca furada, levantada da prancha.
    y0 = 1.22
    mover(chapa('base', filete([(-0.86, -0.2, 0.07), (0.86, -0.2, 0.07), (0.74, 0.34, 0.12), (-0.74, 0.34, 0.12)], 10, True), 0.05, latao(), 0.018), (0, y0, 0.12))
    tubo('labio', [(-0.82, y0 - 0.17, 0.135), (0.82, y0 - 0.17, 0.135)], 0.04, latao(), liso=False)
    torno('rolete', [(0, -0.5), (0.1, -0.5, 0.02), (0.1, 0.5, 0.02), (0, 0.5)], latao(0.12), 64)
    mover(bpy.data.objects['rolete'], (0, y0 + 0.14, 0.23), (0, 90, 0))
    for s in (-1, 1):
        mover(torno('mancal', [(0, 0), (0.135, 0, 0.02), (0.135, 0.07, 0.02), (0, 0.07)], latao(), 64), (s * 0.5, y0 + 0.14, 0.23), (0, 90 * s, 0))
        parafuso(0.05, (s * 0.68, y0 + 0.02, 0.155))
    alav = chapa('alavanca', [filete([(-0.44, 0, 0.03), (0.44, 0, 0.03), (0.34, 0.62, 0.17), (-0.34, 0.62, 0.17)], 12, True), disco(0.11, 48, 0, 0.42)], 0.055, latao(), 0.02)
    mover(alav, (0, y0 + 0.12, 0.31), (24, 0, 0))
    mover(todas(), giro=(76, 0, -4)); assentar()
    return dict(direcao=direcao(24, 18))


def pasta():
    """Abrir arquivo. Pasta de cartão com aba, folhas para fora, botão de feltro e cordão."""
    L, A = 3.3, 2.35
    cor = fosco(AZUL, 0.6, 0.35, 34, 0.18)
    dentro = fosco('#7ea6d6', 0.65, 0.3, 34, 0.18)
    aba = filete([(-L / 2, 0, 0.1), (L / 2, 0, 0.1), (L / 2, A, 0.12), (0.1, A, 0.14), (-0.12, A + 0.3, 0.14), (-1.42, A + 0.3, 0.12), (-L / 2, A + 0.02, 0.1)], 10, True)
    mover(chapa('costas', aba, 0.05, cor, 0.018), (0, 0.28, 0), (90, 0, 0))
    for i, (dx, alto, gir, arte) in enumerate(((0.12, 2.62, 2.5, None), (-0.1, 2.5, -1.5, 'partitura'), (0.18, 2.36, 1.2, 'pauta'))):
        f = folha('folha', lambda u, v: ((u - 0.5) * 2.75, 0.03 * math.sin(3 * u + i), 0.08 + v * alto), 20, 20, papel(CREME, arte, aspero=0.6), 0.012)
        mover(f, (dx, 0.2 - i * 0.09, 0), (0, gir, 0))
    frente = filete([(-L / 2, 0, 0.1), (L / 2, 0, 0.1), (L / 2, A - 0.28, 0.12), (-L / 2, A - 0.28, 0.12)], 10, True)
    f = [chapa('frente', frente, 0.05, cor, 0.018)]
    f.append(mover(chapa('etiqueta', ret(1.15, 0.5, 0.06), 0.014, papel(CREME), 0.004), (-0.8, 1.55, 0.03)))
    for y in (1.62, 1.46):
        f.append(mover(chapa('linha', ret(0.85, 0.035, 0.01), 0.01, fosco(TINTA), 0.002), (-0.8, y, 0.036)))
    botao = [torno('botao', [(0, 0.02), (0.2, 0.02, 0.01), (0.2, 0.06, 0.015), (0, 0.06)], laca(VERMELHO, 0.4, 0.4), 96), torno('ilhos', [(0, 0.05), (0.065, 0.05), (0.065, 0.085, 0.02), (0.03, 0.09, 0.01), (0, 0.07)], latao(), 64)]
    f += mover(botao, (0.95, 1.05, 0))
    f.append(tubo('cordao', [(0.95 + 0.13 * math.cos(R(q)), 1.05 + 0.13 * math.sin(R(q)), 0.075 + q / 9000) for q in range(40, 700, 30)] + [(0.9, 0.7, 0.05), (1.02, 0.4, 0.045), (0.86, 0.1, 0.05), (0.98, -0.0, 0.1)], 0.017, fosco('#f1e3c0', 0.8)))
    mover(f, giro=(90, 0, 0)); mover(f, (0, -0.06, 0.0), (15, 0, 0))
    # Fole lateral: papel dobrado que segura a boca aberta.
    for s in (-1, 1):
        folha('fole', lambda u, v: (s * (L / 2 - 0.04 - 0.16 * (1 - abs(2 * u - 1)) * v), 0.26 - u * (0.3 + 0.52 * v), 0.04 + v * (A - 0.42)), 8, 8, dentro, 0.02)
    bloco('fundo', (L - 0.05, 0.36, 0.04), cor, 0.015, (0, 0.11, 0.02))
    assentar()
    return dict(direcao=direcao(24, 21))


def camera():
    """Fotografar partitura. Câmera de visor dos anos 50, desenho próprio: couro laranja, tampa de aço e lente funda."""
    L, P, A = 3.3, 1.02, 1.28
    corpo = chapa('corpo', ret(L, P, 0.5, seg=24), A, couro('#c8551f', 30, 0.5, 0.45), 0.02)
    mover(corpo, (0, 0, A / 2 + 0.26))
    for z, a in ((0.13, 0.26), (A + 0.26 + 0.23, 0.46)):
        mover(chapa('chapa', ret(L + 0.06, P + 0.06, 0.52, seg=24), a, aco(0.2), 0.05), (0, 0, z))
    topo = A + 0.72
    mover(chapa('degrau', ret(1.55, P * 0.86, 0.14, seg=10), 0.26, aco(0.2), 0.05), (0.06, 0, topo + 0.12))
    # Visor, telêmetro e janela de luz.
    yf = -P / 2 - 0.03
    for x, z, w, h in ((0.52, topo + 0.12, 0.34, 0.15), (-0.42, topo + 0.12, 0.2, 0.13)):
        k = -P * 0.43
        mover(chapa('moldura', [ret(w + 0.1, h + 0.09, 0.05), ret(w, h, 0.02)], 0.06, fosco('#121413', 0.35), 0.012), (x, k, z), (90, 0, 0))
        mover(chapa('vidro', ret(w, h, 0.02), 0.03, laca('#1b3a4a', 0.05, 1.0, 0), 0.004), (x, k, z), (90, 0, 0))
    # Objetiva: anéis serrilhados, escala e vidro com tratamento azulado.
    o = [torno('baioneta', [(0, 0), (0.86, 0, 0.02), (0.86, 0.1, 0.03), (0.76, 0.12), (0.76, 0.24), (0, 0.24)], aco(0.16), 200),
         torno('tubo', [(0, 0.2), (0.72, 0.2), (0.72, 0.52, 0.02), (0.68, 0.54), (0.68, 0.6), (0, 0.6)], fosco('#141615', 0.38, 0.5, 80, 0.1), 200),
         torno('anel', [(0.5, 0.58), (0.71, 0.58, 0.02), (0.71, 0.76, 0.03), (0.63, 0.8, 0.02), (0.6, 0.8), (0.5, 0.6)], aco(0.14), 200),
         torno('fundo', [(0, 0.22), (0.2, 0.22), (0.21, 0.3), (0.3, 0.32), (0.31, 0.4), (0.4, 0.43), (0.41, 0.5), (0.5, 0.54), (0.51, 0.62), (0.63, 0.74)][::-1], fosco('#0c0e0e', 0.28, 0.6, 40, 0), 200),
         torno('iris', [(0.2, 0.31), (0.29, 0.325)][::-1], aco(0.3), 200)]
    for k in range(56):
        q = 2 * math.pi * k / 56
        o.append(mover(bloco('serrilha', (0.035, 0.045, 0.2), fosco('#1b1e1d', 0.4), 0.008), (0.725 * math.cos(q), 0.725 * math.sin(q), 0.37), (0, 0, math.degrees(q))))
    # Vidro da frente: calota maciça com o reflexo violeta do tratamento.
    n = Nos('lente').bsdf(Base_Color='#7f8fd0', Roughness=0.0, IOR=1.6, Transmission_Weight=1.0, Coat_Weight=0.55, Coat_Roughness=0.0, Coat_IOR=1.7, Coat_Tint='#dfe4ff')
    o.append(torno('cristal', [(0, 0.6), (0.56, 0.62), (0.565, 0.66)] + [(0.565 * math.cos(R(q)), 0.66 + 0.15 * math.sin(R(q))) for q in range(6, 91, 6)], n.m, 160))
    o.append(torno('pupila', [(0, 0.225), (0.19, 0.225), (0, 0.23)], laca('#141a3c', 0.1), 96))
    mover(o, (0.06, yf, A / 2 + 0.3), (90, 0, 0))
    # Comandos.
    mover(torno('disparo', [(0, 0), (0.17, 0, 0.02), (0.17, 0.08, 0.03), (0.09, 0.1), (0.09, 0.19, 0.03), (0, 0.2)], latao(), 96), (-1.05, -0.12, topo))
    for x, r, h in ((-1.38, 0.0, 0), (1.18, 0.33, 0.2)):
        if r:
            mover(torno('dial', [(0, 0), (r, 0, 0.02), (r, h, 0.03), (r - 0.06, h + 0.03, 0.02), (0, h + 0.02)], torneado('#d6dadc', 0.22), 120), (x, 0, topo))
            for k in range(40):
                q = 2 * math.pi * k / 40
                mover(bloco('s', (0.02, 0.028, h - 0.05), aco(0.3), 0.005), (x + r * math.cos(q), r * math.sin(q), topo + h / 2), (0, 0, math.degrees(q)))
    mover(torno('alavanca', [(0, 0), (0.2, 0, 0.02), (0.2, 0.1, 0.03), (0, 0.11)], torneado('#d6dadc', 0.22), 96), (-1.05, -0.12, topo - 0.02))
    for s in (-1, 1):
        mover(torno('argola', [(0.09, -0.02), (0.13, -0.02, 0.01), (0.13, 0.02, 0.01), (0.09, 0.02), (0.09, -0.02)], aco(), 48), (s * (L / 2 + 0.1), 0, A + 0.42), (0, 90, 90))
    return dict(direcao=direcao(27, 20))


def corneta(pontos, r0, r1, mat, dentro, petalas=9):
    """Tubo que segue a curva e abre em exponencial; a boca ondula como as cornetas de folha."""
    P = np.array(pontos, float)
    n, m = 140, 144
    t = np.linspace(0, len(P) - 1, n + 1)
    ip = [np.interp(t, range(len(P)), P[:, i]) for i in range(3)]
    k = np.exp(-np.linspace(-2, 2, 31) ** 2); k /= k.sum()
    C = np.stack([np.convolve(np.pad(q, 15, mode='reflect', reflect_type='odd'), k, 'valid') for q in ip], 1)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); s /= s[-1]
    lat = np.cross(T, [0, 0, 1.0]); lat /= np.linalg.norm(lat, axis=1, keepdims=True)
    cima = np.cross(lat, T)

    def f(u, v):
        i = min(int(round(v * n)), n); q = 2 * math.pi * u
        a = s[i]
        r = r0 + (r1 - r0) * (0.16 * a + 0.84 * a ** 4.2)
        onda = suave((a - 0.45) / 0.55)
        r *= 1 + 0.055 * onda * (2 * abs(math.cos(q * petalas / 2)) ** 0.7 - 1)
        return tuple(C[i] + r * (math.cos(q) * lat[i] + math.sin(q) * cima[i]))
    return folha('corneta', f, m, n, mat, 0.03, mats=[mat, dentro, latao()])


def gramofone():
    """Tirar de ouvido. Caixa de nogueira, prato com disco, braço de latão e corneta de laca com o lado de dentro dourado."""
    nog = madeira('nogueira', 'x')
    bloco('soco', (2.7, 2.7, 0.2), nog, 0.05, (0, 0, 0.18))
    bloco('caixa', (2.36, 2.36, 0.78), nog, 0.03, (0, 0, 0.64))
    bloco('tampo', (2.62, 2.62, 0.14), nog, 0.05, (0, 0, 1.08))
    bloco('friso', (2.42, 2.42, 0.05), latao(), 0.015, (0, 0, 0.3))
    for sx in (-1, 1):
        for sy in (-1, 1):
            mover(torno('pe', [(0, 0), (0.14, 0, 0.03), (0.17, 0.06, 0.03), (0.12, 0.1), (0, 0.1)], latao(), 64), (sx * 1.2, sy * 1.2, 0))
    mover(chapa('escudo', filete([(-0.52, 0, 0.12), (-0.3, -0.16, 0.1), (0.3, -0.16, 0.1), (0.52, 0, 0.12), (0.3, 0.16, 0.1), (-0.3, 0.16, 0.1)], 8, True), 0.04, latao(), 0.014), (0, -1.185, 0.68), (90, 0, 0))
    torno('prato', [(0, 1.15), (1.06, 1.15, 0.02), (1.06, 1.24, 0.03), (0, 1.24)], latao(), 200)
    d = bolacha(1.02); mover(d, (0, 0, 1.24))
    torno('pino', [(0, 1.24), (0.04, 1.24), (0.04, 1.36, 0.03), (0, 1.38)], latao(), 32)
    # Suporte atrás, cotovelo e corneta.
    ox, oy = 0.55, 1.05
    mover(torno('coluna', [(0, 1.14), (0.24, 1.14, 0.03), (0.2, 1.24, 0.04), (0.13, 1.3, 0.04), (0.13, 1.72, 0.03), (0.17, 1.76, 0.03), (0.17, 1.9, 0.03), (0, 1.9)], latao(), 96), (ox, oy, 0))
    corneta([(ox, oy, 1.7), (ox, oy + 0.02, 2.0), (ox + 0.02, oy + 0.02, 2.35), (ox - 0.02, oy - 0.1, 2.75), (ox - 0.2, oy - 0.45, 3.1), (ox - 0.5, oy - 1.0, 3.32), (ox - 0.86, oy - 1.66, 3.5)], 0.12, 1.5, laca(VERMELHO), metal('#eec069', 0.24))
    # Braço e diafragma pousados no disco.
    tubo('braco', [(ox, oy, 1.6), (ox - 0.02, oy - 0.25, 1.68), (ox - 0.03, oy - 0.6, 1.72), (ox - 0.06, oy - 0.95, 1.66), (ox - 0.08, oy - 1.12, 1.52)], 0.07, latao())
    dia = torno('diafragma', [(0, -0.07), (0.2, -0.07, 0.02), (0.22, 0, 0.03), (0.2, 0.07, 0.02), (0.07, 0.09), (0, 0.09)], torneado(), 96)
    mover(dia, (ox - 0.08, oy - 1.17, 1.5), (90, 0, 25))
    tubo('agulha', [(ox - 0.08, oy - 1.2, 1.36), (ox - 0.1, oy - 1.25, 1.285)], 0.014, aco(), liso=False)
    # Manivela.
    tubo('manivela', [(1.15, -0.2, 0.68), (1.62, -0.2, 0.68)], 0.045, latao(), liso=False)
    tubo('manivela2', [(1.6, -0.2, 0.7), (1.6, -0.34, 0.36)], 0.05, latao(), liso=False)
    cabo = torno('punho', [(0, 0), (0.075, 0, 0.02), (0.1, 0.2, 0.1), (0.07, 0.42, 0.05), (0, 0.44)], laca(TINTA), 64)
    mover(cabo, (1.6, -0.36, 0.34), (0, 90, 0))
    return dict(direcao=direcao(27, 19))


def lapis():
    """Escrever nota por nota. Um lápis sextavado, apontado de verdade, terminando uma pauta."""
    def f(u, v):
        x, y = (u - 0.5) * 3.7, (v - 0.5) * 3.1
        return (x, y, 0.03 + 0.42 * suave((u - 0.72) / 0.28) ** 2 * suave((v - 0.35) / 0.65) + 0.05 * suave((0.2 - u) / 0.2))
    folha('de-baixo', lambda u, v: tuple(Matrix.Rotation(R(-7), 3, 'Z') @ Vector(((u - 0.5) * 3.6, (v - 0.5) * 3.0, 0.012))), 4, 4, papel('#eadfc4'), 0.012)
    folha('pauta', f, 50, 40, papel(CREME, 'pauta', aspero=0.6), 0.012)
    mover(todas(), giro=(0, 0, 8))
    # Corpo: prisma cortado pelo cone do apontador; o festão da tinta nasce sozinho da interseção.
    r, comp = 0.25, 3.5
    pintado, cru = laca(VERMELHO, 0.35), madeira('bordo', 'z', 0.05, 1.6)
    corpo = torno('corpo', [(0, 0), (r, 0), (r, comp), (0, comp)], pintado, 6, angulo=0)
    b = corpo.modifiers.new('b', 'BEVEL'); b.width, b.segments, b.limit_method, b.angle_limit = 0.025, 4, 'ANGLE', R(40); c.aplicar(corpo)
    cone = torno('cone', [(0, 0), (0.95 * 0.235, 0.95), (0.95 * 0.235 + 0.35, 0.95 + 0.35 / 0.235), (0, 0.95 + 0.35 / 0.235)], cru, 200)
    cone2 = torno('cil', [(0, 0), (0.95 * 0.235 * 1.3, 0.95 * 1.3), (0.6, 0.95 * 1.3), (0.6, 4), (0, 4)], cru, 200)
    bpy.data.objects.remove(cone)
    furar(corpo, cone2, modo='INTERSECT')
    corpo.data.materials.clear(); corpo.data.materials.append(pintado); corpo.data.materials.append(cru); corpo.data.materials.append(fosco('#232624', 0.35, 0.6))
    # Cada face do cone vira madeira; a ponta, grafite.
    for p in corpo.data.polygons:
        if p.normal.z < -0.08:
            p.material_index = 1
    suavizar(corpo, 14)
    ponta = torno('grafite', [(0, 0.03), (0.02, 0.045, 0.02), (0.3 * 0.235 + 0.004, 0.3), (0, 0.3)], fosco('#2a2d2c', 0.32, 0.7, 60, 0.2), 96)
    fer = torno('virola', [(0, comp - 0.02), (r * 0.98, comp - 0.02, 0.01), (r * 0.98, comp + 0.1, 0.02), (r * 0.9, comp + 0.13, 0.02), (r * 0.98, comp + 0.16, 0.02), (r * 0.98, comp + 0.26, 0.02), (r * 0.9, comp + 0.29, 0.02), (r * 0.98, comp + 0.32, 0.02), (r * 0.98, comp + 0.44, 0.01), (0, comp + 0.44)], latao(), 96)
    bor = torno('borracha', [(0, comp + 0.4), (r * 0.9, comp + 0.4), (r * 0.9, comp + 0.72, 0.09), (0, comp + 0.74)], fosco('#d9705f', 0.75, 0.3, 40, 0.2), 96)
    g = [corpo, ponta, fer, bor]
    mover(g, giro=(0, 0, 14)); mover(g, giro=(0, 40, 0)); mover(g, (-0.42, -0.25, 0.02), (0, 0, 22))
    return dict(direcao=direcao(20, 27))


def coracao():
    """Favoritas. Coração de laca com cinta de latão, espetado num bloco de nogueira como peça de vitrine."""
    n = 220
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    hx, hy = 16 * np.sin(t) ** 3 / 12.5, (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t) + 2.0) / 12.5
    # Contorno arredondado na ponta e no vale, para não parecer recorte de papel.
    for _ in range(3):
        hx, hy = (np.roll(hx, 1) + 2 * hx + np.roll(hx, -1)) / 4, (np.roll(hy, 1) + 2 * hy + np.roll(hy, -1)) / 4
    g = []
    for s in (-1, 1):
        def face(u, v):
            i = int(round(u * n)) % n; p = math.sin(v * math.pi / 2)
            # Ombro cheio perto da borda e face quase plana: lapidado, não inflado.
            alto = 0.27 * (1 - p ** 4.5) ** 0.6
            return (hx[i] * p, s * (0.045 + alto), hy[i] * p)
        ob = folha('face', face if s < 0 else (lambda u, v: face(1 - u, v)), n, 70, laca(VERMELHO, 0.25), 0)
        g.append(ob)
    borda = [(float(a) * 1.0, float(b) * 1.0) for a, b in zip(hx, hy)]
    cinta = chapa('cinta', engrossar(borda, 0.05), 0.2, latao(), 0.05)
    g.append(mover(cinta, giro=(90, 0, 0)))
    baixo = float(hy.min())
    mover(g, (0, 0, 1.0 - baixo), (0, 0, 0)); 
    torno('haste', [(0, 0.5), (0.055, 0.5), (0.055, 1.12), (0, 1.12)], latao(), 64)
    torno('gola', [(0, 0.6), (0.2, 0.6, 0.02), (0.2, 0.66, 0.02), (0.1, 0.72, 0.03), (0.1, 0.8, 0.02), (0, 0.8)], latao(), 96)
    bloco('bloco', (1.25, 0.95, 0.62), madeira('nogueira', 'x', 0.8), 0.05, (0, 0, 0.31))
    mover(todas(), giro=(0, 0, -4))
    return dict(direcao=direcao(27, 16))


def caixote(cheio=False):
    L, P, A, e = 3.3, 2.1, 1.75, 0.12
    b = [madeira('bordo', 'x', 0.15, semente=k * 1.3) for k in range(5)]
    ponta = madeira('bordo', 'y', 0.15, semente=2.2)
    alca = ret(0.85, 0.3, 0.145)
    for s in (-1, 1):
        lado = chapa('ponta', [ret(P, A, 0.05), [(x, y + 0.42) for x, y in alca]], e, ponta, 0.02)
        mover(lado, (s * (L / 2 - e / 2), 0, A / 2 + 0.02), (90, 0, 90))
        for q in range(3):
            z = 0.02 + 0.265 + q * 0.6
            ripa = bloco('ripa', (L + 0.16, 0.09, 0.5), b[(q + (s > 0)) % 5], 0.02, (0, s * (P / 2 + 0.045), z))
            for sx in (-1, 1):
                for dz in (-0.14, 0.14):
                    parafuso(0.045, (sx * (L / 2 - e / 2), s * (P / 2 + 0.09), z + dz), (90 * -s * -1 if s < 0 else -90, 0, 0))
    for q in range(4):
        bloco('piso', (L - 0.1, 0.44, 0.08), b[q], 0.015, (0, -0.75 + q * 0.5, 0.1))
    # Porta-etiqueta de latão.
    y = -P / 2 - 0.1
    et = [chapa('moldura', [ret(1.1, 0.44, 0.06), ret(0.92, 0.28, 0.03)], 0.05, latao(), 0.015), chapa('cartao', ret(0.98, 0.34, 0.02), 0.012, papel(CREME), 0.002)]
    mover(et, (0, y, 0.02 + 0.265 + 0.6), (90, 0, 0))
    for sx in (-1, 1):
        parafuso(0.04, (sx * 0.505, y - 0.028, 0.885), (90, 0, 0))
    return L, P, A


def caixa():
    """Minhas músicas, ainda vazia: o caixote de discos esperando."""
    caixote()
    return dict(direcao=direcao(27, 30))


def lote():
    """Vários arquivos de uma vez: o mesmo caixote, cheio de pastas com aba."""
    L, P, A = caixote()
    cores = [VERDE, AMARELO, '#d9501f', AZUL, CREME, VERMELHO, MENTA, '#5a4a8a']
    n = len(cores)
    for i, cor in enumerate(cores):
        y = 0.86 - i * 0.235
        w, h = 2.86, 1.88 + 0.05 * math.sin(i * 2.3)
        x = -1.05 + (i * 0.62) % 2.1
        cont = filete([(-w / 2, 0), (w / 2, 0), (w / 2, h, 0.06), (x + 0.42, h, 0.06), (x + 0.36, h + 0.2, 0.06), (x - 0.36, h + 0.2, 0.06), (x - 0.42, h, 0.06), (-w / 2, h, 0.06)], 6, True)
        g = [chapa('pasta', cont, 0.045, fosco(cor, 0.6, 0.35, 34, 0.18), 0.014)]
        g.append(mover(chapa('rotulo', ret(0.5, 0.11, 0.02), 0.01, papel(CREME if cor != CREME else '#ffffff'), 0.002), (x, h + 0.09, 0.026)))
        mover(g, giro=(90, 0, 0))
        if i % 2 == 0:
            g.append(folha('folha', lambda u, v: ((u - 0.5) * 2.6, 0.06, 0.05 + v * (h + 0.06)), 6, 6, papel(CREME, aspero=0.6), 0.012))
        mover(g, (0, y, 0.14), (-5 - i * 0.8, 0, 0))
    return dict(direcao=direcao(27, 26))


def sino():
    """Lembrete. Sino de mão em latão torneado, cabo de laca e badalo."""
    fora = [(1.22, 0.0, 0.03), (1.26, 0.1, 0.05), (1.14, 0.26, 0.2), (0.92, 0.72, 0.6), (0.78, 1.34, 0.9), (0.62, 1.74, 0.3), (0.3, 1.94, 0.16), (0.16, 1.97)]
    dentro = [(0.16, 1.85), (0.54, 1.66, 0.3), (0.68, 1.3, 0.9), (0.82, 0.7, 0.6), (1.08, 0.12, 0.1), (1.14, 0.0, 0.03)]
    torno('sino', [(1.18, 0.0)] + fora + dentro + [(1.18, 0.0)], latao(0.13), 256, 14)
    for r, z in ((1.165, 0.36), (1.115, 0.44), (0.79, 1.34), (0.76, 1.42)):
        torno('friso', [(r - 0.08, z - 0.03), (r - 0.0, z - 0.03, 0.02), (r + 0.0, z + 0.03, 0.02), (r - 0.1, z + 0.03), (r - 0.08, z - 0.03)], latao(0.12), 200)
    torno('coroa', [(0, 1.9), (0.3, 1.92, 0.04), (0.3, 2.0, 0.04), (0.18, 2.06, 0.04), (0.16, 2.16, 0.03), (0.24, 2.2, 0.03), (0.24, 2.27, 0.03), (0, 2.28)], latao(), 128)
    torno('cabo', [(0, 2.26), (0.17, 2.26, 0.03), (0.13, 2.42, 0.08), (0.27, 2.86, 0.4), (0.27, 3.16, 0.3), (0.14, 3.5, 0.2), (0.17, 3.6, 0.05), (0, 3.62)], laca(VERDE), 128)
    torno('pomo', [(0, 3.56), (0.19, 3.58, 0.04), (0.19, 3.65, 0.03), (0.12, 3.7, 0.03), (0.17, 3.84, 0.12), (0.05, 3.96, 0.06), (0, 3.97)], latao(), 128)
    torno('badalo', [(0, -0.1), (0.13, -0.08, 0.06), (0.2, 0.08, 0.12), (0.06, 0.3, 0.05), (0.04, 1.8), (0, 1.8)], latao(0.2), 64)
    # Pousado na borda, pendendo para o lado, como quem acabou de tocar.
    mover(todas(), giro=(0, 0, 0)); mover(todas(), giro=(6, 17, 0)); assentar()
    return dict(direcao=direcao(27, 15))


def estojo():
    """Estojo aberto. Couro por fora, veludo por dentro, com o berço da gaita esperando a gaita."""
    L, P, A, r = 3.7, 2.1, 0.62, 0.2
    cou, vel = couro('#5d2f18', 30, 0.45, 0.45), tecido(VERDE, 30, 0.7, pelo=0.8)

    def bandeja(alt, nome):
        casca = chapa(nome, ret(L, P, r, seg=14), alt, cou, 0.045)
        furar(casca, mover(chapa('k', ret(L - 0.2, P - 0.2, r - 0.09, seg=14), alt, cou, 0), (0, 0, 0.09)))
        return mover(casca, (0, 0, alt / 2))
    baixo = [bandeja(A, 'baixo')]
    berco = chapa('berco', ret(L - 0.2, P - 0.2, r - 0.09, seg=14), A - 0.16, vel, 0.03)
    cava = chapa('cava', ret(2.95, 0.98, 0.13, seg=12), 0.5, vel, 0)
    dedo = [chapa('dedo', disco(0.36, 64), 0.5, vel, 0) for _ in range(2)]
    mover(cava, (0, 0, 0.2)); mover(dedo[0], (0, 0.5, 0.2)); mover(dedo[1], (0, -0.5, 0.2))
    furar(berco, cava, *dedo); chanfrar(berco, 0.04, 5, 50)
    baixo.append(mover(berco, (0, 0, A / 2 + 0.01)))
    baixo.append(mover(chapa('vivo', [ret(L - 0.02, P - 0.02, r, seg=14), ret(L - 0.2, P - 0.2, r - 0.09, seg=14)], 0.05, latao(0.2), 0.02), (0, 0, A)))
    alt = 0.46
    tampa = [bandeja(alt, 'tampa'), mover(chapa('vivo', [ret(L - 0.02, P - 0.02, r, seg=14), ret(L - 0.2, P - 0.2, r - 0.09, seg=14)], 0.05, latao(0.2), 0.02), (0, 0, alt))]

    def almofada(u, v):
        x, y = (u - 0.5) * (L - 0.22), (v - 0.5) * (P - 0.22)
        b = min(1, 7 * u, 7 * (1 - u)) * min(1, 6 * v, 6 * (1 - v))
        # Capitonê: botões em losango puxam o veludo.
        z = 0.2 + 0.1 * math.sqrt(max(0, b))
        for i in range(-3, 4):
            for j in range(-2, 3):
                if (i + j) % 2 == 0:
                    d = math.hypot(x - i * 0.5, y - j * 0.44)
                    z -= 0.13 * math.exp(-(d / 0.13) ** 2) + 0.03 * math.exp(-(d / 0.3) ** 2)
        a, bb = (x / 0.5 + y / 0.44) / 2, (x / 0.5 - y / 0.44) / 2
        for q in (a, bb):
            z -= 0.035 * math.exp(-((q - round(q)) / 0.07) ** 2)
        return (x, y, z)
    tampa.append(folha('almofada', almofada, 220, 130, vel, 0))
    for i in range(-3, 4):
        for j in range(-2, 3):
            if (i + j) % 2 == 0 and abs(j * 0.44) < 0.9:
                tampa.append(mover(torno('b', [(0, 0), (0.05, 0, 0.02), (0, 0.035)], latao(), 32), (i * 0.5, j * 0.44, 0.165)))
    # Vira a tampa sobre a dobradiça de trás: aberta um pouco além do prumo.
    mover(tampa, (0, P / 2, -alt)); mover(tampa, giro=(180, 0, 0)); mover(tampa, giro=(-106, 0, 0)); mover(tampa, (0, P / 2, A + 0.02))
    for s in (-1, 1):
        tubo('dobradica', [(s * 1.05 - 0.28, P / 2 + 0.03, A + 0.02), (s * 1.05 + 0.28, P / 2 + 0.03, A + 0.02)], 0.055, latao(), liso=False)
        f = [chapa('fecho', ret(0.36, 0.4, 0.06), 0.04, latao(), 0.014), mover(chapa('lingua', ret(0.2, 0.3, 0.05), 0.05, latao(0.2), 0.02), (0, -0.02, 0.04))]
        mover(f, (s * 1.15, -P / 2 - 0.02, A - 0.24), (90, 0, 0))
    tubo('alca', [(-0.5, -P / 2 - 0.03, 0.34), (-0.5, -P / 2 - 0.2, 0.32), (-0.42, -P / 2 - 0.3, 0.2), (0, -P / 2 - 0.32, 0.17), (0.42, -P / 2 - 0.3, 0.2), (0.5, -P / 2 - 0.2, 0.32), (0.5, -P / 2 - 0.03, 0.34)], 0.07, couro('#3f1f10', 30, 0.45, 0.4))
    for s in (-1, 1):
        mover(torno('base-alca', [(0, 0), (0.12, 0, 0.02), (0.12, 0.05, 0.02), (0, 0.06)], latao(), 48), (s * 0.5, -P / 2, 0.34), (90, 0, 0))
    return dict(direcao=direcao(27, 27))


def estrela(r, dentro=0.46, filete_=0.05):
    return filete([(r * (1 if k % 2 == 0 else dentro) * math.sin(math.pi * k / 5), r * (1 if k % 2 == 0 else dentro) * math.cos(math.pi * k / 5), filete_ * r) for k in range(10)], 5, True)


def trofeu():
    """Fim de música com três estrelas: disco de ouro emoldurado, com a placa e as estrelas em relevo."""
    L, A = 3.3, 4.0
    peb = laca('#101514', 0.3)
    # Moldura em meia-esquadria: perfil de duas cavas correndo os quatro lados.
    perfil = filete([(0, 0), (0, 0.3, 0.05), (0.09, 0.34, 0.04), (0.17, 0.27, 0.05), (0.25, 0.27, 0.03), (0.32, 0.15, 0.04), (0.36, 0.13)], 6)
    v, f = [], []
    for (x, y) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        v += [(x * (L / 2 - d), y * (A / 2 - d), z) for d, z in perfil]
    n = len(perfil)
    for q in range(4):
        for i in range(n - 1):
            a, b = q * n + i, ((q + 1) % 4) * n + i
            f.append((a, b, b + 1, a + 1))
    malha('moldura', v, f, peb, 40)
    mover(chapa('filete', [ret(L - 0.62, A - 0.62, 0.01), ret(L - 0.74, A - 0.74, 0.01)], 0.05, latao(), 0.015), (0, 0, 0.13))
    bloco('fundo', (L - 0.1, A - 0.1, 0.06), tecido(VERDE, 60, 0.5, pelo=0.5), 0, (0, 0, 0.06))
    bloco('costas', (L - 0.04, A - 0.04, 0.05), fosco('#16110d'), 0.01, (0, 0, 0.015))
    ouro = bolacha(1.14, ouro=True); mover(ouro, (0, 0.44, 0.11))
    torno('aro', [(1.15, 0.09), (1.19, 0.09), (1.19, 0.13, 0.015), (1.15, 0.13)], latao(), 200).location.y = 0.44
    mover(chapa('placa', ret(1.95, 0.62, 0.08), 0.06, metal('#e9c070', 0.26), 0.02), (0, -1.2, 0.13))
    for k in (-1, 0, 1):
        s = chapa('estrela', estrela(0.25 if k else 0.29), 0.1, laca(VERMELHO, 0.25), 0.03)
        mover(s, (k * 0.58, -1.21, 0.18))
    mover(todas(), giro=(80, 0, 0)); assentar()
    # Pé de cavalete atrás.
    mover(bloco('pe', (0.5, 0.06, 2.6), madeira('nogueira', 'z'), 0.02), (0, 1.02, 1.2), (24, 0, 0)); assentar()
    return dict(direcao=direcao(24, 13), extra=[((-7, -12, 4), 6, 9, 3.2)])


OBJETOS = dict(ampulheta=ampulheta, diapasao=diapasao, blocos=blocos, prancheta=prancheta, pasta=pasta, camera=camera, gramofone=gramofone, lapis=lapis,
               coracao=coracao, caixa=caixa, lote=lote, sino=sino, estojo=estojo, trofeu=trofeu)
