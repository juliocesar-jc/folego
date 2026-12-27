"""Lista as peças CC0 e CC BY do Mutopia e baixa o MIDI de cada uma, devagar.

O site libera robôs em robots.txt. CC BY-SA fica de fora: obrigaria o acervo a sair com a mesma licença.
Uso: python3 -I mutopia.py pasta-do-repositorio-MutopiaProject pasta-de-saida
"""
import json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

root, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
pieces = {}
for folder, _, files in os.walk(root):
    for f in sorted(files):
        if not f.endswith(('.ly', '.ily')): continue
        path = os.path.join(folder, f)
        text = re.sub(r'^\s*%.*$', '', open(path, encoding='utf-8', errors='replace').read(80_000), flags=re.M)
        def field(name):
            m = re.search(r'(?<![A-Za-z])' + name + r'\s*=\s*(?:\\markup\s*(?:\\\w+\s*)*\{?[^"{}]*)?"((?:[^"\\]|\\.)*)"', text)
            return m[1].replace('\\"', '"').strip() if m else ''
        if not field('mutopiacomposer') or 'ftp/' not in path: continue
        parts = os.path.relpath(path, root).split('ftp/')[-1].split('/')
        split = next((i for i, x in enumerate(parts) if x.endswith('-lys')), None)
        place = '/'.join(parts[:split] if split else parts[:-1])
        license = field('license') or field('copyright')
        if license not in ('CC0-1.0', 'CC-BY-4.0'): continue
        pieces.setdefault(place, dict(license=license, title=field('mutopiatitle') or field('title'), opus=field('mutopiaopus') or field('opus'), code=field('mutopiacomposer'),
            composer=field('composer'), instrument=field('mutopiainstrument'), style=field('style'), source=field('source'), date=field('date'), editor=field('maintainer')))

def fetch(place):
    file = os.path.join(out, place.replace('/', '__') + '.mid')
    if os.path.exists(file): return True
    url = f"https://www.mutopiaproject.org/ftp/{place}/{place.split('/')[-1]}.mid"
    time.sleep(.3)
    try: data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'folego-repertoire/1.0 (generic client)'}), timeout=40).read(5_000_000)
    except OSError: return False  # Obras em vários movimentos vêm em .zip, sem o nome de cada um: ficam de fora.
    if data[:4] != b'MThd': return False
    with open(file, 'wb') as f: f.write(data)
    return True
with ThreadPoolExecutor(3) as pool: ok = list(pool.map(fetch, pieces))
json.dump({p: o for (p, o), good in zip(pieces.items(), ok) if good}, open(os.path.join(out, 'lista.json'), 'w'), ensure_ascii=False)
print(len(pieces), 'peças de licença livre;', sum(ok), 'com MIDI')
