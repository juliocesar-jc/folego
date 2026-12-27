"""Índice de páginas de tablatura em outros sites: só nome da música e endereço, tirados do mapa público de cada site.

As notas continuam lá: o app abre a página certa, e a pessoa copia e cola na biblioteca dela.
Uso: python3 -I links.py pasta-dos-mapas public/tablaturas.tsv
"""
import glob, html, os, re, sys, unicodedata
from urllib.parse import unquote

FROM, OUT = sys.argv[1:3]
locs = lambda name: re.findall(r'<loc>([^<]+)', open(os.path.join(FROM, name), encoding='utf-8').read())
plain = lambda s: re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))).strip()
SMALL = {'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'da', 'de', 'do', 'e', 'o'}


def named(slug):
    words = re.sub(r'[-_]+', ' ', slug).split()
    text = ' '.join(w if i and w in SMALL else w[:1].upper() + w[1:] for i, w in enumerate(words))
    for short in ('Don', 'Can', 'Won', 'Isn', 'Ain', 'Didn', 'Doesn', 'Couldn', 'Wouldn', 'Wasn'): text = re.sub(rf'\b{short} T\b', f"{short}'t", text)
    text = re.sub(r"\b(It|That|There|He|She|Let|What|Who|Angel|Heaven) S\b", r"\1's", text)
    text = re.sub(r"\b(You|We|They|I) (Re|Ve|Ll|M|D)\b", lambda m: f"{m[1]}'{m[2].lower()}", text)
    return text


rows, seen = [], set()


def add(title, artist, site, url):
    title = re.sub(r'\s+', ' ', title).strip(' -')
    key = (plain(title), site)
    if len(key[0]) < 2 or key in seen or '\t' in url: return
    seen.add(key)
    rows.append((title, artist, site, url))


for url in locs('hc-tabs.xml'):
    slug = unquote(url.rstrip('/').rsplit('/', 1)[1])
    if slug in ('tabs', 'song'): continue
    slug = re.sub(r'^free-harmonica-tabs-for-|(-w(ith)?)?-?(lyrics|chords)(-chords)?|-(complete|cover|riff|harmonica-tabs?|solo|intro|tabs?)(?=-|$)', '', slug)
    title, _, artist = slug.rpartition('-by-') if '-by-' in slug else (slug, '', '')
    add(named(title), '' if artist in ('unknown', 'traditional') else named(artist), 'harmonica.com', url)

GROUPS = {'free-beatles-tabs': 'The Beatles', 'free-bruce-springsteen-harmonica-tabs': 'Bruce Springsteen', 'free-sonny-boy-williamson-tabs': 'Sonny Boy Williamson',
          'free-bob-dylan-tabs': 'Bob Dylan', 'free-neil-young-tabs': 'Neil Young', 'free-little-walter-tabs': 'Little Walter'}
for file in sorted(os.listdir(os.path.join(FROM, 'lh'))):
    for url in locs(f'lh/{file}'):
        m = re.search(r'learntheharmonica\.com/(free-[^/]*tabs)/([^/?]+)$', html.unescape(url))
        if not m or 'alt-tuning' in m[1]: continue
        slug = re.sub(r'\(([^)]*)\)', '', unquote(m[2])).replace('---', '-')
        if re.search(r'lesson|scale|exercise|how-to|lick', slug): continue
        known = GROUPS.get(m[1]) or next((named(a) for a in [re.sub(r'^free-|-(harmonica-)?tabs$', '', m[1])] if not re.search(r'folk|movie|classical|blues|pop|rock|christ|country|kids|national|misc|hymn|gospel|jazz|other|tv', a)), '')
        add(named(slug), known, 'learntheharmonica.com', html.unescape(url))

for url in locs('wp.xml'):
    slug = re.search(r'/\d{4}/\d\d/\d\d/([^/]+)/$', url)
    if slug and not re.search(r'tipos-de|tablatura-gaita', slug[1]): add(named(slug[1]), '', 'tablaturagaita.wordpress.com', url)

rows.sort(key=lambda r: plain(r[0]))
open(OUT, 'w', encoding='utf-8').write('\n'.join('\t'.join(r) for r in rows) + '\n')
print(len(rows), 'páginas')
