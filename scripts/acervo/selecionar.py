"""Escolhe no índice do PDMX as partituras de autores mortos até 1955 ou tradicionais e tira só esses MIDIs do pacote.

O rótulo "domínio público" de lá é dado por quem enviou e erra muito, então quem decide é o autor, conferido no Wikidata.
"Tradicional" só vale com prova: o título está em um livro antigo ou em música de antes de 1931, ou a partitura cita a fonte.
Uso: python3 -I selecionar.py PDMX.csv mid.tar.gz compositores.tsv catalogo.tsv pasta-de-saida pastas-com-abc...
"""
import csv, glob, json, os, re, sys, tarfile, unicodedata

index, pack, composers, known, out = sys.argv[1:6]
plain = lambda s: re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))).strip()

names, surnames = {}, {}
with open(composers, encoding='utf-8') as f:
    next(f)
    for line in f:
        _, label, born, died, links = line.rstrip('\n').split('\t')
        label = label.split('"')[1]
        key = plain(label)
        years = [re.search(r'"(-?\d{4})', x) for x in (born, died)]
        if ' ' not in key or not years[1]: continue
        who = (label, years[0] and int(years[0][1]), int(years[1][1]), int(links))
        if key not in names or names[key][3] < who[3]: names[key] = who
        last = key.split()[-1]
        if who[3] >= 45: surnames.setdefault(last, []).append(who)
FAMOUS = {k: max(v, key=lambda w: w[3]) for k, v in surnames.items()}
names['francisca gonzaga'] = ('Chiquinha Gonzaga', 1847, 1935, 30)
names['turlough o carolan'] = ("Turlough O'Carolan", 1670, 1738, 30)
MODERN = {'john williams', 'james horner', 'john barry', 'john lennon'}

# Título igual ao de uma música protegida e conhecida: na dúvida, fica de fora.
guarded, dated, proof = set(), {}, set()
EXTRA = re.compile(r'\b(the|a|an|la|le|o|der|die|das|jig|reel|hornpipe|strathspey|waltz|march|polka|air|traditional music|easy|piano|solo|for|violin|in [a-g]( major| minor)?|arr.*)\b')
core = lambda t: re.sub(r'\s+', '', EXTRA.sub(' ', plain(re.sub(r'\(.*?\)|\[.*?\]', ' ', t))))
with open(known, encoding='utf-8') as f:
    for line in f:
        title, artist, author, year, flags = (line.rstrip('\n').split('\t') + [''] * 5)[:5]
        if year: dated.setdefault(plain(title), int(year))
        if 'L' not in flags and year and int(year) >= 1925: guarded.add(plain(title))
        elif 'L' in flags or (year and int(year) < 1931): proof.add(core(title))
for folder in sys.argv[6:]:
    for file in glob.glob(os.path.join(folder, '**', '*.abc'), recursive=True):
        for line in open(file, encoding='latin1'):
            if line.startswith('T:'): proof.add(core(line[2:]))
# Brasileiros mortos nos anos 1930, com a data de publicação conhecida.
dated.update({'odeon': 1909, 'corta jaca': 1895, 'lua branca': 1912, 'lua branca - chiquinha gonzaga': 1912, 'carioca (1913)': 1913, 'atraente': 1877, 'o abre alas': 1899})
proof = {p for p in proof if len(p) > 4} - {core(g) for g in guarded}
SOURCE = re.compile(r"\b1[4-8]\d\d\b|o'? ?neill|playford|\bkerr|surenne|attaignant|susato|praetorius|1[5-9]c\b", re.I)

TRAD = re.compile(r'\b(trad|traditional|tradicional|traditionell|traditionnel|folclore|folklore|folk song|cantiga|popular brasileira|volkslied|anon|anonymous|anonimo)\b')
def author(text, title):
    key = plain(text)
    words = key.split()
    for size in (5, 4, 3, 2):
        for i in range(len(words) - size + 1):
            who = names.get(' '.join(words[i:i + size]))
            if who and ' '.join(words[i:i + size]) not in MODERN: return who
    m = re.match(r'^(?:[a-z] ){0,3}([a-z]{5,})(?: \d{4} \d{4})?$', key)
    if m and m[1] in FAMOUS: return FAMOUS[m[1]]
    if TRAD.search(key): return ('Tradicional', None, None, 0)
    if key in ('na', '', 'composer'):
        words = plain(title).split()
        for size in (4, 3, 2):
            for i in range(len(words) - size + 1):
                who = names.get(' '.join(words[i:i + size]))
                if who and who[3] >= 20: return who
    return None

picked = {}
with open(index, newline='', encoding='utf-8') as f:
    for d in csv.DictReader(f):
        try: bars, tracks, views = int(float(d['song_length.bars'])), int(d['n_tracks']), int(float(d['n_views'] or 0))
        except ValueError: continue
        if d['license_conflict'] == 'True' or d['has_paywall'] == 'True' or d['is_draft'] == 'True' or d['is_original'] == 'True': continue
        if not 8 <= bars <= 130 or tracks > 5: continue
        title = d['title'] if d['title'] != 'NA' else d['song_name']
        who = author(d['composer_name'], title)
        if not who: continue
        if plain(title) in guarded and who[3] < 45: continue
        if who[0] == 'Tradicional' and core(title) not in proof and not SOURCE.search(f"{d['composer_name']} {title} {d['subtitle']}"): continue
        # No Brasil bastam 70 anos da morte; nos Estados Unidos, o que saiu depois de 1930 ainda é protegido.
        if who[2] and who[2] >= 1931 and dated.get(plain(title), 9999) > 1930: continue
        picked[d['mid'].lstrip('./')] = dict(title=title, subtitle=d['subtitle'], author=who[0], born=who[1], died=who[2], fame=who[3],
            views=views, tracks=tracks, bars=bars, programs=d['tracks'], genres=d['genres'], lyrics=int(float(d['n_lyrics'] or 0)))
print(len(picked), 'partituras escolhidas')
os.makedirs(out, exist_ok=True)
found = {}
with tarfile.open(pack, 'r|gz') as tar:
    for m in tar:
        name = m.name.lstrip('./')
        if name in picked and m.isfile() and m.size < 400_000:
            file = os.path.basename(name)
            with open(os.path.join(out, file), 'wb') as f: f.write(tar.extractfile(m).read())
            found[file] = picked[name]
json.dump(found, open(os.path.join(out, 'lista.json'), 'w'), ensure_ascii=False)
print(len(found), 'arquivos')
