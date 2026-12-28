"""As ferramentas de estudo: improvisar, medir o som e consultar as notas."""
import math

from pecas import (R, aco, assentar, bloco, chanfrar, chapa, couro, direcao, filete, folha, fosco, furar, impresso, laca, latao, luzinha, madeira, metal, mover, papel,
                   parafuso, ret, tecido, torneado, torno, tubo, vidro)


def botao(r, alt, corpo, giro=0.0):
    """Botão de painel: saia serrilhada, tampa torneada e o risco que aponta."""
    g = [torno('saia', [(0, 0), (r, 0, r * 0.08), (r * 0.94, alt * 0.45, r * 0.08), (r * 0.72, alt * 0.52, r * 0.05), (r * 0.66, alt, r * 0.1), (0, alt)], corpo, 96),
         torno('tampa', [(0, alt), (r * 0.5, alt, 0.004), (r * 0.5, alt + 0.02, 0.008), (0, alt + 0.022)], torneado(), 96),
         bloco('risco', (r * 0.07, r * 0.5, 0.02), fosco('#f3ead6', 0.5), 0.004, (0, r * 0.7, alt * 0.52))]
    for k in range(26):
        q = 2 * math.pi * k / 26
        g.append(mover(bloco('dente', (r * 0.07, r * 0.1, alt * 0.46), corpo, r * 0.02, seg=2), (r * 0.68 * math.cos(q), r * 0.68 * math.sin(q), alt * 0.75), (0, 0, math.degrees(q) + 90)))
    return mover(g, giro=(0, 0, giro))


def amplificador():
    """Improvisar. Combo valvulado de sala: couro, tela tramada, painel de latão com a luz acesa."""
    L, P, A = 3.0, 1.35, 2.75
    pele = couro('#6e2230', 34, 0.46, 0.5)
    corpo = mover(chapa('corpo', ret(L, A, 0.2, seg=14), P, pele, 0.05), (0, 0, A / 2 + 0.14), (90, 0, 0))
    # A frente é funda: a moldura faz sombra na tela.
    furar(corpo, bloco('vao', (L - 0.46, 0.5, 1.72), pele, 0.0, (0, -P / 2, 1.12)))
    furar(corpo, bloco('nicho', (L - 0.46, 0.4, 0.42), pele, 0.0, (0, -P / 2, 2.42)))
    chanfrar(corpo, 0.02)
    trama = tecido('#cfa96c', 30.0, 1.6)
    y = -P / 2 + 0.17
    folha('tela', lambda u, v: ((u - 0.5) * (L - 0.46), y - 0.035 * math.sin(math.pi * u) * math.sin(math.pi * v), 0.26 + v * 1.72), 40, 30, trama, 0.02)
    # O alto-falante aparece de leve por trás da trama.
    mover(torno('aro-som', [(0.6, 0), (0.76, 0), (0.7, 0.028, 0.05), (0.66, 0.028, 0.05), (0.6, 0)], trama, 160), (0, y - 0.015, 1.12), (90, 0, 0))
    w, h, z = L - 0.5, 1.68, 1.12
    tubo('vivo', [(p[0], -P / 2 + 0.05, p[1] + z) for p in ret(w, h, 0.06, seg=8)], 0.032, metal('#e8bc66', 0.22), fechado=True, liso=False)
    # Painel.
    mover(chapa('painel', ret(L - 0.5, 0.38, 0.03), 0.05, metal('#e8bc66', 0.27, nome='painel'), 0.012), (0, -P / 2 + 0.14, 2.42), (90, 0, 0))
    for i, x in enumerate((-0.78, -0.34, 0.1, 0.54)):
        mover(botao(0.15, 0.17, fosco('#16110f', 0.34, 0.6, 80, 0.06), (-120, 35, -40, 80)[i]), (x, -P / 2 + 0.11, 2.42), (90, 0, 0))
    mover(torno('engaste', [(0.055, 0), (0.095, 0, 0.01), (0.095, 0.05, 0.02), (0.055, 0.06, 0.01), (0.055, 0)], aco(0.14), 64), (0.98, -P / 2 + 0.11, 2.42), (90, 0, 0))
    mover(torno('joia', [(0, 0.02), (0.058, 0.02), (0.05, 0.09, 0.02), (0, 0.115)], luzinha('#ff3d0a', 1.1), 12, 3, 20), (0.98, -P / 2 + 0.11, 2.42), (90, 0, 0))
    mover(torno('entrada', [(0.035, 0), (0.09, 0, 0.01), (0.09, 0.045, 0.015), (0.035, 0.05, 0.008), (0.035, -0.05)], aco(0.16), 48), (-1.1, -P / 2 + 0.11, 2.42), (90, 0, 0))
    # Alça de couro com as pontas presas.
    topo = A + 0.14
    pts = [(-0.62, 0, topo + 0.03), (-0.5, 0, topo + 0.14), (-0.25, 0, topo + 0.21), (0, 0, topo + 0.23), (0.25, 0, topo + 0.21), (0.5, 0, topo + 0.14), (0.62, 0, topo + 0.03)]
    alca = tubo('alca', pts, 0.075, couro('#2c1712', 40, 0.45, 0.5), lados=12)
    mover(alca, escala=(1, 1.7, 1))
    for x in (-0.66, 0.66):
        bloco('grampo', (0.26, 0.3, 0.07), aco(0.18), 0.025, (x, 0, topo + 0.035))
        parafuso(0.045, (x, 0, topo + 0.075), mat=aco(0.2))
    # Cantoneiras: três abas que abraçam a quina.
    for sx in (-1, 1):
        for sz in (0, 1):
            for sy in (-1, 1):
                cx, cy, cz = sx * (L / 2 - 0.13), sy * (P / 2 - 0.13), 0.14 + 0.13 + sz * (A - 0.26)
                bloco('canto', (0.3, 0.3, 0.3), aco(0.2), 0.1, (cx, cy, cz), seg=8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            mover(torno('pe', [(0, 0), (0.13, 0, 0.03), (0.15, 0.15, 0.02), (0, 0.15)], fosco('#141211', 0.7), 48), (sx * 1.12, sy * 0.42, 0))
    return dict(direcao=direcao(26, 15))


def medidor():
    """Laboratório. Aparelho de bancada: caixa de mogno inclinada, mostrador de marfim e agulha na zona certa."""
    L, P, A = 3.1, 1.5, 2.25
    mog = madeira('mogno', 'x', 0.8)
    lado = [(-P / 2, 0.1, 0.06), (P / 2, 0.1, 0.06), (P / 2, A, 0.08), (0.02, A, 0.1), (-P / 2, 0.52, 0.06)]
    # Perfil de console: base reta e frente deitada para trás.
    corpo = mover(chapa('corpo', filete(lado, 10, True), L, mog, 0.045), giro=(90, 0, 90))
    a = (-P / 2, 0.52); b = (0.02, A)
    comp = math.hypot(b[0] - a[0], b[1] - a[1]); inc = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    meio = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)

    def na_frente(g, x=0.0, sobe=0.0, fora=0.0):
        """Assenta a peça na face inclinada: x ao longo, `sobe` para o alto, `fora` para quem olha."""
        s, t = math.sin(R(inc)), math.cos(R(inc))
        return mover(g, (x, meio[0] + t * sobe - s * fora, meio[1] + s * sobe + t * fora), (inc, 0, 0))
    alto = comp - 0.24
    na_frente(chapa('placa', ret(L - 0.22, alto, 0.08), 0.06, laca('#143a3c', 0.36, 0.7, 0.1, 0.14), 0.02), fora=0.02)
    # Janela do mostrador.
    jl, ja, jz = 1.98, 1.2, 0.17
    na_frente(chapa('aro', [ret(jl + 0.2, ja + 0.2, 0.17), ret(jl, ja, 0.09)], 0.17, latao(0.17), 0.045), -0.32, jz, 0.1)
    na_frente(folha('mostrador', lambda u, v: ((u - 0.5) * jl, (v - 0.5) * ja, 0), 2, 2, impresso('mostrador', aspero=0.6, verniz=0.0), 0.01), -0.32, jz, 0.06)
    # A agulha nasce fora da janela, embaixo, como nos aparelhos de painel.
    k = jl / 1200
    ag = [chapa('agulha', [(-0.016, 0.31), (0.016, 0.31), (0.006, 640 * k), (-0.006, 640 * k)], 0.012, laca('#c43a14', 0.3), 0.002)]
    mover(ag, giro=(0, 0, -5)); mover(ag, (0, (400 - 900) * k + ja / 2 - 400 * k + 0.0, 0))
    na_frente(ag, -0.32, jz, 0.11)
    na_frente(mover(chapa('capa', filete([(-0.34, 0, 0.02), (0.34, 0, 0.02), (0.2, 0.2, 0.09), (-0.2, 0.2, 0.09)], 8, True), 0.05, laca('#143a3c', 0.36, 0.7, 0.1, 0.14), 0.015), (0, -ja / 2, 0)), -0.32, jz, 0.13)
    na_frente(chapa('cristal', ret(jl + 0.02, ja + 0.02, 0.09), 0.02, vidro(), 0.004), -0.32, jz, 0.165)
    for x, s, r, g in ((1.05, 0.44, 0.24, 40), (1.05, -0.16, 0.24, -60)):
        na_frente(botao(r, 0.24, fosco('#17120f', 0.34, 0.6, 80, 0.06), g), x, s, 0.05)
    # Teclas embaixo e a luz de ligado.
    for i in range(4):
        na_frente(bloco('tecla', (0.36, 0.17, 0.16), laca(('#d9582a', '#efe3c8', '#efe3c8', '#efe3c8')[i], 0.3), 0.03), -1.06 + i * 0.46, -0.66, 0.07 if i else 0.03)
    na_frente(torno('luz', [(0, 0), (0.05, 0), (0.05, 0.04, 0.02), (0, 0.08)], luzinha('#ff5a14', 1.2), 48), 1.05, -0.66, 0.05)
    for sx in (-1, 1):
        for sy in (-1, 1):
            na_frente(parafuso(0.05, (0, 0, 0)), sx * (L / 2 - 0.21), sy * (alto / 2 - 0.1), 0.055)
            mover(torno('pe', [(0, 0), (0.12, 0, 0.02), (0.14, 0.12, 0.02), (0, 0.12)], fosco('#141211', 0.7), 48), (sx * 1.25, sy * 0.5, 0))
    return dict(direcao=direcao(22, 26))


def prancha():
    """Notas e escalas. Prancha de estudo dobrada em sanfona, de pé, com a digitação impressa."""
    n, w, h, ang = 4, 1.02, 2.38, 27
    pts = [(0.0, 0.0)]
    for i in range(n):
        s = 1 if i % 2 else -1
        pts.append((pts[-1][0] + w * math.cos(R(ang)), pts[-1][1] + s * w * math.sin(R(ang))))
    pts = [(x - pts[-1][0] / 2, y) for x, y in pts]
    tela = tecido('#17464a', 70.0, 0.5)
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        giro = math.degrees(math.atan2(y1 - y0, x1 - x0))
        # Papelão forrado atrás, papel colado na frente com margem fina de tecido.
        mover(bloco('cartao', (w - 0.018, 0.05, h), tela, 0.012), ((x0 + x1) / 2, (y0 + y1) / 2, h / 2), (0, 0, giro))
        s, t = math.sin(R(giro)), math.cos(R(giro))
        folha('face', lambda u, v, i=i, x0=x0, y0=y0, s=s, t=t: (x0 + t * (0.03 + u * (w - 0.06)) + s * 0.03, y0 + s * (0.03 + u * (w - 0.06)) - t * 0.03, 0.04 + v * (h - 0.08)), 2, 2, papel(arte='digitacao', aspero=0.6), 0.008)
    import bpy
    # Cada face mostra o seu quarto da prancha.
    for i, ob in enumerate(o for o in bpy.context.scene.objects if o.name.startswith('face')):
        for d in ob.data.uv_layers['uv0'].data:
            d.uv = ((i + d.uv[0]) / n, d.uv[1])
    # Cantos de latão nas duas pontas.
    for i, ponta in ((0, 0), (n - 1, 1)):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        giro = math.degrees(math.atan2(y1 - y0, x1 - x0))
        for alto in (0, 1):
            sx, sz = (1 if not ponta else -1), (1 if not alto else -1)
            g = chapa('canto', filete([(0, 0, 0.02), (sx * 0.26, 0, 0.02), (0, sz * 0.26, 0.02)][::1 if sx * sz > 0 else -1], 5, True), 0.074, latao(0.18), 0.01)
            px, py = (x0, y0) if not ponta else (x1, y1)
            mover(mover(g, giro=(90, 0, 0)), (px, py, alto * h), (0, 0, giro))
    return dict(direcao=direcao(14, 17))


OBJETOS = dict(amplificador=amplificador, medidor=medidor, prancha=prancha)
