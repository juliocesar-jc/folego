"""Modela e fotografa. Uso: blender -b --factory-startup -P fotos.py -- so=metronomo,fones escala=0.4 amostras=64"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pecas  # noqa: E402
import treino  # noqa: E402

TODOS = dict(treino.OBJETOS)
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mais.py')):
    import mais
    TODOS.update(mais.OBJETOS)
import banda
import estudo
TODOS.update(banda.OBJETOS)
TODOS.update(estudo.OBJETOS)

for nome in (pecas.opcao('so') or ','.join(TODOS)).split(','):
    pecas.c.limpar()
    pecas._feitos.clear()
    try:
        pecas.fotografar(nome, **(TODOS[nome]() or {}))
    except Exception:
        print('FALHOU', nome, flush=True); traceback.print_exc()
