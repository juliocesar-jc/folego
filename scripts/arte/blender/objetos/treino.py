"""Os blocos do treino: respiração, exercício, lição, escuta, leitura, batida, improviso, música e silencioso."""
import math

import numpy as np

import comum as c
from pecas import (CREME, LARANJA, LILAS, VERDE, VERMELHO, Nos, R, acetinado, aco, assentar, bloco, chanfrar, chapa, couro, direcao, filete, folha, fosco,
                   furar, impresso, laca, latao, luzinha, madeira, malha, metal, mover, papel, suavizar, tecido, todas, torneado, torno, tubo)


def catavento():
    """Respiração. O papel é uma superfície desenrolável: cada ponta enrola num cilindro, como papel de verdade."""
    lado = 1.62
    t = np.linspace(0, 1, 400)
    s = np.clip((t - 0.16) / 0.68, 0, 1)
    ang = np.pi * (s * s * (3 - 2 * s))
    x = np.concatenate([[0], np.cumsum(np.cos(ang[:-1]) + np.cos(ang[1:])) / 2 / 399])
    h = np.concatenate([[0], np.cumsum(np.sin(ang[:-1]) + np.sin(ang[1:])) / 2 / 399])
    frente, verso = papel('#107a5c', aspero=0.5), papel('#fbf4e2')
    g = []
    for k in range(4):
        def f(u, v, k=k):
            # Triângulo O, A, B: a parte presa vai ao longo de OA, a ponta B enrola até o miolo.
            px, py, pz = u * (1 - v) * lado, float(np.interp(v, t, x)) * lado, float(np.interp(v, t, h)) * lado
            q = R(90 * k + 18)
            return (px * math.cos(q) - py * math.sin(q), px * math.sin(q) + py * math.cos(q), pz + 0.012 * k)
        g.append(folha('pa', f, 40, 110, verso, 0.016, mats=[verso, frente, verso]))
    topo = float(h[-1]) * lado
    g += [torno('miolo', [(0, topo - 0.02), (0.2, topo - 0.02), (0.2, topo + 0.05, 0.03), (0.13, topo + 0.12, 0.08), (0, topo + 0.15)], latao(), 96),
          torno('eixo', [(0, -0.42), (0.045, -0.42), (0.045, topo), (0, topo)], latao(), 48),
          torno('conta', [(0, -0.2), (0.1, -0.2, 0.05), (0.13, -0.12, 0.05), (0.1, -0.04, 0.05), (0, -0.04)], laca(LARANJA), 64)]
    alto = 3.0
    # O plano encara a câmera, um pouco virado, e cai para trás.
    mover(g, giro=(84, 0, 0)); mover(g, (0, -0.3, alto), (0, 0, 14))
    torno('haste', [(0, 0.2), (0.085, 0.2), (0.075, alto + 0.24, 0.03), (0, alto + 0.24)], madeira('bordo', 'z'), 64)
    torno('base', [(0, 0), (0.78, 0, 0.03), (0.82, 0.06, 0.04), (0.82, 0.2, 0.07), (0.62, 0.3, 0.12), (0.2, 0.36, 0.1), (0.17, 0.62, 0.04), (0, 0.62)], madeira('nogueira', 'x'), 160)
    torno('anel', [(0.1, 0.6), (0.2, 0.6, 0.03), (0.2, 0.74, 0.03), (0.08, 0.76)], latao(), 96)


def metronomo():
    """Exercício. Pirâmide de nogueira com a frente aberta, escala de marfim e haste de latão fora do prumo."""
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    nog = madeira('nogueira', 'z')
    corpo = malha('corpo', [(-1.14, -0.98, 0.42), (1.14, -0.98, 0.42), (1.14, 0.98, 0.42), (-1.14, 0.98, 0.42), (-0.5, -0.44, 4), (0.5, -0.44, 4), (0.5, 0.44, 4), (-0.5, 0.44, 4)], faces, nog, 0)
    # Vão da frente: acompanha a inclinação da parede.
    v = [(-0.86, -1.6, 1.0), (0.86, -1.6, 1.0), (0.86, -0.42, 1.0), (-0.86, -0.42, 1.0), (-0.36, -1.6, 3.78), (0.36, -1.6, 3.78), (0.36, -0.06, 3.78), (-0.36, -0.06, 3.78)]
    furar(corpo, malha('vao', v, faces, nog, 0))
    chanfrar(corpo, 0.035)
    bloco('soco', (2.62, 2.3, 0.3), nog, 0.05, (0, 0, 0.31))
    bloco('friso', (2.46, 2.14, 0.07), latao(), 0.02, (0, 0, 0.47))
    bloco('tampo', (1.16, 1.04, 0.12), nog, 0.04, (0, 0, 4.03))
    torno('pino', [(0, 4.08), (0.13, 4.08, 0.03), (0.09, 4.17, 0.04), (0.17, 4.28, 0.1), (0.1, 4.42, 0.08), (0, 4.45)], latao(), 96)
    for sx in (-1, 1):
        for sy in (-1, 1):
            mover(torno('pe', [(0, 0), (0.15, 0, 0.03), (0.19, 0.12, 0.05), (0.12, 0.17), (0, 0.17)], latao(), 64), (sx * 1.08, sy * 0.92, 0))

    def na_escala(u, v):
        q = (0.02 + v * 2.74) / 2.78
        return ((u - 0.5) * 2 * (0.845 - q * 0.495), -0.465 + q * 0.36, 1.0 + q * 2.78)
    folha('escala', na_escala, 2, 2, impresso('escala'), 0.03)
    # A haste gira no pé do vão e para num lado, como no meio da batida.
    peso = chapa('peso', filete([(-0.26, 0.2, 0.06), (-0.16, -0.2, 0.06), (0.16, -0.2, 0.06), (0.26, 0.2, 0.06)], 6, True), 0.16, latao(0.14), 0.035)
    haste = [torno('haste', [(0, 0), (0.036, 0), (0.03, 3.05, 0.02), (0, 3.05)], aco(), 48),
             mover(torno('eixo', [(0, -0.06), (0.13, -0.06, 0.03), (0.13, 0.06, 0.03), (0, 0.06)], latao(), 64), giro=(90, 0, 0)),
             mover(peso, (0, 0, 1.95), (90, 0, 0))]
    mover(haste, giro=(-5, 0, 0)); mover(haste, (0, -0.72, 1.06), (0, 17, 0))
    # Corda ao lado.
    corda = [torno('eixo-corda', [(0, 0), (0.07, 0), (0.07, 0.42), (0, 0.42)], latao(), 48),
             mover(chapa('asa', filete([(-0.1, -0.06, 0.04), (0.1, -0.06, 0.04), (0.32, 0.12, 0.12), (0.28, 0.42, 0.14), (0.06, 0.3, 0.1), (-0.06, 0.3, 0.1), (-0.28, 0.42, 0.14), (-0.32, 0.12, 0.12)], 8, True), 0.09, latao(), 0.03), (0, 0, 0.36), (90, 0, 0))]
    mover(corda, (0.96, 0.1, 1.25), (0, 90, 0))


def caderno():
    """Lição. Método aberto: capa de tecido, cadernos de folhas, uma página no ar e a fita."""
    L, A, esp = 1.72, 2.35, 0.24

    def perfil(u):
        # A página nasce na costura, sobe e assenta.
        return esp * (1 - math.exp(-u * 9)) + 0.1 * math.sin(math.pi * min(1, u * 1.15)) * (1 - u)
    tela = tecido(VERDE, 60.0, 0.5)
    for s in (-1, 1):
        folha('pag', lambda u, v, s=s: (s * (1 - u if s < 0 else u) * L, (v - 0.5) * A, 0.072 + perfil(1 - u if s < 0 else u)), 90, 2, papel(CREME, 'metodo-esq' if s < 0 else 'metodo-dir', aspero=0.6), 0)
        # Corte do papel: camadas que abrem um pouco, cada uma com a sua folga.
        n = 16
        for k in range(n):
            q = (k + 0.5) / n
            folha('miolo', lambda u, v, q=q, k=k, s=s: (s * u * (L + 0.012 * math.sin(k * 2.4) + 0.05 * (1 - q)), (v - 0.5) * (A + 0.006 * math.sin(k * 1.7)), 0.062 + perfil(u) * q), 40, 1, papel('#efe6d0'), esp / n * 0.72)
        bloco('capa', (L + 0.15, A + 0.24, 0.062), tela, 0.02, (s * (L + 0.15) / 2, 0, 0.031))

    def solta(u, v):
        # Integra a curva da folha a partir da costura.
        g = [R(122) - R(78) * (u * (i + 0.5) / 24) ** 1.2 + R(10) * (v - 0.5) * u * (i + 0.5) / 24 for i in range(24)]
        return (sum(map(math.cos, g)) * u * L / 24, (v - 0.5) * A, 0.1 + sum(map(math.sin, g)) * u * L / 24)
    folha('virando', solta, 48, 12, papel(CREME, 'metodo-dir', aspero=0.6), 0.01)
    # Fita de cetim: sai da costura, passa pela borda e cai no chão.
    P = np.array([(0, 0.9, 0.2), (0.02, 0.2, 0.22), (0.05, -0.6, 0.22), (0.1, -1.12, 0.24), (0.16, -1.34, 0.17), (0.22, -1.42, 0.06), (0.34, -1.62, 0.012), (0.42, -1.95, 0.012)])
    tt = np.linspace(0, 1, len(P))

    def fita(u, v):
        m = [np.mean(np.interp(np.linspace(max(0, v - 0.06), min(1, v + 0.06), 9), tt, P[:, i])) for i in range(3)]
        return (m[0] + (u - 0.5) * 0.17, m[1] - (0.18 * abs(u - 0.5) if v > 0.985 else 0), m[2] + 0.008)
    folha('fita', fita, 6, 80, fosco(VERMELHO, 0.35, 0.6, 90, 0.1), 0.012)
    mover(todas(), giro=(0, 0, 4))
    return dict(direcao=direcao(24, 34))


def fones():
    """Escuta. Arco de aço forrado de couro, garfos de latão e conchas de laca."""
    raio = 1.42

    def no_arco(g, rr=0.0, y=0.0):
        return ((raio + rr) * math.cos(g), y, 1.55 + (1.6 + rr) * math.sin(g) + 0.22 * math.sin(g) ** 2)
    arco = folha('arco', lambda u, v: no_arco(R(-4 + 188 * u), 0, (v - 0.5) * 0.3), 120, 8, aco(0.2), 0.045)
    suavizar(arco)

    def forro(u, v):
        # Gomo acolchoado que afina nas pontas.
        w, gordo = 2 * math.pi * v, min(1, 8 * u, 8 * (1 - u)) ** 0.5
        def pot(s, p):
            return math.copysign(abs(s) ** p, s)
        return no_arco(R(32 + 116 * u), 0.115 * (0.4 + 0.6 * gordo) * pot(math.sin(w), 0.85), 0.27 * (0.75 + 0.25 * gordo) * pot(math.cos(w), 0.75))
    folha('forro', forro, 160, 56, couro('#9a5426', 30, 0.45, 0.3), 0)
    linha = fosco('#e8d3a8', 0.7)
    for lado in (-1, 1):
        for i in range(34):
            g = R(38 + 104 * (i + 0.5) / 34)
            p = tubo('ponto', [(-0.028, 0, 0), (-0.02, 0, 0.012), (0.02, 0, 0.012), (0.028, 0, 0)], 0.0085, linha, lados=3, res=4)
            mover(mover(p, giro=(0, 90 - math.degrees(g), 0)), no_arco(g, 0.106, lado * 0.17))

    def almofada(u, v):
        # Rosca macia, com ruga de costura.
        g, w = 2 * math.pi * u, 2 * math.pi * v
        r = 0.6 + (0.25 + 0.008 * math.sin(g * 23) * max(0, math.cos(w))) * math.copysign(abs(math.cos(w)) ** 0.8, math.cos(w))
        return (r * math.cos(g), r * math.sin(g), -0.17 + 0.175 * math.copysign(abs(math.sin(w)) ** 0.85, math.sin(w)))
    for s in (-1, 1):
        # Eixo local Z aponta para fora da cabeça.
        g = [torno('concha', [(0, 0), (0.78, 0, 0.03), (0.86, 0.06, 0.05), (0.86, 0.2, 0.08), (0.7, 0.36, 0.14), (0.5, 0.42, 0.05), (0.47, 0.39, 0.02), (0, 0.39)], laca(VERMELHO)),
             torno('aro', [(0.8, 0), (0.885, 0, 0.015), (0.885, 0.07, 0.015), (0.8, 0.07)], latao()),
             torno('disco', [(0, 0.385), (0.43, 0.385, 0.01), (0.43, 0.42, 0.02), (0.1, 0.45, 0.2), (0, 0.45)], torneado()),
             folha('almofada', almofada, 180, 40, couro('#221c19', 34, 0.42, 0.22), 0),
             torno('tela', [(0, -0.1), (0.42, -0.1), (0.42, -0.06), (0, -0.06)], tecido('#26211f', 60)),
             tubo('garfo', [(0.97 * math.cos(R(q)), 0.97 * math.sin(R(q)), 0.13) for q in range(-6, 187, 6)], 0.05, latao())]
        for lado in (-1, 1):
            g.append(mover(torno('pivo', [(0, 0), (0.09, 0, 0.02), (0.09, 0.16, 0.03), (0, 0.16)], latao(), 48), (lado * 1.03, -0.04, 0.13), (0, -90 * lado, 0)))
        mover(g, giro=(90, 0, 0)); mover(g, giro=(0, 0, 90 * s)); mover(g, (s * 1.36, 0, 0.9), (0, -7 * s, 0))
        # Haste graduada do garfo ao arco.
        h = [bloco('haste', (0.05, 0.17, 0.72), aco(0.2), 0.02, (0, 0, 0.3)), torno('luva', [(0, 0), (0.11, 0, 0.03), (0.11, 0.22, 0.03), (0, 0.22)], latao(), 64)]
        mover(h, (s * 1.45, 0, 1.84), (0, -4 * s, 0))
    assentar(); mover(todas(), giro=(0, 0, -14))


def estante():
    """Leitura. Estante de concerto encurtada: tampo de laca, haste de latão, tripé e uma folha impressa."""
    chapa('tampo', filete([(-1.62, -1.05, 0.16), (1.62, -1.05, 0.16), (1.62, 1.05, 0.22), (-1.62, 1.05, 0.22)], 12, True), 0.08, acetinado(LILAS), 0.03)
    bloco('aba', (3.24, 0.07, 0.36), acetinado(LILAS), 0.03, (0, -1.06, 0.16))
    bloco('debrum', (3.1, 0.05, 0.05), latao(), 0.02, (0, -1.06, 0.36))

    def f(u, v):
        return ((u - 0.5) * 2.02, -0.96 + v * 2.16, 0.112 + 0.2 * (u - 0.5) ** 2 + 0.05 * v * v)

    def g(u, v):
        x, y, z = f(u, v)
        return (x * 0.9976 - y * 0.07 - 0.05, x * 0.07 + y * 0.9976, z - 0.03)
    folha('folha2', g, 24, 24, papel('#eee3c8'), 0.012)
    folha('folha', f, 24, 24, papel(CREME, 'partitura', aspero=0.6), 0.012)
    mover(todas(), (0, -0.12, 2.62), (62, 0, 0))
    mover([torno('junta', [(0, -0.2), (0.12, -0.2, 0.03), (0.12, 0.2, 0.03), (0, 0.2)], latao(), 64), torno('manip', [(0, 0.2), (0.17, 0.2, 0.04), (0.17, 0.3, 0.04), (0, 0.3)], latao(0.22), 24)], (0, 0.14, 2.52), (0, 90, 0))
    torno('haste', [(0, 0.5), (0.065, 0.5), (0.065, 2.5), (0, 2.5)], latao())
    torno('bainha', [(0, 0.42), (0.1, 0.42, 0.02), (0.1, 1.42), (0.15, 1.44, 0.02), (0.15, 1.6, 0.03), (0.07, 1.62)], latao(0.24))
    torno('cubo', [(0, 0.38), (0.13, 0.38, 0.03), (0.2, 0.46, 0.04), (0.2, 0.62, 0.05), (0.1, 0.7), (0, 0.7)], latao())
    for k in range(3):
        a = R(-70 + 120 * k)
        x, y = math.cos(a), math.sin(a)
        tubo('perna', [(x * r, y * r, z) for r, z in ((0.12, 0.56), (0.5, 0.54), (0.95, 0.32), (1.28, 0.1))], 0.062, latao())
        mover(torno('pe', [(0, 0), (0.1, 0, 0.03), (0.12, 0.1, 0.05), (0.07, 0.17, 0.04), (0, 0.18)], fosco('#161817', 0.6), 64), (x * 1.29, y * 1.29, 0))
    return dict(direcao=direcao(27, 17))


def microfone():
    """Improviso. Cápsula nervurada de aço com cinta de laca e base pesada; desenho próprio, sem modelo de marca."""
    alt, raio, prof, p = 1.95, 0.86, 0.62, 0.86

    def pot(s, e):
        return math.copysign(abs(s) ** e, s)

    def casca(w, t, folga):
        # Superelipsoide: corpo em pé, topo e fundo redondos.
        s = abs(math.sin(t)) ** 0.5
        return ((raio + folga) * s * pot(math.cos(w), p), (prof + folga) * s * pot(math.sin(w), p), -(alt / 2 + folga) * pot(math.cos(t), 0.62))
    grade = Nos('grade')
    h = grade.conta('MAXIMUM', *[grade.no('TexWave', saida=1, props={'bands_direction': e}, Vector=grade.coord(), Scale=7.0) for e in 'XZ'])
    grade.bsdf(Base_Color=grade.mistura(grade.faixa(h, 0.3, 0.8, 0, 1), '#0a0b0b', '#8d9496'), Metallic=1.0, Roughness=0.35, Normal=grade.relevo(h, 0.05, 1.0))
    g = [folha('tela', lambda u, v: casca(2 * math.pi * u, math.pi * v, -0.05), 160, 90, grade.m, 0)]
    for k in range(26):
        w = 2 * math.pi * (k + 0.5) / 26
        g.append(tubo('costela', [casca(w, math.pi * (0.03 + 0.94 * i / 46), 0) for i in range(47)], 0.045, aco(0.13), liso=False, lados=6))
    for z0, z1, folga, mat in ((-0.2, 0.2, 0.085, laca(LARANJA)), (0.19, 0.27, 0.11, aco(0.12)), (-0.27, -0.19, 0.11, aco(0.12))):
        def cinta(u, v):
            w, k = 2 * math.pi * u, folga - 0.05 + 0.05 * math.sin(math.pi * v) ** 0.35
            return ((raio + k) * pot(math.cos(w), p), (prof + k) * pot(math.sin(w), p), z0 + (z1 - z0) * v)
        g.append(folha('cinta', cinta, 180, 24, mat, 0))
    g.append(tubo('espinha', [casca(-math.pi / 2, math.pi * (0.04 + 0.92 * i / 60), 0.03) for i in range(61)], 0.075, aco(0.12), liso=False))
    g.append(mover(torno('emblema', [(0, 0), (0.17, 0, 0.01), (0.17, 0.05, 0.03), (0.12, 0.06, 0.01), (0, 0.06)], torneado(), 96), (0, -prof - 0.09, 0), (90, 0, 0)))
    mover(g, (0, 0, 2.92), (-14, 0, 0))
    tubo('garfo', [(-0.98, 0, 2.9), (-1.02, 0, 2.5), (-0.8, 0, 1.92), (-0.3, 0, 1.76), (0, 0, 1.75), (0.3, 0, 1.76), (0.8, 0, 1.92), (1.02, 0, 2.5), (0.98, 0, 2.9)], 0.075, aco(0.14))
    for s in (-1, 1):
        mover(torno('trava', [(0, 0), (0.15, 0, 0.03), (0.15, 0.12, 0.03), (0.08, 0.15), (0, 0.15)], torneado(), 40), (s * 0.98, 0, 2.92), (0, 90 * s, 0))
    torno('haste', [(0, 0.3), (0.085, 0.3), (0.085, 1.3), (0.15, 1.32, 0.03), (0.15, 1.62, 0.04), (0.1, 1.72), (0, 1.78)], aco(0.14))
    torno('base', [(0, 0), (1.0, 0, 0.03), (1.04, 0.1, 0.05), (0.98, 0.2, 0.06), (0.5, 0.3, 0.3), (0.17, 0.36, 0.05), (0.15, 0.5, 0.03), (0, 0.5)], fosco('#1a1f1e', 0.36, 0.5, 80, 0.1))
    torno('filete-base', [(0.99, 0.045), (1.052, 0.045, 0.01), (1.052, 0.115, 0.01), (0.99, 0.115)], aco(0.14))


def bolacha(raio=1.42, rotulo='rotulo-disco', ouro=False):
    """Disco deitado em z = 0: sulcos em relevo com brilho esticado, pausas lisas entre as faixas e rótulo impresso."""
    n = Nos('vinil')
    s = n.t.nodes.new('ShaderNodeSeparateXYZ'); n.t.links.new(n.coord(), s.inputs[0])
    r = n.conta('SQRT', n.conta('ADD', n.conta('MULTIPLY', s.outputs[0], s.outputs[0]), n.conta('MULTIPLY', s.outputs[1], s.outputs[1])))
    faixas = n.no('TexNoise', props={'noise_dimensions': '1D'}, W=n.conta('MULTIPLY', r, 14.0), Detail=3.0)
    # O leque de luz que os sulcos abrem: duas asas opostas, partidas pela densidade da gravação.
    ang = n.conta('ARCTAN2', s.outputs[1], s.outputs[0])
    leque = n.conta('ADD', n.conta('POWER', n.conta('ABSOLUTE', n.conta('COSINE', n.conta('SUBTRACT', ang, 0.62))), 46.0), n.conta('MULTIPLY', n.conta('POWER', n.conta('ABSOLUTE', n.conta('COSINE', n.conta('SUBTRACT', ang, -0.35))), 90.0), 0.55))
    leque = n.conta('MULTIPLY', leque, n.faixa(faixas, 0.3, 0.7, 0.45, 1.0))
    n.bsdf(Base_Color=n.mistura(leque, '#070808', '#8b9192'), Roughness=n.faixa(faixas, 0.35, 0.65, 0.16, 0.3), Anisotropic=0.92, Tangent=n.no('Tangent', props={'direction_type': 'RADIAL', 'axis': 'Z'}),
           Specular_IOR_Level=0.6, Normal=n.relevo(n.conta('SINE', n.conta('MULTIPLY', r, 260.0)), 0.004, 0.22))
    if ouro:
        # Folheado: o mesmo leque, agora no metal, com o sulco ainda visível.
        n.bsdf(Base_Color=n.mistura(leque, '#e2a93f', '#fff0c0'), Metallic=1.0, Roughness=n.faixa(faixas, 0.35, 0.65, 0.2, 0.32), Anisotropic=0.6)
    d = [torno('disco', [(0, 0), (raio, 0, 0.012), (raio, 0.045, 0.018), (raio - 0.09, 0.036, 0.02), (0.56, 0.036, 0.02), (0.54, 0.03, 0.01), (0, 0.03)], n.m, 256)]
    for q in (0.56, 0.72, 0.85):
        q *= raio
        d.append(torno('pausa', [(q, 0.036), (q, 0.0372), (q + 0.02, 0.0372), (q + 0.02, 0.036)], metal('#b9822a', 0.2) if ouro else fosco('#050606', 0.12, 0.6, 5, 0), 256))
    b = torno('rotulo', [(0.045, 0.0305), (0.49, 0.0305), (0.49, 0.0425, 0.006), (0.045, 0.0425)], impresso(rotulo), 160)
    lay = b.data.uv_layers.new(name='uv0')
    for lp in b.data.loops:
        v = b.data.vertices[lp.vertex_index].co
        lay.data[lp.index].uv = (v.x + 0.5, v.y + 0.5)
    return d + [b, torno('furo', [(0, 0.032), (0.05, 0.032)], fosco('#d8d2c2'), 48)]


def vinil():
    """Música. O disco sai da capa."""
    A = 3.0
    lombo = papel('#e8dcc2')
    for y, mat, s in ((-0.05, impresso('capa-disco', aspero=0.42, verniz=0.5), -1), (0.05, lombo, 1)):
        folha('capa', lambda u, v: ((u - 0.5) * A, y + s * 0.035 * math.sin(math.pi * u) * math.sin(math.pi * v), v * A), 30, 30, mat, 0.03)
    tubo('dobra', [(-A / 2, 0, 0), (-A / 2, 0, A)], 0.056, lombo, liso=False)
    for z in (0.012, A - 0.012):
        bloco('dobra', (A, 0.1, 0.03), lombo, 0.01, (0, 0, z))
    mover(bolacha(), (1.18, 0.02, A / 2 + 0.02), (90, 0, 0))
    mover(todas(), giro=(-7, 0, -6)); assentar()
    return dict(direcao=direcao(20, 16))


def tambor():
    """Batida. Caixa de laca, aros de latão, pele de couro cru e duas baquetas de bordo."""
    r, h = 1.55, 1.35
    z = h + 0.12
    topo = z + 0.24
    torno('casco', [(r - 0.1, 0.2), (r, 0.2), (r, h + 0.2), (r - 0.1, h + 0.2)], laca(VERMELHO))
    torno('aro-b', [(r + 0.02, 0), (r + 0.17, 0, 0.05), (r + 0.17, 0.09, 0.04), (r + 0.1, 0.11, 0.03), (r + 0.1, 0.18, 0.03), (r + 0.17, 0.2, 0.04), (r + 0.17, 0.28, 0.04), (r + 0.02, 0.28, 0.02), (r + 0.02, 0)], latao())
    torno('aro-c', [(r + 0.02, z), (r + 0.17, z, 0.05), (r + 0.17, z + 0.09, 0.04), (r + 0.1, z + 0.11, 0.03), (r + 0.1, z + 0.25, 0.03), (r + 0.17, z + 0.27, 0.04), (r + 0.17, z + 0.36, 0.05), (r + 0.02, z + 0.36, 0.05), (r + 0.02, z)], latao())
    torno('pele', [(0, topo + 0.012), (r - 0.18, topo + 0.012, 0.3), (r + 0.01, topo - 0.02, 0.04), (r + 0.01, topo - 0.1)][::-1], papel('#f1e6cb', aspero=0.55))
    for q in range(8):
        g = [mover(o, (r + 0.24, 0, 0)) for o in (
            torno('tirante', [(0, 0.1), (0.032, 0.1), (0.032, z + 0.2), (0, z + 0.2)], aco(), 32),
            torno('cab', [(0, z + 0.2), (0.075, z + 0.2, 0.01), (0.075, z + 0.3, 0.02), (0, z + 0.3)], latao(), 6),
            torno('cab', [(0, 0.04), (0.075, 0.04, 0.01), (0.075, 0.13, 0.02), (0, 0.13)], latao(), 6))]
        g += [bloco('garra', (0.26, 0.17, 0.06), latao(), 0.02, (r + 0.17, 0, k)) for k in (z + 0.2, 0.15)]
        g.append(mover(torno('torre', [(0, -0.28), (0.09, -0.28, 0.05), (0.075, -0.1, 0.05), (0.1, 0, 0.05), (0.075, 0.1, 0.05), (0.09, 0.28, 0.05), (0, 0.28)], latao(), 48), (r + 0.12, 0, h / 2 + 0.2)))
        mover(g, giro=(0, 0, 45 * q + 12))
    perfil = [(0, 0), (0.095, 0, 0.05), (0.1, 0.3, 0.3), (0.088, 2.2, 1.0), (0.046, 2.86, 0.3), (0.046, 2.92, 0.02), (0.09, 3.02, 0.06), (0.075, 3.16, 0.07), (0, 3.18)]
    for ang, dz, dx, dy, inc in ((58, 0.13, 0.42, 0.1, 0), (118, 0.29, -0.1, 0.05, 0)):
        b = torno('baqueta', perfil, madeira('bordo', 'z', 0.7, semente=ang), 64)
        mover(b, (0, 0, -1.6)); mover(b, giro=(0, 90 - inc, 0)); mover(b, (dx, dy, topo + 0.115 + dz), (0, 0, ang))
    return dict(direcao=direcao(27, 28))


def abajur():
    """Silencioso. Luminária acesa: a cúpula de linho brilha por dentro e o latão pega o reflexo morno."""
    torno('base', [(0, 0), (0.82, 0, 0.03), (0.86, 0.07, 0.05), (0.82, 0.15, 0.05), (0.42, 0.24, 0.2), (0.2, 0.4, 0.12), (0, 0.4)], torneado(aspero=0.2))
    torno('coluna', [(0, 0.34), (0.2, 0.34), (0.13, 0.5, 0.1), (0.3, 0.86, 0.32), (0.34, 1.12, 0.3), (0.14, 1.5, 0.2), (0.1, 1.62, 0.04), (0, 1.64)], laca(VERDE))
    torno('gola', [(0.08, 1.6), (0.185, 1.62, 0.04), (0.185, 1.78, 0.04), (0.07, 1.84), (0.055, 2.5), (0, 2.5)], latao())
    n = Nos('linho')
    trama = n.conta('MULTIPLY', n.conta('ADD', n.no('TexNoise', Vector=n.coord((34, 34, 3)), Scale=2.6, Detail=3.0), n.no('TexNoise', Vector=n.coord((2, 2, 40)), Scale=2.6, Detail=3.0)), 0.5)
    s = n.t.nodes.new('ShaderNodeSeparateXYZ'); n.t.links.new(n.coord(), s.inputs[0])
    # Mais claro na altura da lâmpada, morno nas bordas.
    brilho = n.no('MapRange', props={'interpolation_type': 'SMOOTHERSTEP'}, Value=n.conta('ABSOLUTE', n.conta('SUBTRACT', s.outputs[2], 2.52)), From_Max=0.95, To_Min=1.0, To_Max=0.12)
    n.bsdf(Base_Color='#a8763c', Roughness=0.9, Emission_Color=n.mistura(brilho, '#f0801a', '#ffe6b4'), Normal=n.relevo(trama, 0.02, 0.5),
           Emission_Strength=n.conta('MULTIPLY', n.conta('MULTIPLY', brilho, n.faixa(trama, 0.35, 0.65, 0.86, 1.08)), 1.6))
    cup = torno('cupula', [(1.32, 1.95), (0.78, 3.32)], n.m)
    m = cup.modifiers.new('e', 'SOLIDIFY'); m.thickness = 0.035; c.aplicar(cup); suavizar(cup)
    torno('vivo-b', [(1.29, 1.93), (1.345, 1.93, 0.02), (1.335, 2.0, 0.02), (1.28, 2.0), (1.29, 1.93)], tecido(VERDE, 60))
    torno('vivo-c', [(0.755, 3.26), (0.815, 3.26, 0.02), (0.79, 3.34, 0.02), (0.74, 3.34), (0.755, 3.26)], tecido(VERDE, 60))
    for q in range(3):
        g = R(120 * q + 40)
        tubo('raio', [(0, 0, 3.22), (0.75 * math.cos(g), 0.75 * math.sin(g), 3.29)], 0.02, latao(), liso=False)
    torno('florao', [(0, 3.16), (0.1, 3.16, 0.02), (0.1, 3.24, 0.02), (0.05, 3.28), (0.1, 3.4, 0.08), (0.03, 3.5, 0.03), (0, 3.51)], latao(), 96)
    torno('bulbo', [(0, 2.4), (0.12, 2.42), (0.14, 2.52, 0.1), (0.24, 2.75, 0.2), (0.12, 2.98, 0.14), (0, 3.0)], luzinha('#ffd9a0', 14), 64)
    tubo('corrente', [(0.3, -0.35, 2.2), (0.3, -0.35, 1.5)], 0.012, latao(), liso=False)
    mover(torno('pingo', [(0, -0.08), (0.05, -0.06, 0.03), (0.05, 0.02, 0.03), (0.015, 0.08), (0, 0.08)], latao(), 48), (0.3, -0.35, 1.44))
    return dict(direcao=direcao(27, 14))


OBJETOS = dict(catavento=catavento, metronomo=metronomo, caderno=caderno, fones=fones, estante=estante, tambor=tambor, microfone=microfone, vinil=vinil, abajur=abajur)
