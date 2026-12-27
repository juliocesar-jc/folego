"""Melodias livres do Wikimedia Commons: lista os MIDIs, confere licença e autor, e baixa devagar os escolhidos.

Entram só arquivos em domínio público, CC0 ou CC BY (nunca CC BY-SA) cuja página diz de quem é a melodia:
tradicional, de autor morto até 1955, ou com data de até 1850. O resto fica de fora, mesmo que pareça livre.
Uso: python3 -I commons.py compositores.tsv procuradas.tsv pasta-de-saida
"""
import hashlib, html, json, os, re, sys, time, unicodedata, urllib.parse, urllib.request

composers, chosen, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
CLIENT = {'User-Agent': 'folego-repertoire/1.0 (generic client)'}
plain = lambda s: re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))).strip()
bare = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

def get(url):
    tries = 0
    while True:
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=CLIENT), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): raise
            tries += 1
            if tries > 1: raise
            time.sleep(max(60, int(e.headers.get('Retry-After') or 0)))

listing = os.path.join(out, 'pagina.json')
if not os.path.exists(listing):
    pages, offset = [], 0
    while offset is not None:
        d = json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', maxlag=5, generator='search', gsrsearch='filemime:midi', gsrnamespace=6,
            gsrlimit=50, gsroffset=offset, prop='imageinfo', iiprop='url|size|extmetadata', iiextmetadatafilter='LicenseShortName|ImageDescription|Artist|Credit|ObjectName|Categories'))))
        for x in d.get('query', {}).get('pages', {}).values():
            i = x['imageinfo'][0]
            pages.append(dict(title=x['title'], url=i['url'], **{k: v.get('value') for k, v in i['extmetadata'].items()}))
        offset = d.get('continue', {}).get('gsroffset'); time.sleep(5)
    json.dump(pages, open(listing, 'w'), ensure_ascii=False)
pages = {p['title'][5:]: p for p in json.load(open(listing))}

names = {}
for line in open(composers, encoding='utf-8'):
    _, label, born, died, links = line.rstrip('\n').split('\t')
    y = [re.search(r'"(\d{4})', x) for x in (born, died)]
    if '"' not in label or not y[1]: continue
    name = label.split('"')[1]
    if ' ' in name and (plain(name) not in names or names[plain(name)][1] < int(links)): names[plain(name)] = (f"{name} ({y[0][1] + '–' if y[0] else 'm. '}{y[1][1]})", int(links), int(y[1][1]))

FOLK = re.compile(r'\btrad|anonym|\banon\b|unknown|volks(lied|weise)|^(from|aus|bei|nach|melodie aus) |\bjahrhundert|century|^[\W\d]*$|(?-i:^[A-ZÄÖÜ][\w/ ]+ (um )?1[0-8]\d\d$)', re.I)
RECENT = re.compile(r'\b(19[3-9]\d|20\d\d)\b|israel|neuseeland|new zealand|african?|afrika|haya|zulu|taiz|liturgie', re.I)
wanted = {line.rstrip('\n').split('\t')[0][8:] for line in open(chosen, encoding='utf-8') if line.startswith('commons/')}
found, why = {}, {}
for file, p in pages.items():
    license = p.get('LicenseShortName') or ''
    if not re.match(r'(Public domain|CC0|CC BY [\d.]+$)', license, re.I): continue
    artist, about = bare(p.get('Artist')), bare(p.get('ImageDescription'))
    entry = dict(license=license, about=about[:200], artist=artist[:200], url=p['url'])
    if file in wanted: found[file] = dict(entry, wanted=True); continue
    sweden = re.match(r'(Carl Michael Bellman|Gunnar Wennerberg)', artist)
    if sweden:
        found[file] = dict(entry, author=names[plain(sweden[1])][0], year=0, tune=''); continue
    m = re.search(r'(?:Melod(?:y|ie)|Composition|Tune|Komposition)\s*:?\s*(.*?)\s*(?:;|Satz|$)', artist)
    if not m: continue
    tune = m[1]
    year = max((int(y) for y in re.findall(r'\b1[0-9]\d\d\b', tune)), default=0)
    if RECENT.search(tune) or RECENT.search(about.split('Gotteslob')[0][:120]): why['recente ou incerta'] = why.get('recente ou incerta', 0) + 1; continue
    words = plain(re.sub(r'\(.*?\)|\d+', ' ', tune)).split()
    who = next((names[' '.join(words[i:i + n])] for n in (5, 4, 3, 2) for i in range(len(words) - n + 1) if ' '.join(words[i:i + n]) in names), None)
    if who:
        # Morto depois de 1930: só com a data da música, por causa da regra dos Estados Unidos.
        if who[2] >= 1931 and not 1000 < year <= 1930: why['sem data'] = why.get('sem data', 0) + 1; continue
        entry['author'] = who[0]
    elif FOLK.search(tune) or 1000 < year <= 1850: entry['author'] = 'Tradicional'
    else: why['autor não conferido'] = why.get('autor não conferido', 0) + 1; continue
    found[file] = dict(entry, year=year if 1000 < year <= 1930 else 0, tune=tune[:90])
print(len(pages), 'MIDIs;', len(found), 'escolhidos;', why, flush=True)
# O servidor de arquivos recusa cópia em massa (erro 429): só vêm os escolhidos à mão, um a cada 20 segundos.
found = {f: e for f, e in found.items() if e.get('wanted')}
for n, (file, e) in enumerate(list(found.items())):
    e['file'] = hashlib.sha256(file.encode()).hexdigest()[:16] + '.mid'
    path = os.path.join(out, e['file'])
    if not os.path.exists(path):
        data = get(e['url']); time.sleep(20)
        if data[:4] != b'MThd' or len(data) > 400_000: del found[file]; continue
        with open(path, 'wb') as f: f.write(data)
    print(n, file, flush=True)
json.dump(found, open(os.path.join(out, 'lista.json'), 'w'), ensure_ascii=False)
print(len(found), 'baixados')
