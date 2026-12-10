"""Build public/hi.js from the translation lists in this folder.

hi_0.txt .. hi_10.txt  idx|Hindi for the static strings in todo.json
hi_extra.txt           English|Hindi for anything else
hi_dyn.txt             idx|Hindi template for strings.json "dynamic" templates ({1}, {2} = the live values)
                       re:<regex><TAB><Hindi template> for hand-written patterns
"""
import json, re, glob, os, html

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = r"C:\Users\NEW HP\Downloads\stock-alerts\public\hi.js"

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


def load_dict(with_delta=False):
    todo = json.load(open(os.path.join(HERE, 'todo.json'), encoding='utf-8'))
    D = {}
    for f in sorted(glob.glob(os.path.join(HERE, 'hi_*.txt'))):
        base = os.path.basename(f)
        if base in ('hi_extra.txt', 'hi_dyn.txt'):
            continue
        for ln, line in enumerate(open(f, encoding='utf-8'), 1):
            line = line.rstrip('\n')
            if not line.strip():
                continue
            i, h = line.split('|', 1)
            en = norm(todo[int(i)])
            en = RENAMED.get(en, en)
            h = h.strip()
            if not h:
                continue
            D[en] = h
    if with_delta:  # text found by extract2.py: hd_0.txt .. are idx|Hindi keyed to delta.json
        delta = json.load(open(os.path.join(HERE, 'delta.json'), encoding='utf-8'))
        for f in sorted(glob.glob(os.path.join(HERE, 'hd_[0-9]*.txt'))):
            for line in open(f, encoding='utf-8'):
                line = line.rstrip('\n')
                if '|' in line:
                    i, h = line.split('|', 1)
                    if h.strip():
                        D[delta[int(i)]] = h.strip()
    for name in ('hi_extra.txt', 'hd_extra.txt', 'hd_srv.txt'):
        path = os.path.join(HERE, name)
        if not os.path.exists(path):
            continue
        for line in open(path, encoding='utf-8'):
            line = line.rstrip('\n')
            if '|' in line:
                k, v = line.split('|', 1)
                D[norm(k)] = v.strip()

    # drop entries that would do more harm than good as whole-text matches
    for k in list(D):
        if not re.search(r'[A-Za-z]', k) or D[k] == k:
            del D[k]
    return D
