"""Escaleta de 32 ou 37 teclas a partir do Fá3. 1 unidade = 3,1 cm (42 x 10 cm).

blender -b --factory-startup -P escaleta.py -- modo=glb|foto|cena [teclas=37]
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F403

# As mesmas medidas de src/three/melodica.ts (lá z é -y daqui, e y é z).
LARG, PROF, TOPO, EIXO, FRENTE, FRENTE_PRETA, ALTO, ALTO_PRETA = 13.6, 3.3, 0.4, -0.74, 1.5, 0.66, 0.62, 0.92
FUNDO = -0.86
VAO = 12.1
GRAVE = 53
preta = lambda m: m % 12 in (1, 3, 6, 8, 10)  # noqa: E731
Y_BOCAL, Z_BOCAL = 1.12, -0.2


def teclas(n):
    """Igual a keysOf(): x de cada tecla e, nas brancas, o recorte que as pretas vizinhas pedem."""
    todas = [GRAVE + i for i in range(n)]
    brancas = [m for m in todas if not preta(m)]
    w = VAO / len(brancas)
    meio = (len(brancas) - 1) / 2
    fora = {1: -0.08, 3: 0.08, 6: -0.08, 10: 0.08}
    lado = lambda m: fora.get(m % 12, 0)  # noqa: E731
    out = []
    for m in todas:
        if preta(m):
            out.append(dict(midi=m, preta=True, x=(brancas.index(m - 1) + 0.5 + lado(m) - meio) * w, w=w * 0.52))
        else:
            x = (brancas.index(m) - meio) * w
            meia = w * 0.52 / 2 + 0.028
            esq = -w / 2 + ((meia + lado(m - 1) * w) if m - 1 >= GRAVE and preta(m - 1) else 0)
            dir_ = w / 2 - ((meia - lado(m + 1) * w) if m + 1 < GRAVE + n and preta(m + 1) else 0)
            out.append(dict(midi=m, preta=False, x=x, w=w, esq=round(esq, 5), dir=round(dir_, 5)))
    return out


def tecla_branca(t, fina):
    """Origem no eixo de trás: x do meio da tecla, y = -EIXO, z do topo do corpo."""
    w, folga = t['w'], 0.014
    comp = FRENTE - EIXO
    z1 = ALTO - TOPO
    corte_y = -(FRENTE_PRETA - EIXO + 0.05)

    def f(p):
        x, y, z = p
        larga = ret2(x, y + comp / 2, w / 2 - folga, comp / 2, 0.025)
        # Atrás, a tecla estreita para as pretas passarem.
        e, d = t['esq'] + folga if t['esq'] > -w / 2 + 1e-4 else -9, t['dir'] - folga if t['dir'] < w / 2 - 1e-4 else 9
        fenda = np.minimum(np.maximum(e - x, x - d), y - corte_y)
        planta = corte(larga, fenda, 0.02) if (e > -9 or d < 9) else larga
        r = 0.035
        topo = z - z1
        d3 = corte(planta, topo, r)
        # A frente cai com uma curva maior, que é onde o dedo encosta.
        d3 = corte(d3, -(y + comp) , 0.05)
        return corte(d3, -0.34 - z, 0.01)
    return malhar('branca', f, (-w / 2, -comp, -0.34), (w / 2, 0, z1), 0.011 if fina else 0.02, None if fina else 1300)


def tecla_preta(w, fina):
    comp = FRENTE_PRETA - EIXO
    z1 = ALTO_PRETA - TOPO

    def f(p):
        x, y, z = p
        # Tronco de pirâmide: mais estreita em cima, com a frente inclinada.
        h = np.clip((z1 - z) / (z1 + 0.3), 0, 1)
        lados = (np.abs(x) - (w / 2 - 0.045 * (1 - h) - 0.004)) * 0.99
        frente = (-(y + comp) + 0.085 * (1 - h)) * 0.98
        planta = corte(corte(lados, frente, 0.055), y, 0.02)
        return corte(corte(planta, z - z1 + 0.018 * (x / (w / 2)) ** 2, 0.045), -0.3 - z)
    return malhar('preta', f, (-w / 2, -comp, -0.3), (w / 2, 0, z1), 0.011 if fina else 0.018, None if fina else 1600)


def casca(p):
    """Volume de fora: planta de cantos largos, laterais com leve saída e ombro macio."""
    x, y, z = p
    saida = 0.05 * (z - TOPO) / 1.2
    planta = ret2(x, y, LARG / 2, PROF / 2, 0.62) - np.where(z < -0.3, 0.9, 0) * 0 - saida
    d = corte(planta, z - TOPO, 0.2)
    return corte(d, FUNDO - z, 0.24)


def grade(p, n=30, x0=-4.35, passo=0.3):
    """Tampa do som: peça encaixada, com fendas iguais e fundo escuro."""
    x, y, z = p
    d = extrude(ret2(x, y - 1.22, 4.715, 0.33, 0.2), z - TOPO + 0.12, 0.112, 0.022)
    i = np.clip(np.round((x - x0) / passo), 0, n - 1)
    f = ret2(x - x0 - i * passo, y - 1.22, 0.052, 0.225, 0.05)
    return menos(d, f, 0.022)


def corpo(p):
    x, y, z = p
    d = casca(p)
    # Berço das teclas: aberto na frente, para as brancas mostrarem a testa.
    y0, y1 = -(FRENTE + 0.035), -EIXO + 0.03
    berco = np.maximum(ret2(x, y - (y0 + y1) / 2, VAO / 2 + 0.035, (y1 - y0) / 2, 0.05), 0.02 - z)
    d = menos(d, berco, 0.03)
    # A borda da frente desce, deixando ver as testas das teclas.
    aba = np.maximum(np.maximum(np.abs(x) - (VAO / 2 + 0.035), y + FRENTE - 0.1), 0.16 - z)
    d = menos(d, aba, 0.045)
    # Berço da grade do som.
    painel = np.maximum(ret2(x, y - 1.22, 4.74, 0.355, 0.22), TOPO - 0.27 - z)
    d = menos(d, painel, 0.025)
    # Linha de emenda entre as duas metades, em toda a volta.
    fora = casca(p)
    emenda = np.maximum(np.abs(z + 0.27) - 0.014, -(fora + 0.045))
    d = menos(d, emenda, 0.01)
    # Encaixe do bocal na ponta esquerda e do botão da água na direita.
    q = np.hypot(y - Y_BOCAL + 0.0, z - Z_BOCAL)
    bossa = corte(q - 0.42, np.abs(x + LARG / 2 - 0.02) - 0.1, 0.05)
    d = uniao(d, bossa, 0.05)
    d = menos(d, np.maximum(q - 0.265, x + LARG / 2 - 0.55), 0.03)
    b = np.hypot(y - Y_BOCAL, z - Z_BOCAL)
    d = menos(d, np.maximum(b - 0.225, LARG / 2 - 0.09 - x), 0.025)
    # Janelinhas por onde passa a alça, embaixo e atrás.
    for s in (-1, 1):
        d = menos(d, caixa(p, (s * 3.6, PROF / 2 - 0.5, FUNDO), (0.1, 0.36, 0.14), 0.04), 0.03)
    return d


def bocal(p):
    """Bocal curto: encaixe com anéis, pescoço que sobe e ponta achatada para os lábios."""
    x, y, z = p
    x0 = -LARG / 2
    t = np.clip((x0 - x) / 2.25, 0, 1)
    s = t * t * (3 - 2 * t)
    cy, cz = Y_BOCAL - 0.0 * s, Z_BOCAL + 0.62 * s
    # Seção passa de redonda a oval.
    ry = 0.25 + 0.03 * np.clip((x0 - x - 0.5) / 1.2, 0, 1) + 0.0 * t
    rz = 0.25 - 0.085 * np.clip((x0 - x - 0.7) / 1.4, 0, 1)
    k = np.sqrt(((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2)
    d = (k - 1) * np.minimum(ry, rz) * 0.86
    d = corte(d, x - (x0 + 0.35), 0.03)
    d = corte(d, (x0 - 2.3) - x, 0.05)
    # Batente dos dentes e furo do sopro.
    kk = np.sqrt(((y - cy) / (ry + 0.045)) ** 2 + ((z - cz) / (rz + 0.045)) ** 2)
    colar = corte((kk - 1) * 0.17, np.abs(x - x0 + 1.72) - 0.05, 0.03)
    d = uniao(d, colar, 0.05)
    furo = np.sqrt(((y - cy) / 0.17) ** 2 + ((z - cz) / 0.085) ** 2)
    return menos(d, np.maximum((furo - 1) * 0.085, x - (x0 - 1.4)), 0.025)


def pega(p):
    """Anel de encaixe do bocal, com sulcos para os dedos. Torneado em volta do próprio eixo."""
    q, x = np.hypot(p[1], p[2]), p[0]
    d = corte(q - 0.345, np.abs(x) - 0.125, 0.035)
    for c in (-0.065, 0, 0.065):
        d = menos(d, np.hypot(q - 0.36, x - c) - 0.026, 0.012)
    return menos(d, q - 0.2)


def botao(p):
    """Botão da saída de água, na ponta direita."""
    x, y, z = p
    q = np.hypot(y - Y_BOCAL, z - Z_BOCAL)
    d = corte(q - 0.2, np.abs(x - LARG / 2 + 0.02) - 0.13, 0.035)
    return menos(d, np.sqrt((x - LARG / 2 - 0.62) ** 2 + q * q) - 0.52, 0.02)


def alca(p):
    """Alça da mão: fita de borracha arqueada sob o corpo."""
    x, y, z = p
    t = np.clip(np.abs(x) / 3.6, 0, 1)
    arco = FUNDO + 0.1 - 0.34 * (1 - t ** 4)
    d = np.maximum(corte(np.abs(z - arco) * 0.93 - 0.045, np.abs(y - (PROF / 2 - 0.5)) - 0.31, 0.03), np.abs(x) - 3.63)
    return menos(d, np.maximum(np.abs(np.abs(y - (PROF / 2 - 0.5)) - 0.23) - 0.012, -(z - arco + 0.04)), 0.008)


def montar(n, fina):
    h = 0.016 if fina else 0.026
    t = lambda k: None if fina else k  # noqa: E731
    grao = grao_plastico()
    verm = material('casco', '#9a1220', aspero=0.42, verniz=0.4, verniz_aspero=0.2, grao=grao, forca=0.16, escala=1.5)
    marfim = material('tecla-branca', '#faf7f0', aspero=0.26, verniz=0.5, verniz_aspero=0.08)
    ebano = material('tecla-preta', '#0f1011', aspero=0.38, verniz=0.25, verniz_aspero=0.2)
    preto = material('bocal', '#121314', aspero=0.42, verniz=0.15, verniz_aspero=0.3)
    borracha = material('alca', '#17181a', aspero=0.7)
    aco = material('botao', '#d4d6d8', metal=1, aspero=0.2)
    vazio = material('vazio', '#070606', aspero=0.95, dupla=True)
    c = malhar('corpo-malha', corpo, (-LARG / 2 - 0.1, -PROF / 2 - 0.02, FUNDO), (LARG / 2 + 0.02, PROF / 2 + 0.02, TOPO), h, t(36000 if n == 32 else 32000), passo=1.3)
    c.data.materials.append(verm); uv_caixa(c)
    g = malhar('grade-malha', grade, (-4.72, 0.88, TOPO - 0.24), (4.72, 1.56, TOPO), 0.010 if fina else 0.0145, t(17000 if n == 32 else 15500))
    g.data.materials.append(verm); uv_caixa(g)
    vg = placa('fundo-grade-malha', 9.3, 0.62, 0.02, 0.1, 0.002, (0, 1.22, TOPO - 0.255), seg=2, seg_ch=1)
    vg.data.materials.append(vazio)
    # Fundo escuro do berço: entre as teclas só se vê sombra.
    v = placa('vazio-malha', VAO + 0.05, FRENTE - EIXO - 0.12, 0.02, 0.01, 0.002, (0, -(FRENTE + EIXO) / 2 + 0.03, 0.035), seg=1, seg_ch=1)
    v.data.materials.append(vazio)
    b = malhar('bocal-malha', bocal, (-LARG / 2 - 2.32, 0.6, -0.65), (-LARG / 2 + 0.37, 1.7, 0.85), h * 0.7, t(8000), passo=1.4)
    b.data.materials.append(preto)
    pg = tornear('pega-malha', pega, 0, 0.275, *((300, 240) if fina else (52, 56)))
    pg.location = (-LARG / 2 - 0.23, Y_BOCAL, Z_BOCAL)
    pg.data.materials.append(preto)
    a = malhar('alca-malha', alca, (-3.7, 0.7, FUNDO - 0.32), (3.7, 1.6, FUNDO + 0.2), h, t(3000), passo=1.2)
    a.data.materials.append(borracha)
    bt = malhar('botao-malha', botao, (LARG / 2 - 0.16, 0.85, -0.5), (LARG / 2 + 0.13, 1.4, 0.1), h * 0.5, t(1600))
    bt.data.materials.append(aco)
    partes = {'corpo': [c, g, v, vg], 'bocal': [b, pg], 'alca': [a], 'botao': [bt]}
    formas = {}
    for k in teclas(n):
        chave = 'preta' if k['preta'] else ('branca', k['esq'], k['dir'])
        if chave not in formas:
            o = tecla_preta(k['w'], fina) if k['preta'] else tecla_branca(k, fina)
            o.data.materials.append(ebano if k['preta'] else marfim)
            formas[chave] = o
        else:
            o = formas[chave].copy()
            bpy.context.scene.collection.objects.link(o)
        o.name = f"tecla-{k['midi']}-malha"
        o.location = (k['x'], -EIXO, TOPO)
        partes[f"tecla-{k['midi']}"] = [o]
    return partes, list(formas.values())


def serigrafia(alvo):
    """Nome estampado na tampa, só nas fotos."""
    im = bpy.data.images.load(os.path.join(TMP, 'gravura-escaleta.png')); im.colorspace_settings.name = 'Non-Color'
    m = alvo.data.materials[0]
    t, p = m.node_tree, principled(m)
    tc, mp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping')
    mp.vector_type = 'TEXTURE'
    lw, lh = 1.7, 0.425
    mp.inputs['Location'].default_value = (5.72 - lw / 2, 1.22 - lh / 2, 0); mp.inputs['Scale'].default_value = (lw, lh, 1)
    n = t.nodes.new('ShaderNodeTexImage'); n.image = im; n.extension = 'CLIP'
    t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs[0])
    geo, sep, mt = t.nodes.new('ShaderNodeNewGeometry'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeMath')
    mt.operation = 'MULTIPLY'
    gt = t.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.9
    t.links.new(geo.outputs['Normal'], sep.inputs[0]); t.links.new(sep.outputs['Z'], gt.inputs[0])
    t.links.new(gt.outputs[0], mt.inputs[0]); t.links.new(n.outputs[0], mt.inputs[1])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    mx.inputs[6].default_value = p.inputs['Base Color'].default_value; mx.inputs[7].default_value = linear('#f4ead8')
    t.links.new(mt.outputs[0], mx.inputs[0]); t.links.new(mx.outputs[2], p.inputs['Base Color'])


def estudio(campo, f=1.0):
    mundo_hdri('studio_small_09.hdr', 0.45 * f, 200, 0.3)
    luz('faixa', (0, 10, 13), (0, 0, 0), 32, 5, 4.2 * f, '#ffffff', 0.5)
    luz('teto', (-3, -3, 16), (-3, 0, 0), 26, 7, 4.6 * f, '#fff9f0', 0.7)
    luz('frente', (-7, -15, 1.5), (-3, 0, 0), 15, 4, 2.6 * f, '#fff6ea', 0.8)
    luz('quina', (0, -13, 10), (0, 0, 0), 32, 1.2, 9 * f, '#ffffff', 0.4)
    luz('esquerda', (-16, -2, 5), (0, 0, 0), 5, 8, 4 * f, '#ffffff', 0.6)
    luz('direita', (16, -4, 5), (0, 0, 0), 5, 8, 3.5 * f, '#ffffff', 0.6)


def estudio_cena(campo):
    mundo_hdri('studio_small_09.hdr', 0.5, 120, 0.3)
    luz('fundo', (-20, 3, 8), (0, 0, 0), 14, 6, 3.4, '#ffffff', 0.8)
    luz('teto', (-3, 2, 15), (-3, 1, 0), 22, 8, 5.2, '#fff9f0', 0.7)
    luz('lado', (3, -15, 5), (2, 0, 0), 22, 4, 4.5, '#ffffff', 0.6)
    luz('sombra', (3, -8, 9), (3, 0, 0), 5, 4, 14, '#fff6e6', 0.5)
    luz('perto', (15, 6, 6), (6, 0, 0), 7, 7, 3, '#ffffff', 0.7)


def main():
    modo, n = opcao('modo', 'foto'), int(opcao('teclas', '32'))
    limpar()
    fina = modo != 'glb'
    partes, formas = montar(n, fina)
    if modo == 'glb':
        fixas = [o for k in ('corpo', 'bocal', 'alca', 'botao') for o in partes[k]]
        assar_oclusao(fixas + formas, 1024, 0.6, 'escaleta-oclusao' + ('' if n == 32 else f'-{n}'))
        for nome, obs in partes.items():
            pivo = tuple(obs[0].location) if nome.startswith('tecla') else (0, 0, 0)
            if nome.startswith('tecla'):
                obs[0].location = (0, 0, 0)
            no(nome, obs, pivo)
        exportar('escaleta' if n == 32 else f'escaleta-{n}')
        return
    am, esc = int(opcao('amostras', '64')), float(opcao('escala', '1'))
    if os.path.exists(os.path.join(TMP, 'gravura-escaleta.png')):
        serigrafia(partes['corpo'][0])
        partes['corpo'][1].data.materials[0] = partes['corpo'][0].data.materials[0]
    if modo == 'cena':
        # Ao longo do teclado: a ponta direita encosta na câmera e as teclas somem no desfoque; a direita fica livre.
        chao(FUNDO - 0.01, '#8fc0ea')
        estudio_cena('#a5d6ff')
        cam = [float(v) for v in opcao('cam', '10.6,-3.4,5.4,3.6,1.5,0.1').split(',')]
        camera(cam[:3], cam[3:], float(opcao('lente', '48')), foco=(4.6, -0.6, 0.6), abertura=float(opcao('f', '0.1')), giro=float(opcao('giro', '0')))
        fotografar(opcao('nome', 'cena-escaleta'), int(1600 * esc), int(1000 * esc), am)
        return
    vista = opcao('vista', 'heroi')
    estudio('#a5d6ff')
    if vista == 'heroi':
        camera((8, -22, 19), (-0.8, 0, -0.1), 66, giro=5)
        fotografar(opcao('nome', 'escaleta'), int(2000 * esc), int(1200 * esc), am)
    elif vista == 'perto':
        camera((-10.5, -8, 7.5), (-6.2, 0.2, 0.1), 66)
        fotografar(opcao('nome', 'escaleta-perto'), int(1400 * esc), int(900 * esc), am)
    elif vista == 'direita':
        camera((10, -8, 7.5), (5.2, 0, 0.1), 70)
        fotografar(opcao('nome', 'escaleta-direita'), int(1400 * esc), int(900 * esc), am)
    elif vista == 'baixo':
        camera((6, 14, -14), (0, 0, 0), 60)
        fotografar(opcao('nome', 'escaleta-baixo'), int(1400 * esc), int(900 * esc), am)


if __name__ == '__main__':
    main()
