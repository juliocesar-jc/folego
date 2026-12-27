"""Tira a linha da voz das partituras do OpenScore Lieder (CC0). Uso: python3 -I lieder.py pasta-do-repo saida.json"""
import json, os, re, sys, zipfile
import xml.etree.ElementTree as ET
repo, out = sys.argv[1:3]
died, name, path = {}, {}, None
for line in open(os.path.join(repo, 'data/composers.yaml'), encoding='utf-8'):
    m = re.match(r'\s+(path|name|born|died): (.*)', line)
    if not m: continue
    k, v = m[1], m[2].strip().strip("'\"")
    if k == 'path': path = v; died[path] = {}
    else: died[path][k] = v
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
songs, skipped = [], 0
for root, _, files in os.walk(os.path.join(repo, 'scores')):
    for f in files:
        if not f.endswith('.mxl'): continue
        rel = os.path.relpath(root, os.path.join(repo, 'scores')).split(os.sep)
        who = died.get(rel[0], {})
        if not re.match(r'\d{4}$', who.get('died', '')) or int(who['died']) >= 1956: skipped += 1; continue
        with zipfile.ZipFile(os.path.join(root, f)) as z:
            inner = [n for n in z.namelist() if n.endswith('.xml') and not n.startswith('META')]
            if not inner or z.getinfo(inner[0]).file_size > 30_000_000: continue
            doc = ET.fromstring(z.read(inner[0]))
        part = doc.find('part')
        div, bar, bpm, meter, notes = 1, 0.0, 0, None, []
        for i, m in enumerate(part.findall('measure')):
            at = longest = 0.0
            for el in m:
                size = float(el.findtext('duration') or 0) / div
                if el.tag == 'attributes':
                    div = float(el.findtext('divisions') or div)
                    if meter is None and el.findtext('time/beats'): meter = (int(re.match(r'\d+', el.findtext('time/beats'))[0]), int(el.findtext('time/beat-type')))
                elif el.tag == 'backup': at -= size
                elif el.tag == 'forward': at += size
                elif el.tag == 'direction' and not bpm:
                    s = el.find('sound'); bpm = float(s.get('tempo')) if s is not None and s.get('tempo') else 0
                elif el.tag == 'note':
                    if el.find('grace') is not None or el.find('cue') is not None: continue
                    chord = el.find('chord') is not None
                    start = at - size if chord else at
                    if not chord: at += size
                    longest = max(longest, at)
                    p = el.find('pitch')
                    if p is None or (el.findtext('voice') or '1') != '1': continue
                    midi = (int(p.findtext('octave')) + 1) * 12 + STEP[p.findtext('step')] + int(float(p.findtext('alter') or 0))
                    if notes and any(t.get('type') == 'stop' for t in el.findall('tie')) and notes[-1][0] == midi: notes[-1][2] += size
                    else: notes.append([midi, bar + start, size])
            per = meter[0] * 4 / meter[1] if meter else 4
            if i == 0 and 0 < longest < per - .01:
                for n in notes: n[1] += per - longest
                bar = per
            else: bar += longest or per
        if len(notes) < 14: continue
        meter = meter or (4, 4)
        songs.append(dict(key='/'.join(rel), title=rel[-1].replace('_', ' '), author=f"{who['name']} ({who.get('born', '?')}–{who['died']})", bpm=bpm or 84,
            beatsPerBar=meter[0] * 4 / meter[1], **({'pulse': 1.5} if meter[1] == 8 and meter[0] % 3 == 0 and meter[0] > 3 else {}), notes=[[a, round(b, 4), round(c, 4)] for a, b, c in notes]))
json.dump(songs, open(out, 'w'), ensure_ascii=False)
print(len(songs), 'canções,', skipped, 'de autores ainda protegidos ou sem data')
