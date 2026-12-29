"""Turns tools/lessons-*.txt into content/lessons.json and checks every lesson."""
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
weeks, w, bad = [], None, []
def split(t):
    # sentence = ends with . ! ? (with optional closing quote) before a space and a capital/quote
    parts = re.split(r'(?<=[.!?])(["”]?)\s+(?=["“A-Z])', t)
    out = [parts[0] + (parts[1] if len(parts) > 1 else '')]
    for i in range(2, len(parts), 2):
        out.append(parts[i] + (parts[i+1] if i+1 < len(parts) else ''))
    return [s.strip() for s in out]
for f in sorted(root.glob('tools/lessons-*.txt')):
    for ln in f.read_text(encoding='utf8').splitlines():
        if not ln.strip(): continue
        k, rest = ln.split(' ', 1); p = rest.split('|')
        if k == 'W':
            w = dict(week=int(p[0]), title=p[1], icon=p[2], about=p[3], grammar=p[4], days=[], words=[], build=[], emails=[]); weeks.append(w)
        elif k == 'D': d = dict(title=p[0], icon=p[1], text=[], questions=[]); w['days'].append(d)
        elif k == 'T': d['text'] = split(rest)
        elif k == 'Q':
            if not p[1].startswith('*') or len(p) != 4: bad.append(ln)
            d['questions'].append(dict(q=p[0], options=[p[1][1:], p[2], p[3]], answer=0))
        elif k == 'V': w['words'].append(dict(zip(['word','icon','riddle','zh','ms','example'], p)))
        elif k == 'S': w['build'].append(rest)
        elif k == 'O': w['story'] = dict(title=p[0], steps=p[1:])
        elif k == 'X': w['story']['extra'] = p
        elif k == 'E1': e = dict(kind='reply', friend=p[0], subject=p[1], letter=p[2].split('/')); w['emails'].append(e)
        elif k == 'E2':
            e = dict(kind='stimulus', type=p[0], heading=p[1], lines=[x.split(': ', 1) for x in p[2:-1]], task=p[-1]); w['emails'].append(e)
        elif k == 'P': e['points'] = p
        elif k == 'H': e['hints'] = p
        elif k == 'A':
            e['answer'] = [split(x) for x in rest.split('/')]
            n = len(re.sub('/', ' ', rest).split()); e['count'] = n
            lo, hi = (30, 50) if e['kind'] == 'reply' else (60, 80)
            e['min'], e['max'] = lo, hi
            if not lo <= n <= hi: bad.append(f"week {w['week']} {e['kind']} answer has {n} words")
        else: bad.append(ln)
for w in weeks:
    if [len(w[k]) for k in ('days','words','build','emails')] != [5, 10, 5, 2] or len(w['story']['steps']) != 5: bad.append(f"week {w['week']} is incomplete")
    for d in w['days']:
        if len(d['questions']) != 4: bad.append(d['title'])
        n = sum(len(s.split()) for s in d['text'])
        if not 48 <= n <= 78: bad.append(f"{d['title']}: {n} words")
if bad: print('\n'.join(bad)); sys.exit(1)
(root/'content').mkdir(exist_ok=True)
(root/'content/lessons.json').write_text(json.dumps(weeks, ensure_ascii=False, indent=1), encoding='utf8')
print(len(weeks), 'weeks OK')
