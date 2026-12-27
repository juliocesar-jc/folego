"""Vitrine do topo das telas: uma galeria à noite, o instrumento sob um facho de luz, girando de um lado ao outro.

blender -b --factory-startup -P vitrine.py -- inst=gaita comp=larga [quadros=15,16] [escala=0.5] [amostras=64]
A primeira vez monta o instrumento e guarda um .blend em ARTE_TMP; as outras só abrem.
"""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F403
import comum

N = 33
MEIO = N // 2
INST, COMP = opcao('inst', 'gaita'), opcao('comp', 'larga')
TAM = {'larga': (1600, 760), 'alta': (860, 900)}[COMP]


def painel(nome, pos, alvo, larg, alt, forca, cor='#ffffff', borda=0.3, cai=None, brilho=False):
    """Caixa de luz desenhada só para o instrumento: não acende nem aparece na sala.

    `cai` = (de, para) faz a força variar ao longo da altura: é esse degradê que dá volume ao metal.
    `brilho` = só aparece no reflexo, sem clarear a cor: risco nítido em plástico."""
    o = luz(nome, pos, alvo, larg, alt, forca, cor, borda, difusa=not brilho)
    o.light_linking.receiver_collection = bpy.data.collections['so-instrumento']
    if cai:
        t = o.data.materials[0].node_tree
        em = next(n for n in t.nodes if n.type == 'EMISSION')
        uv, sep, r = t.nodes.new('ShaderNodeUVMap'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeMapRange')
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = cai[0] * forca, cai[1] * forca
        t.links.new(uv.outputs[0], sep.inputs[0]); t.links.new(sep.outputs['Y'], r.inputs['Value']); t.links.new(r.outputs['Result'], em.inputs['Strength'])
    return o


def facho(pos, alvo, abertura, watts, cor='#ffd2a0', raio=2.8, maciez=1.0):
    """O refletor do teto: quente, macio, faz a poça no piso e a sombra. Só a sala o recebe; no instrumento quem faz a vez dele é `principal`."""
    d = bpy.data.lights.new('facho', 'SPOT')
    # Na alta a poça é mais fechada: o quadro é estreito e ela precisa morrer antes das laterais.
    k = 1 if COMP == 'larga' else 0.8
    d.energy, d.color, d.spot_size, d.spot_blend, d.shadow_soft_size = watts, linear(cor)[:3], math.radians(abertura * k), maciez, raio
    o = bpy.data.objects.new('facho', d); bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_glossy = False
    o.light_linking.receiver_collection = bpy.data.collections['so-cenario']
    return o


def principal(pos, watts, cor='#fff1de', larg=5.0):
    """O mesmo facho, visto pelo instrumento: cobre a peça inteira por igual."""
    d = bpy.data.lights.new('principal', 'AREA')
    d.energy, d.color, d.shape, d.size = watts, linear(cor)[:3], 'DISK', larg
    o = bpy.data.objects.new('principal', d); bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_glossy = False
    o.light_linking.receiver_collection = bpy.data.collections['so-instrumento']
    return o


def sala(z, polido=0.16, brilho=0.5, tinta=5.0, fundo=30, raio=18):
    """Piso que sobe em curva e vira parede. Onde o facho não chega, a sala tem exatamente a cor da página."""
    perfil = [(-60.0, z), (fundo - raio, z)]
    perfil += [(fundo - raio + raio * math.sin(a), z + raio * (1 - math.cos(a))) for a in np.linspace(0, math.pi / 2, 48)[1:]]
    perfil += [(fundo, z + 90)]
    v = [(x, y, h) for x in (-160, 160) for y, h in perfil]
    n = len(perfil)
    ob = objeto('sala', v, [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)])
    m = material('sala', PAREDE[INST], aspero=polido)
    p = principled(m)
    c = linear(PAREDE[INST])
    p.inputs['Base Color'].default_value = tuple(min(0.8, v * tinta) for v in c[:3]) + (1,)
    p.inputs['Emission Color'].default_value, p.inputs['Emission Strength'].default_value = c, 1.0
    p.inputs['Specular IOR Level'].default_value = brilho
    m.use_backface_culling = False
    ob.data.materials.append(m)
    bpy.data.collections['so-cenario'].objects.link(ob)
    return ob


def abrir():
    """Monta (ou reabre) o instrumento de alta definição, preso ao nó `giro`."""
    arq = os.path.join(comum.TMP, f'vitrine-{INST}.blend')
    if not os.path.exists(arq) or opcao('montar'):
        limpar()
        mod = __import__(INST)
        if INST == 'escaleta':
            partes, _ = mod.montar(32, True)
            mod.serigrafia(partes['corpo'][0])
            partes['corpo'][1].data.materials[0] = partes['corpo'][0].data.materials[0]
        else:
            partes = mod.montar(True)
        if INST == 'gaita':
            mod.gravar(partes['tampa-cima'][0])
        g = no('giro')
        so = bpy.data.collections.new('so-instrumento')
        for obs in partes.values():
            for o in obs:
                o.parent = g
                so.objects.link(o)
        bpy.data.collections.new('so-cenario')
        so.use_fake_user = bpy.data.collections['so-cenario'].use_fake_user = True
        bpy.ops.wm.save_as_mainfile(filepath=arq)
    bpy.ops.wm.open_mainfile(filepath=arq)
    sc = bpy.context.scene
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'CUDA'; p.get_devices()
    for d in p.devices:
        d.use = d.type == 'CUDA'
    sc.cycles.device = 'GPU' if opcao('gpu', '1') == '1' else 'CPU'
    return sc


def eixo(e, graus):
    return Matrix.Rotation(math.radians(graus), 4, e)


# ---------------------------------------------------------------- um cenário por instrumento

PAREDE = {'gaita': '#35111d', 'flauta': '#0c3334', 'escaleta': '#17214a'}


def enquadrar(larga, alta):
    return larga if COMP == 'larga' else alta


def cena_gaita():
    """Cromo é o que ele reflete: caixas de luz de borda nítida e preto entre elas."""
    sala(-1.9, 0.09, 0.36, 6)
    facho((2, -2, 24), (-0.4, -0.6, -1.9), 31, 32000, '#ffcb98', raio=2.8)
    principal((2, -4, 22), 2500)
    painel('crista', (-4, 15, 18), (0, 0, 0), 46, 10, 1.7, '#ffffff', 0.25, (1, 0.12))
    painel('teto', (0, -1.6, 18), (0, -1, 0), 64, 16, 1.5, '#fff6ea', 0.2, (1, 0.45))
    painel('frente', (-3, -15, 6.5), (0, 0, 0.3), 16, 2.2, 3.0, '#ffffff', 0.25)
    painel('esquerda', (-15, 3, 5), (0, 0, 0), 5, 8, 4, '#ffffff', 0.3)
    painel('direita', (14, -6, 5), (0, 0, 0), 9, 7, 2.2, '#f4f8ff', 0.3)
    painel('contorno', (2, 17, 4), (0, 0, 0), 40, 2.4, 7, '#ffffff', 0.3)
    painel('pente', (0, -5, -1.8), (0, -1.5, 0), 26, 1.3, 1.3, '#fff2e2', 0.5)

    def pose(t):
        return eixo('Z', -24 - 32 * t) @ eixo('X', 16 + 4 * t) @ eixo('Y', 5 * t)
    return pose, enquadrar(
        dict(pos=(0, -34, 11), alvo=(0, 0, -0.6), lente=61, dx=-0.2, dy=-0.03),
        dict(pos=(0, -34, 12), alvo=(0, 0, -0.6), lente=104, dx=0, dy=-0.2))


def cena_flauta():
    """Marfim e marrom: uma faixa longa e nítida ao longo do tubo, contraluz fino, a barriga no escuro."""
    sala(-3.3, 0.3, 0.0, 6)
    facho((2, -2, 24), (0, 0.8, -3.3), 31, 23000, '#ffefe0')
    principal((-5, 2, 22), 6000, '#fff0da', 2.5)
    painel('faixa', (0, -9.5, 13), (0, 0, 0), 44, 1.0, 95, '#fffaf2', 0.15, brilho=True)
    painel('frente', (-9, -15, 5), (0, 0, 0), 12, 5, 0.9, '#fff6e8', 0.6)
    painel('contorno', (0, 14, 4), (0, 0, 0), 44, 2.0, 12, '#f4f8ff', 0.3)
    painel('esquerda', (-15, -2, 5), (0, 0, 0), 5, 6, 2, '#ffffff', 0.4)
    painel('direita', (16, -5, 3), (0, 0, 0), 6, 6, 2, '#ffffff', 0.4)

    def pose(t):
        return eixo('Z', -31 - 23 * t) @ eixo('Y', 20 - 2 * t) @ eixo('X', 26 + 12 * t)
    return pose, enquadrar(
        dict(pos=(0, -26, 9.5), alvo=(0, 0, -0.4), lente=40, dx=-0.2, dy=-0.01),
        dict(pos=(0, -26, 10), alvo=(0, 0, -0.4), lente=62, dx=0, dy=-0.2))


def cena_escaleta():
    """Vermelho e marfim: teclas claras por igual, um risco de luz em cada tecla preta e na quina do casco."""
    sala(-2.35, 0.09, 0.4, 5)
    facho((2, -2, 24), (-0.4, -0.6, -2.35), 34, 32000, '#ffe9d2')
    principal((3, -6, 22), 3300, '#fff1de', 4)
    painel('teto', (0, -3, 16), (0, 0, 0), 46, 1.6, 22, '#ffffff', 0.2, brilho=True)
    # Cai só em parte do teclado: ao girar, o brilho atravessa as teclas.
    painel('varre', (-5, 9.5, 15), (0, 0, 0), 15, 5, 8, '#ffffff', 0.85, brilho=True)
    painel('frente', (-5, -16, 2.5), (0, 0, 0), 22, 5, 1.6, '#fff8f0', 0.5)
    painel('contorno', (0, 15, 4), (0, 0, 0), 46, 2.2, 10, '#f4f8ff', 0.3)
    painel('esquerda', (-16, 0, 5), (0, 0, 0), 5, 8, 3, '#ffffff', 0.4)
    painel('direita', (16, -4, 5), (0, 0, 0), 6, 8, 3, '#ffffff', 0.4)

    def pose(t):
        return eixo('Z', -26 - 27 * t) @ eixo('X', 23 + 5 * t) @ eixo('Y', 5 * t) @ Matrix.Translation((0.9, 0, 0.1))
    return pose, enquadrar(
        dict(pos=(0, -34, 12.5), alvo=(0, 0, -0.5), lente=46, dx=-0.178, dy=-0.02),
        dict(pos=(0, -34, 13), alvo=(0, 0, -0.5), lente=73, dx=0, dy=-0.2))


CENAS = {'gaita': cena_gaita, 'flauta': cena_flauta, 'escaleta': cena_escaleta}


def main():
    sc = abrir()
    pose, cam = CENAS[INST]()
    c = camera(cam['pos'], cam['alvo'], cam['lente'])
    c.data.sensor_fit = 'HORIZONTAL'
    c.data.shift_x, c.data.shift_y = cam['dx'], cam['dy']
    esc = float(opcao('escala', '1'))
    r = sc.render
    r.threads_mode, r.threads = 'FIXED', 16
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    r.resolution_x, r.resolution_y, r.resolution_percentage = round(TAM[0] * esc), round(TAM[1] * esc), 100
    r.film_transparent = False
    r.use_persistent_data = True
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '16'
    cy = sc.cycles
    cy.samples = int(opcao('amostras', '64')); cy.seed = 7
    cy.use_adaptive_sampling = False
    cy.use_denoising, cy.denoiser, cy.denoising_prefilter = True, 'OPENIMAGEDENOISE', 'ACCURATE'
    cy.denoising_use_gpu = True
    cy.max_bounces, cy.glossy_bounces, cy.diffuse_bounces = 10, 8, 4
    cy.sample_clamp_indirect = 6
    cy.use_light_tree = True
    giro = bpy.data.objects['giro']
    pasta = os.path.join(comum.TMP, f'{INST}-{COMP}' + opcao('sufixo', '')); os.makedirs(pasta, exist_ok=True)
    lista = opcao('quadros', f'vazio,{MEIO},' + ','.join(str(i) for i in range(N) if i != MEIO))
    for q in lista.split(','):
        t0 = time.time()
        vazio = q == 'vazio'
        for o in bpy.data.collections['so-instrumento'].objects:
            o.hide_render = vazio
        if not vazio:
            giro.matrix_world = pose((int(q) - MEIO) / MEIO)
        r.filepath = os.path.join(pasta, q if vazio else f'{int(q):02d}') + '.exr'
        bpy.ops.render.render(write_still=True)
        print('QUADRO', r.filepath, f'{time.time() - t0:.1f}s', flush=True)


if __name__ == '__main__':
    main()
