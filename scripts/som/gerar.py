"""
Monta os sons do app a partir de gravações livres: python3 scripts/som/gerar.py FONTES [ffmpeg [banco...]]
Cada banco vira um MP3 só (public/som/v1) e uma tabela com onde cada som começa (src/assets/som.json). Precisa de numpy.
"""
import json, os, re, struct, subprocess, sys, tempfile
import numpy as np

SR = 44100
GAP = 0.08        # silêncio entre dois sons: nenhum invade o outro
PULSE = 0.05      # estalo de referência: cada navegador decodifica o MP3 com um atraso diferente
FONTES, FFMPEG = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'ffmpeg')
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
SAIDA = os.path.join(RAIZ, 'public/som/v1')
T = 'vcsl/'
KEYS = {'C': 0, 'Cs': 1, 'D': 2, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'B': 11}


def ler(p):
    b = open(p, 'rb').read()
    i, f, d = 12, None, b''
    while i + 8 <= len(b):
        k, n = b[i:i + 4], struct.unpack('<I', b[i + 4:i + 8])[0]
        if k == b'fmt ':
            f = struct.unpack('<HHIIHH', b[i + 8:i + 24])
        if k == b'data':
            d = b[i + 8:i + 8 + n]
        i += 8 + n + (n & 1)
    ch, sr, bits = f[1], f[2], f[5]
    if bits == 24:
        a = np.frombuffer(d[:len(d) // 3 * 3], np.uint8).reshape(-1, 3).astype(np.int32)
        x = (((a[:, 0] | a[:, 1] << 8 | a[:, 2] << 16) ^ 0x800000) - 0x800000) / 8388608
    else:
        x = np.frombuffer(d[:len(d) // 2 * 2], '<i2') / 32768
    return x[:len(x) // ch * ch].reshape(-1, ch).mean(1), sr


def mudar(x, de, para):
    """Troca a taxa pelo espectro: sem chiado de dobra."""
    if de == para:
        return x
    n = int(round(len(x) * para / de))
    f = np.fft.rfft(x)
    g = np.zeros(n // 2 + 1, complex)
    k = min(len(f), len(g))
    g[:k] = f[:k]
    return np.fft.irfft(g, n) * n / len(x)


def altura(x, perto):
    """Nota exata, procurada em volta da que o nome do arquivo diz."""
    f0 = 440 * 2 ** ((perto - 69) / 12)
    n = min(16384, len(x) // 2)
    achadas = []
    for s in range(int(SR * 0.25), max(int(SR * 0.25) + 1, min(len(x), int(SR * 2.4)) - n), n // 2):
        f = np.fft.rfft(x[s:s + n] * np.hanning(n), 2 * n)
        r = np.fft.irfft(np.abs(f) ** 2)
        a, b = int(SR / f0 * 0.94), int(SR / f0 * 1.06) + 2
        i = a + int(np.argmax(r[a:b]))
        d = r[i - 1] - 2 * r[i] + r[i + 1]
        achadas.append(SR / (i + (0 if d == 0 else 0.5 * (r[i - 1] - r[i + 1]) / d)))
    return 69 + 12 * np.log2(np.median(achadas) / 440) if achadas else float(perto)


def limpar(x, corte):
    """Tira o ronco abaixo da nota."""
    f = np.fft.rfft(x)
    hz = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f * np.clip((hz - corte * 0.6) / (corte * 0.3), 0, 1), len(x))


def escurecer(x, teto=12500):
    """Tira o que passa do teto: ao mudar a altura, o navegador espelharia esse agudo em cima da nota."""
    f = np.fft.rfft(x)
    hz = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f * np.clip((teto * 1.12 - hz) / (teto * 0.12), 0, 1), len(x))


def arejar(x, hz, quanto):
    """Baixa o chiado entre os harmônicos sem apagar: um pouco de ar é o que faz a flauta soar soprada."""
    f = np.fft.rfft(x)
    eixo = np.fft.rfftfreq(len(x), 1 / SR)
    longe = np.abs(eixo - np.maximum(1, np.round(eixo / hz)) * hz)
    return np.fft.irfft(f * (quanto + (1 - quanto) * np.clip((110 - longe) / 50, 0, 1)), len(x))


def nivel(x, janela=0.05):
    n = max(1, int(SR * janela))
    c = np.cumsum(np.concatenate([[0], np.pad(x, (n // 2, n - n // 2), 'edge') ** 2]))
    return np.sqrt(np.maximum(1e-12, (c[n:] - c[:-n]) / n))[:len(x)]


def ouvido(x):
    """Volume como o ouvido sente: grave e agudo extremos pesam menos."""
    f = np.abs(np.fft.rfft(x)) ** 2
    hz = np.fft.rfftfreq(len(x), 1 / SR) ** 2
    a = (12194 ** 2 * hz ** 2) / ((hz + 20.6 ** 2) * np.sqrt((hz + 107.7 ** 2) * (hz + 737.9 ** 2)) * (hz + 12194 ** 2) + 1e-9)
    return np.sqrt(2 * np.sum(f * a ** 2)) / len(x) * 1.26


def comeco(x, limiar=0.04):
    e = nivel(x, 0.004)
    return max(0, int(np.argmax(e > e[:int(SR * 1.5)].max() * limiar)) - int(SR * 0.004))


def bordas(x, entra=0.002, sai=0.03):
    x = x.copy()
    a, b = int(SR * entra), int(SR * sai)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


def sustentar(x, de, ate, emenda=0.16, liso=0.25):
    """Acha dois pontos iguais da nota e funde um no outro: ela dura o quanto precisar, sem estalo."""
    a, b, m = int(SR * de), int(SR * ate), int(SR * emenda)
    b = min(b, len(x) - int(SR * 0.1))
    if liso:
        # A pessoa não sopra igual por três segundos; o app precisa que a volta não se perceba.
        e = nivel(x, liso)
        alvo = np.median(e[a:b])
        ganho = np.clip(alvo / e, 0.4, 2.5)
        ganho[:a - m] = 1 + (ganho[:a - m] - 1) * np.linspace(0, 1, a - m) ** 2
        x = x * ganho
    # Vibrato e sopro mudam a onda: vale procurar o começo e o fim da volta em trechos largos.
    melhor, onde, inicio = -2.0, b, a
    c0, c1 = max(a + int(SR * 0.7), b - int(SR * 0.9)), b
    trecho = x[c0 - m:c1]
    soma = np.cumsum(np.concatenate([[0], trecho ** 2]))
    forca = np.sqrt(soma[m:] - soma[:-m]) + 1e-9
    n = 1 << int(np.ceil(np.log2(len(trecho) + m)))
    F = np.fft.rfft(trecho, n)
    for ini in range(a - int(SR * 0.25), a + int(SR * 0.45), int(SR * 0.012)):
        molde = x[ini - m:ini]
        q = np.fft.irfft(F * np.conj(np.fft.rfft(molde, n)), n)[:len(forca)] / forca / (np.linalg.norm(molde) + 1e-9)
        i = int(np.argmax(q))
        if q[i] > melhor:
            melhor, onde, inicio = float(q[i]), c0 + i, ini
    a = inicio
    molde = x[a - m:a]
    t = np.linspace(0, 1, m)
    # Quanto mais parecidas as duas pontas, menos ganho é preciso no meio da fusão.
    sobe, desce = np.sin(t * np.pi / 2) ** (1 + melhor), np.cos(t * np.pi / 2) ** (1 + melhor)
    y = x[:onde].copy()
    y[-m:] = y[-m:] * desce + molde * sobe
    return np.concatenate([y, y[a:a + int(SR * 0.05)]]), a, onde, melhor


def grave(p):
    return os.path.join(FONTES, p)


class Banco:
    def __init__(self, nome, taxa):
        self.nome, self.taxa, self.partes, self.sons, self.t = nome, taxa, [], [], 0
        p = np.zeros(int(SR * PULSE * 2))
        i = int(SR * PULSE)
        # Agudo demais o MP3 apagaria: um pico de 2 kHz sobrevive inteiro.
        t = np.arange(-20, 21) / SR
        p[i - 20:i + 21] = 0.95 * np.cos(2 * np.pi * 2000 * t) * np.hanning(41)
        self.por(p)

    def por(self, x):
        self.partes += [x, np.zeros(int(SR * GAP))]
        onde = self.t
        self.t += len(x) + int(SR * GAP)
        return onde

    def som(self, x, **mais):
        pico = np.abs(x).max()
        if pico > 0.95:
            x = np.tanh(x / pico * 1.1) * 0.95 / np.tanh(1.1)
        onde = self.por(x)
        self.sons.append({'at': round(onde / SR, 8), 'long': round(len(x) / SR, 4), **{k: (round(v, 4) if isinstance(v, float) else v) for k, v in mais.items()}})

    def gravar(self):
        x = np.concatenate(self.partes)
        with tempfile.NamedTemporaryFile(suffix='.raw', delete=False) as f:
            f.write((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        fim = os.path.join(SAIDA, self.nome + '.mp3')
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', f.name, '-codec:a', 'libmp3lame', '-b:a', self.taxa, '-map_metadata', '-1', fim], check=True)
        os.unlink(f.name)
        print(f'{self.nome}: {len(self.sons)} sons, {self.t / SR:.0f} s, {os.path.getsize(fim) / 1024:.0f} KB')
        return self.sons


def soprado(banco, arquivos, de=0.9, ate=2.6, alvo=0.11, liso=0.25, teto=12500, ar=None):
    lidos = []
    for p, midi in arquivos:
        x, sr = ler(grave(p))
        x = mudar(x, sr, SR)
        hz = 440 * 2 ** ((midi - 69) / 12)
        x = escurecer(limpar(x, hz), teto)
        if ar:
            x = arejar(x, 440 * 2 ** ((altura(x, midi) - 69) / 12), ar if midi < 86 else ar * 0.45)
        x = x[comeco(x, 0.12):]
        # Sopro que demora a firmar chegaria atrasado na música: a nota já entra quase formada.
        e = nivel(x, 0.01)
        firme = int(np.argmax(e > np.median(e[int(SR * 0.3):int(SR * 0.9)]) * 0.7))
        x = x[max(0, firme - int(SR * 0.042)):][:int(SR * (ate + 0.5))]
        lidos.append((midi, x, ouvido(x[int(SR * 0.3):int(SR * 1.8)])))
    for midi, x, forte in sorted(lidos, key=lambda s: s[0]):
        y, a, b, igual = sustentar(x * alvo / forte, de, ate, liso=liso)
        y = y * alvo / ouvido(y[int(SR * 0.3):min(int(SR * 1.8), b)])
        e = nivel(y, 0.01)
        demora = int(np.argmax(e > np.median(e[int(SR * 0.3):int(SR * 0.9)]) * 0.7)) / SR
        banco.som(bordas(y, entra=0.012, sai=0.02), midi=float(altura(y, midi)), loop=[round(a / SR, 8), round(b / SR, 8)])
        print(f'  {midi} emenda {igual:.3f} ataque {demora * 1000:.0f} ms')


def batida(banco, nome, p, alvo, longo=0.6, corte=40, piso=0.004):
    x, sr = ler(grave(p))
    x = limpar(mudar(x, sr, SR), corte)
    x = x[comeco(x, 0.06):]
    e = nivel(x, 0.02)
    vivo = np.nonzero(e > e.max() * piso)[0]
    x = x[:min(int(SR * longo), (vivo[-1] if len(vivo) else len(x)) + 1)]
    x = x * alvo / np.abs(x).max()
    banco.som(bordas(x, entra=0.0005, sai=min(0.25, len(x) / SR * 0.5)), name=nome)


def nota(p, some):
    m = re.search(r'([A-G]s?)(-?\d)', p)
    return KEYS[m[1]] + 12 * (int(m[2]) + 1) + some


def gaita():
    g = Banco('gaita', '112k')
    H = 'vcsl/Hohner-Special20'
    c = [(f'{H}_Normal_{n}.wav', nota(n, 12)) for n in ['C3', 'E3', 'C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6']]
    f = [(f'{H}-F_Accented_{n}.wav', nota(n, 12)) for n in ['F3', 'A3', 'F4', 'A4', 'F5', 'F6']]
    soprado(g, c + [(f'{H}_Soft_G3.wav', 67)] + f)
    return g


def flauta():
    r = Banco('flauta', '112k')
    soprado(r, [(f'vcsl/SopRecorder_Sus_{n}_rr1_Main.wav', nota(n, 12)) for n in ['C4', 'D4', 'E4', 'Fs4', 'Gs4', 'As4', 'C5', 'D5', 'E5', 'Fs5', 'G5', 'As5', 'C6']], ate=3.4, liso=0.2, teto=9000, ar=0.6)
    return r


def escaleta_():
    m = Banco('escaleta', '112k')
    escaleta(m)
    return m


def violao():
    v = Banco('violao', '96k')
    V = 'violao/SpanishClassicalGuitar-SFZ-20190618/samples/'
    for n, midi in [('E2', 40), ('G2', 43), ('A2', 45), ('C3', 48), ('D3', 50), ('E3', 52), ('G3', 55), ('A3', 57), ('B3', 59), ('D4', 62), ('E4', 64), ('G4', 67), ('A#4', 70), ('C5', 72), ('E5', 76)]:
        dedilhado(v, V + n + '.wav', midi, 2.4, 0.09)
    return v


def banda():
    b = Banco('banda', '96k')
    for n, midi in [('E0_v3_rr1', 28), ('G0_v3_rr2', 31), ('As0_v3_rr1', 34), ('C1_v3_rr1', 36), ('E1_v3_rr2', 40), ('A1_v1_rr1', 45), ('Cs2_v1_rr2', 49)]:
        dedilhado(b, f'vsco/BKCtbss_Pizz_{n}.wav', midi, 1.6, 0.085)
    W = '_Mid.wav'
    for nome, p, alvo, longo in [
        ('pandeiro', 'Tamb1_Hit_v2_rr1' + W, 0.5, 0.5), ('pandeiro', 'Tamb2_Hit_v2_rr2' + W, 0.5, 0.5),
        ('platinela', 'Tamb1_Shake_rr1' + W, 0.34, 0.3), ('platinela', 'Tamb1_Shake_rr2' + W, 0.34, 0.3), ('platinela', 'Tamb2_Shake_rr3' + W, 0.34, 0.3),
        ('zabumba', 'HDrumL_Hit_v3_rr1_Sum.wav', 0.75, 0.9), ('zabumba', 'HDrumL_Hit_v3_rr2_Sum.wav', 0.75, 0.9),
        ('bacalhau', 'HDrumS_HitMuted_v3_rr1_Sum.wav', 0.5, 0.3), ('bacalhau', 'HDrumS_HitMuted_v3_rr2_Sum.wav', 0.5, 0.3),
        ('tambor', 'HDrumS_Hit_v2_rr1_Sum.wav', 0.6, 0.6), ('tambor', 'HDrumS_Hit_v2_rr2_Sum.wav', 0.6, 0.6),
        ('triangulo', 'Triangle6_Hit_v1_rr1' + W, 0.3, 0.8), ('triangulo', 'Triangle6_Hit_v1_rr2' + W, 0.3, 0.8),
        ('triangulo-fechado', 'Triangle6_HitFM_v1_rr1' + W, 0.26, 0.2), ('triangulo-fechado', 'Triangle6_HitFM_v1_rr2' + W, 0.26, 0.2),
        ('agogo-alto', 'Agogo_High_v2_rr1' + W, 0.34, 0.5), ('agogo-baixo', 'Agogo_Low_v2_rr1' + W, 0.34, 0.6),
        ('cajon', 'Cajon_hit1_f_rr1.wav', 0.7, 0.5), ('cajon', 'Cajon_hit1_f_rr2.wav', 0.7, 0.5),
        ('cajon-estalo', 'Cajon_hit3_f_rr1.wav', 0.5, 0.35), ('cajon-estalo', 'Cajon_hit3_f_rr2.wav', 0.5, 0.35),
        ('chimbau', 'HiHat_HitC_v2_rr1' + W, 0.24, 0.16), ('chimbau', 'HiHat_HitC_v2_rr2' + W, 0.24, 0.16), ('chimbau-aberto', 'HiHat_HitLoose_rr1' + W, 0.24, 0.45),
        ('chocalho', 'Mid_ShakerDouble_Down_rr1.wav', 0.24, 0.2), ('chocalho', 'Mid_ShakerDouble_Down_rr2.wav', 0.24, 0.2),
        ('chocalho-volta', 'Mid_ShakerDouble_Up_rr1.wav', 0.2, 0.2), ('chocalho-volta', 'Mid_ShakerDouble_Up_rr2.wav', 0.2, 0.2),
        ('conga', 'Tumba_HitN_v3_rr1_Sum.wav', 0.6, 0.6), ('conga-alta', 'Quinto_HitN_v2_rr1_Sum.wav', 0.5, 0.45),
        ('reco', 'Guiro_Med_rr1' + W, 0.26, 0.4), ('reco-curto', 'Guiro_Hit_rr1' + W, 0.26, 0.2),
    ]:
        batida(b, nome, T + p, alvo, longo)
    return b


def sinais():
    s = Banco('sinais', '96k')
    batida(s, 'tempo-forte', T + 'wood_click_f_rr1.wav', 0.8, 0.07, 300)
    batida(s, 'tempo', T + 'wood_click3_vl2.wav', 0.6, 0.06, 300)
    batida(s, 'toque', T + 'wood_click_pp_rr1.wav', 0.4, 0.05, 300)
    for n in ['C3', 'E3', 'G3', 'A4', 'C5', 'E5']:
        dedilhado(s, f'{T}Vibes_soft_{n}_v2_rr1_Main.wav', nota(n, 12), 2.2, 0.075, nome='sino')
    return s


def plateia():
    a = Banco('plateia', '96k')
    aplauso(a)
    return a


def main():
    os.makedirs(SAIDA, exist_ok=True)
    fim = os.path.join(RAIZ, 'src/assets/som.json')
    tabela = json.load(open(fim)) if os.path.exists(fim) else {}
    faz = {'gaita': gaita, 'flauta': flauta, 'escaleta': escaleta_, 'violao': violao, 'banda': banda, 'sinais': sinais, 'plateia': plateia}
    for nome in sys.argv[3:] or faz:
        tabela[nome] = faz[nome]().gravar()
    with open(fim, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  "{k}": [\n    ' + ',\n    '.join(json.dumps(s, ensure_ascii=False) for s in v) + '\n  ]' for k, v in tabela.items()) + '\n}\n')


def aplauso(banco, gente=46, longo=7.0):
    """Uma plateia pequena montada de palmas gravadas uma a uma: cada pessoa tem ritmo, mão e distância próprios."""
    acaso = np.random.default_rng(11)
    C = 'vcsl/Idiophones/Struck Idiophones/Claps/'
    palmas = []
    for n in ['Clap_rr1', 'Clap_rr2', 'Clap_rr3', 'Clap_rr4', 'Clap_rr5', 'Clap_rr6', 'SoloClap_vl1', 'SoloClap_vl2', 'SoloClap_vl3', 'SoloClap_vl4']:
        x, sr = ler(grave(C + n + '.wav'))
        x = limpar(mudar(x, sr, SR), 180)
        x = x[comeco(x, 0.1):][:int(SR * 0.22)]
        palmas.append(bordas(x / np.abs(x).max(), 0.0003, 0.08))
    fim = np.zeros(int(SR * (longo + 0.5)))
    for k in range(gente):
        perto = k < 7
        # A mesma mão bate quase igual todas as vezes: duas gravações por pessoa, no tom dela.
        tom = 2 ** (acaso.uniform(-4, 3) / 12)
        mao = [mudar(palmas[i], SR, SR / tom) for i in acaso.choice(len(palmas), 2, replace=False)]
        if not perto:
            mao = [escurecer(m, acaso.uniform(2600, 6000)) for m in mao]
        forte = acaso.uniform(0.5, 0.8) if perto else acaso.uniform(0.1, 0.34)
        ritmo = acaso.uniform(0.19, 0.29)
        t = acaso.gamma(2.0, 0.17) + (0 if perto else 0.12)
        para = longo - acaso.gamma(2.2, 0.75)
        while t < para:
            m = mao[int(acaso.random() < 0.35)]
            i = int(SR * t)
            # Quem vai parar bate mais fraco e mais devagar.
            cansa = min(1.0, (para - t) / 1.3 + 0.35)
            q = m[:len(fim) - i]
            fim[i:i + len(q)] += q * forte * cansa * acaso.uniform(0.75, 1.1)
            t += ritmo * acaso.normal(1, 0.06) / (0.75 + 0.25 * cansa)
    fim = np.tanh(fim * 0.42 / np.percentile(np.abs(fim), 99.5))
    banco.som(bordas(fim, 0.001, 0.6), name='aplauso')


def dedilhado(banco, p, midi, longo, alvo, nome=None):
    x, sr = ler(grave(p))
    hz = 440 * 2 ** ((midi - 69) / 12)
    x = limpar(mudar(x, sr, SR), hz)
    x = x[comeco(x, 0.05):][:int(SR * longo)]
    x = x * alvo / ouvido(x[:int(SR * 0.6)])
    banco.som(bordas(x, entra=0.0008, sai=min(0.6, len(x) / SR * 0.4)), midi=float(altura(x, midi)), **({'name': nome} if nome else {}))


def escaleta(banco):
    """O conjunto original traz a volta marcada no arquivo SFZ, com um trêmulo forte. Aqui ele vira um vibrato leve."""
    sfz = open(grave('melodica/melodica vib.sfz')).read()
    for r in sfz.split('<region>')[1:]:
        campo = lambda k: re.search(k + r'=(.+)', r)[1].strip()
        baixo = int(campo('lokey'))
        x, sr = ler(grave('melodica/melodica vib/' + campo('sample')))
        # Gravado para soar no Dó central: devolve à altura em que foi tocado.
        sr = sr * 2 ** ((baixo - 60) / 12)
        a, b = int(campo('loop_start')), int(campo('loop_end')) + 1
        volta = x[a:b]
        x = x[:b]
        while len(x) / sr < 3.2:
            x = np.concatenate([x, volta])
        x = escurecer(limpar(mudar(x, sr, SR), 440 * 2 ** ((baixo - 69) / 12)))
        x = x[comeco(x, 0.12):]
        e = nivel(x, 0.045)
        alvo = np.median(e[int(SR * 0.4):int(SR * 2)])
        x = x * np.clip(alvo / e, 0.3, 3) ** (0.8 * np.clip(np.arange(len(x)) / SR / 0.12, 0, 1))
        firme = int(np.argmax(nivel(x, 0.01) > alvo * 0.7))
        x = x[max(0, firme - int(SR * 0.03)):]
        x = x * 0.11 / ouvido(x[int(SR * 0.3):int(SR * 1.8)])
        y, a, b, igual = sustentar(x, 0.8, 2.6, liso=0)
        print(f'  {baixo} emenda {igual:.3f}')
        banco.som(bordas(y, entra=0.008, sai=0.02), midi=float(altura(y, baixo)), loop=[round(a / SR, 8), round(b / SR, 8)])


main()
