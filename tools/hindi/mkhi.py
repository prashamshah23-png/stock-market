"""Build public/hi.js from the translation lists in this folder.

hi_0.txt .. hi_10.txt  idx|Hindi for the static strings in todo.json
hi_extra.txt           English|Hindi for anything else
hi_dyn.txt             idx|Hindi template for strings.json "dynamic" templates ({1}, {2} = the live values)
                       re:<regex><TAB><Hindi template> for hand-written patterns
"""
import json, re, glob, os, html

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "hi.js")

# English text that was reworded in the app after extraction: old -> new
RENAMED = {
    'swaps finance words for everyday ones ("RSI" becomes "speed score", "oversold" becomes "fell fast"). Hindi covers menus, buttons and headings.':
    'swaps finance words for everyday ones ("RSI" becomes "speed score", "oversold" becomes "fell fast"). Hindi shows the whole app in Hindi; stock names and numbers stay as they are.',
}


def norm(s):
    s = s.replace("\\'", "'").replace('\\"', '"').replace('\\n', ' ').replace('\\t', ' ')
    s = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)
    s = html.unescape(s)
    return re.sub(r'\s+', ' ', s).strip()


def js_escape(s):
    return re.sub(r'([\\^$.*+?()\[\]{}|/])', r'\\\1', s)


import sys
sys.path.insert(0, HERE)
from mkhi_lib import load_dict
D = load_dict(with_delta=True)

# ---- patterns
def read_dyn(name):
    over, raw = {}, []
    for line in open(os.path.join(HERE, name), encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.strip():
            continue
        if line.startswith('re:'):
            src, to = line[3:].split('\t', 1)
            raw.append((src, to.strip()))
        else:
            i, h = line.split('|', 1)
            over[int(i)] = h.strip()
    return over, raw


pats, raws, auto, skipped, n_over, seen = [], [], 0, 0, 0, set()
AUTO = []
for dyn, fname in ((list(json.load(open(os.path.join(HERE, 'strings.json'), encoding='utf-8'))['dynamic']), 'hi_dyn.txt'),
                   (json.load(open(os.path.join(HERE, 'dyn2.json'), encoding='utf-8')), 'hd_dyn.txt')):
    over, r = read_dyn(fname)
    raws.append(r)
    n_over += len(over)
    for i, t in enumerate(dyn):
        frags = [norm(x) for x in t.split('{}')]
        alpha = [f for f in frags if re.search(r'[A-Za-z]{2}', f)]
        if re.search(r'px |serif|\.png|/join/', t) or not alpha:
            continue
        src = '^' + r'\s*(.*?)\s*'.join(js_escape(f) for f in frags) + '$'
        if src in seen:
            continue
        if i in over:
            to = over[i]
        else:
            inner = len(frags) >= 3 or (frags[0] and frags[-1])
            if len(alpha) < 2 or not inner or not all(f in D for f in alpha):
                skipped += 1
                continue
            parts = []
            for k, f in enumerate(frags):
                parts.append(D.get(f, f))
                if k < len(frags) - 1:
                    parts.append('{%d}' % (k + 1))
            to = ' '.join(p for p in parts if p)
            auto += 1
            if fname == 'hd_dyn.txt':
                AUTO.append((t, to))
        seen.add(src)
        lit = sum(len(f) for f in frags)
        pats.append((lit, src, to))
raw = raws[0] + read_dyn('hd_srvdyn.txt')[1] + raws[1]   # server sentences before the generic client patterns
pats.sort(key=lambda p: -p[0])
PAT = [[s, t] for _, s, t in pats] + [[s, t] for s, t in raw]

js = ('/* Hindi text for StockPulse, used by i18n.js only when Hindi is chosen. Generated from the translation lists; '
      'SP_HI maps English to Hindi, SP_HI_PAT handles text with live values in it ({1}, {2} are those values). */\n'
      'window.SP_HI = ' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n'
      'window.SP_HI_PAT = ' + json.dumps(PAT, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(OUT, 'w', encoding='utf-8', newline='\n').write(js)
for t, to in AUTO:
    print('AUTO:', t, '=>', to)
print(len(D), 'entries,', len(PAT), 'patterns (', n_over, 'hand-written,', auto, 'auto,', len(raw), 'raw;', skipped, 'templates skipped )', round(len(js.encode()) / 1024), 'KB')
