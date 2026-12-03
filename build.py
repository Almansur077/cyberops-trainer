"""Validate data/M*.json and bundle them into data.js (+ bump service-worker cache version)."""
import json, glob, re, hashlib, sys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
mods, errs = [], []
for f in sorted(glob.glob('data/M*.json')):
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception as e:
        errs.append(f'{f}: JSON {e}'); continue
    for i, q in enumerate(d.get('questions', [])):
        t = q.get('type'); tag = f"{d.get('id')} q{i+1}"
        if t == 'mc':
            if not isinstance(q.get('answer'), int) or not 0 <= q['answer'] < len(q.get('options', [])): errs.append(f'{tag}: bad mc answer')
        elif t == 'multi':
            a = q.get('answer')
            if not isinstance(a, list) or len(a) < 2 or any(not 0 <= x < len(q.get('options', [])) for x in a) or len(set(a)) != len(a): errs.append(f'{tag}: bad multi answer')
        elif t == 'match':
            p = q.get('pairs', [])
            if len(p) < 2 or len({x[1] for x in p}) != len(p): errs.append(f'{tag}: bad match pairs')
        else:
            errs.append(f'{tag}: unknown type {t}')
        if not q.get('explain_ru'): errs.append(f'{tag}: no explain_ru')
    mods.append(d)
for e in errs: print('ERR', e)
js = 'window.MODS=' + json.dumps(mods, ensure_ascii=False, separators=(',', ':')) + ';\n'
open('data.js', 'w', encoding='utf-8').write(js)
ver = hashlib.md5((js + open('app.js').read() + open('index.html').read()).encode()).hexdigest()[:8]
sw = open('sw.js').read()
sw = re.sub(r"var V = 'cyberops-[^']*';", f"var V = 'cyberops-{ver}';", sw)
open('sw.js', 'w').write(sw)
print(f'{len(mods)} modules, {sum(len(m["questions"]) for m in mods)} questions, data.js {len(js)//1024} KB, cache {ver}')
sys.exit(1 if errs else 0)
