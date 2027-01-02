#!/usr/bin/env python3
"""How the pen writes the letter of each name while the app opens: for every letter icon of icons.py its outline, and the ways a hand goes through it
(the body from left to right, what stands above it, the line on top last). Found from the outline itself.
   pip install uharfbuzz fonttools brotli numpy scipy scikit-image opencv-python-headless    then    python3 android/pens.py
Writes img/akshar/<key>.json: {"w": outline, "s": [[x, y, x, y, …], …], "b": width of the brush}, all in the 108 × 108 of the icon."""
import io, json, math, os, re, sys
import cv2, numpy as np
from scipy.ndimage import distance_transform_edt, label
from skimage.morphology import skeletonize
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import icons
OUT = os.path.join(icons.ROOT, "img/akshar"); Z = 10

def polys(path):
    out, cur, x, y = [], [], 0, 0
    for c, a in re.findall(r"([MLHVQCZ])([^MLHVQCZ]*)", path):
        v = [float(n) for n in re.findall(r"-?\d*\.?\d+", a)]
        if c == "M": 
            if cur: out.append(cur)
            cur = [(v[0], v[1])]; x, y = v[:2]; rest = v[2:]
            for i in range(0, len(rest), 2): x, y = rest[i], rest[i + 1]; cur.append((x, y))
        elif c == "L":
            for i in range(0, len(v), 2): x, y = v[i], v[i + 1]; cur.append((x, y))
        elif c == "H":
            for n in v: x = n; cur.append((x, y))
        elif c == "V":
            for n in v: y = n; cur.append((x, y))
        elif c == "Q":
            for i in range(0, len(v), 4):
                a, b, e, f = v[i:i + 4]
                for k in range(1, 13): t = k / 12; u = 1 - t; cur.append((u * u * x + 2 * u * t * a + t * t * e, u * u * y + 2 * u * t * b + t * t * f))
                x, y = e, f
        elif c == "C": raise SystemExit("cubic")
        elif c == "Z": out.append(cur); cur = []
    return out

def raster(path):      # the font's parts lie over each other, all turned one way: what winds around is ink
    w = np.zeros((108 * Z, 108 * Z), np.int32)
    for p in polys(path):
        q = np.round(np.array(p) * Z).astype(np.int32); m = np.zeros(w.shape, np.uint8); cv2.fillPoly(m, [q], 1); a = sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))); w += m.astype(np.int32) * (1 if a > 0 else -1)
    return w != 0

N8 = [(-1, 0), (0, 1), (1, 0), (0, -1), (-1, 1), (1, 1), (1, -1), (-1, -1)]
def edges(sk):
    P = {(int(y), int(x)) for y, x in zip(*np.nonzero(sk))}
    def near(p):
        o = [(p[0] + a, p[1] + b) for a, b in N8[:4] if (p[0] + a, p[1] + b) in P]
        for a, b in N8[4:]:
            q = (p[0] + a, p[1] + b)
            if q in P and (p[0] + a, p[1]) not in P and (p[0], p[1] + b) not in P: o.append(q)
        return o
    G = {p: near(p) for p in P}; nodes = {p for p in P if len(G[p]) != 2}; E, seen = [], set()
    for n in nodes:
        for q in G[n]:
            if (n, q) in seen: continue
            way = [n, q]; seen.add((n, q))
            while way[-1] not in nodes: a = [z for z in G[way[-1]] if z != way[-2]]; way.append(a[0])
            seen.add((way[-1], way[-2])); E.append(way)
    used = {p for e in E for p in e} | nodes
    for p in P:      # rings without a corner
        if p in used: continue
        way = [p, G[p][0]]
        while way[-1] != p: a = [z for z in G[way[-1]] if z != way[-2]]; way.append(a[0])
        used |= set(way); E.append(way)
    return E

def length(e): return sum(math.dist(e[i - 1], e[i]) for i in range(1, len(e)))
def strokes(mask, dt):
    sk = skeletonize(mask); E = edges(sk)
    while True:      # short hairs at the corners are not strokes
        deg = {}
        for e in E:
            for p in (e[0], e[-1]): deg[p] = deg.get(p, 0) + 1
        hair = [e for e in E if e[0] != e[-1] and (deg[e[0]] == 1) != (deg[e[-1]] == 1) and length(e) < 1.25 * max(dt[e[0]], dt[e[-1]]) + 4]
        if not hair: break
        h = min(hair, key=length); E.remove(h); tie = h[0] if deg[h[0]] > 1 else h[-1]; two = [e for e in E if tie in (e[0], e[-1])]
        if len(two) == 2 and two[0] is not two[1]:
            a, b = two; a = a if a[-1] == tie else a[::-1]; b = b if b[0] == tie else b[::-1]; E = [e for e in E if e is not two[0] and e is not two[1]] + [a + b[1:]]
    # at a crossing the pen goes straight on
    live = [list(e) for e in E]
    def head(e, end):
        k = min(len(e) - 1, 22); a, b = (e[-1], e[-1 - k]) if end else (e[0], e[k]); d = math.dist(a, b) or 1; return ((a[0] - b[0]) / d, (a[1] - b[1]) / d)
    while True:
        best = None
        for i, a in enumerate(live):
            for j in range(i + 1, len(live)):
                b = live[j]
                for x in (0, 1):
                    for y in (0, 1):
                        p, q = (a[-1] if x else a[0]), (b[-1] if y else b[0])
                        if math.dist(p, q) > 9 or a[0] == a[-1] or b[0] == b[-1]: continue
                        u, v = head(a, x), head(b, y); c = -(u[0] * v[0] + u[1] * v[1])
                        if c > .55 and (best is None or c > best[0]): best = (c, i, j, x, y)
        if not best: break
        _, i, j, x, y = best; a, b = live[i], live[j]; a = a if x else a[::-1]; b = b[::-1] if y else b; live = [e for k, e in enumerate(live) if k not in (i, j)] + [a + b]
    return [[(p[1] / Z, p[0] / Z) for p in e] for e in live if len(e) > 3]

def smooth(p, tol=.22):
    a = np.array(p); ring = math.dist(p[0], p[-1]) < .3
    if len(a) > 12:
        k = 9; b = np.vstack([np.repeat(a[:1], k, 0), a, np.repeat(a[-1:], k, 0)]); c = np.cumsum(np.vstack([[0, 0], b]), 0); m = (c[2 * k + 1:] - c[:-2 * k - 1]) / (2 * k + 1); m[0], m[-1] = a[0], a[-1]; a = m
        if ring: a[-1] = a[0]
    def dp(l, r):
        if r - l < 2: return []
        q, s = a[l], a[r] - a[l]; n = np.hypot(*s); d = np.abs(s[0] * (a[l + 1:r, 1] - q[1]) - s[1] * (a[l + 1:r, 0] - q[0])) / n if n > 1e-6 else np.hypot(*(a[l + 1:r] - q).T); i = int(d.argmax())
        return dp(l, l + 1 + i) + [l + 1 + i] + dp(l + 1 + i, r) if d[i] > tol else []
    return a[[0] + dp(0, len(a) - 1) + [len(a) - 1]]

def way(text):
    at = []; path = icons.outline(text, place=at); M = raster(path); dt = distance_transform_edt(M); k, f = at
    # the line on top, at the height the font gives it; the head of a curl as high as the line (अ भ ध श्र) is not part of it
    y0, y1 = round((f - k * LINE[1]) * Z), round((f - k * LINE[0]) * Z); bar = [(s, e) for s, e in spans(M[y0 + 3:y1 - 2].all(0)) if e - s > k * 210 * Z]; line = bool(bar)
    out = []
    def part(m, above):
        L, n = label(m, np.ones((3, 3))); g = []
        for i in range(1, n + 1):
            c = L == i
            if c.sum() < 160: continue
            for s in strokes(c, dt): g.append(s)
        r = []
        for s in g:
            p = smooth(s)
            if math.dist(p[0], p[-1]) < .3: pass
            elif (p[0][1] * 1.0 + p[0][0] * .55) > (p[-1][1] + p[-1][0] * .55): p = p[::-1]
            r.append(p)
        return r
    def order(g):      # from left to right, but what grows out of another stroke comes after it
        g = sorted(g, key=lambda p: (round(float(np.median(p[:, 0])) / 3), float(p[:, 1].min()))); dense = [np.vstack([np.linspace(p[i - 1], p[i], 12) for i in range(1, len(p))]) for p in g]
        on = lambda i, j: i != j and np.hypot(*(dense[j][6:] - g[i][0]).T).min() < 1.1; wait = {i: [j for j in range(len(g)) if on(i, j) and not (on(j, i) and j > i)] for i in range(len(g))}; o = []
        while len(o) < len(g): o.append(next((i for i in range(len(g)) if i not in o and all(j in o for j in wait[i])), next(i for i in range(len(g)) if i not in o)))
        return [g[i] for i in o]
    if line:
        yc = (y0 + y1) / 2 / Z; cut = np.zeros(M.shape, bool)
        for l, e in bar: cut[y0 - 1:y1 + 2, max(0, l - 3):e + 3] = 1
        rest = M & ~cut; L, n = label(rest, np.ones((3, 3))); a, b = np.zeros(M.shape, bool), np.zeros(M.shape, bool)
        for i in range(1, n + 1): c = L == i; (b if np.nonzero(c.any(1))[0].max() > y1 + 12 else a)[c] = 1
        over = lambda p: any(l - 8 <= p[0] * Z <= e + 8 for l, e in bar)
        body = part(b, 0)
        for p in body:      # what hangs from the line begins on it
            for e in (0, -1):
                if over(p[e]) and y0 < p[e][1] * Z < y1 + 26 and abs(p[e][1] - p[(1 if e == 0 else -2)][1]) > .2: p[e][1] = yc
        heads = part(a, 1)
        for p in heads:
            for e in (0, -1):
                if over(p[e]) and p[e][1] * Z > y0 - 26: p[e][1] = yc
        out = order(body) + order(heads) + [np.array([[s / Z + 1, yc], [e / Z - 1, yc]]) for s, e in bar]
    else: out = order(part(M, 0))
    B = round(min(7.4, 2 * float(dt.max()) / Z * 1.18 + 1.1), 1)
    seen = np.zeros(M.shape, np.uint8)
    for p in out: cv2.polylines(seen, [np.round(p * Z).astype(np.int32)], False, 1, int(B * Z))
    miss = (M & (seen == 0)).sum() / M.sum()
    return dict(e=stem(M), w=path, s=[[round(float(v), 1) for v in p.ravel()] for p in out], b=B), miss

def stem(M):      # what its strokes lack to be as thick as those of the others: 0 to 1.3
    runs = sorted(e - s for r in M for s, e in spans(r) if (e - s) / Z > .9); return round(min(1.3, max(0, 4.2 - runs[int(len(runs) * .4)] / Z)), 1)

def spans(r):
    d = np.diff(np.concatenate([[0], r.astype(np.int8), [0]])); return list(zip(np.nonzero(d == 1)[0].tolist(), np.nonzero(d == -1)[0].tolist()))

def found():
    at = []; M = raster(icons.outline("म", place=at)); w = M.sum(1); rows = np.nonzero(w > .85 * w.max())[0]; k, f = at; return ((f - (rows.max() + 1) / Z) / k, (f - rows.min() / Z) / k)
LINE = found()

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); tot = 0; worst = []
    for t in icons.LETTERS:
        q, miss = way(t); s = json.dumps(q, separators=(",", ":")).replace(".0,", ",").replace(".0]", "]"); tot += len(s); worst.append((miss, t, len(q["s"]), q["b"])); open(os.path.join(OUT, icons.key(t) + ".json"), "w").write(s)
    worst.sort(reverse=True); print(len(icons.LETTERS), "letters", tot // 1024, "KB"); print(worst[:25]); print("most strokes", sorted(worst, key=lambda x: -x[2])[:12])
