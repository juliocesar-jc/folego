"""O que representa o acompanhamento."""
import math

from pecas import Nos, R, aco, assentar, bloco, chanfrar, direcao, furar, latao, madeira, mover, todas, torno, tubo


def pele():
    """Couro cru de cabra: manchas largas, fibra fina e a borda queimada pelo uso."""
    n = Nos('pele')
    co = n.coord()
    larga = n.no('TexNoise', Vector=co, Scale=1.1, Detail=5.0, Roughness=0.62, Distortion=0.5)
    fina = n.no('TexNoise', Vector=co, Scale=30.0, Detail=5.0, Roughness=0.7)
    base = n.mistura(n.faixa(larga, 0.36, 0.68, 0.0, 0.5), '#f0dfbd', '#c79f66')
    base = n.mistura(n.faixa(fina, 0.35, 0.7, 0.0, 0.14), base, '#8a6236')
    s = n.t.nodes.new('ShaderNodeSeparateXYZ'); n.t.links.new(co, s.inputs[0])
    raio = n.conta('SQRT', n.conta('ADD', n.conta('MULTIPLY', s.outputs[0], s.outputs[0]), n.conta('MULTIPLY', s.outputs[1], s.outputs[1])))
    base = n.mistura(n.faixa(raio, 0.95, 1.42, 0.0, 0.42), base, '#9a6a34')
    n.bsdf(Base_Color=base, Roughness=n.faixa(larga, 0.3, 0.7, 0.36, 0.5), Coat_Weight=0.15, Coat_Roughness=0.25, Normal=n.relevo(fina, 0.004, 0.3))
    return n.m


def pandeiro():
    """Banda. Pandeiro de aro de madeira com cinco pares de platinelas, em pé, a pele virada para a luz."""
    r, h, e = 1.4, 0.5, 0.085
    aro = torno('aro', [(r - e, -h / 2), (r, -h / 2, 0.025), (r, h / 2, 0.025), (r - e, h / 2, 0.012), (r - e, -h / 2)], madeira('nogueira', 'z', 0.9), 220)
    vaos = [36 + 72 * k for k in range(5)]
    for a in vaos:
        furar(aro, bloco('vao', (0.5, 0.62, 0.27), latao(), 0.05, (r * math.cos(R(a)), r * math.sin(R(a)), -0.03), (0, 0, a)))
    chanfrar(aro, 0.012)
    # Pele esticada por cima do aro, com a aba presa pelo anel.
    torno('pele', [(0, h / 2 + 0.03), (r - 0.05, h / 2 + 0.03, 0.03), (r + 0.022, h / 2, 0.05), (r + 0.022, h / 2 - 0.115), (r + 0.004, h / 2 - 0.115), (r - 0.02, h / 2 - 0.02), (0, h / 2 + 0.012)][::-1], pele(), 220)
    torno('anel', [(r + 0.018, h / 2 - 0.15), (r + 0.07, h / 2 - 0.15, 0.018), (r + 0.07, h / 2 - 0.05, 0.018), (r + 0.018, h / 2 - 0.05), (r + 0.018, h / 2 - 0.15)], aco(0.14), 220)
    for k in range(5):
        # Tirante: gancho no anel, haste e porca embaixo.
        g = [
            tubo('gancho', [(r + 0.045, 0, h / 2 - 0.035), (r + 0.11, 0, h / 2 - 0.03), (r + 0.11, 0, h / 2 - 0.12), (r + 0.11, 0, -h / 2 + 0.03)], 0.022, aco(0.16)),
            mover(torno('porca', [(0, 0), (0.05, 0, 0.012), (0.05, 0.13, 0.012), (0, 0.13)], latao(), 6, 3), (r + 0.11, 0, -h / 2 + 0.02)),
            bloco('garra', (0.13, 0.13, 0.1), aco(0.2), 0.02, (r + 0.05, 0, -h / 2 + 0.09), seg=3),
        ]
        mover(g, giro=(0, 0, 72 * k))
    for i, a in enumerate(vaos):
        x, y = math.cos(R(a)) * (r - e / 2), math.sin(R(a)) * (r - e / 2)
        tubo('pino', [(x, y, -0.19), (x, y, 0.13)], 0.016, aco(0.2), liso=False)
        # Cada par solto do seu jeito, como fica na mão de quem toca.
        for z, vira, torto in ((-0.075, 0, 5 - 3 * (i % 3)), (0.02, 180, -4 + 2 * (i % 4))):
            p = torno('platinela', [(0.018, 0.034), (0.1, 0.034, 0.03), (0.15, 0.0, 0.02), (0.235, 0.008), (0.235, 0.016), (0.15, 0.01, 0.02), (0.1, 0.045, 0.03), (0.018, 0.045), (0.018, 0.034)], latao(0.2), 96)
            mover(p, (x, y, z), (vira + torto, torto * 0.7, 40 * i))
    mover(todas(), giro=(0, 0, 11))
    mover(todas(), giro=(72, 0, -43))
    assentar()
    return dict(direcao=direcao(8, 16))


OBJETOS = dict(pandeiro=pandeiro)
