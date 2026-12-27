"""Do EXR linear ao quadro tratado: tom, bordas na cor exata da parede e fundo idêntico em todos os quadros.

blender -b --factory-startup -P vitrine_tom.py -- inst=gaita comp=larga [medir=1]
"""
import json
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import *  # noqa: F403
import comum


def ler(arq):
    im = bpy.data.images.load(arq); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1, :, :3].copy()


def gravar_png(arq, a):
    h, w = a.shape[:2]
    im = bpy.data.images.new('saida', w, h, alpha=False); im.colorspace_settings.name = 'Non-Color'
    b = np.ones((h, w, 4), np.float32); b[..., :3] = a[::-1]
    im.pixels.foreach_set(b.ravel()); im.filepath_raw = arq; im.file_format = 'PNG'; im.save()
    bpy.data.images.remove(im)


def borrar(a, s):
    """Borrão gaussiano separável, com a borda repetida."""
    r = int(3 * s); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for eixo in (0, 1):
        p = [(0, 0)] * 3; p[eixo] = (r, r)
        c = np.pad(a, p, 'edge'); n = c.shape[eixo] + len(k) - 1
        f = np.fft.irfft(np.fft.rfft(c, n, axis=eixo) * np.fft.rfft(k, n).reshape([-1 if i == eixo else 1 for i in range(3)]), n, axis=eixo)
        a = np.take(f, np.arange(2 * r, 2 * r + a.shape[eixo]), eixo).astype(np.float32)
    return a


def tom(x):
    """Curva de foto: reta até 0,72 e um ombro suave até o branco."""
    x = np.maximum(x, 0); j = 0.72
    y = np.where(x < j, x, j + (1 - j) * (1 - np.exp(-(x - j) / (1 - j) * 0.9)))
    return np.where(y <= 0.0031308, y * 12.92, 1.055 * np.maximum(y, 1e-6) ** (1 / 2.4) - 0.055)


PAREDE = {'gaita': '#35111d', 'flauta': '#0c3334', 'escaleta': '#17214a'}


def rampa(x):
    x = np.clip(x, 0, 1)
    return x * x * x * (x * (x * 6 - 15) + 10)


def main():
    inst, comp = opcao('inst', 'gaita'), opcao('comp', 'larga')
    pasta = os.path.join(comum.TMP, f'{inst}-{comp}' + opcao('sufixo', ''))
    nomes = sorted(f[:-4] for f in os.listdir(pasta) if f.endswith('.exr') and f != 'vazio.exr')
    cru = ler(os.path.join(pasta, 'vazio.exr')); h, w = cru.shape[:2]
    parede = np.array(linear(PAREDE[inst])[:3], np.float32)
    x, y = np.linspace(0, 1, w, dtype=np.float32)[None, :, None], np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    # A poça de luz morre antes das bordas: ali a imagem é a cor da parede, sem um nível de diferença.
    esq, dir_, cima, baixo = (0.3, 0.09, 0.3, 0.16) if comp == 'larga' else (0.22, 0.22, 0.16, 0.36)
    poca = rampa((x - (0.18 if comp == 'larga' else 0.02)) / esq) * rampa((0.985 - x) / dir_) * rampa((y - 0.02) / cima) * rampa((0.985 - y) / baixo)
    base = borrar(cru, h / 60)
    alvo = parede + np.maximum(base - parede * 1.1, 0) * poca
    # O que o instrumento muda na sala (ele mesmo, sombra e reflexo) entra por soma, e some no último centímetro.
    f = 0.05 if comp == 'larga' else 0.04
    janela = rampa((x - 0.01) / f) * rampa((0.99 - x) / f) * rampa((y - 0.01) / f) * rampa((0.99 - y) / (f if comp == 'larga' else 0.25))
    fim = {'larg': w, 'alt': h, 'x0': w, 'y0': h, 'x1': 0, 'y1': 0}
    for f in nomes:
        r = ler(os.path.join(pasta, f + '.exr')); d = r - base
        # Onde nada mudou, o fundo é o mesmo em todos os quadros: zero cintilação.
        k = rampa((borrar(np.abs(d).max(2, keepdims=True), h / 300) / (base.max(2, keepdims=True) + 0.01) - 0.012) / 0.05) * janela
        # Sombra: volta à cor da parede, nunca abaixo dela. Só o próprio instrumento é mais escuro que a sala.
        escuro = np.where(r > parede, parede + (r - parede) * poca, r)
        a = alvo + (np.where(d < 0, np.minimum(escuro, alvo), alvo + d) - alvo) * k
        vivo = np.where(k[..., 0] > 0.02)
        fim['x0'], fim['x1'] = min(fim['x0'], int(vivo[1].min())), max(fim['x1'], int(vivo[1].max()) + 1)
        fim['y0'], fim['y1'] = min(fim['y0'], int(vivo[0].min())), max(fim['y1'], int(vivo[0].max()) + 1)
        a = tom(a)
        (np.clip(a, 0, 1) * 65535 + 0.5).astype('<u2').tofile(os.path.join(pasta, f + '.u16'))
        if opcao('medir'):
            gravar_png(os.path.join(pasta, f + '.png'), a)
        print('TOM', f, flush=True)
    json.dump(fim, open(os.path.join(pasta, 'fim.json'), 'w'))


main()
