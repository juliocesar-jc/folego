"""O metrônomo do palco: de frente e em três camadas, para a haste balançar e o peso subir na tela.

Uso: blender -b --factory-startup -P palco.py -- escala=1 amostras=200
Sai metronomo-corpo, metronomo-haste e metronomo-peso, todos do mesmo ponto de vista, e a linha MEDIDAS com o eixo.
"""
import os
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pecas as p  # noqa: E402
import treino  # noqa: E402

EIXO = Vector((0, -0.72, 1.06))
# De perto a haste entraria na madeira do pé e do tampo: ela vem um pouco para a frente.
FRENTE = Vector((0, -0.24, 0))
MOVEIS = ('haste', 'eixo', 'peso')

p.c.limpar()
treino.metronomo()
bpy.context.view_layer.update()
for o in p.todas():
    if o.name in MOVEIS:
        # A peça nasce no meio da batida; aqui ela volta para o prumo, e quem a inclina é a tela.
        o.matrix_world = p.Matrix.Translation(EIXO + FRENTE) @ p.Matrix.Rotation(-p.R(17), 4, 'Y') @ p.Matrix.Translation(-EIXO) @ o.matrix_world
bpy.context.view_layer.update()


def na_escala(u, v):
    q = (0.02 + v * 2.74) / 2.78
    return ((u - 0.5) * 2 * (0.845 - q * 0.495), -0.465 + q * 0.36, 1.0 + q * 2.78)


# De frente, os números espremidos no alto da escala apareceriam: aqui a impressão tem uma largura só, e a madeira corta a sobra.
bpy.data.objects.remove(next(o for o in p.todas() if o.name == 'escala'))
placa = p.folha('escala', na_escala, 40, 60, p.impresso('escala'), 0)
uv = placa.data.uv_layers['uv0'].data
for lp in placa.data.loops:
    v = placa.data.vertices[lp.vertex_index].co
    uv[lp.index].uv = (0.5 + v.x / (2 * 0.845), uv[lp.index].uv[1])

camadas = {'corpo': [o for o in p.todas() if o.name not in MOVEIS], 'haste': [o for o in p.todas() if o.name in ('haste', 'eixo')], 'peso': [o for o in p.todas() if o.name == 'peso']}
revelar = p.c.fotografar


def em_camadas(nome, larg, alt, amostras, exposicao=0.0, *resto):
    if nome.endswith('-sombra'):
        return revelar(nome, larg, alt, amostras, exposicao, *resto)
    cam = bpy.context.scene.camera
    r = bpy.context.scene.render
    r.resolution_x, r.resolution_y = larg, alt

    def na_foto(v):
        q = world_to_camera_view(bpy.context.scene, cam, Vector(v))
        return round(q.x, 5), round(1 - q.y, 5)

    def escala(v):
        return na_foto(na_escala(0.5, v))
    # Deslocar a lente não atualiza a matriz da câmera sozinho.
    bpy.context.view_layer.update()
    peso = camadas['peso'][0]
    cantos = [na_foto(peso.matrix_world @ v.co) for v in peso.data.vertices]
    print('MEDIDAS eixo', na_foto(EIXO + FRENTE), 'linha40', escala(1 - 150 / 1700), 'linha208', escala(1 - 1566 / 1700),
          'peso', min(y for _, y in cantos), max(y for _, y in cantos), flush=True)
    for camada, pecas in camadas.items():
        for o in p.todas():
            if o.get('estudio'):
                continue
            # O corpo é fotografado sem a haste; ela é fotografada com o corpo invisível, que ainda aparece no reflexo do latão.
            o.hide_render = o.name in MOVEIS and o not in pecas
            o.visible_camera = o in pecas
        for o in bpy.context.scene.objects:
            if o.name.startswith('extra'):
                o.hide_render = camada == 'corpo'
        revelar(f'metronomo-{camada}', larg, alt, amostras, exposicao, *resto)
    for o in p.todas():
        if o.name in MOVEIS:
            o.hide_render = True


p.c.fotografar = em_camadas
p.fotografar('metronomo-corpo', direcao=p.direcao(0, 7), lente=135, cheio=0.9,
             # Só para o latão do peso, que de frente refletiria o escuro atrás da câmera.
             extra=[((-0.9, -11.5, 0.9), 2.6, 2.6, 3.4), ((5, -12, 1), 3, 4, 2.5)])
