"""Builds the train window's frame, rim and glass mask from the porthole's (src/assets/window).

Same layers, same gradients, strokes and offsets, only the contour changes: every ring of the
porthole (a straight-sided oval) becomes a rounded rectangle with straight sides and a generous
corner radius, concentric with the glass (radius = GLASS_R + the ring's distance from the glass,
measured on the left side). The glass is bigger than the porthole's (GLASS_W x GLASS_H, Figma px),
so the right and bottom edges of every ring, and the end of every gradient, move by the difference.

Usage: python3 scripts/train-window.py          (writes src/assets/train-window/{frame,rim,glass-mask}.svg)
Keep GLASS_* and the offsets in sync with src/components/TrainWindow/geometry.ts.
"""
import re, pathlib

SRC = pathlib.Path('src/assets/window')
OUT = pathlib.Path('src/assets/train-window')
OUT.mkdir(parents=True, exist_ok=True)

GLASS_W, GLASS_H, GLASS_R = 112.0, 138.667, 31.0       # train glass, Figma px
PORTHOLE_W, PORTHOLE_H = 70.0864, 91.5712               # the porthole's glass
GLASS_LEFT = 19.884                                      # glass left in the window box (same as the porthole)
DW, DH = GLASS_W - PORTHOLE_W, GLASS_H - PORTHOLE_H
OFFSET_X = {'frame': 0.653, 'rim': 12.866, 'glass-mask': 19.884}
C = 0.5522847

def f(v):
    return f'{v:.4f}'.rstrip('0').rstrip('.')

def rr(x0, y0, x1, y1, r):
    r = min(r, (x1 - x0) / 2, (y1 - y0) / 2)
    k = C * r
    return (f'M{f(x0 + r)} {f(y0)}L{f(x1 - r)} {f(y0)}C{f(x1 - r + k)} {f(y0)} {f(x1)} {f(y0 + r - k)} {f(x1)} {f(y0 + r)}'
            f'L{f(x1)} {f(y1 - r)}C{f(x1)} {f(y1 - r + k)} {f(x1 - r + k)} {f(y1)} {f(x1 - r)} {f(y1)}'
            f'L{f(x0 + r)} {f(y1)}C{f(x0 + r - k)} {f(y1)} {f(x0)} {f(y1 - r + k)} {f(x0)} {f(y1 - r)}'
            f'L{f(x0)} {f(y0 + r)}C{f(x0)} {f(y0 + r - k)} {f(x0 + r - k)} {f(y0)} {f(x0 + r)} {f(y0)}Z')

def rebuild(d, name):
    subs = [s for s in re.split(r'(?=M)', d) if s.strip()]
    out = []
    for s in subs:
        n = [float(v) for v in re.findall(r'-?\d*\.?\d+', s)]
        xs, ys = n[0::2], n[1::2]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        r = GLASS_R + (GLASS_LEFT - (x0 + OFFSET_X[name]))
        out.append(rr(x0, y0, x1 + DW, y1 + DH, r))
    return ''.join(out)

def grow_gradients(svg):
    def fix(m):
        g = m.group(0)
        a = {k: float(v) for k, v in re.findall(r'(x1|y1|x2|y2)="(-?[\d.]+)"', g)}
        if abs(a['x1'] - a['x2']) < 1e-6:
            g = re.sub(r'y2="[\d.]+"', f'y2="{f(a["y2"] + DH)}"', g, count=1)
        elif abs(a['y1'] - a['y2']) < 1e-6:
            g = re.sub(r'x2="[\d.]+"', f'x2="{f(a["x2"] + DW)}"', g, count=1)
        return g
    return re.sub(r'<linearGradient .*?>', fix, svg)

for name in ('frame', 'rim', 'glass-mask'):
    svg = (SRC / f'{name}.svg').read_text()
    svg = re.sub(r' d="([^"]+)"', lambda m: f' d="{rebuild(m.group(1), name)}"', svg)
    svg = grow_gradients(svg)
    w = float(re.search(r' width="([\d.]+)"', svg).group(1)) + DW
    h = float(re.search(r' height="([\d.]+)"', svg).group(1)) + DH
    svg = re.sub(r'(<svg[^>]*?) width="[\d.]+" height="[\d.]+" viewBox="[^"]+"', rf'\1 width="{f(w)}" height="{f(h)}" viewBox="0 0 {f(w)} {f(h)}"', svg, count=1)
    (OUT / f'{name}.svg').write_text(svg)
    print(name, f(w), f(h))
