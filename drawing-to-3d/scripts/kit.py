"""Drawing to 3D: measure a character on its drawings, build it from solid parts, paint it with the drawings.

World: metres, z up, the character looks along -Y, its LEFT hand is at +X (the viewer's right in the front drawing).
All positions in a character file are pixels of a drawing, so you can read them off the measuring pictures.
"""
import os, pickle, time
import bpy  # brings mathutils along
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from skimage import measure

T0 = time.time()
BONES = dict(pelvis=None, spine='pelvis', chest='spine', neck='chest', head='neck')
for _n in 'LR':
    BONES.update({'arm'+_n: 'chest', 'fore'+_n: 'arm'+_n, 'hand'+_n: 'fore'+_n, 'thigh'+_n: 'pelvis', 'shin'+_n: 'thigh'+_n, 'foot'+_n: 'shin'+_n})
NEXT = dict(pelvis='spine', spine='chest', chest='neck', neck='head', armL='foreL', foreL='handL', armR='foreR', foreR='handR', thighL='shinL', shinL='footL', thighR='shinR', shinR='footR')
KINDS = dict(cloth=(.9, 0), leather=(.55, 0), rubber=(.38, 0), plastic=(.45, 0), metal=(.3, 1), skin=(.55, 0), hair=(.8, 0), eye=(.12, 0), glow=(.5, 0))


def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(.5+.5*(b-a)/k, 0, 1); return b*(1-h)+a*h-k*h*(1-h)


# ------------------------------------------------------------------ drawings
class View:
    """One drawing. side: 'F' front, 'S' side, 'B' back. top/ground/centre fix a wrong automatic measurement.
    solid: pixels of pale places inside the figure that were taken for paper. ink: width of the drawn outline in pixels (measured by itself)."""
    def __init__(s, side, file, height, faces='left', crop=None, top=None, ground=None, centre=None, tolerance=30, solid=(), ink=None):
        im = Image.open(file); im = im.crop(crop) if crop else im
        s.side, s.file, s.faces = side, file, faces
        if im.mode in ('RGBA', 'LA') and np.asarray(im.convert('RGBA'))[..., 3].min() < 20:
            a = np.asarray(im.convert('RGBA')); s.rgb = a[..., :3].copy(); m = a[..., 3] > 128
        else:
            s.rgb = np.asarray(im.convert('RGB')).copy(); a = s.rgb.astype(float); e = np.concatenate([a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3), a[:6].reshape(-1, 3)])
            row = nd.gaussian_filter1d(np.median(np.concatenate([a[:, :8], a[:, -8:]], 1), 1), 20, axis=0)[:, None]   # the paper may get darker towards the bottom
            m = np.abs(a-row).max(2) > tolerance
        m = nd.binary_closing(m, iterations=2); hole = nd.binary_fill_holes(m) & ~m; l, k = nd.label(hole); size = nd.sum(hole, l, range(k+1)); m |= (size < m.size*.0004)[l] & hole
        if len(a.shape) == 3 and a.shape[2] == 3:          # a white beard on white paper is not a hole
            for i in range(1, k+1):
                q = l == i
                if size[i] >= m.size*.0004:
                    if np.abs(np.median((a-row)[q], 0)).max() > 5 or any(q[int(y), int(x)] for x, y in solid): m |= q
                    else: y, x = np.nonzero(q); j = len(y)//2; print(f'{side}: the place around pixel ({x[j]}, {y[j]}) counts as paper; if it belongs to the figure, add it to solid')
        m = nd.binary_opening(m, iterations=2); l, k = nd.label(m); size = nd.sum(m, l, range(k+1)); size[0] = 0; s.mask = (size > size.max()*.02)[l]
        ys = np.flatnonzero(s.mask.sum(1) > 2); s.top = ys[0] if top is None else top; s.ground = ys[-1]+1 if ground is None else ground
        s.scale = height/(s.ground-s.top); s.height = height; mid = []
        for y in ys[:int(len(ys)*(.2 if side != 'S' else 1))]: x = np.flatnonzero(s.mask[y]); mid.append((x[0]+x[-1])/2)
        s.centre = float(np.median(mid)) if centre is None else centre
        if ink is None:        # how far in from the edge does the dark outline reach?
            d = nd.distance_transform_edt(s.mask); g = s.rgb.mean(2); c = [np.percentile(g[(d > i) & (d <= i+1)], 40) for i in range(30)]; inner = np.median(c[18:]); j = int(np.argmin(c[:14])); ink = next((i for i in range(j, 30) if c[i] > .8*inner), 0) if c[j] < .7*inner else 0; ink = 0 if ink > 20 else ink
        s.ink = ink; i = nd.distance_transform_edt(~nd.binary_erosion(s.mask, iterations=max(3, int(ink*1.3))), return_distances=False, return_indices=True); s.paint = s.rgb[i[0], i[1]]   # colour runs over the edge, no paper on the model
        s.lum = s.paint.mean(2).astype(np.float32)/255
        s.axis = 1 if side == 'S' else 0
        s.sign = {'F': 1, 'B': -1, 'S': 1 if faces == 'left' else -1}[side]        # direction of the world axis along the drawing's x
        s.toward = {'F': -1, 'B': 1, 'S': None}[side]
    def u(s, px): return (np.asarray(px, float)-s.centre)*s.scale*s.sign
    def z(s, py): return (s.ground-np.asarray(py, float))*s.scale
    def px(s, v): return np.stack([v[..., s.axis]/s.scale*s.sign+s.centre, s.ground-v[..., 2]/s.scale], -1)
    def extent(s, py, x0, x1):
        """left and right edge of the figure in this row between x0 and x1"""
        r = s.mask[int(np.clip(round(py), 0, s.mask.shape[0]-1)), max(0, int(x0)):int(x1)+1]; x = np.flatnonzero(r); return (np.nan, np.nan) if len(x) < 2 else (x[0]+int(x0), x[-1]+int(x0)+1)


# ------------------------------------------------------------------ solid shapes (distance fields)
class Shape:
    def __init__(s, f, lo, hi, leaf=None, bones=None): s.f, s.lo, s.hi = f, np.array(lo, float), np.array(hi, float); s.leaf = leaf or [(f, bones)]
    def on(s, *bones): s.leaf = [(f, bones) for f, _ in s.leaf]; return s
    def blend(s, o, k=.02): return Shape(lambda p, a=s.f, b=o.f: smin(a(p), b(p), k), np.minimum(s.lo, o.lo), np.maximum(s.hi, o.hi), s.leaf+o.leaf)
    def __add__(s, o): return s.blend(o, 0)
    def __sub__(s, o): return Shape(lambda p, a=s.f, b=o.f: np.maximum(a(p), -b(p)), s.lo, s.hi, s.leaf)
    def cut(s, o): return Shape(lambda p, a=s.f, b=o.f: np.maximum(a(p), b(p)), np.maximum(s.lo, o.lo), np.minimum(s.hi, o.hi), s.leaf)
    def grow(s, d): return Shape(lambda p, a=s.f: a(p)-d, s.lo-d, s.hi+d, [(lambda p, a=f: a(p)-d, b) for f, b in s.leaf])
    def slab(s, z0, z1, slope=0, soft=.004):
        """only the part between two heights; slope tilts it (metres up per metre to +X)"""
        def f(p, a=s.f):
            z = p[..., 2]-slope*p[..., 0]; b = np.maximum(z0-z, z-z1); return -smin(-a(p), -b, soft)
        e = abs(slope)*max(abs(s.lo[0]), abs(s.hi[0])); return Shape(f, [*s.lo[:2], max(s.lo[2], z0-e)], [*s.hi[:2], min(s.hi[2], z1+e)], s.leaf)
    def mirror(s):
        q = np.array([-1, 1, 1.]); sw = lambda b: None if b is None else tuple(x[:-1]+{'L': 'R', 'R': 'L'}[x[-1]] if x[-1] in 'LR' else x for x in b)
        return Shape(lambda p, a=s.f: a(p*q), [-s.hi[0], *s.lo[1:]], [-s.lo[0], *s.hi[1:]], [(lambda p, a=f: a(p*q), sw(b)) for f, b in s.leaf])


def ball(c, r, power=2.):
    c, r = np.array(c, float), np.broadcast_to(np.array(r, float), 3).copy(); return Shape(lambda p: (sum(np.abs((p[..., i]-c[i])/r[i])**power for i in range(3))**(1/power)-1)*r.min(), c-r, c+r)


def rope(points, blend=.004):
    """a soft tube through points (x, y, z, radius)"""
    P = np.array(points, float)
    def f(p):
        d = None
        for a, b in zip(P[:-1], P[1:]):
            ab = b[:3]-a[:3]; t = np.clip(((p-a[:3])@ab)/max(ab@ab, 1e-9), 0, 1); e = np.linalg.norm(p-(a[:3]+t[..., None]*ab), axis=-1)-(a[3]+t*(b[3]-a[3])); d = e if d is None else smin(d, e, blend)
        return d
    r = P[:, 3:4]; return Shape(f, (P[:, :3]-r).min(0), (P[:, :3]+r).max(0))


def rod(a, b, r, edge=.002):
    """a straight cylinder; r is a radius or [(0..1 along it, radius), ...]"""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b-a); d = (b-a)/L; R = max(x for _, x in r) if isinstance(r, list) else r
    def f(p):
        t = (p-a)@d; rad = np.linalg.norm(p-a-t[..., None]*d, axis=-1); w = np.interp(t/L, *zip(*r)) if isinstance(r, list) else r; q = np.stack([rad-w+edge, np.abs(t-L/2)-L/2+edge], -1); return np.linalg.norm(np.maximum(q, 0), axis=-1)+np.minimum(q.max(-1), 0)-edge
    return Shape(f, np.minimum(a, b)-R, np.maximum(a, b)+R)


def box(c, half, edge=.004, turn=(0, 0, 0)):
    c, h = np.array(c, float), np.array(half, float); x, y, z = np.radians(turn); X = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]]); Y = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]]); Z = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]]); R = Z@Y@X; e = np.abs(R)@h
    def f(p): q = np.abs((p-c)@R)-h+edge; return np.linalg.norm(np.maximum(q, 0), axis=-1)+np.minimum(q.max(-1), 0)-edge
    return Shape(f, c-e, c+e)


def ring(c, R, r, turn=(0, 0, 0)):
    b = box(c, (R+r, R+r, r), 0, turn); x, y, z = np.radians(turn); c = np.array(c, float); X = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]]); Y = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]]); Z = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]]); M = Z@Y@X
    def f(p): q = (p-c)@M; return np.sqrt((np.hypot(q[..., 0], q[..., 1])-R)**2+q[..., 2]**2)-r
    return Shape(f, b.lo, b.hi)


# ------------------------------------------------------------------ the character
class Character:
    def __init__(s, name, height, front, side=None, back=None, side_faces='left', out=None, detail=1., **fix):
        """fix: front_centre=, side_centre=, back_top=, front_crop= ... for a drawing that is measured wrongly. DETAIL=1.7 OUT=light python my.py builds a lighter one for games."""
        s.name, s.height, s.detail = name, height, float(os.environ.get('DETAIL', detail)); s.out = os.environ.get('OUT') or out or os.path.join(os.getcwd(), 'build'); os.makedirs(s.out, exist_ok=True); s.V = {}; s.parts = []; s.J = {}
        for k, f, n in (('F', front, 'front'), ('S', side, 'side'), ('B', back, 'back')):
            if f: s.V[k] = View(k, f, height, faces=side_faces, **{a[len(n)+1:]: b for a, b in fix.items() if a.startswith(n+'_')})
        s.F = s.V['F']
        for k, v in s.V.items(): print(f'{k}: top {v.top} ground {v.ground} centre {v.centre:.0f} scale {v.scale*1000:.3f} mm per pixel, outline {v.ink} px, figure {v.mask.shape[1]}x{v.mask.shape[0]}')
    # --- reading positions
    def x(s, px): return float(s.F.u(px))
    def z(s, py): return float(s.F.z(py))
    def depth(s, py, box=None):
        """middle and half thickness of the figure in the side drawing at the height of front row py; box = (x0, x1) in the side drawing"""
        if 'S' not in s.V: return 0., None
        v = s.V['S']; a, b = v.extent(v.ground-s.F.z(py)/v.scale, *(box or (0, v.mask.shape[1]))); return (0., None) if np.isnan(a) else (float(v.u((a+b)/2)), float((b-a)/2*v.scale))
    def y(s, side_px): return float(s.V['S'].u(side_px))
    def at(s, px, py, y=None): return np.array([s.x(px), s.depth(py)[0] if y is None else y, s.z(py)])
    def joints(s, **k):
        """joint positions in front pixels, (px, py) or (px, py, y in metres). Give the ones on the viewer's right (armL, foreL, handL, thighL, shinL, footL): the other side is mirrored."""
        for n, p in k.items(): s.J[n] = s.at(*p[:2], *(p[2:3]))
        for n in list(s.J):
            m = n[:-1]+'R'
            if n[-1] == 'L' and m not in k and m in BONES: s.J[m] = s.J[n]*[-1, 1, 1]
        miss = [b for b in BONES if b not in s.J]
        if miss: raise SystemExit('joints missing: '+' '.join(miss))
    # --- shapes measured on the drawings
    def tube(s, front, side=None, power=2.3, rows=28, depth=None, y=None, smooth=1.2):
        """A trunk, neck, leg or boot shaft: width from the front drawing, thickness from the side drawing, row by row.
        front = (x0, y0, x1, y1) box in the front drawing around this part only, or a list of rows (py, x0, x1).
        side = (x0, x1) box in the side drawing or rows (py in the side drawing, x0, x1); without it: depth = thickness/width (default .9) and y."""
        F = s.F
        if isinstance(front, tuple): ys = np.linspace(front[1], front[3], rows); r = np.array([(q, *F.extent(q, front[0], front[2])) for q in ys])
        else: r = np.array(front, float)
        r = r[~np.isnan(r).any(1)]; z = F.z(r[:, 0]); cx = F.u((r[:, 1]+r[:, 2])/2); rx = (r[:, 2]-r[:, 1])/2*F.scale; S = s.V.get('S')
        if side is not None and S is not None:
            if isinstance(side, tuple): q = np.array([S.extent(S.ground-k/S.scale, *side) for k in z]); ok = ~np.isnan(q).any(1); a, b = (np.interp(z[::-1], z[ok][::-1], q[ok, i][::-1])[::-1] for i in (0, 1))
            else: t = np.array(sorted(side, key=lambda k: -k[0]), float); a, b = (np.interp(z[::-1], S.z(t[:, 0]), t[:, i])[::-1] for i in (1, 2))
            cy = S.u((a+b)/2); ry = np.abs(b-a)/2*S.scale
        else: ry = rx*(.9 if depth is None else depth); cy = np.zeros_like(rx) if y is None else np.broadcast_to(np.asarray(y, float), rx.shape).copy()
        if isinstance(front, tuple) and smooth: cx, rx, cy, ry = (nd.gaussian_filter1d(k, smooth, mode='nearest') for k in (cx, rx, cy, ry))
        return s.loft(np.stack([z, cx, rx, cy, ry], 1), power)
    def loft(s, rows, power=2.3):
        """a body through ovals in metres: (z, middle x, half width, middle y, half thickness)"""
        r = np.array(sorted(map(tuple, rows))); Z = r[:, 0]
        def f(p):
            pz = p[..., 2]; g = lambda i: np.interp(pz, Z, r[:, i]); rx, ry = g(2), g(4); q = (np.abs((p[..., 0]-g(1))/rx)**power+np.abs((p[..., 1]-g(3))/ry)**power)**(1/power); return np.maximum((q-1)*np.minimum(rx, ry), np.maximum(pz-Z[-1], Z[0]-pz))
        return Shape(f, [(r[:, 1]-r[:, 2]).min(), (r[:, 3]-r[:, 4]).min(), Z[0]], [(r[:, 1]+r[:, 2]).max(), (r[:, 3]+r[:, 4]).max(), Z[-1]])
    def hull(s, front, side, round=.03, inflate=0.):
        """A part that fills its outline in BOTH drawings: boots, shoes, noses, bags, animal heads. front/side = (x0, y0, x1, y1) boxes, each in its own drawing. round = how soft the edges are."""
        G = []
        for k, b in (('F', front), ('S', side)):
            V = s.V[k]; m = np.zeros(np.array(V.mask.shape)+2, bool); x0, y0, x1, y1 = map(int, b); m[y0+1:y1+1, x0+1:x1+1] = V.mask[y0:y1, x0:x1]; G.append((V, (nd.distance_transform_edt(~m)-nd.distance_transform_edt(m)).astype(np.float32)*V.scale, m))
        def d2(p, g): V, D, _ = g; q = V.px(p); return nd.map_coordinates(D, [q[..., 1]+.5, q[..., 0]+.5], order=1, mode='nearest')
        lim = []
        for V, _, m in G: y, x = np.nonzero(m); lim.append((sorted(V.u([x.min()-1, x.max()])), sorted(V.z([y.min()-1, y.max()]))))
        z = max(lim[0][1][0], lim[1][1][0]), min(lim[0][1][1], lim[1][1][1]); return Shape(lambda p: -smin(-d2(p, G[0]), -d2(p, G[1]), round)-inflate, (lim[0][0][0], lim[1][0][0], z[0]), (lim[0][0][1], lim[1][0][1], z[1]))
    def limb(s, *names, r=None, end=None, flat=1., blend=None):
        """An arm or leg along the joints, for example limb('armL','foreL','handL'). Radius: measured across the limb in the front drawing, or r = one per point.
        end = extra point (px, py) after the last joint. flat = thickness / width."""
        P = [s.J[n] for n in names]+([s.at(*end, y=s.J[names[-1]][1])] if end else []); P = np.array(P); n = 9; Q = [];
        for i, (a, b) in enumerate(zip(P[:-1], P[1:])):
            for t in np.linspace(0, 1, n)[(1 if i else 0):]: Q.append((*(a+(b-a)*t), r[i]+(r[i+1]-r[i])*t if r else s._half(a, b, t)))
        Q = np.array(Q); Q[:, 3] = Q[:, 3] if r else nd.gaussian_filter1d(nd.median_filter(Q[:, 3], 5, mode='nearest'), 1.2, mode='nearest'); q = rope(Q, blend or .3*Q[:, 3].mean())
        if flat != 1: c = Q[:, 1].mean(); g = q.f; q = Shape(lambda p: g(np.stack([p[..., 0], c+(p[..., 1]-c)/flat, p[..., 2]], -1)), q.lo, q.hi)
        bones = [k for k in names if k in BONES]; return q.on(*(bones if end or names[-1][:4] not in ('hand', 'foot') else bones[:-1]))
    def _half(s, a, b, t):
        F = s.F; p, q = F.px(np.array([a, b])); c = p+(q-p)*t; d = (q-p)/np.linalg.norm(q-p); nrm = np.array([-d[1], d[0]]); o = []
        for sg in (1, -1):
            k = np.arange(0, .2*(F.ground-F.top)); w = c+np.outer(k, nrm*sg); i = np.clip(w.round().astype(int), 0, [F.mask.shape[1]-1, F.mask.shape[0]-1]); m = F.mask[i[:, 1], i[:, 0]]; o.append(len(k) if m.all() else int(np.argmin(m)))
        return min(o)*F.scale
    # --- turning shapes into parts
    def part(s, name, shape, kind='cloth', bones=None, paint='FSB', relief=0, step=None, colour=None, only=None):
        """kind: material (see KINDS). bones: names, if the shape does not know them. paint: which drawings may colour it ('' = colour only).
        relief: depth in metres of folds read from the drawing. step: size of the smallest detail in metres. colour: (r,g,b) 0-255 instead of the drawing.
        only: pixels [(x, y) in the front drawing or ('S', x, y)] whose colours belong to this part; other colours (a neighbour drawn in front of it) are left out, dark lines stay."""
        h = (step or s.height/290)*s.detail; pad = 2.5*h; ax = [np.arange(a-pad, b+pad+h, h) for a, b in zip(shape.lo, shape.hi)]; d = np.empty([len(a) for a in ax], np.float32)
        yz = np.stack(np.meshgrid(ax[1], ax[2], indexing='ij'), -1)
        for i, x in enumerate(ax[0]): d[i] = shape.f(np.concatenate([np.full(yz.shape[:2]+(1,), x), yz], -1))
        if d.min() >= 0: raise SystemExit(f'part {name}: empty shape, check the numbers')
        d = nd.gaussian_filter(d, .6); v, t, _, _ = measure.marching_cubes(d, 0, spacing=(h,)*3); v = v+[a[0] for a in ax]; q = v[t]
        if np.einsum('ij,ij->i', q[:, 0], np.cross(q[:, 1], q[:, 2])).sum() < 0: t = t[:, ::-1]
        lf = [(f, bones or b) for f, b in shape.leaf]
        if any(b is None for _, b in lf): raise SystemExit(f'part {name}: say which bones move it, for example bones="head"')
        lf = [(f, (b,) if isinstance(b, str) else tuple(b)) for f, b in lf]
        k = np.argmin([f(v) for f, _ in lf], 0) if len(lf) > 1 else np.zeros(len(v), int)
        c = connected_components(coo_matrix((np.ones(len(t)*2), (t[:, [0, 1]].ravel('F'), t[:, [1, 2]].ravel('F'))), (len(v), len(v))), False)[0]; n_e = len(np.unique(np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)); holes = c-(len(v)-n_e+len(t))//2
        if c > 1 or holes > 2: print(f'  look at {name}: {c} separate pieces, {holes} holes. Too thin for this detail? Make it thicker or give a smaller step.')
        s.parts.append(dict(name=name, v=v, f=t.astype(np.int32), kind=kind, paint=paint, relief=relief, leaf=k, bones=[b for _, b in lf], colour=colour, h=h, uv=None, only=only)); print(f'{name}: {len(v)} points, {time.time()-T0:.1f} s', flush=True)
    def bvh(s, names):
        from mathutils.bvhtree import BVHTree
        P = [p for p in s.parts if p['name'] in names]; miss = set(names)-{p['name'] for p in P}
        if miss: raise SystemExit('no part called '+', '.join(miss)+' yet, build it first')
        v = np.vstack([p['v'] for p in P]); n = np.cumsum([0]+[len(p['v']) for p in P]); f = np.vstack([p['f']+k for p, k in zip(P, n)]); return BVHTree.FromPolygons(v.tolist(), f.tolist())
    def pad(s, name, outline, thick, on, view='F', kind='cloth', bones=None, edge=None, relief=0, sink=.015, bulge=0, bumps=(), lift=0, points=130, colour=None, soften=3):
        """A pocket, plate, badge, patch, face or mask: an outline in the drawing, laid onto the parts named in `on` and made `thick` metres thick.
        outline: list of pixels, or (x0, y0, x1, y1) for a rounded box. bumps: [(px, py, rx, ry, metres)] to push out (+) or in (-), for eyes, cheeks, a nose."""
        from mathutils import Vector
        V = s.V[view]; o = np.array(outline, float)
        if o.ndim == 1: x0, y0, x1, y1 = o; c = .16*min(x1-x0, y1-y0); o = np.array([(x0+c, y0), (x1-c, y0), (x1, y0+c), (x1, y1-c), (x1-c, y1), (x0+c, y1), (x0, y1-c), (x0, y0+c)])
        for _ in range(3): q = np.roll(o, -1, 0); o = np.stack([.75*o+.25*q, .25*o+.75*q], 1).reshape(-1, 2)
        def even(o, n): c = np.vstack([o, o[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; return np.stack([np.interp(np.linspace(0, d[-1], n, endpoint=False), d, c[:, i]) for i in (0, 1)], 1)
        N = int(points/s.detail**.5); o = even(o, N); c = o.mean(0); t = np.r_[0, .012, .03, .06, .10, np.linspace(.15, 1, max(8, int(24/s.detail**.5)))]; px = np.concatenate([c+(o-c)*(1-a) for a in t[:-1]]+[c[None]])
        ax = 1-V.axis; sg = V.toward if V.toward else (1 if s.side_x(on) > 0 else -1); U, Z = V.u(px[:, 0]), V.z(px[:, 1]); O = np.stack([V.u(o[:, 0]), V.z(o[:, 1])], 1); dist = cKDTree(even(O, 900)).query(np.stack([U, Z], 1))[0]; dist[:N] = 0
        T = s.bvh([on] if isinstance(on, str) else on); d = [0, 0, 0]; d[ax] = -sg; hit = []
        for a, b in zip(U, Z): q = [0, 0, b]; q[ax] = sg*2.; q[V.axis] = a; h = T.ray_cast(Vector(q), Vector(d))[0]; hit.append(np.nan if h is None else h[ax])
        hit = np.array(hit); ok = ~np.isnan(hit)
        if ok.sum() < 6: raise SystemExit(f'pad {name}: the outline does not lie on '+str(on))
        tr = cKDTree(np.stack([U, Z], 1)[ok]); base = np.where(ok, hit, hit[ok][tr.query(np.stack([U, Z], 1))[1]])
        for _ in range(soften): base = base[cKDTree(np.stack([U, Z], 1)).query(np.stack([U, Z], 1), k=9)[1]].mean(1)
        e = np.clip(dist/(edge or min(thick, .35*dist.max())), 0, 1); w = base+sg*(lift+thick*np.sqrt(1-(1-e)**2)+bulge*np.clip(dist/dist.max(), 0, 1)**.7)
        for bx, by, rx, ry, m in bumps: w += sg*m*np.exp(-(((px[:, 0]-bx)/rx)**2+((px[:, 1]-by)/ry)**2)**1.4)
        if relief: w += sg*relief*band(V.lum, px, 1, 8)*np.clip(dist/.004, 0, 1)
        v = np.zeros((len(U), 3)); v[:, ax] = w; v[:, V.axis] = U; v[:, 2] = Z; b = v[:N].copy(); b[:, ax] = base[:N]-sg*sink; v = np.vstack([v, b]); R = len(t)-1; n0 = R*N; W = n0+1; j = np.arange(N); k = (j+1) % N; f = []
        for i in range(R-1): f += [np.stack([i*N+j, i*N+k, (i+1)*N+k], 1), np.stack([i*N+j, (i+1)*N+k, (i+1)*N+j], 1)]
        f += [np.stack([(R-1)*N+j, (R-1)*N+k, np.full(N, n0)], 1), np.stack([W+j, W+k, k], 1), np.stack([W+j, k, j], 1)]; f = np.vstack(f); q = v[f[N*8]]
        if np.cross(q[1]-q[0], q[2]-q[0])[ax]*sg < 0: f = f[:, ::-1]
        uv = c+(np.vstack([px, px[:N]])-c)*.97; near = s.bones_near(v, on) if bones is None else None; bn = [(bones,)] if isinstance(bones, str) else [tuple(bones)] if bones else [near]
        s.parts.append(dict(name=name, v=v, f=f.astype(np.int32), kind=kind, paint=view, relief=0, leaf=np.zeros(len(v), int), bones=bn, colour=colour, h=s.height/250, uv=(view, uv))); print(f'{name}: {len(v)} points, {time.time()-T0:.1f} s', flush=True)
    def side_x(s, on): return np.mean([p['v'][:, 0].mean() for p in s.parts if p['name'] in ([on] if isinstance(on, str) else on)])
    def bones_near(s, v, on):
        P = [p for p in s.parts if p['name'] in ([on] if isinstance(on, str) else on)]; A = np.vstack([p['v'] for p in P]); W = np.vstack([s.weights(p) for p in P]); w = W[cKDTree(A).query(v)[1]].mean(0); return (list(BONES)[int(w.argmax())],)
    def strap(s, name, path, width, thick, on, view='F', kind='leather', bones=None, paint='FSB', colour=None, lift=.0):
        """A belt, braces or bag strap: pixels along its middle line in a drawing, pressed onto the parts in `on`. Points may also be (x, y, z) in metres (over a shoulder)."""
        from mathutils import Vector
        from scipy.interpolate import make_interp_spline
        T = s.bvh([on] if isinstance(on, str) else on); V = s.V[view]; ax = 1-V.axis; sg = V.toward or 1; P = []
        for p in path:
            if len(p) == 3: P.append(p); continue
            q = [0, 0, float(V.z(p[1]))]; q[V.axis] = float(V.u(p[0])); q[ax] = sg*2.; d = [0, 0, 0]; d[ax] = -sg; h = T.ray_cast(Vector(q), Vector(d))[0]
            if h is None: raise SystemExit(f'strap {name}: point {p} is not on '+str(on))
            P.append(tuple(h))
        P = np.array(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; q = make_interp_spline(d, P, k=min(3, len(P)-1))(np.linspace(0, d[-1], 70)); N = []
        for i, a in enumerate(q): h, n, _, _ = T.find_nearest(Vector(a)); N.append(n); q[i] = np.array(h)+np.array(n)*lift
        N = nd.gaussian_filter1d(np.array(N), 3, axis=0, mode='nearest'); q = nd.gaussian_filter1d(q, 1.5, axis=0, mode='nearest'); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; N -= (N*t).sum(1)[:, None]*t; N /= np.linalg.norm(N, axis=1)[:, None]; B = np.cross(t, N)
        sec = [(-1, -.8), (-1, .5), (-.86, 1), (-.4, 1.1), (.4, 1.1), (.86, 1), (1, .5), (1, -.8)]; v = np.stack([q+B*width/2*a+N*thick*b for a, b in sec], 1).reshape(-1, 3); m = len(sec); f = []
        for i in range(69):
            for j in range(m): k = (j+1) % m; f += [(i*m+j, i*m+k, (i+1)*m+k), (i*m+j, (i+1)*m+k, (i+1)*m+j)]
        for i, r in ((0, -1), (69, 1)): f += [(i*m, i*m+j, i*m+j+1)[::r] for j in range(1, m-1)]
        f = np.array(f); q = v[f]
        if np.einsum('ij,ij->i', q[:, 0]-v.mean(0), np.cross(q[:, 1]-v.mean(0), q[:, 2]-v.mean(0))).sum() < 0: f = f[:, ::-1]
        bn = [(bones,)] if isinstance(bones, str) else [tuple(bones)] if bones else [s.bones_near(v, on)]
        s.parts.append(dict(name=name, v=v, f=f.astype(np.int32), kind=kind, paint=paint, relief=0, leaf=np.zeros(len(v), int), bones=bn, colour=colour, h=s.height/250, uv=None)); print(f'{name}: {len(v)} points', flush=True)
    # --- which bone moves which point
    def segment(s, b):
        a = s.J[b]; H = s.height
        if b in NEXT: return a, s.J[NEXT[b]]
        if b == 'head': return a, a+[0, 0, H*.12]
        if b[:4] == 'hand': d = a-s.J['fore'+b[-1]]; return a, a+d/np.linalg.norm(d)*H*.09
        return a, a+[0, -H*.09, -a[2]*.6]
    def weights(s, p, spread=.022):
        B = list(BONES); n = len(p['v']); W = np.zeros((n, len(B)))
        for k, bs in enumerate(p['bones']):
            i = np.flatnonzero(p['leaf'] == k)
            if not len(i): continue
            D = []
            for b in bs: a, c = s.segment(b); q = p['v'][i]-a; d = c-a; t = np.clip(q@d/(d@d), 0, 1); D.append(np.linalg.norm(q-t[:, None]*d, axis=1))
            W[i, np.array([B.index(b) for b in bs])[np.argmin(D, 0)]] = 1
        if (W.sum(0) > 0).sum() > 1:       # let the borders between bones flow into each other along the surface
            f = p['f']; e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)*2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; g = np.asarray(A.sum(1)).ravel(); M = diags(1/np.maximum(g, 1))@A
            for _ in range(int(min(160, 1.6*(spread*s.height/p['h'])**2))): W = .4*W+.6*(M@W)
        return W/W.sum(1)[:, None]
    # --- paint
    def finish(s, match_light=True):
        """colours every point from the drawings, adds folds, checks the result and saves it"""
        from mathutils.bvhtree import BVHTree
        from mathutils import Vector
        lin = lambda a: (np.asarray(a, float)/255)**2.2; vs = [k for k in 'FSB' if k in s.V]; pic = {k: s.V[k].paint for k in vs}
        if match_light:        # generated drawings often differ a little in brightness
            m0 = np.median(lin(s.F.paint[s.F.mask]), 0)
            for k in vs[1:]: g = np.clip((m0/np.maximum(np.median(lin(s.V[k].paint[s.V[k].mask]), 0), 1e-3)).mean(), .8, 1.25); pic[k] = (np.clip(lin(pic[k])*g, 0, 1)**(1/2.2)*255).astype(np.uint8); print(f'light of drawing {k} x {g:.2f}')
        W_ = sum(p.shape[1]+8 for p in pic.values()); H_ = max(p.shape[0] for p in pic.values()); at = np.zeros((H_, W_, 3), np.uint8); off = {}; x = 0
        for k in vs: q = pic[k]; at[:q.shape[0], x:x+q.shape[1]] = q; off[k] = x; x += q.shape[1]+8
        s.atlas = at; Image.fromarray(at).save(os.path.join(s.out, 'paint.png'))
        def uv(k, q): V = s.V[k]; h, w = V.mask.shape; return np.stack([(np.clip(q[:, 0], 1, w-2)+.5+off[k])/W_, 1-(np.clip(q[:, 1], 1, h-2)+.5)/H_], 1)
        P = s.parts; n = np.cumsum([0]+[len(p['v']) for p in P]); tree = BVHTree.FromPolygons(np.vstack([p['v'] for p in P]).tolist(), np.vstack([p['f']+k for p, k in zip(P, n)]).tolist())
        def seen(v, N, d, rad):
            d = np.array(d, float); o = np.zeros(len(v)); q = v+N*.0025; a = np.cross(d, (0, 0, 1)); side = [np.zeros(3)]+[x*t+d*t for t in (rad, 4*rad) for x in (a, -a, np.array((0, 0, 1.)), np.array((0, 0, -1.)))]; dv = Vector(d)
            for i in np.flatnonzero(N@d > .06): o[i] = all(tree.ray_cast(Vector(q[i]+k), dv)[0] is None for k in side)
            return o
        for p in P:
            v = p['v']; f = p['f']; N = np.zeros_like(v); c = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]])
            for i in range(3): np.add.at(N, f[:, i], c)
            N /= np.linalg.norm(N, axis=1)[:, None]+1e-12; m = len(v); w = np.zeros((m, 3)); U = [np.zeros((m, 2)) for _ in range(3)]; rad = s.height*.0025
            for i, k in enumerate('FSB'):
                if k not in s.V: continue
                V = s.V[k]; own = p['uv'] is not None and p['uv'][0] == k; q = p['uv'][1] if own else V.px(v); U[i] = uv(k, q)
                if p['colour'] is not None or k not in p['paint']: continue
                if own: w[:, i] = 1; continue
                if k == 'S': g = np.clip(np.abs(N[:, 0]), 0, 1)**2*(seen(v, N, (1, 0, 0), rad)+seen(v, N, (-1, 0, 0), rad))
                else: g = np.clip(N[:, 1]*V.toward, 0, 1)**1.5*seen(v, N, (0, V.toward, 0), rad)
                h, W0 = V.mask.shape; j = np.clip(q.round().astype(int), 0, [W0-1, h-1]); w[:, i] = g*nd.binary_dilation(V.mask, iterations=4)[j[:, 1], j[:, 0]]   # nothing from outside the figure
                if p.get('only'):
                    c = s._sample(at, U[i], W_, H_); ok = c.max(1) < 75
                    for o in p['only']: X, (x, y) = (s.V[o[0]], o[1:]) if isinstance(o[0], str) else (s.F, o); q = np.median(X.rgb[int(y)-4:int(y)+5, int(x)-4:int(x)+5].reshape(-1, 3), 0).astype(float); dc = c/(c.sum(1)[:, None]+30)-q/(q.sum()+30); ok |= (np.abs(dc).max(1) < .055) & (c.max(1) > .4*q.max())
                    w[:, i] *= nd_erode(p, ok)
            tot = w.sum(1); smooth = s._smoother(p); see = np.clip(tot*3, 0, 1); w = w/np.maximum(tot, 1e-6)[:, None]*see[:, None]
            for _ in range(4): w = smooth(w)
            # the drawing's colour at every point; places no drawing shows get the colour of their surroundings
            col = sum(w[:, i:i+1]*lin(s._sample(at, U[i], W_, H_)) for i in range(3)); a = w.sum(1); cc = col.copy(); ca = a.copy()
            if p['colour'] is not None: base = np.tile(lin(p['colour']), (m, 1))
            else:
                if ca.max() < .05: raise SystemExit(f"part {p['name']}: no drawing shows it, give it colour=(r,g,b)")
                for _ in range(260): cc = np.where(a[:, None] > .85, col, smooth(cc)); ca = np.where(a > .85, a, smooth(ca))
                base = np.where(ca[:, None] > 1e-3, cc/np.maximum(ca, 1e-3)[:, None], (col.sum(0)/a.sum())[None])
            if p['relief']:
                h = sum(w[:, i]*band(s.V[k].lum, s.V[k].px(v), 2, 14) for i, k in enumerate('FSB') if k in s.V); p['v'] = v+N*np.clip(h*p['relief'], -s.height*.006, s.height*.006)[:, None]
            p.update(uvs=U, w=np.hstack([w, 1-w.sum(1, keepdims=True)]), base=base, bw=s.weights(p))
        bad = [p['name'] for p in P if not np.isfinite(p['v']).all()]
        if bad: raise SystemExit('broken points in '+', '.join(bad))
        pickle.dump(dict(name=s.name, height=s.height, parts=[{k: v for k, v in p.items() if k not in ('leaf',)} for p in P], joints=s.J, bones=BONES, kinds=KINDS), open(os.path.join(s.out, 'model.pkl'), 'wb')); print(f'{len(P)} parts, {sum(len(p["f"]) for p in P)} triangles, {time.time()-T0:.0f} s'); s.compare()
    def _smoother(s, p):
        n = len(p['v']); f = p['f']; e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); A = coo_matrix((np.ones(len(e)*2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; A = A+diags(np.ones(n)); M = diags(1/np.asarray(A.sum(1)).ravel())@A; return lambda x: M@x
    def _sample(s, im, uv, W, H): x = uv[:, 0]*W-.5; y = (1-uv[:, 1])*H-.5; return np.stack([nd.map_coordinates(im[..., i].astype(float), [y, x], order=1, mode='nearest') for i in range(3)], 1)
    # --- pictures to work with
    def measuring(s, step=50):
        """the drawings with a pixel grid, to read positions from"""
        for k, V in s.V.items():
            im = Image.fromarray(np.where(V.mask[..., None], V.rgb, (V.rgb*.55+110).astype(np.uint8))); f = max(1, 1400/im.height); im = im.resize((int(im.width*f), int(im.height*f)), Image.LANCZOS); d = ImageDraw.Draw(im)
            for i in range(0, max(V.mask.shape), step):
                c = (220, 30, 60) if i % (2*step) == 0 else (60, 120, 220)
                for a, b in (((i*f, 0), (i*f, im.height)), ((0, i*f), (im.width, i*f))): d.line([a, b], fill=c, width=1)
                if i % (2*step) == 0: d.text((i*f+2, 2), str(i), fill=c); d.text((2, i*f+1), str(i), fill=c)
            if k == 'F':
                for n, p in s.J.items(): q = V.px(p)*f; d.ellipse([*(q-5), *(q+5)], fill=(0, 170, 90)); d.text(tuple(q+7), n, fill=(0, 110, 50))
            im.save(os.path.join(s.out, f'measure_{k}.png'))
    def compare(s):
        """outline of the model against outline of each drawing: red = only in the drawing, blue = only in the model"""
        o = []
        for k, V in s.V.items():
            m = Image.new('L', V.mask.shape[::-1], 0); d = ImageDraw.Draw(m)
            for p in s.parts:
                q = V.px(p['v'])[p['f']].reshape(-1, 6)
                for t in q.tolist(): d.polygon(t, fill=255)
            m = np.asarray(m) > 0; i = (m & V.mask).sum()/max(1, (m | V.mask).sum()); print(f'outline {k}: {i*100:.1f}% the same'); im = np.full((*m.shape, 3), 245, np.uint8); im[m & V.mask] = (150, 150, 150); im[V.mask & ~m] = (225, 50, 50); im[m & ~V.mask] = (50, 90, 230); o.append(Image.fromarray(im))
        h = 900; o = [x.resize((int(x.width*h/x.height), h)) for x in o]; sh = Image.new('RGB', (sum(x.width for x in o), h)); x0 = 0
        for x in o: sh.paste(x, (x0, 0)); x0 += x.width
        sh.save(os.path.join(s.out, 'compare.png'))


_band = {}
def nd_erode(p, ok):
    """points whose neighbours are all right too"""
    f = p['f']; b = ~ok
    for _ in range(3): t = b[f].any(1); b = b.copy(); b[f[t].ravel()] = True
    return ~b


def band(L, px, a, b):
    k = (id(L), a, b)
    if k not in _band: _band[k] = nd.gaussian_filter(L, a)-nd.gaussian_filter(L, b)
    return nd.map_coordinates(_band[k], [px[:, 1], px[:, 0]], order=1, mode='nearest')
