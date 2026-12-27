"""Geometry kernel for the AZEEL motorcycle builder.

Everything is generated with numpy and joined per (group, material), so each
finished motorcycle exports with a handful of draw calls instead of hundreds.
Axes: X forward, Y left, Z up. Units: metres.
"""
import math
import numpy as np

PI = math.pi


def unit(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def grid_faces(n, m, cu=False, cv=False):
    F = []
    for i in range(n if cu else n - 1):
        for j in range(m if cv else m - 1):
            a = i * m + j
            b = i * m + (j + 1) % m
            i2 = (i + 1) % n
            F.append((a, b, i2 * m + (j + 1) % m, i2 * m + j))
    return F


def _tri_volume(V, F):
    vol = 0.0
    by = {}
    for f in F:
        by.setdefault(len(f), []).append(f)
    for k, L in by.items():
        A = np.asarray(L)
        for j in range(1, k - 1):
            vol += float(np.einsum("ij,ij->", V[A[:, 0]], np.cross(V[A[:, j]], V[A[:, j + 1]])))
    return vol


class Geo:
    def __init__(self):
        self.parts = {}

    def add(self, grp, mat, V, F, closed=True, ref=None):
        """Store a part with outward normals. Open shells give a `ref` point to face away from."""
        V = np.asarray(V, float)
        if closed:
            c = V.mean(axis=0)
            flip = _tri_volume(V - c, F) < 0
        elif ref is not None:
            s = 0.0
            ref = np.asarray(ref, float)
            for f in F[:: max(1, len(F) // 200)]:
                n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
                s += np.dot(n, V[list(f)].mean(axis=0) - ref)
            flip = s < 0
        else:
            flip = False
        if flip:
            F = [tuple(reversed(f)) for f in F]
        self.parts.setdefault((grp, mat), []).append((V, F))


# ---------------------------------------------------------------- curves

def catmull(P, n=64, closed=False):
    """Centripetal-ish Catmull-Rom resampled to n points, evenly by arc length."""
    P = np.asarray(P, float)
    k = len(P)
    out = []
    segs = k if closed else k - 1
    sub = 14
    for i in range(segs):
        if closed:
            p0, p1, p2, p3 = P[(i - 1) % k], P[i], P[(i + 1) % k], P[(i + 2) % k]
        else:
            p1, p2 = P[i], P[i + 1]
            p0 = P[i - 1] if i > 0 else 2 * p1 - p2
            p3 = P[i + 2] if i + 2 < k else 2 * p2 - p1
        for j in range(sub):
            t = j / sub
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[0] if closed else P[-1])
    out = np.array(out)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n + 1 if closed else n)
    res = np.stack([np.interp(s, d, out[:, a]) for a in range(P.shape[1])], axis=1)
    return res[:-1] if closed else res


def pchip(xk, yk, x):
    """Monotone cubic interpolation: smooth, with no overshoot between stations."""
    xk = np.asarray(xk, float)
    yk = np.asarray(yk, float)
    x = np.clip(np.asarray(x, float), xk[0], xk[-1])
    h = np.diff(xk)
    d = np.diff(yk) / h
    m = np.zeros(len(xk))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(xk) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    i = np.clip(np.searchsorted(xk, x) - 1, 0, len(h) - 1)
    t = (x - xk[i]) / h[i]
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * yk[i] + (t ** 3 - 2 * t ** 2 + t) * h[i] * m[i]
            + (-2 * t ** 3 + 3 * t ** 2) * yk[i + 1] + (t ** 3 - t ** 2) * h[i] * m[i + 1])


def frames(P):
    """Parallel-transport frames along a polyline."""
    P = np.asarray(P, float)
    T = np.gradient(P, axis=0)
    T = T / np.linalg.norm(T, axis=1)[:, None]
    ref = np.array([0, 1.0, 0]) if abs(T[0][1]) < 0.9 else np.array([1.0, 0, 0])
    N = [unit(ref - T[0] * np.dot(ref, T[0]))]
    for i in range(1, len(P)):
        n = N[-1] - T[i] * np.dot(N[-1], T[i])
        N.append(unit(n))
    N = np.array(N)
    return T, N, np.cross(T, N)


# ---------------------------------------------------------------- outlines (2D)

def rrect(w, h, r, k=6):
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                       (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(k + 1):
            a = math.radians(a0 + 90 * i / k)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return np.array(out)


def ellipse(a, b, n=2.0, m=48):
    t = np.linspace(0, 2 * PI, m, endpoint=False)
    c, s = np.cos(t), np.sin(t)
    return np.stack([a * np.sign(c) * np.abs(c) ** (2 / n), b * np.sign(s) * np.abs(s) ** (2 / n)], axis=1)


def hull(circles, m=56):
    """Smooth convex outline around circles (cx, cy, r): the classic engine-cover shape."""
    t = np.linspace(0, 2 * PI, 240, endpoint=False)
    D = np.stack([np.cos(t), np.sin(t)], axis=1)
    c = np.array([[a, b] for a, b, _ in circles])
    r = np.array([q for _, _, q in circles])
    k = np.argmax(D @ c.T + r[None, :], axis=1)
    P = c[k] + D * r[k][:, None]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1))]
    s = np.linspace(0, d[-1], m, endpoint=False)
    Q = np.vstack([P, P[:1]])
    return np.stack([np.interp(s, d, Q[:, 0]), np.interp(s, d, Q[:, 1])], axis=1)


def rot2(P, deg):
    a = math.radians(deg)
    return np.asarray(P) @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])


def offset2(P, d):
    """Move an outline inward by d along its vertex normals."""
    P = np.asarray(P, float)
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    n = np.stack([t[:, 1], -t[:, 0]], axis=1)
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    area = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    return P - n * d * (1 if area > 0 else -1)


# ---------------------------------------------------------------- solids

def tube(G, grp, mat, P, r, seg=10, n=None, caps=True, squash=1.0):
    P = np.asarray(P, float)
    if n:
        P = catmull(P, n)
    k = len(P)
    R = np.full(k, r) if np.isscalar(r) else pchip(np.linspace(0, 1, len(r)), r, np.linspace(0, 1, k))
    _, N, B = frames(P)
    a = np.linspace(0, 2 * PI, seg, endpoint=False)
    V = (P[:, None, :] + (N[:, None, :] * np.cos(a)[None, :, None]
                          + B[:, None, :] * np.sin(a)[None, :, None] * squash) * R[:, None, None]).reshape(-1, 3)
    F = grid_faces(k, seg, False, True)
    if caps:
        F = _fix_caps(V, F + [tuple(range(seg)), tuple((k - 1) * seg + i for i in range(seg))])
    G.add(grp, mat, V, F, closed=caps, ref=P.mean(0) if not caps else None)
    return P


def _fix_caps(V, F):
    """Orient the two trailing cap faces so shared edges run opposite to the walls."""
    edges = set()
    for f in F[:-2]:
        for i in range(len(f)):
            edges.add((f[i], f[(i + 1) % len(f)]))
    out = F[:-2]
    for c in F[-2:]:
        out.append(tuple(reversed(c)) if (c[0], c[1]) in edges else c)
    return out


def loft(G, grp, mat, rings, caps=True):
    m = len(rings[0])
    V = np.vstack(rings)
    F = grid_faces(len(rings), m, False, True)
    if caps:
        F += [tuple(range(m)), tuple((len(rings) - 1) * m + i for i in range(m))]
        F = _fix_caps(V, F)
    G.add(grp, mat, V, F, closed=caps, ref=V.mean(0))


def basis(axis):
    z = unit(axis)
    ref = np.array([0, 0, 1.0]) if abs(z[2]) < 0.9 else np.array([1.0, 0, 0])
    x = unit(np.cross(ref, z))
    return x, np.cross(z, x), z


def lathe(G, grp, mat, prof, origin, axis, seg=32, closed_profile=False, a0=0.0, a1=360.0, shell=False, open_end=False):
    """Revolve (radius, height) pairs around an axis."""
    ex, ey, ez = basis(axis)
    o = np.asarray(origin, float)
    full = abs(a1 - a0) > 359.9
    A = np.radians(np.linspace(a0, a1, seg, endpoint=not full))
    pr = np.asarray(prof, float)
    V = np.array([o + ez * h + (ex * math.cos(a) + ey * math.sin(a)) * r for a in A for r, h in pr])
    F = grid_faces(seg, len(pr), full, closed_profile)
    if shell:  # open dish facing along +axis (reflectors, lenses)
        G.add(grp, mat, V, F, closed=False, ref=o - ez * 10)
    elif closed_profile and full:
        G.add(grp, mat, V, F)
    elif full:
        m = len(pr)
        for j, (r, _) in ((0, pr[0]), (m - 1, pr[-1])):
            if r > 1e-6 and not (open_end and j):
                F.append(tuple(i * m + j for i in range(seg)))
            else:
                F.append(())
        body = [f for f in F if f]
        caps = [f for f in F[-2:] if f]
        if len(caps) == 2:
            body = _fix_caps(V, body)
        elif len(caps) == 1:
            e = {(f[i], f[(i + 1) % len(f)]) for f in body[:-1] for i in range(len(f))}
            c = body[-1]
            if (c[0], c[1]) in e:
                body[-1] = tuple(reversed(c))
        G.add(grp, mat, V, body)
    else:
        G.add(grp, mat, V, F, closed=False, ref=o + ez * pr[:, 1].mean())


def pillow(G, grp, mat, outline, o, ex, ey, ez, h0, h1, bevel=0.004, dome=0.0, steps=4, back=True):
    """Extrude a 2D outline with rolled edges and an optional crown."""
    o, ex, ey, ez = (np.asarray(v, float) for v in (o, ex, ey, ez))
    P = np.asarray(outline, float)
    sg = 1 if h1 > h0 else -1
    lv = []
    if back:
        for k in range(steps + 1):
            f = k / steps * PI / 2
            lv.append((bevel * (1 - math.sin(f)), h0 + sg * bevel * (1 - math.cos(f))))
    else:
        lv.append((0, h0))
    for k in range(steps + 1):
        f = k / steps * PI / 2
        lv.append((bevel * (1 - math.cos(f)), h1 - sg * bevel * (1 - math.sin(f))))
    rings = [(offset2(P, d), h) for d, h in lv]
    if dome:
        top = rings[-1][0]
        c = top.mean(0)
        for s in (0.88, 0.7, 0.48, 0.24):
            rings.append((c + (top - c) * s, h1 + sg * dome * (1 - s * s)))
    R = [np.array([o + ex * a + ey * b + ez * h for a, b in q]) for q, h in rings]
    loft(G, grp, mat, R)


def box(G, grp, mat, size, o, ex=(1, 0, 0), ey=(0, 1, 0), bevel=0.004, r=0.006):
    ex, ey = unit(ex), unit(ey)
    pillow(G, grp, mat, rrect(size[0], size[1], r, 3), o, ex, ey, np.cross(ex, ey), -size[2] / 2, size[2] / 2, bevel, steps=2)


def cyl(G, grp, mat, a, b, r, seg=16, bevel=0.0):
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    e = min(bevel, r * 0.6, L * 0.4)
    prof = [(r - e, 0), (r, e), (r, L - e), (r - e, L)] if e > 0 else [(r, 0), (r, L)]
    lathe(G, grp, mat, prof, a, b - a, seg)


def bolt(G, grp, mat, p, axis, r=0.005, h=0.004):
    lathe(G, grp, mat, [(r, -0.002), (r, h * 0.7), (r * 0.8, h)], p, axis, 6)


def helix(G, grp, mat, a, b, R, wire, turns, seg=6):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ex, ey, _ = basis(b - a)
    k = int(turns * 16)
    t = np.linspace(0, 1, k)
    P = a[None] + (b - a)[None] * t[:, None] + (ex[None] * np.cos(t * turns * 2 * PI)[:, None]
                                               + ey[None] * np.sin(t * turns * 2 * PI)[:, None]) * R
    tube(G, grp, mat, P, wire, seg)


class Body:
    """Superelliptic loft along X. Used for tanks, seats, tails and nacelles."""

    def __init__(self, keys, r0=0.06, r1=0.06, n=2.5, nb=3.2, mid=0.42, waist=None, ribs=None, scoop=0.0):
        k = np.asarray(sorted(keys), float)
        self.k, self.r0, self.r1, self.n, self.nb, self.mid = k, r0, r1, n, nb, mid
        self.waist, self.ribs, self.scoop = waist, ribs, scoop

    def pt(self, t, th):
        k = self.k
        x = k[0, 0] + (k[-1, 0] - k[0, 0]) * np.asarray(t, float)
        w, zt, zb = (pchip(k[:, 0], k[:, c], x) for c in (1, 2, 3))
        e0 = np.clip((x - k[0, 0]) / self.r0, 0, 1)
        e1 = np.clip((k[-1, 0] - x) / self.r1, 0, 1) if self.r1 > 1e-8 else np.ones_like(x)
        e = np.sqrt(np.clip(1 - (1 - e0) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (1 - e1) ** 2, 0, 1))
        zc = zb + (zt - zb) * self.mid
        if self.ribs:
            pitch, depth, xa, xb = self.ribs
            on = 1 / (1 + np.exp(-(x - xa) / 0.006)) * 1 / (1 + np.exp((x - xb) / 0.006))
            zt = zt - depth * on * np.abs(np.sin(PI * x / pitch)) ** 0.5 * -1 - depth * on
        c, s = np.cos(th), np.sin(th)
        top = s >= 0
        n = np.where(top, self.n, self.nb)
        y = w * e * np.sign(c) * np.abs(c) ** (2 / n)
        hz = np.where(top, zt - zc, zc - zb) * e
        z = zc + hz * np.sign(s) * np.abs(s) ** (2 / n)
        if self.scoop:
            z = z + np.where(top, self.scoop * (np.abs(c) ** 1.5), 0)
        if self.waist:
            d, xk, sx, zk, sz = self.waist
            y = y * (1 - d * np.exp(-((x - xk) / sx) ** 2) * np.exp(-((z - zk) / sz) ** 2))
        return np.stack(np.broadcast_arrays(x, y, z), axis=-1)

    def normal(self, t, th):
        h = 1e-3
        a = self.pt(min(t + h, 1), th) - self.pt(max(t - h, 0), th)
        b = self.pt(t, th + h) - self.pt(t, th - h)
        n = unit(np.cross(a, b))
        p = self.pt(t, th)
        k = self.k
        zc = (pchip(k[:, 0], k[:, 2], p[0]) + pchip(k[:, 0], k[:, 3], p[0])) / 2
        return n if np.dot(n, p - np.array([p[0], 0, zc])) > 0 else -n

    def build(self, G, grp, mat, nt=52, m=48, open_front=False):
        t = 0.5 - 0.5 * np.cos(np.linspace(0.02, PI - 0.02, nt))
        t[0], t[-1] = 1e-4, 1 - 1e-4
        th = np.linspace(0, 2 * PI, m, endpoint=False)
        if open_front:
            t = np.linspace(1e-4, 1, nt)
            self.r1 = 1e-9  # no rounding here, or the last ring closes over the lamp
            rings = [self.pt(np.full(m, a), th) for a in t]
            V = np.vstack(rings)
            F = grid_faces(nt, m, False, True) + [tuple(range(m))]
            G.add(grp, mat, V, F, closed=False, ref=V.mean(0))
            return
        loft(G, grp, mat, [self.pt(np.full(m, a), th) for a in t])

    def patch(self, G, grp, mat, t0, th0, outline, h=0.002, K=7):
        """Raised inlay (badge, knee pad, colour panel) that follows the surface. Outline in (t, theta)."""
        O = np.asarray(outline, float)
        m = len(O)
        V = [self.pt(t0, th0) + self.normal(t0, th0) * h]
        for k in range(1, K + 1):
            r = k / K
            lift = h * (1 - r ** 10) - 0.0015 * (r ** 10)
            for a, b in O * r:
                tt, th = float(np.clip(t0 + a, 0.004, 0.996)), th0 + b
                V.append(self.pt(tt, th) + self.normal(tt, th) * lift)
        F = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)]
        for k in range(K - 1):
            for i in range(m):
                a, b = 1 + k * m + i, 1 + k * m + (i + 1) % m
                F.append((a, a + m, b + m, b))
        c = self.pt(t0, th0) - self.normal(t0, th0) * 0.2
        G.add(grp, mat, np.array(V), F, closed=False, ref=c)

    def line(self, G, grp, mat, pts, r=0.0013, n=90, closed=False):
        """Pinstripe: a fine bead laid on the surface through (t, theta) points."""
        Q = catmull(pts, n, closed)
        if closed:
            Q = np.vstack([Q, Q[:1]])
        P = np.array([self.pt(float(np.clip(a, 0.004, 0.996)), b) + self.normal(float(np.clip(a, 0.004, 0.996)), b) * 0.0004 for a, b in Q])
        tube(G, grp, mat, P, r, 5, caps=True)


def fender(G, grp, mat, c, R, w, a0, a1, depth=0.03, valance=0.0, tip=(10, 10), th=0.0025, n=56, lift=(0, 0), bead=None):
    """Mudguard: crowned section swept around a wheel, rounded at both ends."""
    A = np.linspace(a0, a1, n)
    ks = 15
    s = np.linspace(-1, 1, ks)
    rings = []
    edgeL, edgeR = [], []
    for a in A:
        q0, q1 = np.clip((a - a0) / tip[0], 0, 1), np.clip((a1 - a) / tip[1], 0, 1)
        q = math.sqrt(1 - (1 - q0) ** 2) * math.sqrt(1 - (1 - q1) ** 2)
        q = max(q, 0.12)
        rr = R + lift[0] * (1 - np.clip((a - a0) / 40, 0, 1)) ** 2 + lift[1] * (1 - np.clip((a1 - a) / 50, 0, 1)) ** 2
        ang = s * (PI / 2) * (0.35 + 0.65 * q)
        y = w / 2 * np.sin(ang)
        dr = depth * (1 - np.cos(ang))
        if valance:
            dr = dr + valance * q * np.clip((np.abs(s) - 0.8) / 0.2, 0, 1)
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        out = [np.array([c[0] + (rr - d) * ca, c[1] + yy, c[2] + (rr - d) * sa]) for yy, d in zip(y, dr)]
        inn = [np.array([c[0] + (rr - th - d) * ca, c[1] + yy * (1 - 2 * th / w), c[2] + (rr - th - d) * sa]) for yy, d in zip(y, dr)]
        rings.append(np.array(out + inn[::-1]))
        edgeL.append(out[0])
        edgeR.append(out[-1])
    loft(G, grp, mat, rings)
    if bead:
        for e in (edgeL, edgeR):
            tube(G, grp, bead, np.array(e), 0.0032, 6)
