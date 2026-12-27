"""Ferramentas comuns: modelagem por campo de distância, malha, cor, oclusão, exportação e estúdio.

Eixos do Blender: X para a direita, frente em -Y, Z para cima. O glTF sai com y para cima,
então (x, y, z) do three.js é (x, -z, y) aqui.
"""
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import bpy
import numpy as np
import openvdb
from mathutils import Matrix, Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TMP = os.environ.get('ARTE_TMP', '/tmp/folego-arte')
os.makedirs(TMP, exist_ok=True)


def opcao(nome, padrao=None):
    """Lê `nome=valor` da linha de comando."""
    for a in ARGS:
        if a.startswith(nome + '='):
            return a.split('=', 1)[1]
    return padrao


# ---------------------------------------------------------------- campos de distância

def comprimento(*v):
    return np.sqrt(sum(x * x for x in v))


def caixa(p, centro, meio, raio=0.0):
    """Caixa com todas as quinas arredondadas."""
    q = [np.abs(p[i] - centro[i]) - (meio[i] - raio) for i in range(3)]
    fora = comprimento(*[np.maximum(x, 0) for x in q])
    return fora + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - raio


def ret2(a, b, ma, mb, raio):
    """Retângulo arredondado em duas dimensões."""
    qa, qb = np.abs(a) - (ma - raio), np.abs(b) - (mb - raio)
    return comprimento(np.maximum(qa, 0), np.maximum(qb, 0)) + np.minimum(np.maximum(qa, qb), 0) - raio


def uniao(a, b, r=0.0):
    if not r:
        return np.minimum(a, b)
    u, v = np.maximum(r - a, 0), np.maximum(r - b, 0)
    return np.maximum(r, np.minimum(a, b)) - comprimento(u, v)


def corte(a, b, r=0.0):
    """Interseção com filete circular."""
    if not r:
        return np.maximum(a, b)
    u, v = np.maximum(r + a, 0), np.maximum(r + b, 0)
    return np.minimum(-r, np.maximum(a, b)) + comprimento(u, v)


def menos(a, b, r=0.0):
    return corte(a, -b, r)


def macia(a, b, k):
    """União suave, para volumes que parecem moldados numa peça só."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def extrude(d2, z, meio, r=0.0):
    return corte(d2, np.abs(z) - meio, r)


def capsula(p, a, b, r):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    ab = b - a
    t = np.clip(sum((p[i] - a[i]) * ab[i] for i in range(3)) / float(ab @ ab), 0, 1)
    return comprimento(*[p[i] - a[i] - ab[i] * t for i in range(3)]) - r


# ---------------------------------------------------------------- do campo à malha

def _campo(f, pts):
    n = len(pts)
    fatia = 400_000
    out = np.empty(n, np.float32)

    def faz(i):
        q = pts[i:i + fatia]
        out[i:i + fatia] = f((q[:, 0], q[:, 1], q[:, 2]))
    with ThreadPoolExecutor(12) as ex:
        list(ex.map(faz, range(0, n, fatia)))
    return out


def gradiente(f, pts, e):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
    g = np.zeros_like(pts)
    for s in k:
        g += s * _campo(f, pts + s * e)[:, None]
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def malhar(nome, f, lo, hi, h, tris=None, passo=1.0):
    """Transforma o campo numa malha com normais exatas. `tris` limita o peso (tempo real)."""
    lo, hi = np.asarray(lo, np.float32) - 2.5 * h, np.asarray(hi, np.float32) + 2.5 * h
    B = 16
    nb = np.ceil((hi - lo) / h / B).astype(int)
    dim = nb * B
    grade = np.stack(np.meshgrid(*[np.arange(n) for n in nb], indexing='ij'), -1).reshape(-1, 3)
    centros = lo + (grade * B + (B - 1) / 2) * h
    d = _campo(f, centros.astype(np.float32))
    raio = B * h * 0.87 * 1.3 * passo + 2 * h
    vol = np.empty(dim, np.float32)
    fundo = 4 * h
    perto = np.abs(d) < raio
    for (i, j, k), v, ok in zip(grade * B, d, perto):
        if not ok:
            vol[i:i + B, j:j + B, k:k + B] = fundo if v > 0 else -fundo
    local = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    ativos = grade[perto] * B
    for c in range(0, len(ativos), 1500):
        parte = ativos[c:c + 1500]
        pts = (lo + (parte[:, None, :] + local[None]) * h).reshape(-1, 3).astype(np.float32)
        v = _campo(f, pts).reshape(-1, B, B, B)
        for (i, j, k), bloco in zip(parte, v):
            vol[i:i + B, j:j + B, k:k + B] = bloco
    np.clip(vol, -fundo, fundo, out=vol)
    grid = openvdb.FloatGrid(fundo)
    grid.copyFromArray(vol)
    pts, quads = grid.convertToQuads(isovalue=0.0)
    pts = lo + pts.astype(np.float32) * h
    for _ in range(3):
        g = gradiente(f, pts, h * 0.3)
        pts = pts - g * np.clip(_campo(f, pts), -h, h)[:, None]
    assert np.isfinite(pts).all(), f'{nome}: o campo tem valores inválidos'
    me = bpy.data.meshes.new(nome)
    me.from_pydata(pts, [], quads[:, ::-1])
    # A orientação varia com a versão da biblioteca: confere pelo gradiente.
    me.update()
    nf = np.empty(len(me.polygons) * 3, np.float32)
    me.polygons.foreach_get('normal', nf)
    idx = quads[:, 0]
    if (nf.reshape(-1, 3) * g[idx]).sum(1).mean() < 0:
        me.flip_normals()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    if tris:
        total = len(quads) * 2
        if total > tris:
            m = ob.modifiers.new('peso', 'DECIMATE')
            m.ratio = tris / total
            m.use_collapse_triangulate = True
            aplicar(ob)
            me = ob.data
            v = np.empty(len(me.vertices) * 3, np.float32)
            me.vertices.foreach_get('co', v)
            v = v.reshape(-1, 3)
            g = gradiente(f, v, h * 0.3)
            v -= g * np.clip(_campo(f, v), -h, h)[:, None]
            me.vertices.foreach_set('co', v.ravel())
            me.update()
            desvirar(ob, f, h)
    normais_do_campo(ob, f, h)
    print(f'MALHA {nome}: {len(quads) * 2} -> {sum(len(p.vertices) - 2 for p in ob.data.polygons)} tri', flush=True)
    return ob


def desvirar(ob, f, h):
    """A redução às vezes vira triângulos minúsculos do avesso, que na tela são pontos pretos."""
    me = ob.data
    n = len(me.polygons)
    fn = np.empty(n * 3, np.float32); me.polygons.foreach_get('normal', fn); fn = fn.reshape(-1, 3)
    fc = np.empty(n * 3, np.float32); me.polygons.foreach_get('center', fc); fc = fc.reshape(-1, 3)
    vivas = np.linalg.norm(fn, axis=1) > 0.5
    ruins = np.where(((fn * gradiente(f, fc, h * 0.3)).sum(1) < -0.1) & vivas)[0]
    if len(ruins):
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        bmesh.ops.reverse_faces(bm, faces=[bm.faces[int(i)] for i in ruins])
        bm.to_mesh(me); bm.free(); me.update()
    print(f'  desviradas: {len(ruins)}')


def tornear(nome, f, xc, rc, perfil=64, volta=80):
    """Anel de torno exato: traça o contorno do campo em volta de (xc, rc) e gira. Malha regular reflete liso."""
    a = np.linspace(0, 2 * math.pi, 6001, dtype=np.float32)[:-1]
    dx, dr, t = np.cos(a), np.sin(a), np.zeros(6000, np.float32)
    for _ in range(300):
        x, r = xc + dx * t, rc + dr * t
        t = t - 0.7 * f((x, r * 0, r))
    X, Z = xc + dx * t, rc + dr * t
    g = gradiente(f, np.stack([X, X * 0, Z], 1).astype(np.float32), 0.002)
    prox = np.roll(np.arange(6000), -1)
    passo = np.hypot(X[prox] - X, Z[prox] - Z)
    dobra = np.arccos(np.clip((g * g[prox]).sum(1), -1, 1))
    # Mais pontos onde o perfil dobra.
    peso = np.concatenate([[0], np.cumsum(passo / passo.sum() + 1.8 * dobra / dobra.sum())])
    idx = np.searchsorted(peso, np.linspace(0, peso[-1], perfil, endpoint=False)).clip(0, 5999)
    idx = np.unique(idx)
    X, Z, g, n = X[idx], Z[idx], g[idx], len(idx)
    ang = np.linspace(0, 2 * math.pi, volta, endpoint=False)
    v = [(X[i], -Z[i] * math.sin(q), Z[i] * math.cos(q)) for q in ang for i in range(n)]
    fc = [(j * n + i, j * n + (i + 1) % n, (j + 1) % volta * n + (i + 1) % n, (j + 1) % volta * n + i) for j in range(volta) for i in range(n)]
    ob = objeto(nome, v, fc)
    me = ob.data
    nm = np.array([(g[i, 0], -g[i, 2] * math.sin(q), g[i, 2] * math.cos(q)) for q in ang for i in range(n)], np.float32)
    fn = np.array(me.polygons[0].normal)
    if fn @ nm[fc[0][0]] < 0:
        me.flip_normals()
    me.normals_split_custom_set_from_vertices(nm)
    return ob


def normais_do_campo(ob, f, h):
    """Normal de cada canto vem do campo; onde o triângulo só encosta num filete, a do próprio triângulo."""
    me = ob.data
    nv, nl = len(me.vertices), len(me.loops)
    v = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    li = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', li)
    np_ = len(me.polygons)
    st = np.empty(np_, np.int32); me.polygons.foreach_get('loop_start', st)
    tt = np.empty(np_, np.int32); me.polygons.foreach_get('loop_total', tt)
    fn = np.empty(np_ * 3, np.float32); me.polygons.foreach_get('normal', fn); fn = fn.reshape(-1, 3)
    fc = np.empty(np_ * 3, np.float32); me.polygons.foreach_get('center', fc); fc = fc.reshape(-1, 3)
    dono = np.repeat(np.arange(np_), tt)
    n = gradiente(f, v, h * 0.3)[li]
    # Só triângulo grande denuncia normal emprestada do filete; nos pequenos, dividir vértice é peso à toa.
    longe = np.linalg.norm(fc[dono] - v[li], axis=1)
    cosseno = (n * fn[dono]).sum(1)
    ruim = np.where((cosseno < math.cos(math.radians(4))) & (longe > 3 * h) | (cosseno < math.cos(math.radians(35))))[0]
    if len(ruim):
        p, c = v[li[ruim]], fc[dono[ruim]]
        dd = np.linalg.norm(c - p, axis=1, keepdims=True)
        q = p + (c - p) * np.minimum(0.3, 2.0 * h / np.maximum(dd, 1e-9))
        m = gradiente(f, q.astype(np.float32), h * 0.2)
        cosm = (m * fn[dono[ruim]]).sum(1)
        m[cosm < 0.75] = fn[dono[ruim]][cosm < 0.75]
        n[ruim] = m
    me.shade_smooth()
    me.normals_split_custom_set(n)


# ---------------------------------------------------------------- malhas clássicas

def objeto(nome, verts, faces, suave=True):
    me = bpy.data.meshes.new(nome)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    if suave:
        me.shade_smooth()
    return ob


def aplicar(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    novo = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    velho = ob.data
    ob.modifiers.clear()
    ob.data = novo
    novo.name = velho.name
    bpy.data.meshes.remove(velho)


def chanfrar(ob, largura, segmentos=3, angulo=30):
    b = ob.modifiers.new('chanfro', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = largura, segmentos, 'ANGLE', math.radians(angulo)
    b.harden_normals = True
    ob.data.shade_smooth()
    w = ob.modifiers.new('normais', 'WEIGHTED_NORMAL')
    w.keep_sharp = True
    aplicar(ob)
    return ob


def placa(nome, larg, prof, alt, raio, chanfro, centro=(0, 0, 0), seg=8, seg_ch=3):
    """Placa deitada de cantos redondos."""
    pts = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx * (larg / 2 - raio) + raio * math.cos(a), cy * (prof / 2 - raio) + raio * math.sin(a)))
    n = len(pts)
    v = [(x + centro[0], y + centro[1], s * alt / 2 + centro[2]) for s in (-1, 1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return chanfrar(objeto(nome, v, f), chanfro, seg_ch, 40)


def juntar(nome, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    obs[0].name = obs[0].data.name = nome
    return obs[0]


def no(nome, filhos=(), pos=(0, 0, 0)):
    """Nó nomeado do glTF. A malha fica num filho, porque a compressão mexe na escala de quem tem malha."""
    e = bpy.data.objects.new(nome, None)
    e.location = pos
    bpy.context.scene.collection.objects.link(e)
    for o in filhos:
        o.parent = e
    return e


# ---------------------------------------------------------------- UV

def uv_plana(ob, larg, z0, z1, nome='uv0'):
    """u ao longo de x; v da borda da frente para trás."""
    me = ob.data
    uv = me.uv_layers.get(nome) or me.uv_layers.new(name=nome)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    p = co[li]
    uv.data.foreach_set('uv', np.stack([p[:, 0] / larg + 0.5, np.clip((p[:, 1] - z0) / (z1 - z0), 0, 1)], 1).astype(np.float32).ravel())


UV_LADO = 16.0


def uv_caixa(ob, nome='uv0'):
    """Projeção de caixa, para a textura fina ter o mesmo grão em toda a peça.

    Fica entre 0 e 1 (a compressão agradece); quem repete a textura é o material, com KHR_texture_transform."""
    me = ob.data
    uv = me.uv_layers.get(nome) or me.uv_layers.new(name=nome)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    tt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', tt)
    fn = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', fn)
    eixo = np.repeat(np.abs(fn.reshape(-1, 3)).argmax(1), tt)
    p = co[li] / UV_LADO + 0.5
    a = np.where(eixo == 0, p[:, 1], p[:, 0])
    b = np.where(eixo == 2, p[:, 1], p[:, 2])
    uv.data.foreach_set('uv', np.stack([a, b], 1).astype(np.float32).ravel())


# ---------------------------------------------------------------- materiais

def linear(cor):
    c = [int(cor[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def material(nome, cor, metal=0.0, aspero=0.4, verniz=0.0, verniz_aspero=0.1, ior=1.5, grao=None, forca=0.2, escala=1.6, mapa_aspero=None, dupla=False):
    """Material PBR que o glTF entende. `grao` é o mapa de normal que se repete na uv0."""
    m = bpy.data.materials.new(nome)
    if not m.node_tree:
        m.use_nodes = True
    m.use_backface_culling = not dupla
    t = m.node_tree
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = linear(cor)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = aspero
    p.inputs['IOR'].default_value = ior
    p.inputs['Coat Weight'].default_value = verniz
    p.inputs['Coat Roughness'].default_value = verniz_aspero
    if grao or mapa_aspero:
        uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'uv0'
    if grao:
        im = t.nodes.new('ShaderNodeTexImage'); im.image = grao
        nm = t.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'uv0'; nm.inputs['Strength'].default_value = forca
        mp = t.nodes.new('ShaderNodeMapping'); mp.vector_type = 'POINT'
        mp.inputs['Scale'].default_value = (UV_LADO * escala, UV_LADO * escala, 1)
        t.links.new(uv.outputs[0], mp.inputs[0]); t.links.new(mp.outputs[0], im.inputs[0]); t.links.new(im.outputs[0], nm.inputs['Color'])
        t.links.new(nm.outputs[0], p.inputs['Normal'])
    if mapa_aspero:
        im = t.nodes.new('ShaderNodeTexImage'); im.image = mapa_aspero
        s = t.nodes.new('ShaderNodeSeparateColor')
        t.links.new(uv.outputs[0], im.inputs[0]); t.links.new(im.outputs[0], s.inputs[0])
        t.links.new(s.outputs['Green'], p.inputs['Roughness']); t.links.new(s.outputs['Blue'], p.inputs['Metallic'])
    return m


def principled(m):
    return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def imagem(nome, arr, cor=False):
    """Textura a partir de uma matriz (altura, largura, 3) de 0 a 1."""
    h, w = arr.shape[:2]
    im = bpy.data.images.new(nome, w, h, alpha=False)
    im.colorspace_settings.name = 'sRGB' if cor else 'Non-Color'
    buf = np.ones((h, w, 4), np.float32)
    buf[..., :3] = arr if arr.ndim == 3 else arr[..., None]
    im.pixels.foreach_set(buf.ravel())
    im.filepath_raw = os.path.join(TMP, nome + '.png')
    im.file_format = 'PNG'
    im.save()
    return im


def ruido(n, baixo, alto, semente=1):
    """Ruído que se repete sem emenda, com frequências entre `baixo` e `alto` ciclos por lado."""
    r = np.random.default_rng(semente)
    fx, fy = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)
    f = np.hypot(fx, fy)
    e = np.fft.fft2(r.standard_normal((n, n))) * ((f >= baixo) & (f <= alto))
    a = np.fft.ifft2(e).real
    return (a / a.std()).astype(np.float32)


def grao_plastico(n=256, forca=0.35):
    """Granulação de molde: mapa de normal que se repete."""
    a = ruido(n, 10, 46, 3) * 0.7 + ruido(n, 46, 90, 4) * 0.35
    a = np.tanh(a)
    dx, dy = (np.roll(a, -1, 1) - np.roll(a, 1, 1)) * forca, (np.roll(a, -1, 0) - np.roll(a, 1, 0)) * forca
    k = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return imagem('grao', np.stack([-dx * k, -dy * k, k], -1) * 0.5 + 0.5)


# ---------------------------------------------------------------- cena, oclusão e exportação

def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new('mundo')
    if not sc.world.node_tree:
        sc.world.use_nodes = True
    sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    if opcao('gpu', '1') == '1':
        for tipo in ('CUDA',):
            p.compute_device_type = tipo
            p.get_devices()
            placas = [d for d in p.devices if d.type == tipo]
            for d in p.devices:
                d.use = d.type == tipo
            if placas:
                sc.cycles.device = 'GPU'
    return sc


def ilhas(ob, nome='uv1'):
    """Abre a peça em poucas ilhas limpas: cada face escolhe um dos seis lados e os vizinhos votam.

    O smart_project do Blender espalha centenas de ilhas menores que um pixel numa malha reduzida."""
    import bmesh
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bm.faces.index_update()
    nf = len(bm.faces)
    nm = np.array([sum((v.normal for v in f.verts), Vector()) / len(f.verts) for f in bm.faces], np.float32)
    nm = nm / np.maximum(np.linalg.norm(nm, axis=1, keepdims=True), 1e-9)
    lados = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], np.float32)
    nota = nm @ lados.T
    area = np.array([f.calc_area() for f in bm.faces], np.float32)
    ea, eb, ec = [], [], []
    for e in bm.edges:
        if len(e.link_faces) == 2:
            ea.append(e.link_faces[0].index); eb.append(e.link_faces[1].index); ec.append(e.calc_length())
    ea, eb, ec = np.array(ea), np.array(eb), np.array(ec, np.float32)
    borda = np.zeros(nf, np.float32); np.add.at(borda, ea, ec); np.add.at(borda, eb, ec)
    rot = nota.argmax(1)
    for _ in range(25):
        voto = np.zeros((nf, 6), np.float32)
        np.add.at(voto, (ea, rot[eb]), ec); np.add.at(voto, (eb, rot[ea]), ec)
        rot = (nota * 1.1 + voto / np.maximum(borda, 1e-9)[:, None]).argmax(1)
    # Ilhas ainda pequenas se rendem ao vizinho com quem dividem mais borda.
    for _ in range(12):
        pai = np.arange(nf)
        mesmo = rot[ea] == rot[eb]
        a, b = ea[mesmo], eb[mesmo]
        while True:
            m = np.minimum(pai[a], pai[b]); antes = pai.copy()
            np.minimum.at(pai, a, m); np.minimum.at(pai, b, m); pai = pai[pai]
            if (pai == antes).all():
                break
        tam = np.zeros(nf); np.add.at(tam, pai, area)
        peq = tam[pai] < area.sum() * 0.0012
        if not peq.any():
            break
        voto = np.zeros((nf, 6), np.float32)
        ok = pai[ea] != pai[eb]
        np.add.at(voto, (pai[ea[ok]], rot[eb[ok]]), ec[ok]); np.add.at(voto, (pai[eb[ok]], rot[ea[ok]]), ec[ok])
        muda = peq & (voto[pai].max(1) > 0)
        rot = np.where(muda, voto[pai].argmax(1), rot)
    uv = bm.loops.layers.uv.get(nome) or bm.loops.layers.uv.new(nome)
    for f in bm.faces:
        r = int(rot[f.index]); e = r // 2
        for lp in f.loops:
            c = lp.vert.co
            # Cada lado cai longe dos outros, para o empacotador enxergar ilhas separadas.
            lp[uv].uv = ((c.y if e == 0 else c.x) + r * 50, (c.y if e == 2 else c.z))
    normais = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', normais)
    bm.to_mesh(me); bm.free()
    me.normals_split_custom_set(normais.reshape(-1, 3))
    print(f'  ilhas {ob.name}: {len(np.unique(pai))}')


def assar_oclusao(obs, lado=1024, dist=0.6, arquivo='oclusao', amostras=256, margem=0.004, contraste=1.0):
    """Assa a oclusão de todas as peças numa textura só (uv1) e liga no material para o glTF."""
    sc = bpy.context.scene
    for me in {o.data for o in obs}:
        ilhas(next(o for o in obs if o.data == me))
        me.uv_layers.active = me.uv_layers['uv1']
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margem, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    im = bpy.data.images.new(arquivo, lado, lado, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    grupo = bpy.data.node_groups.get('glTF Material Output')
    if not grupo:
        grupo = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        grupo.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    for m in {s.material for o in obs for s in o.material_slots}:
        t = m.node_tree
        uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'uv1'
        n = t.nodes.new('ShaderNodeTexImage'); n.image = im
        g = t.nodes.new('ShaderNodeGroup'); g.node_tree = grupo
        t.links.new(uv.outputs[0], n.inputs[0]); t.links.new(n.outputs[0], g.inputs[0])
        t.nodes.active = n
    sc.world.light_settings.distance = dist
    sc.cycles.samples = amostras
    bpy.ops.object.bake(type='AO', margin=6, uv_layer='uv1')
    px = np.empty(lado * lado * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(lado, lado, 4)
    a = px[..., 0]
    # Ilhas menores que um pixel ficam sem amostra e viram pontos pretos: herdam do vizinho.
    vazio = a <= 0
    for _ in range(64):
        if not vazio.any():
            break
        viz = np.stack([np.roll(a, d, (0, 1)) for d in ((1, 0), (-1, 0), (0, 1), (0, -1))])
        tem = np.stack([np.roll(~vazio, d, (0, 1)) for d in ((1, 0), (-1, 0), (0, 1), (0, -1))])
        soma = tem.sum(0)
        novo = vazio & (soma > 0)
        a = np.where(novo, (viz * tem).sum(0) / np.maximum(soma, 1), a)
        vazio = vazio & ~novo
    # Fechamento 5x5: apaga pontos escuros soltos, sem mexer nas sombras largas.
    quadro = [(i, j) for i in range(-2, 3) for j in range(-2, 3)]
    b = np.stack([np.roll(a, d, (0, 1)) for d in quadro]).max(0)
    b = np.stack([np.roll(b, d, (0, 1)) for d in quadro]).min(0)
    a = np.where(b - a > 0.12, b, a)
    # Alisa o grão do assado sem comer as bordas.
    viz = np.stack([np.roll(a, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    peso = np.exp(-((viz - np.median(viz, 0)) ** 2) / 0.004)
    a = (viz * peso).sum(0) / peso.sum(0)
    px[..., :3] = np.clip(a, 0, 1)[..., None] ** contraste
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw = os.path.join(TMP, arquivo + '.png'); im.file_format = 'PNG'; im.save()
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers[0]
        print('VERTICES', o.name, len(o.data.vertices), 'faces', len(o.data.polygons))
    return im


def exportar(nome):
    tris = 0
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    saida = os.path.join(TMP, nome + '.glb')
    bpy.ops.export_scene.gltf(filepath=saida, export_format='GLB', export_apply=True, export_yup=True, export_image_format='AUTO', export_tangents=False, export_cameras=False, export_lights=False, export_animations=False, export_extras=True)
    print(f'GLB {saida}: {tris} triângulos na cena, {os.path.getsize(saida) // 1024} KB', flush=True)


# ---------------------------------------------------------------- estúdio

def luz(nome, pos, alvo, larg, alt, forca, cor='#ffffff', borda=0.25, camera=False, difusa=True, forma='ret'):
    """Painel difusor com queda suave nas bordas: é o desenho dele que aparece no reflexo."""
    me = bpy.data.meshes.new(nome)
    me.from_pydata([(-larg / 2, -alt / 2, 0), (larg / 2, -alt / 2, 0), (larg / 2, alt / 2, 0), (-larg / 2, alt / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='uv')
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = pos
    ob.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    m = bpy.data.materials.new(nome)
    if not m.node_tree:
        m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out, em = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeEmission')
    tc, sep = t.nodes.new('ShaderNodeUVMap'), t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(tc.outputs[0], sep.inputs[0])

    def conta(op, a, b=None):
        n = t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = False
        for i, x in enumerate((a, b)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                t.links.new(x, n.inputs[i])
        return n.outputs[0]
    lados = []
    for e in ('X', 'Y'):
        d = conta('SUBTRACT', 0.5, conta('ABSOLUTE', conta('SUBTRACT', sep.outputs[e], 0.5)))
        r = t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'
        r.inputs['From Max'].default_value = max(borda / 2, 1e-4)
        t.links.new(d, r.inputs['Value'])
        lados.append(r.outputs['Result'])
    # Só a face da frente acende.
    geo = t.nodes.new('ShaderNodeNewGeometry')
    frente = conta('SUBTRACT', 1.0, geo.outputs['Backfacing'])
    # O verso da normal do plano (-Z local) aponta para o alvo.
    forca_final = conta('MULTIPLY', conta('MULTIPLY', lados[0], lados[1]), conta('SUBTRACT', 1.0, frente))
    em.inputs['Color'].default_value = linear(cor)
    # Fora do desenho o painel é transparente: a borda derrete no ambiente em vez de virar moldura preta.
    em.inputs['Strength'].default_value = forca
    tr, mix = t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeMixShader')
    t.links.new(forca_final, mix.inputs[0]); t.links.new(tr.outputs[0], mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs[0])
    ob.data.materials.append(m)
    ob.visible_camera = camera
    ob.visible_diffuse = difusa
    ob.visible_shadow = False
    return ob


def cartao(nome, pos, alvo, larg, alt, cor, forca=0.0):
    """Cartão colorido fora do quadro: a cor do campo entra nos reflexos e o objeto parece estar naquele fundo."""
    o = luz(nome, pos, alvo, larg, alt, forca or 1.0, cor, borda=0.5)
    return o


def mundo(cor, forca):
    n = next(n for n in bpy.context.scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    n.inputs[0].default_value = linear(cor)
    n.inputs[1].default_value = forca


def mundo_hdri(arquivo, forca, giro=0.0, ganho_cor=1.0):
    """Estúdio fotografado (Poly Haven, CC0) como base dos reflexos; as luzes desenhadas vão por cima."""
    pasta = opcao('hdri', os.environ.get('ARTE_HDRI', TMP))
    t = bpy.context.scene.world.node_tree
    n = next(x for x in t.nodes if x.type == 'BACKGROUND')
    e, mp, tc = t.nodes.new('ShaderNodeTexEnvironment'), t.nodes.new('ShaderNodeMapping'), t.nodes.new('ShaderNodeTexCoord')
    e.image = bpy.data.images.load(os.path.join(pasta, arquivo))
    mp.inputs['Rotation'].default_value[2] = math.radians(giro)
    hs = t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = ganho_cor
    t.links.new(tc.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], e.inputs[0])
    t.links.new(e.outputs[0], hs.inputs['Color']); t.links.new(hs.outputs[0], n.inputs[0])
    n.inputs[1].default_value = forca


def camera(pos, alvo, lente=85, foco=None, abertura=None, giro=0.0):
    c = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    bpy.context.scene.collection.objects.link(c)
    bpy.context.scene.camera = c
    c.location = pos
    q = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y')
    c.rotation_euler = (q.to_matrix() @ Matrix.Rotation(math.radians(giro), 3, 'Z')).to_euler()
    c.data.lens = lente
    c.data.clip_start, c.data.clip_end = 0.1, 500
    if foco is not None:
        c.data.dof.use_dof = True
        c.data.dof.focus_distance = (Vector(foco) - Vector(pos)).dot((Vector(alvo) - Vector(pos)).normalized())
        c.data.dof.aperture_fstop = abertura
        c.data.dof.aperture_blades = 0
    return c


def chao(z, cor, tamanho=80):
    """Recebe só a sombra; o fundo chapado entra na montagem, na cor exata do campo."""
    me = bpy.data.meshes.new('chao')
    s = tamanho / 2
    me.from_pydata([(-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new('chao', me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(material('chao', cor, aspero=0.8))
    ob.is_shadow_catcher = True
    return ob


def fotografar(nome, larg, alt, amostras, exposicao=0.0, visual='Khronos PBR Neutral', contraste='None'):
    sc = bpy.context.scene
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = larg, alt, 100
    r.film_transparent = True
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.color_depth = '16'
    sc.cycles.samples = amostras
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.01
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 10
    sc.cycles.glossy_bounces = 8
    sc.cycles.sample_clamp_indirect = 8
    sc.view_settings.view_transform = visual
    sc.view_settings.exposure = exposicao
    r.filepath = os.path.join(TMP, nome + '.png')
    bpy.ops.render.render(write_still=True)
    print('FOTO', r.filepath, flush=True)
