"""Ícone do app: um "ô". O anel é a boca de um instrumento em metal polido; o circunflexo, um telhadinho de esmalte damasco.

Uso: blender -b --factory-startup -P icone.py -- v=a,b,c lado=1024 amostras=200
A câmera olha quase de frente: o desenho precisa ser lido a 32 px antes de ser bonito a 512.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import pecas  # noqa: E402  (também põe a pasta de cima no caminho)
import comum as c  # noqa: E402
from pecas import Nos, R, chapa, filete, laca, metal, mover, opcao, torno, tubo  # noqa: E402

VINHO, DAMASCO = '#35111d', '#ffb37a'


OURO = '#f6cf8d'


def boca(r, larg, prof, corneta):
    """Anel polido e furo de verdade. `corneta` troca a calha chanfrada pela campana, que cai em curva para o escuro."""
    ouro = metal(OURO, 0.15)
    fora = r + larg
    if corneta:
        # Campana: cordão na borda e a parede que mergulha cada vez mais em pé.
        curva = [(fora - 0.2 - (larg - 0.2) * math.sin(R(q)), 0.3 - 0.62 * (1 - math.cos(R(q)))) for q in range(0, 91, 5)]
        perfil = [(fora, 0), (fora, 0.36, 0.14), (fora - 0.1, 0.52, 0.12), (fora - 0.22, 0.4, 0.05)] + curva + [(r, -prof)]
    else:
        perfil = [(fora, 0), (fora, 0.42, 0.1), (fora - 0.09, 0.52, 0.07), (fora - 0.17, 0.5, 0.05), (fora - 0.21, 0.4, 0.03), (r + 0.09, 0.14, 0.12), (r, 0.08, 0.06), (r, -prof)]
    torno('boca', perfil, ouro, 360, 12, 50)
    escuro = Nos('escuro').bsdf(Base_Color='#1c0a0e', Roughness=0.8, Specular_IOR_Level=0.1).m
    torno('poco', [(0, -prof), (r, -prof)], escuro, 128)
    torno('manga', [(r - 0.004, -0.34 if corneta else -0.1), (r - 0.004, -prof)], escuro, 200)


def telhado(w, h, e, alt, y):
    """Circunflexo: duas águas de esmalte grosso, com chanfro largo que pega a luz do alto."""
    n = math.hypot(w, h)
    dx, dy = e * h / n, e * w / n
    pts = filete([(-w - dx / 2, dy / 2 - 0.02, e * 0.46), (-w + dx / 2, -dy / 2 - 0.02, e * 0.46), (0, h - e * n / w / 2, 0.06), (w - dx / 2, -dy / 2 - 0.02, e * 0.46), (w + dx / 2, dy / 2 - 0.02, e * 0.46), (0, h + e * n / w / 2, 0.2)], 16, True)
    return mover(chapa('chapeu', pts, alt, laca(DAMASCO, 0.35, 1.0, 0.0), 0.13, 12, 40), (0, y, alt / 2 + 0.12))


def main(v):
    c.limpar(); pecas._feitos.clear()
    n = Nos('parede'); n.bsdf(Base_Color='#34101b', Roughness=0.7, Specular_IOR_Level=0.2)
    r, larg = dict(a=(0.84, 0.6), b=(0.98, 0.46), c=(0.74, 0.7))[v]
    # A parede tem o furo da boca: a profundidade é real.
    chapa('parede', [[(-14, -14), (14, -14), (14, 14), (-14, 14)], pecas.disco(r + 0.1, 200)], 0.04, n.m, 0.0)
    boca(r, larg, 1.6, v == 'c')
    topo = r + larg
    if v == 'b':
        q = [(1.12 * math.sin(R(a)), topo - 0.42 + 1.12 * math.cos(R(a)), 0.36) for a in range(-50, 51, 4)]
        esm = laca(DAMASCO, 0.35, 1.0, 0.0)
        tubo('chapeu', q, 0.25, esm, liso=False, lados=20)
        for s in (0, -1):
            mover(torno('ponta', [(0.25 * math.cos(R(a)), 0.25 * math.sin(R(a))) for a in range(-90, 91, 6)], esm, 96), q[s])
    else:
        telhado(1.12, 0.7 if v == 'a' else 0.74, 0.5 if v == 'a' else 0.56, 0.46, topo + 0.36)
    # Estúdio de frente: arco claro no alto, corte escuro no meio, contraluz quente.
    c.mundo_hdri('studio_small_09.hdr', 0.5, 215, 0.2)

    def L(nome, pos, larg_, alt, forca, cor='#ffffff', borda=0.5, **k):
        c.luz(nome, pos, (0, 0.3, 0), larg_, alt, forca, cor, borda, **k)
    L('chave', (-6, 7, 8), 7, 7, 13.0, '#fff1e2', 0.5)
    L('teto', (1, 11, 5), 14, 3, 6.0, '#ffffff', 0.5, difusa=False)
    L('direita', (10, 1, 5), 2.5, 10, 13.0, '#ffe4d2', 0.4, difusa=False)
    L('esquerda', (-10, -3, 4), 2.0, 9, 11.0, '#ffffff', 0.4, difusa=False)
    L('baixo', (0, -10, 5), 11, 2.6, 7.0, '#ffd9bf', 0.6, difusa=False)
    # Painel atrás da câmera: enche o ouro de claro, para o anel não virar oliva a 32 px.
    L('frontal', (0, 2, 17), 15, 15, 2.6, '#fff0da', 0.7, difusa=False)
    # Sombra dura e curta: assenta a peça na parede.
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); bpy.context.scene.collection.objects.link(sol)
    sol.data.energy, sol.data.angle = 1.6, R(10); sol.rotation_euler = Vector((3.2, -5.4, -9)).to_track_quat('-Z', 'Y').to_euler()
    # Enquadra pelo desenho inteiro; `cheio` é quanto da altura ele ocupa (menor no ícone recortável).
    baixo, alto = -topo, topo + (1.42 if v != 'b' else 1.12)
    meio = (baixo + alto) / 2
    cam = c.camera((0, meio - 1.9, 14), (0, meio, 0.1), 85)
    cam.data.lens = 36 * math.hypot(1.9, 13.9) / (alto - baixo) * float(opcao('cheio', '0.86'))
    lado = int(opcao('lado', '512'))
    c.fotografar('icone-' + v + opcao('sufixo', ''), lado, lado, int(opcao('amostras', '96')), float(opcao('ev', '0')))


for v in opcao('v', 'a,b,c').split(','):
    main(v)
