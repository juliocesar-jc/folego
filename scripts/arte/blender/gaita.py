"""Gaita diatônica de 10 furos. 1 unidade = 1 cm (10,2 x 2,7 x 2,0 cm).

blender -b --factory-startup -P gaita.py -- modo=glb|foto|cena|teste
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F403

# As mesmas medidas de src/three/harp.ts.
LARG, PROF, PENTE, CHAPA, TAMPA, PASSO, FURO, FURO_ALT = 10.2, 2.7, 0.66, 0.1, 0.62, 0.76, 0.52, 0.5
LARG_TAMPA = 9.84
Y0, Y1 = -PROF / 2 + 0.17, PROF / 2 - 0.12
LAMINA = 0.05
furo_x = lambda n: (n - 5.5) * PASSO  # noqa: E731


def corpo(fina):
    def f(p):
        x, y, z = p
        planta = ret2(x, y, LARG / 2, PROF / 2, 0.34)
        d = extrude(planta, z, PENTE / 2, 0.1)
        i = np.clip(np.round(x / PASSO + 4.5), 0, 9)
        cx = x - (i - 4.5) * PASSO
        # Boca do furo com lábio arredondado; atrás dela a câmara abre até as placas.
        boca = corte(ret2(cx, z, FURO / 2, FURO_ALT / 2, 0.07), np.abs(y + 0.45) - 1.3, 0.03)
        d = menos(d, boca, 0.05)
        camara = corte(np.abs(cx) - FURO / 2, np.abs(y + 0.1) - 0.95, 0.03)
        d = menos(d, camara, 0.012)
        return d
    m = (LARG / 2, PROF / 2, PENTE / 2)
    return malhar('corpo-malha', f, [-v for v in m], m, 0.0125 if fina else 0.016, None if fina else 17000)


def altura(x, t):
    """Chapa estampada: aba, parede da frente, rampa dos números, crista e ombros nas pontas."""
    soft = lambda k, *v: -np.log(sum(np.exp(-a / k) for a in v)) * k  # noqa: E731
    sobe = lambda a, k: np.log1p(np.exp(np.clip(a / k, -60, 60))) * k  # noqa: E731
    s = LARG_TAMPA / 2 - np.abs(x)
    frente = soft(0.045, 3.1 * sobe(t - 0.09, 0.014), 0.3 + 0.4 * (t - 0.12), TAMPA - 0.055 * ((t - 1.45) / 1.0) ** 2 + 0.0 * t)
    ponta = 1.3 * sobe(s - 0.74, 0.075)
    # Média de potência: arredonda o encontro das paredes sem levantar a aba.
    a, b = np.maximum(frente, 1e-4), np.maximum(ponta, 1e-4)
    h = (a ** -3.5 + b ** -3.5) ** (-1 / 3.5) - 0.012 * (2 * x / LARG_TAMPA) ** 2
    return np.maximum(h, 0)


def tampa(nome, fina):
    k = 3 if fina else 1
    # Mais colunas nos ombros, onde a curva é forte; poucas no meio, que é reto.
    s = np.concatenate([np.linspace(0, 0.5, 4 * k, endpoint=False), np.linspace(0.5, 1.75, 24 * k, endpoint=False), np.linspace(1.75, LARG_TAMPA / 2, 8 * k)])
    xs = np.concatenate([-LARG_TAMPA / 2 + s, (LARG_TAMPA / 2 - s)[::-1][1:]])
    tf = np.concatenate([np.linspace(0, 0.06, 5, endpoint=False), np.linspace(0.06, 0.34, 13 * k, endpoint=False), np.linspace(0.34, 0.62, 4 * k, endpoint=False), np.linspace(0.62, 1.1, 10 * k, endpoint=False), np.linspace(1.1, Y1 - Y0 - 0.12, 7 * k)])
    linhas = []
    fim, xs0 = Y1 - Y0 + 0.02, xs

    def canto(t):
        # Cantos redondos em planta: só a aba aperta, o ombro fica reto.
        falta = max(0.3 - min(t, fim - t), 0)
        dentro = 0.3 - math.sqrt(max(0.09 - falta ** 2, 0))
        q = LARG_TAMPA / 2 - np.abs(xs0)
        return np.sign(xs0) * (LARG_TAMPA / 2 - np.where(q < 0.5, dentro + q * (0.5 - dentro) / 0.5, q))
    for t in tf:
        x = canto(t)
        linhas.append(np.stack([x, np.full_like(xs, Y0 + t), altura(x, t)], 1))
    xs = canto(tf[-1])
    # A borda de trás dobra para baixo e deixa a fresta por onde o som sai.
    hb = altura(xs, tf[-1])
    # Na aba das pontas a chapa fica reta: a dobra só fecha onde há altura para ela.
    w = np.clip(hb / 0.3, 0, 1)
    for i in np.linspace(0, 1, 7 * k)[1:]:
        a = i * np.radians(97 * w)
        xs = canto(tf[-1] + 0.12 * math.sin(i * math.pi / 2))
        linhas.append(np.stack([xs, Y0 + tf[-1] + 0.12 * ((1 - w) * i + w * np.sin(a)), hb - 0.12 * (1 - np.cos(a))], 1))
    linhas.append(linhas[-1] + np.stack([canto(fim) - xs, 0.02 * (1 - w) - 0.004 * w, -0.065 * w ** 2], 1))
    v = np.concatenate(linhas)
    v[:, 2] = np.maximum(v[:, 2], 0) + LAMINA
    nx, ny = len(xs0), len(linhas)
    f = [(r_ * nx + c, r_ * nx + c + 1, (r_ + 1) * nx + c + 1, (r_ + 1) * nx + c) for r_ in range(ny - 1) for c in range(nx - 1)]
    ob = objeto(nome, v.tolist(), f)
    sd = ob.modifiers.new('chapa', 'SOLIDIFY')
    sd.thickness, sd.offset, sd.use_even_offset, sd.thickness_clamp = LAMINA, -1, False, 0
    b = ob.modifiers.new('borda', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit, b.harden_normals = 0.014, 3 if fina else 2, 'ANGLE', math.radians(50), False
    aplicar(ob)
    ob.data.shade_smooth()
    uv_plana(ob, LARG, Y0, Y1)
    return ob


def parafuso(nome, r, alto, fina):
    """Cabeça panela com fenda em cruz."""
    def f(p):
        x, y, z = p
        rho = np.hypot(x, y)
        R = (r * r + (alto * 0.9) ** 2) / (2 * alto * 0.9)
        d = corte(np.sqrt(rho ** 2 + (z - (alto - R)) ** 2) - R, rho - r, 0.02)
        d = corte(d, -z - 0.02)
        fundo = z - (alto - 0.075 + rho * 0.28)
        cruz = np.minimum(corte(np.abs(x) - 0.019, np.abs(y) - r * 0.6), corte(np.abs(y) - 0.019, np.abs(x) - r * 0.6))
        return menos(d, corte(cruz, -fundo), 0.006)
    return malhar(nome, f, (-r, -r, -0.02), (r, r, alto), 0.004 if fina else 0.006, None if fina else 900)


def placas(fina):
    obs = []
    for s in (1, -1):
        z = s * (PENTE / 2 + CHAPA / 2)
        obs.append(placa('chapa', LARG - 0.16, PROF - 0.16, CHAPA, 0.28, 0.014, (0, 0, z), seg_ch=2))
        for n in range(1, 11):
            comp = 1.62 - 0.075 * n
            # Palhetas: finas, presas atrás por um rebite.
            zi = s * (PENTE / 2 - 0.012)
            obs.append(placa('palheta', 0.2, comp, 0.018, 0.02, 0.003, (furo_x(n), 0.72 - comp / 2, zi), seg=1, seg_ch=1))
            zo = s * (PENTE / 2 + CHAPA + 0.014)
            obs.append(placa('rebite', 0.24, 0.3, 0.03, 0.04, 0.006, (furo_x(n), 0.86, zo), seg=2, seg_ch=1))
    return juntar('placas-malha', obs)


def montar(fina=False):
    grao = grao_plastico()
    m_corpo = material('pente', '#101312', aspero=0.42, grao=grao, forca=0.2)
    m_latao = material('latao', '#d9a441', metal=1, aspero=0.27)
    m_cromo = material('cromo', '#eceef0', metal=1, aspero=0.07 if fina else 0.14)
    m_aco = material('aco', '#c9ccce', metal=1, aspero=0.22)
    c = corpo(fina); c.data.materials.append(m_corpo); uv_caixa(c)
    p = placas(fina); p.data.materials.append(m_latao)
    cima = tampa('tampa-cima-malha', fina); cima.data.materials.append(m_cromo)
    cima.location.z = PENTE / 2 + CHAPA
    baixo = cima.copy(); baixo.data = cima.data.copy(); baixo.name = baixo.data.name = 'tampa-baixo-malha'
    bpy.context.scene.collection.objects.link(baixo)
    baixo.rotation_euler = (0, math.pi, 0); baixo.location.z = -PENTE / 2 - CHAPA
    ps = []  # os parafusos não entram no reflexo da tampa: lá pareceriam um amassado
    base = parafuso('parafuso', 0.165, 0.085, fina); base.data.materials.append(m_aco)
    for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
        o = base.copy(); o.data = base.data if fina else base.data.copy(); o.name = f'parafuso-{i + 1}'
        bpy.context.scene.collection.objects.link(o)
        o.location = (sx * (LARG_TAMPA / 2 - 0.34), 0.05, sz * (PENTE / 2 + CHAPA + LAMINA))
        o.rotation_euler = (0 if sz > 0 else math.pi, 0, 0.5 + i * 1.1)
        o.visible_glossy = False
        ps.append(o)
    bpy.data.objects.remove(base)
    for o in [baixo] + ps:
        o.select_set(False)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in [cima, baixo] + ps:
        if not fina:
            o.select_set(True)
    if not fina:
        bpy.context.view_layer.objects.active = cima
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        ps = [juntar('parafusos-malha', ps)]
    return {'corpo': [c], 'placas': [p], 'tampa-cima': [cima], 'tampa-baixo': [baixo], 'parafusos': ps}


def gravar(cima):
    """Gravação preenchida de preto na foto. No app a mesma arte entra em tempo real."""
    im = bpy.data.images.load(os.path.join(TMP, 'gravura-gaita.png'))
    im.colorspace_settings.name = 'Non-Color'
    m = cima.data.materials[0].copy(); m.name = 'cromo-gravado'
    cima.data.materials[0] = m
    t, p = m.node_tree, principled(m)
    uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'uv0'
    n = t.nodes.new('ShaderNodeTexImage'); n.image = im; n.extension = 'EXTEND'; n.interpolation = 'Cubic'
    t.links.new(uv.outputs[0], n.inputs[0])
    for nome, a, b in (('Metallic', 1, 0), ('Specular IOR Level', 0.5, 0.05), ('Roughness', p.inputs['Roughness'].default_value, 0.5)):
        r = t.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = a; r.inputs['To Max'].default_value = b
        t.links.new(n.outputs[0], r.inputs['Value']); t.links.new(r.outputs[0], p.inputs[nome])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    mx.inputs[6].default_value = p.inputs['Base Color'].default_value; mx.inputs[7].default_value = linear('#0b0d0c')
    t.links.new(n.outputs[0], mx.inputs[0]); t.links.new(mx.outputs[2], p.inputs['Base Color'])
    b = t.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = 0.02; b.inputs['Strength'].default_value = 0.6; b.invert = True
    t.links.new(n.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])


def estudio(campo, forca=1.0):
    """Cromo é espelho: tenda clara, faixas desenhadas e bandeiras escuras para dar contorno."""
    f = forca
    mundo_hdri(opcao('ceu', 'studio_small_09.hdr'), float(opcao('hf', '0.8')) * f, float(opcao('hg', '240')), 0.5)
    luz('fundo', (-3, 18, 11), (0, 0, 0), 32, 13, 2.2 * f, '#ffffff', 0.9)
    luz('teto', (-7, 1, 16), (-7, 0, 0), 46, 10, 2.3 * f, '#fffaf2', 0.4)
    luz('frente', (-4, -15, 6.5), (0, 0, 0.3), 18, 3.0, 5.0 * f, '#ffffff', 0.4)
    luz('esquerda', (-15, -4, 5), (0, 0, 0), 4, 9, 5 * f, '#fff4e4', 0.5)
    luz('direita', (15, -3, 4), (0, 0, 0), 4, 8, 4 * f, '#f0f6ff', 0.5)
    # Bandeiras: o traço escuro que separa a rampa da crista e desenha os ombros.
    luz('bandeira', (0, 13, 15), (0, 0, 0), 44, 2.2, 0.05, '#20262a', 0.5, difusa=False)
    luz('bandeira-frente', (0, -17, 1.2), (0, 0, 0.3), 26, 3.5, 0.06, '#20262a', 0.5, difusa=False)
    luz('pente', (-6, -13, -7.5), (-3, -1, 0), 36, 2.6, 3.4 * f, '#ffffff', 0.6)
    luz('baixo', (-6, -7, -13), (-3, 0, 0), 36, 5, 1.1 * f, '#fff6df', 0.9)


def estudio_cena(campo):
    """Câmera baixa: as mesmas faixas, deslocadas para onde a rampa e a crista espelham neste ângulo."""
    mundo_hdri('studio_small_09.hdr', 0.55, 200, 0.3)
    luz('rampa', (9, 9.5, 15), (9, 0, 0), 44, 8, 2.4, '#fffaf2', 0.7)
    luz('crista', (8, 20, 5.5), (0, 0, 0), 36, 4.5, 2.2, '#ffffff', 0.9)
    luz('parede', (7, -17, 6.2), (0, 0, 0.3), 30, 2.4, 3.6, '#ffffff', 0.5)
    luz('ponta', (-16, 2, 8), (0, 0, 0), 9, 7, 2.6, '#ffffff', 0.8)
    luz('sombra', (3, 6, 13), (0, 0, 0), 7, 7, 5, '#fff4dd', 0.6)


def main():
    modo = opcao('modo', 'teste')
    limpar()
    fina = modo in ('foto', 'cena') or opcao('fina') == '1'
    partes = montar(fina)
    if modo == 'glb':
        # O latão, o cromo e o aço também recebem oclusão: ela some nos metais claros se ficar só na luz.
        assar_oclusao([o for v in partes.values() for o in v], 1024, 0.7, 'gaita-oclusao')
        for nome, obs in partes.items():
            no(nome, obs)
        exportar('gaita')
        return
    if modo != 'teste' or os.path.exists(os.path.join(TMP, 'gravura-gaita.png')):
        gravar(partes['tampa-cima'][0])
    am = int(opcao('amostras', '64'))
    esc = float(opcao('escala', '1'))
    estudio_cena('#ffc629') if modo == 'cena' else estudio('#ffc629')
    if modo == 'cena':
        # Close de baixo: a gaita entra pela direita e some no desfoque; a esquerda fica livre para o texto.
        chao(-PENTE / 2 - CHAPA - TAMPA - LAMINA + 0.02, '#cf9a1c')
        camera((-9.2, -11.5, 4.6), (-3.35, 0.4, 0.5), 68, foco=(-2.7, -1.0, 0.4), abertura=float(opcao('f', '0.11')))
        fotografar(opcao('nome', 'cena-gaita'), int(1600 * esc), int(1000 * esc), am)
        return
    vista = opcao('vista', 'heroi')
    if vista == 'heroi':
        camera((9.0, -20, 13.0), (0.05, 0, -0.05), 82, giro=2)
        fotografar(opcao('nome', 'gaita'), int(2000 * esc), int(1100 * esc), am)
    elif vista == 'frente':
        camera((-2.2, -9, 3.0), (-2.6, -0.8, 0.1), 85)
        fotografar(opcao('nome', 'gaita-frente'), int(1400 * esc), int(900 * esc), am)
    elif vista == 'canto':
        camera((-1, -16, 9), (-4.2, -0.4, 0.5), 200)
        fotografar(opcao('nome', 'gaita-canto'), int(1400 * esc), int(900 * esc), am)
    elif vista == 'aba':
        camera((7, 9, 5), (4.2, 1.2, 0.5), 170)
        fotografar(opcao('nome', 'gaita-aba'), int(1400 * esc), int(900 * esc), am)
    elif vista == 'tras':
        camera((9, 20, 9), (0, 0, 0), 88)
        fotografar(opcao('nome', 'gaita-tras'), int(1400 * esc), int(900 * esc), am)


if __name__ == '__main__':
    main()
