"""Oficina dos objetos: formas com chanfro, materiais procedurais, estúdio e enquadramento.

Todos os objetos usam a mesma luz, a mesma lente e o mesmo três quartos. O tamanho muda, a distância acompanha:
assim um lápis e um gramofone parecem da mesma coleção. Frente em -Y, Z para cima, chão em z = 0.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import comum as c  # noqa: E402

TMP = c.TMP
opcao = c.opcao
R = math.radians

# Um tom abaixo do puro: no fundo escuro a cor cheia vira brinquedo.
TINTA, VERDE, AMARELO, AZUL, CEU = '#0b2720', '#0d6b52', '#e9ad3c', '#2c5f97', '#9cc3e6'
LARANJA, VERMELHO, NOITE, LILAS, MENTA, CREME = '#cf5426', '#a81f2b', '#26365f', '#5b4a8c', '#a9d3c0', '#f3ead6'


# ---------------------------------------------------------------- nós

class Nos:
    """Atalho para montar materiais: `n.no('TexNoise', Scale=4)` devolve a primeira saída."""
    def __init__(self, nome):
        self.m = bpy.data.materials.new(nome)
        if not self.m.node_tree:
            self.m.use_nodes = True
        self.t = self.m.node_tree
        self.p = c.principled(self.m)

    def no(self, tipo, saida=0, props=None, **entradas):
        n = self.t.nodes.new('ShaderNode' + tipo)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in entradas.items():
            alvo = n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k.replace('_', ' ')]
            self.por(alvo, v)
        return n.outputs[saida]

    def por(self, alvo, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, alvo)
        elif isinstance(v, str):
            alvo.default_value = c.linear(v)
        else:
            alvo.default_value = v

    def bsdf(self, **e):
        for k, v in e.items():
            self.por(self.p.inputs[k.replace('_', ' ')], v)
        return self

    def coord(self, escala=(1, 1, 1), giro=(0, 0, 0), pos=(0, 0, 0), saida='Object'):
        tc = self.t.nodes.new('ShaderNodeTexCoord')
        return self.no('Mapping', Vector=tc.outputs[saida], Scale=escala, Rotation=giro, Location=pos)

    def conta(self, op, a, b=0.0, d=0.0):
        return self.no('Math', props={'operation': op}, i0=a, i1=b, i2=d)

    def faixa(self, v, a, b, x, y):
        return self.no('MapRange', Value=v, From_Min=a, From_Max=b, To_Min=x, To_Max=y)

    def rampa(self, fac, *paradas):
        n = self.t.nodes.new('ShaderNodeValToRGB')
        e = n.color_ramp.elements
        while len(e) < len(paradas):
            e.new(0.5)
        for i, (pos, cor) in enumerate(paradas):
            e[i].position = pos; e[i].color = c.linear(cor)
        self.t.links.new(fac, n.inputs[0])
        return n.outputs[0]

    def mistura(self, fac, a, b, modo='MIX'):
        n = self.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = modo
        for i, v in ((0, fac), (6, a), (7, b)):
            self.por(n.inputs[i], v)
        return n.outputs[2]

    def relevo(self, altura, dist=0.01, forca=1.0, normal=None):
        e = {'Height': altura, 'Distance': dist, 'Strength': forca}
        if normal is not None:
            e['Normal'] = normal
        return self.no('Bump', **e)


# ---------------------------------------------------------------- materiais

_feitos = {}


def _um(chave, faz):
    """Cada material nasce uma vez por cena."""
    if chave not in _feitos:
        _feitos[chave] = faz()
    return _feitos[chave]


def metal(cor='#d9a441', aspero=0.2, riscos=0.0, nome='metal'):
    """Metal de verdade tem marca de dedo e pano: a aspereza varia, a cor quase não."""
    def faz():
        n = Nos(nome)
        mancha = n.no('TexNoise', Vector=n.coord(), Scale=1.7, Detail=5.0, Roughness=0.62)
        r = n.faixa(mancha, 0.3, 0.72, aspero * 0.72, aspero * 1.4)
        n.bsdf(Base_Color=cor, Metallic=1.0, Roughness=r)
        fino = n.no('TexNoise', Vector=n.coord(), Scale=5.0, Detail=2.0)
        if riscos:
            risco = n.no('TexNoise', Vector=n.coord((3, 3, 160)), Scale=2.0, Detail=3.0)
            n.bsdf(Normal=n.relevo(risco, 0.004, riscos))
        else:
            n.bsdf(Normal=n.relevo(fino, 0.004, 0.35))
        return n.m
    return _um(('metal', cor, aspero, riscos), faz)


def latao(aspero=0.15):
    return metal('#e8bc66', aspero, nome='latao')


def torneado(cor='#e8bc66', aspero=0.2):
    """Metal faceado no torno: o brilho abre em leque a partir do centro (eixo Z da peça)."""
    def faz():
        n = Nos('torneado')
        s = n.t.nodes.new('ShaderNodeSeparateXYZ'); n.t.links.new(n.coord(), s.inputs[0])
        r = n.conta('SQRT', n.conta('ADD', n.conta('MULTIPLY', s.outputs[0], s.outputs[0]), n.conta('MULTIPLY', s.outputs[1], s.outputs[1])))
        anel = n.no('TexNoise', props={'noise_dimensions': '1D'}, W=n.conta('MULTIPLY', r, 60.0), Detail=4.0)
        n.bsdf(Base_Color=cor, Metallic=1.0, Roughness=n.faixa(anel, 0.3, 0.7, aspero * 0.8, aspero * 1.2), Anisotropic=0.85, Tangent=n.no('Tangent', props={'direction_type': 'RADIAL', 'axis': 'Z'}), Normal=n.relevo(anel, 0.003, 0.3))
        return n.m
    return _um(('torneado', cor, aspero), faz)


def aco(aspero=0.16):
    return metal('#ced3d6', aspero, nome='aco')


def laca(cor, aspero=0.32, verniz=1.0, casca=0.12, verniz_aspero=0.045):
    """Tinta sob verniz grosso, com a leve casca de laranja da pistola."""
    def faz():
        n = Nos('laca')
        o = n.no('TexNoise', Vector=n.coord(), Scale=9.0, Detail=1.0)
        v = n.no('TexNoise', Vector=n.coord(), Scale=0.8, Detail=3.0)
        base = n.mistura(n.faixa(v, 0.35, 0.7, 0.0, 0.14), cor, '#000000')
        n.bsdf(Base_Color=base, Roughness=aspero, Coat_Weight=verniz, Coat_Roughness=verniz_aspero, Coat_IOR=1.55)
        n.bsdf(Coat_Normal=n.relevo(o, 0.006, casca))
        return n.m
    return _um(('laca', cor, aspero, verniz, casca, verniz_aspero), faz)


def fosco(cor, aspero=0.6, brilho=0.4, grao=60.0, forca=0.12):
    """Plástico, tinta fosca, borracha: superfície com grão fino."""
    def faz():
        n = Nos('fosco')
        g = n.no('TexNoise', Vector=n.coord(), Scale=grao, Detail=2.0)
        n.bsdf(Base_Color=cor, Roughness=aspero, Specular_IOR_Level=brilho, Normal=n.relevo(g, 0.01, forca))
        return n.m
    return _um(('fosco', cor, aspero, brilho, grao, forca), faz)


MADEIRAS = {
    'nogueira': ('#451f0e', '#803f1d', '#ad6a35'), 'mogno': ('#4a170c', '#8a3518', '#b0552b'),
    'bordo': ('#c08a4e', '#dcae72', '#ecca96'), 'carvalho': ('#8a5a2c', '#b98347', '#d2a266'), 'ebano': ('#0d0a09', '#1d1613', '#33261f'),
}


def madeira(tipo='nogueira', eixo='z', verniz=0.55, escala=1.0, semente=0.0):
    """Anéis de crescimento cortados pela tábua, poros finos e verniz acetinado. `eixo` é o do veio."""
    def faz():
        n = Nos('madeira-' + tipo)
        escuro, medio, claro = MADEIRAS[tipo]
        e = {'x': (0.09, 1, 1), 'y': (1, 0.09, 1), 'z': (1, 1, 0.09)}[eixo]
        co = n.coord(tuple(k * escala for k in e), pos=(semente, semente * 1.7, semente * 0.6))
        onda = n.no('TexNoise', Vector=co, Scale=1.5, Detail=2.0, Distortion=0.35)
        aneis = n.conta('PINGPONG', n.conta('MULTIPLY', onda, 15.0), 1.0)
        aneis = n.no('MapRange', props={'interpolation_type': 'SMOOTHSTEP'}, Value=aneis)
        fibra = n.no('TexNoise', Vector=n.coord(tuple(k * escala * (1 if k < 1 else 26) for k in e)), Scale=2.6, Detail=5.0, Roughness=0.7)
        cor = n.rampa(n.conta('ADD', n.conta('MULTIPLY', aneis, 0.45), n.conta('MULTIPLY', fibra, 0.6)), (0.18, escuro), (0.52, medio), (0.86, claro))
        poro = n.no('MapRange', props={'interpolation_type': 'SMOOTHSTEP'}, Value=fibra, From_Min=0.36, From_Max=0.5)
        cor = n.mistura(n.faixa(poro, 0, 1, 0.45, 0.0), cor, escuro)
        n.bsdf(Base_Color=cor, Roughness=n.faixa(poro, 0, 1, 0.62, 0.42), Coat_Weight=verniz, Coat_Roughness=0.16, Normal=n.relevo(poro, 0.006, 0.5))
        return n.m
    return _um(('madeira', tipo, eixo, verniz, escala, semente), faz)


def couro(cor, escala=26.0, aspero=0.5, forca=0.5):
    def faz():
        n = Nos('couro')
        co = n.coord()
        torto = n.no('TexNoise', saida=1, Vector=co, Scale=4.0, Detail=2.0)
        co2 = n.mistura(0.07, co, torto)
        v = n.no('TexVoronoi', props={'feature': 'DISTANCE_TO_EDGE'}, Vector=co2, Scale=escala)
        poro = n.no('MapRange', props={'interpolation_type': 'SMOOTHSTEP'}, Value=v, From_Max=0.16)
        fino = n.no('TexNoise', Vector=co, Scale=escala * 5, Detail=3.0)
        mancha = n.no('TexNoise', Vector=co, Scale=1.3, Detail=4.0)
        base = n.mistura(n.faixa(mancha, 0.35, 0.7, 0.0, 0.34), cor, '#000000')
        base = n.mistura(n.faixa(poro, 0, 1, 0.35, 0.0), base, '#000000')
        h = n.conta('ADD', poro, n.conta('MULTIPLY', fino, 0.3))
        n.bsdf(Base_Color=base, Roughness=n.faixa(mancha, 0.3, 0.7, aspero * 0.8, aspero * 1.25), Specular_IOR_Level=0.5, Normal=n.relevo(h, 0.022, forca))
        return n.m
    return _um(('couro', cor, escala, aspero, forca), faz)


def papel(cor=CREME, arte=None, uv='uv0', aspero=0.72, verniz=0.0):
    """Papel com fibra; `arte` é um PNG do papelaria.mjs, impresso por cima."""
    def faz():
        n = Nos('papel')
        f = n.no('TexNoise', Vector=n.coord(), Scale=42.0, Detail=4.0, Roughness=0.7)
        base = cor
        if arte:
            im = bpy.data.images.load(os.path.join(TMP, arte + '.png'), check_existing=True)
            base = n.no('TexImage', props={'image': im, 'extension': 'EXTEND', 'interpolation': 'Cubic'}, Vector=n.no('UVMap', props={'uv_map': uv}))
        base = n.mistura(n.faixa(f, 0.3, 0.7, 0.0, 0.05), base, '#6b5a3c')
        n.bsdf(Base_Color=base, Roughness=aspero, Specular_IOR_Level=0.08, Coat_Weight=verniz, Coat_Roughness=0.2, Normal=n.relevo(f, 0.006, 0.35))
        return n.m
    return _um(('papel', cor, arte, uv, aspero, verniz), faz)


def tecido(cor, escala=26.0, forca=0.6, pelo=0.0):
    """Trama de linho; com `pelo` vira veludo."""
    def faz():
        n = Nos('tecido')
        a = n.no('TexWave', saida=1, props={'bands_direction': 'X'}, Vector=n.coord(saida='UV'), Scale=escala, Distortion=0.6, Detail=1.0)
        b = n.no('TexWave', saida=1, props={'bands_direction': 'Y'}, Vector=n.coord(saida='UV'), Scale=escala, Distortion=0.6, Detail=1.0)
        r = n.no('TexNoise', Vector=n.coord(), Scale=34.0, Detail=3.0)
        h = r if pelo else n.conta('MAXIMUM', a, b)
        base = n.mistura(n.faixa(r, 0.3, 0.7, 0.0, 0.3), cor, '#000000')
        n.bsdf(Base_Color=base, Roughness=0.92, Specular_IOR_Level=0.2, Sheen_Weight=pelo, Sheen_Roughness=0.35, Normal=n.relevo(h, 0.014, forca))
        if pelo:
            n.bsdf(Sheen_Tint=cor)
        return n.m
    return _um(('tecido', cor, escala, forca, pelo), faz)


def vidro(cor='#ffffff', aspero=0.0):
    def faz():
        n = Nos('vidro').bsdf(Base_Color=cor, Roughness=aspero, IOR=1.46, Transmission_Weight=1.0)
        return n.m
    return _um(('vidro', cor, aspero), faz)


def luzinha(cor, forca):
    def faz():
        return Nos('acesa').bsdf(Base_Color=cor, Emission_Color=cor, Emission_Strength=forca).m
    return _um(('luz', cor, forca), faz)


def impresso(arte, uv='uv0', aspero=0.45, verniz=0.25):
    return papel(CREME, arte, uv, aspero, verniz)


# ---------------------------------------------------------------- formas

def acetinado(cor):
    """Laca escovada: para faces planas, que num verniz de espelho só devolveriam o painel de luz."""
    return laca(cor, 0.42, 0.5, 0.0, 0.3)


def suavizar(ob, angulo=35):
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=R(angulo))
    return ob


def vestir(ob, *mats):
    ob.data.materials.clear()
    for m in mats:
        ob.data.materials.append(m)
    return ob


def malha(nome, v, f, mat, angulo=35):
    ob = c.objeto(nome, [tuple(map(float, p)) for p in v], f)
    vestir(ob, mat)
    return suavizar(ob, angulo) if angulo else ob


def mover(ob, pos=(0, 0, 0), giro=(0, 0, 0), escala=None):
    """Assa posição e giro (graus) na malha, para o estúdio enxergar a peça onde ela está."""
    m = Matrix.Translation(pos) @ (Matrix.Rotation(R(giro[2]), 4, 'Z') @ Matrix.Rotation(R(giro[1]), 4, 'Y') @ Matrix.Rotation(R(giro[0]), 4, 'X'))
    if escala is not None:
        e = (escala,) * 3 if isinstance(escala, (int, float)) else escala
        m = m @ Matrix.Diagonal((*e, 1))
    for o in (ob if isinstance(ob, (list, tuple)) else [ob]):
        o.matrix_world = m @ o.matrix_world
    return ob


def filete(pts, seg=8, fechado=False):
    """Polilinha com cantos redondos: cada ponto é (x, y) ou (x, y, raio)."""
    out = []
    n = len(pts)
    for i, p in enumerate(pts):
        r = p[2] if len(p) > 2 else 0
        if not r or (not fechado and i in (0, n - 1)):
            out.append((p[0], p[1])); continue
        a, b, q = np.array(pts[i - 1][:2], float), np.array(p[:2], float), np.array(pts[(i + 1) % n][:2], float)
        u, v = a - b, q - b
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        u, v = u / lu, v / lv
        meio = math.acos(max(-1, min(1, float(u @ v)))) / 2
        if meio > R(89):
            out.append(tuple(b)); continue
        d = min(r / math.tan(meio), lu * 0.499, lv * 0.499)
        r = d * math.tan(meio)
        bis = (u + v) / np.linalg.norm(u + v)
        o = b + bis * r / math.sin(meio)
        t0, t1 = b + u * d - o, b + v * d - o
        a0 = math.atan2(t0[1], t0[0]); da = (math.atan2(t1[1], t1[0]) - a0 + math.pi) % (2 * math.pi) - math.pi
        for k in range(seg + 1):
            g = a0 + da * k / seg
            out.append((o[0] + r * math.cos(g), o[1] + r * math.sin(g)))
    return out


def torno(nome, perfil, mat, volta=160, seg=8, angulo=35):
    """Peça de torno: perfil (raio, z[, filete]) de baixo para cima, por fora."""
    p = filete(perfil, seg)
    v, f = [], []
    aneis = []
    for r, z in p:
        if r < 1e-6:
            aneis.append([len(v)]); v.append((0, 0, z))
        else:
            aneis.append(list(range(len(v), len(v) + volta)))
            v += [(r * math.cos(2 * math.pi * k / volta), r * math.sin(2 * math.pi * k / volta), z) for k in range(volta)]
    for a, b in zip(aneis, aneis[1:]):
        for k in range(volta):
            q = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2:
                f.append(tuple(q))
    return malha(nome, v, f, mat, angulo)


def bloco(nome, dim, mat, ch=0.03, pos=(0, 0, 0), giro=(0, 0, 0), seg=4):
    """Caixa com quinas quebradas; `pos` é o centro."""
    x, y, z = (d / 2 for d in dim)
    v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = malha(nome, v, f, mat, 0)
    if ch:
        c.chanfrar(ob, ch, seg, 30)
    return mover(ob, pos, giro)


def chapa(nome, contornos, esp, mat, ch=0.03, seg=4, angulo=30):
    """Recorte com espessura e chanfro no plano XY, centrado em z. O primeiro contorno é a borda, os outros são furos."""
    cu = bpy.data.curves.new(nome, 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.offset = max(esp / 2 - ch, 0), ch, seg, -ch
    for pts in contornos if isinstance(contornos[0][0], (tuple, list)) else [contornos]:
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for q, p in zip(s.points, pts):
            q.co = (p[0], p[1], 0, 1)
    return _curva_em_malha(nome, cu, mat, angulo)


def tubo(nome, pts, r, mat, fechado=False, liso=True, res=10, lados=8, tampa=True, raios=None):
    """Fio, haste ou cabo de seção redonda por pontos no espaço."""
    cu = bpy.data.curves.new(nome, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps, cu.resolution_u = '3D', r, lados, tampa, res
    if liso:
        s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1)
        s.order_u = 4; s.use_endpoint_u = not fechado
    else:
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    s.use_cyclic_u = fechado
    for i, (q, p) in enumerate(zip(s.points, pts)):
        q.co = (*p, 1)
        q.radius = raios[i] if raios else 1
    return _curva_em_malha(nome, cu, mat, 40)


def _curva_em_malha(nome, cu, mat, angulo):
    ob = bpy.data.objects.new(nome, cu)
    bpy.context.scene.collection.objects.link(ob)
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    novo = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(novo)
    vestir(novo, mat)
    return suavizar(novo, angulo)


def folha(nome, f, nu, nv, mat, esp=0.012, uv='uv0', mats=None):
    """Superfície f(u, v) -> (x, y, z) com espessura de papel e uv própria."""
    v = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    n = nu + 1
    q = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(nv) for i in range(nu)]
    ob = malha(nome, v, q, mat, 0)
    ob.data.shade_smooth()
    lay = ob.data.uv_layers.new(name=uv)
    for lp in ob.data.loops:
        i, j = lp.vertex_index % n, lp.vertex_index // n
        lay.data[lp.index].uv = (i / nu, j / nv)
    if mats:
        vestir(ob, *mats)
    if esp:
        s = ob.modifiers.new('esp', 'SOLIDIFY'); s.thickness, s.offset = esp, 0
        if mats:
            s.material_offset = 1; s.material_offset_rim = len(mats) - 1
        c.aplicar(ob)
    return ob


def furar(ob, *cortes, modo='DIFFERENCE'):
    """Booleana exata; os cortadores somem depois."""
    for k in cortes:
        b = ob.modifiers.new('b', 'BOOLEAN'); b.operation, b.object, b.solver = modo, k, 'EXACT'
        c.aplicar(ob)
        bpy.data.objects.remove(k)
    return ob


def chanfrar(ob, larg, seg=4, angulo=30, liso=35):
    c.chanfrar(ob, larg, seg, angulo)
    return ob


def copiar(ob, pos=(0, 0, 0), giro=(0, 0, 0)):
    n = ob.copy(); bpy.context.scene.collection.objects.link(n)
    return mover(n, pos, giro)


def em_roda(ob, n, raio=0.0, fase=0.0):
    """Repete a peça em volta do eixo Z; a original vira a primeira."""
    base = ob.matrix_world.copy()
    out = []
    for i in range(n):
        o = ob if i == 0 else copiar(ob)
        o.matrix_world = Matrix.Rotation(R(fase + 360 * i / n), 4, 'Z') @ Matrix.Translation((raio, 0, 0)) @ base
        out.append(o)
    return out


def arco(cx, cy, r, a0, a1, n=24):
    return [(cx + r * math.cos(R(a0 + (a1 - a0) * i / n)), cy + r * math.sin(R(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def disco(r, n=128, cx=0, cy=0):
    return arco(cx, cy, r, 0, 360 * (n - 1) / n, n - 1)


def ret(l, a, r=0.1, cx=0, cy=0, seg=10):
    return filete([(cx - l / 2, cy - a / 2, r), (cx + l / 2, cy - a / 2, r), (cx + l / 2, cy + a / 2, r), (cx - l / 2, cy + a / 2, r)], seg, True)


def engrossar(pts, d):
    """Afasta um contorno fechado para fora, pela normal."""
    P = np.array(pts); t = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    fora = np.stack([t[:, 1], -t[:, 0]], 1)
    if (fora * P).sum() < 0:
        fora = -fora
    return [tuple(map(float, q)) for q in P + fora * d]


def parafuso(r, pos, giro=(0, 0, 0), mat=None):
    """Cabeça abaulada com fenda de verdade."""
    ob = torno('parafuso', [(0, -r * 0.5), (r, -r * 0.5), (r, r * 0.12, r * 0.1), (r * 0.6, r * 0.42, r), (0, r * 0.46)], mat or latao(), 48)
    furar(ob, bloco('k', (r * 2.4, r * 0.26, r * 0.5), latao(), 0, (0, 0, r * 0.48), (0, 0, 35)))
    suavizar(ob, 30)
    return mover(ob, pos, giro)


def todas():
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def assentar(obs=None):
    """Desce até o chão."""
    obs = obs or todas()
    bpy.context.view_layer.update()
    return mover(obs, (0, 0, -min((o.matrix_world @ v.co).z for o in obs for v in o.data.vertices)))


# ---------------------------------------------------------------- estúdio

def direcao(az, el):
    """De onde a câmera olha, em graus: volta a partir da frente e altura."""
    return Vector((math.sin(R(az)) * math.cos(R(el)), -math.cos(R(az)) * math.cos(R(el)), math.sin(R(el))))


DIRECAO = direcao(27, 21)


def _pontos():
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.get('estudio'):
            continue
        me = o.evaluated_get(dg).data
        a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a)
        m = np.array(o.matrix_world)
        out.append(a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
    return np.concatenate(out)


def fotografar(nome, direcao=None, cheio=0.84, lente=85, exposicao=-0.32, brilho=1.0, lado=640, sombra=True, extra=(), estudio='peca'):
    """Enquadra a peça, acende o estúdio na escala dela e revela."""
    d = (direcao or DIRECAO).normalized()
    p = _pontos()
    lo, hi = p.min(0), p.max(0)
    centro = Vector((lo + hi) / 2)
    raio = float(np.linalg.norm(p - np.array(centro), axis=1).max())
    e = raio / 2.6
    antes = set(bpy.context.scene.objects)

    def L(n, pos, larg, alt, forca, cor='#ffffff', borda=0.5, alvo=(0, 0, 0), **k):
        return c.luz(n, tuple(centro + Vector(pos) * e), tuple(centro + Vector(alvo) * e), larg * e, alt * e, forca * brilho, cor, borda, **k)
    if estudio == 'medalha':
        # Peça deitada: a faixa do alto cruza o esmalte em diagonal; as tiras baixas acendem os filetes.
        c.mundo_hdri('studio_small_09.hdr', 0.35 * brilho, 215, 0.2)
        L('chave', (-8.5, 1, 8), 5, 7, 17.0, '#fff7ea', 0.5)
        L('faixa', (-3.4, 6.4, 13), 1.4, 9, 5.0, '#ffffff', 0.7)
        L('frente', (4, -11, 6), 10, 3, 5.0, '#fff4e2', 0.6)
        L('direita', (11, 2, 4), 2.5, 9, 9.0, '#f2f7ff', 0.4)
        L('fundo', (3, 12, 4), 12, 2.5, 7.0, '#ffffff', 0.6)
    else:
        # As paredes do app são escuras: a silhueta depende das duas tiras de contorno, uma de cada lado, atrás da peça.
        c.mundo_hdri('studio_small_09.hdr', 0.4 * brilho, 215, 0.25)
        # Chave alta à esquerda: desenha o volume e joga a sombra para a direita.
        L('chave', (-7.5, -8, 10), 8, 8, 13.0, '#fff4e4', 0.45)
        # Tira alta à direita: o traço vertical que faz latão e laca parecerem fotografados.
        L('tira', (10, -5, 3.5), 2.0, 12, 11.0, '#f4f8ff', 0.35)
        L('contra', (3, 11, 9), 13, 4, 5.0, '#fffaf2', 0.7)
        # Olhando daqui, as tiras ficam logo fora do quadro: rasantes nos dois perfis.
        L('contorno-dir', (11.5, 4.5, 3), 2.6, 12, 20.0, '#fff1df', 0.4)
        L('contorno-esq', (-9.0, 9.0, 3), 3.0, 12, 21.0, '#eaf1ff', 0.4)
        L('frente', (3, -14, 6.5), 13, 3.2, 1.7, '#ffffff', 0.7)
        L('baixo', (-3, -13, -1.5), 14, 1.6, 1.2, '#fff4e0', 0.7, difusa=False)
        L('bandeira', (-1, -12.5, 1.6), 16, 1.9, 0.02 / brilho, '#1a2024', 0.4, difusa=False)
    for i, (pos, larg, alt, forca) in enumerate(extra):
        L(f'extra{i}', pos, larg, alt, forca, difusa=False)
    ch = c.chao(0, '#e9e7e0', 60 * e)
    # O chão devolve luz, mas não aparece: a sombra vem de uma segunda foto, só dela.
    ch.is_shadow_catcher = False; ch.visible_camera = False
    for o in bpy.context.scene.objects:
        if o not in antes:
            o['estudio'] = 1
    # A lente é uma só; a distância segue o tamanho e o deslocamento centra sem girar a câmera.
    cam = c.camera(tuple(centro + d * raio * 6), tuple(centro), lente)
    q = np.array(cam.rotation_euler.to_matrix())
    larg = 36 / lente
    dist = raio * 6
    for _ in range(12):
        pos = np.array(centro + d * dist)
        v = (p - pos) @ q
        x, y = v[:, 0] / -v[:, 2] / larg, v[:, 1] / -v[:, 2] / larg
        maior = max(np.ptp(x), np.ptp(y))
        dist *= maior / cheio
    cam.location = centro + d * dist
    cam.data.shift_x = float((x.max() + x.min()) / 2)
    cam.data.shift_y = float((y.max() + y.min()) / 2) - 0.02
    cam.data.clip_end = dist * 10
    bpy.context.scene.cycles.film_transparent_glass = True
    bpy.context.scene.cycles.film_transparent_roughness = 0.2
    esc = float(opcao('escala', '1'))
    c.fotografar(nome, int(lado * 2 * esc), int(lado * 2 * esc), int(opcao('amostras', '256')), exposicao)
    if sombra:
        fotografar_sombra(nome, ch, e, centro, int(lado * esc))


def fotografar_sombra(nome, ch, e, centro, lado):
    """Chão branco sob céu uniforme e uma luz macia, com a peça invisível: o que escurece é a sombra de contato."""
    sc = bpy.context.scene
    t = sc.world.node_tree
    fundo = next(x for x in t.nodes if x.type == 'BACKGROUND')
    for k in list(fundo.inputs[0].links):
        t.links.remove(k)
    fundo.inputs[0].default_value, fundo.inputs[1].default_value = (1, 1, 1, 1), 0.75
    for o in list(sc.objects):
        if o.type != 'MESH' or o == ch:
            continue
        if o.get('estudio'):
            bpy.data.objects.remove(o)
        else:
            o.visible_camera = o.visible_diffuse = o.visible_glossy = False
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sc.collection.objects.link(sol)
    sol.data.energy, sol.data.angle = 1.3, R(30)
    sol.rotation_euler = Vector((4.6, 2.6, -13)).to_track_quat('-Z', 'Y').to_euler()
    ch.visible_camera = True
    vestir(ch, fosco('#ffffff', 1.0, 0.0, 1, 0))
    c.fotografar(nome + '-sombra', lado, lado, 128, 0.0, 'Standard')
