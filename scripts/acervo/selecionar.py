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
for k in ('turlough o carolan', 'turlough carolan', 't o carolan', 'o carolan', 'ocarolan'): names[k] = ("Turlough O'Carolan", 1670, 1738, 30)
for k in ('j scott skinner', 'j s skinner', 'james scott skinner'): names[k] = ('James Scott Skinner', 1843, 1927, 30)
# "J. S. Bach", "Bach, J. S." e "W.A. Mozart": as iniciais e o sobrenome apontam uma pessoa só.
initials = {}
for key, who in list(names.items()):
    w = key.split()
    if who[3] < 12 or len(w) < 2 or len(w[-1]) < 4: continue
    given = [x for x in w[:-1] if x not in ('van', 'von', 'de', 'da', 'di', 'del', 'der', 'la', 'le')]
    for n in range(1, len(given) + 1): initials.setdefault((''.join(x[0] for x in given[:n]), w[-1]), []).append(who)
def by_initials(text, alone=False):
    words = plain(re.sub(r"['’]s\b", '', text)).split()
    for i, last in enumerate(words):
        if len(last) < 4: continue
        for given in (words[max(0, i - 3):i], words[i + 1:i + 4]):
            single = []
            for x in reversed(given) if given == words[max(0, i - 3):i] else given:
                if len(x) == 1 or (len(x) == 2 and not single and not re.search('[aeiou]', x)): single.append(x)
                else: break
            letters = ''.join(reversed(single) if given == words[max(0, i - 3):i] else single)
            if not letters: continue
            # No campo do autor não pode sobrar outro nome: "Thomas A Dorsey" não é "A. Thomas".
            if alone and any(len(x) > 2 and not x.isdigit() and x not in ('van', 'von', 'arr', 'arranged', 'comp', 'composed', 'music', 'opus', 'bwv', 'born', 'died') for x in words if x != last): continue
            found = {w[0]: w for w in initials.get((letters, last), [])}.values()
            # Duas iniciais já dizem quem é; com uma só, precisa não haver outro famoso com a mesma.
            best = sorted(found, key=lambda w: -w[3])
            if best and (len(best) == 1 or best[0][3] > 3 * best[1][3] or (len(letters) > 1 and best[0][3] >= 45)): return best[0]
    return None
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
    # Índices de livros antigos (O'Neill, 1903): só os títulos, que provam que a dança é tradicional.
    for file in glob.glob(os.path.join(folder, '*.txt')):
        for line in open(file, encoding='utf-8'): proof.add(core(line))
# Brasileiros mortos nos anos 1930, com a data de publicação conhecida.
dated.update({'odeon': 1909, 'corta jaca': 1895, 'lua branca': 1912, 'lua branca - chiquinha gonzaga': 1912, 'carioca (1913)': 1913, 'atraente': 1877, 'o abre alas': 1899})
proof = {p for p in proof if len(p) > 4} - {core(g) for g in guarded}
SOURCE = re.compile(r"\b1[4-8]\d\d\b|o'? ?neill|playford|\bkerr|surenne|attaignant|susato|praetorius|1[5-9]c\b", re.I)

TRAD = re.compile(r'\b(trad|traditional|tradicional|traditionell|traditionnel|folclore|folklore|folk song|cantiga|popular brasileira|volkslied|anon|anonymous|anonimo)\b')
def by_name(text):
    words = plain(text).split()
    for size in (5, 4, 3, 2):
        for i in range(len(words) - size + 1):
            who = names.get(' '.join(words[i:i + size]))
            if who and ' '.join(words[i:i + size]) not in MODERN: return who
    return None
def author(text, title):
    key = plain(text)
    who = by_name(text)
    if who: return who
    m = re.match(r'^(?:[a-z] ){0,3}([a-z]{5,})(?: \d{4} \d{4})?$', key)
    if m and m[1] in FAMOUS: return FAMOUS[m[1]]
    who = by_initials(text, alone=True)
    if who: return who
    if key == 'bach': return names['johann sebastian bach']
    if TRAD.search(key): return ('Tradicional', None, None, 0)
    if key in ('na', '', 'composer'):
        words = plain(title).split()
        for size in (4, 3, 2):
            for i in range(len(words) - size + 1):
                who = names.get(' '.join(words[i:i + size]))
                if who and who[3] >= 20: return who
        who = by_initials(title)
        if who and who[3] >= 45: return who
        # "Chopin - Nocturne" e "Für Elise (Beethoven)": o sobrenome sozinho, separado do nome da peça.
        m = re.match(r'^\s*(\w{5,})\s*(?:[-–—:]|\'s )|(?:[-–—(]|\bby)\s*(\w{5,})\)?\s*$', title)
        last = plain(next((x for x in m.groups() if x), '')) if m else ''
        rivals = sorted(surnames.get(last, []), key=lambda w: -w[3])
        if rivals and rivals[0][3] >= 60 and (len(rivals) == 1 or rivals[0][3] > 2 * rivals[1][3]): return rivals[0]
    return None

# Escolhidas uma a uma: o autor e o título foram conferidos à mão e estão em procuradas.tsv.
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'procuradas.tsv'), encoding='utf-8') as f:
    chosen = {line.split('\t')[0] for line in f if line.startswith('mid/')}
picked = {}
with open(index, newline='', encoding='utf-8') as f:
    for d in csv.DictReader(f):
        try: bars, tracks, views = int(float(d['song_length.bars'])), int(d['n_tracks']), int(float(d['n_views'] or 0))
        except ValueError: continue
        if d['license_conflict'] == 'True' or d['has_paywall'] == 'True' or d['is_draft'] == 'True': continue
        path = d['mid'].lstrip('./')
        wanted = path in chosen
        if d['is_original'] == 'True' and not wanted: continue
        # De autor famoso serve também a obra longa: gerar.ts tira o trecho de abertura.
        if not wanted and (not 8 <= bars <= 400 or tracks > 5): continue
        title = d['title'] if d['title'] != 'NA' else d['song_name']
        who = author(d['composer_name'], title)
        # Autor lido só de sobrenome, de iniciais ou do título não vale quando o campo do artista diz outro nome:
        # "L. Weber" com Andrew Lloyd Webber, "Sweden" de um jogo com Oscar I da Suécia.
        artist = plain(d['artist_name'])
        if who and not wanted and who[0] != 'Tradicional' and not by_name(d['composer_name']) and not re.match(r'$|na$|misc |unknown|musica clasica|moscow$|orlando di lasso', artist) \
                and not TRAD.search(artist) and not set(artist.split()) & {w for w in plain(who[0]).split() if len(w) > 3 and w != 'sweden'} and plain(who[0]).split()[-1][:5] not in artist:
            print('autor duvidoso:', title[:50], '|', d['composer_name'][:30], '|', d['artist_name'][:30], '|', who[0]); continue
        if wanted and not who: who = ('', None, None, 0)
        if not who: continue
        if wanted:
            picked[path] = dict(title=title, subtitle=d['subtitle'], author=who[0], born=who[1], died=who[2], fame=who[3], wanted=True,
                views=views, tracks=tracks, bars=bars, programs=d['tracks'], genres=d['genres'], lyrics=int(float(d['n_lyrics'] or 0)))
            continue
        if bars > 130 and who[3] < 45: continue
        if plain(title) in guarded and who[3] < 45: continue
        if who[0] == 'Tradicional' and core(title) not in proof and not SOURCE.search(f"{d['composer_name']} {title} {d['subtitle']}"): continue
        # No Brasil bastam 70 anos da morte; nos Estados Unidos, o que saiu depois de 1930 ainda é protegido.
        if who[2] and who[2] >= 1931 and dated.get(plain(title), 9999) > 1930: continue
        picked[path] = dict(title=title, subtitle=d['subtitle'], author=who[0], born=who[1], died=who[2], fame=who[3],
            views=views, tracks=tracks, bars=bars, programs=d['tracks'], genres=d['genres'], lyrics=int(float(d['n_lyrics'] or 0)))
print(len(picked), 'partituras escolhidas')
os.makedirs(out, exist_ok=True)
LARGEST = 4_000_000
found = {}
def keep(name, data):
    file = os.path.basename(name)
    with open(os.path.join(out, file), 'wb') as f: f.write(data)
    found[file] = picked[name]
if os.path.isdir(pack):  # pacote já aberto
    for name in picked:
        file = os.path.join(pack, name)
        if os.path.isfile(file) and os.path.getsize(file) < LARGEST:
            with open(file, 'rb') as f: keep(name, f.read())
else:
    with tarfile.open(pack, 'r|gz') as tar:
        for m in tar:
            name = m.name.lstrip('./')
            if name in picked and m.isfile() and m.size < LARGEST: keep(name, tar.extractfile(m).read())
json.dump(found, open(os.path.join(out, 'lista.json'), 'w'), ensure_ascii=False)
print(len(found), 'arquivos')
