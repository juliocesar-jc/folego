"""O pandeiro da tela Improvisar: de frente, com uma platinela por compasso da volta.

Uso, com ARTE_TMP e ARTE_HDRI como em scripts/arte/LEIA.md:
  blender -b --factory-startup -P blender/objetos/roda.py -- escala=1 amostras=200
Sai pandeiro-corpo e pandeiro-4, -8 e -12, do mesmo ponto de vista. As platinelas ficam em outra camada
para a tela acender uma por vez. Depois: node revelar-roda.mjs
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pecas as p  # noqa: E402
import banda  # noqa: E402

VOLTAS = (4, 8, 12)
r, h, e = 1.4, 0.42, 0.085

p.c.limpar()
p.torno('aro', [(r - e, -h / 2), (r, -h / 2, 0.025), (r, h / 2, 0.025), (r - e, h / 2, 0.012), (r - e, -h / 2)], p.madeira('nogueira', 'z', 0.9), 240)
p.torno('pele', [(0, h / 2 + 0.03), (r - 0.05, h / 2 + 0.03, 0.03), (r + 0.022, h / 2, 0.05), (r + 0.022, h / 2 - 0.115), (r + 0.004, h / 2 - 0.115), (r - 0.02, h / 2 - 0.02), (0, h / 2 + 0.012)][::-1], banda.pele(), 240)
p.torno('anel', [(r + 0.018, h / 2 - 0.15), (r + 0.075, h / 2 - 0.15, 0.02), (r + 0.075, h / 2 - 0.04, 0.02), (r + 0.018, h / 2 - 0.04), (r + 0.018, h / 2 - 0.15)], p.aco(0.14), 240)
corpo = p.todas()

platinelas = {}
for n in VOLTAS:
    antes = set(p.todas())
    raio = {4: 0.34, 8: 0.32, 12: 0.29}[n]
    k = raio / 0.235
    for i in range(n):
        # O compasso 1 fica no alto e a volta anda como um relógio.
        a = math.radians(90 - i * 360 / n)
        x, y = math.cos(a) * (r + 0.05), math.sin(a) * (r + 0.05)
        for z, vira, torto in ((-0.12, 0, 6 - 3 * (i % 4)), (0.02, 180, -5 + 3 * (i % 3))):
            pl = p.torno(f'platinela{n}', [(0.018, 0.034), (0.1 * k, 0.034, 0.03), (0.15 * k, 0.0, 0.02), (0.235 * k, 0.008), (0.235 * k, 0.016), (0.15 * k, 0.01, 0.02), (0.1 * k, 0.045, 0.03), (0.018, 0.045), (0.018, 0.034)], p.latao(0.2), 96)
            p.mover(pl, (x, y, z), (vira + torto, torto * 0.7, 40 * i))
    platinelas[n] = [o for o in p.todas() if o not in antes]
p.mover(p.todas(), giro=(90, 0, 0))
p.assentar()

revelar = p.c.fotografar


def em_camadas(nome, larg, alt, amostras, exposicao=0.0, *resto):
    so = p.opcao('so')
    # A oficina deixa espaço embaixo para a sombra; aqui o centro da pele é o centro da foto.
    bpy.context.scene.camera.data.shift_y += 0.02
    for camada in ('corpo', *VOLTAS):
        if so and str(camada) not in so.split(','):
            continue
        for n, pecas in platinelas.items():
            for o in pecas:
                o.hide_render = n != camada
        for o in corpo:
            # Fotografada sozinha, a platinela ainda some atrás do aro.
            o.is_holdout = camada != 'corpo'
        revelar(f'pandeiro-{camada}', larg, alt, amostras, exposicao, *resto)


p.c.fotografar = em_camadas
p.fotografar('pandeiro', direcao=p.direcao(0, 0), cheio=0.985, lente=135, exposicao=-0.1, sombra=False,
             # De frente, o latão refletiria o escuro atrás da câmera.
             extra=[((0, -15, 5), 9, 5, 3.2), ((-7, -13, -2), 3, 8, 2.2)])
