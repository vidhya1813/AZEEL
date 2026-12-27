"""Motorcycle components: wheels, engines, forks, bodywork. Each adds geometry to a Geo."""
import math
import numpy as np
from geo import *

X, Y, Z = np.eye(3)


def wheel(G, grp, c, tyre, style, front, whitewall=False, tread="road", discs=("R",), disc_r=0.15, rim_mat="Chrome"):
    w, asp, rim = tyre
    w /= 1000
    Rr = rim * 0.0254 / 2
    sh = w * asp / 100
    R = Rr + sh
    c = np.asarray(c, float)
    # ---- tyre
    half = np.array([(.36, -.03), (.45, .10), (.495, .30), (.50, .48), (.465, .68), (.36, .86), (.19, .97), (0, 1.0)])
    prof = catmull(np.vstack([half, half[-2::-1] * [-1, 1]]), 41)
    seg = 216 if tread == "knob" else 180
    V = []
    for i in range(seg):
        a = 2 * PI * i / seg
        for j, (py, pr) in enumerate(prof):
            r = Rr + sh * pr
            q = abs(py) / 0.5
            if pr > 0.66:
                if tread == "knob":
                    row = 0 if q < .30 else (1 if q < .72 else 2)
                    ph = (i + (6 if row == 1 else 0)) % 12
                    if ph < 4 or .30 <= q < .40 or .72 <= q < .80:
                        r -= .0085
                else:
                    ph = (i + int(q * 7)) % 12
                    if (.10 < q < .17) or (ph < 2 and .2 < q < .95):
                        r -= .0045
            V.append((c[0] + r * math.cos(a), c[1] + py * w, c[2] + r * math.sin(a)))
    inner = len(prof)
    F = grid_faces(seg, inner, True, False)
    for i in range(seg):  # close the bead so the tyre is a solid ring
        a, b = i * inner, i * inner + inner - 1
        i2 = (i + 1) % seg
        F.append((b, a, i2 * inner, i2 * inner + inner - 1))
    G.add(grp, "Rubber", V, F)
    if whitewall:
        for s in (1, -1):
            pr = [(Rr + sh * h, s * (w * pchip([.10, .30, .48, .68], [.452, .497, .502, .467], h) + .0008)) for h in np.linspace(.13, .62, 8)]
            lathe(G, grp, "Whitewall", pr, c, Y, 72)
            G.parts[(grp, "Whitewall")][-1] = _open_ring(pr, c, 72, s)
    # ---- rim
    b = w * .37
    rp = [(Rr + .009, b), (Rr + .009, b - .005), (Rr - .002, b - .010), (Rr - .006, b * .45), (Rr - .012, 0), (Rr - .006, -b * .45),
          (Rr - .002, -b + .010), (Rr + .009, -b + .005), (Rr + .009, -b), (Rr - .006, -b), (Rr - .017, -b * .62), (Rr - .024, 0), (Rr - .017, b * .62), (Rr - .006, b)]
    lathe(G, grp, rim_mat, rp, c, Y, 96, closed_profile=True)
    # ---- hub
    hw = .052 if front else .062
    hubm = "Alu" if style == "spoke" else "Black"
    lathe(G, grp, hubm, [(.012, -hw - .014), (.022, -hw - .012), (.026, -hw), (.041, -hw + .004), (.041, -hw + .010), (.027, -hw + .016),
                         (.025, 0), (.027, hw - .016), (.041, hw - .010), (.041, hw - .004), (.026, hw), (.022, hw + .012), (.012, hw + .014)], c, Y, 28)
    if style == "spoke":
        n = 36
        for i in range(n):
            s = 1 if i % 2 else -1
            d = 1 if (i // 2) % 2 else -1
            a = 2 * PI * i / n
            a2 = a + d * math.radians(27)
            p0 = c + np.array([.037 * math.cos(a2), s * (hw - .007), .037 * math.sin(a2)])
            p1 = c + np.array([(Rr - .019) * math.cos(a), s * .007, (Rr - .019) * math.sin(a)])
            tube(G, grp, "Chrome", [p0, p1], .0017, 5)
            tube(G, grp, "Alu", [p1 + (p0 - p1) * .07, p1], .0032, 6)
    else:
        n = 5
        for i in range(n):
            for d in (-1, 1):
                a0, a1 = 2 * PI * i / n + d * .22, 2 * PI * i / n + d * (.12 if style == "alloy" else .30)
                p0, p1 = [np.array([r * math.cos(a), 0, r * math.sin(a)]) for r, a in ((.028, a0), (Rr - .014, a1))]
                u = unit(p1 - p0)
                v = np.cross(u, Y)
                L = np.linalg.norm(p1 - p0)
                rings = []
                for t in np.linspace(0, 1, 7):
                    hw2 = .017 - .008 * t + .007 * (abs(t - .5) * 2) ** 4
                    hd = .026 - .012 * t
                    o = ellipse(hd, hw2, 3.4, 20)
                    rings.append(np.array([c + p0 + u * L * t + Y * p + v * q for p, q in o]))
                loft(G, grp, "Wheel", rings)
        lathe(G, grp, "Wheel", [(.02, -hw + .006), (.047, -hw + .008), (.052, 0), (.047, hw - .008), (.02, hw - .006)], c, Y, 32)
    # ---- brake discs
    for side in discs:
        s = -1 if side == "R" else 1
        y = s * (hw + .020)
        r1, r0 = disc_r, disc_r - .043
        lathe(G, grp, "Disc", [(r1, -.0022), (r1, .0022), (r0, .0022), (r0, -.0022)], c + Y * y, Y, 72, closed_profile=True)
        lathe(G, grp, "Black", [(.034, -.006), (.062, -.005), (.062, .003), (.034, .006)], c + Y * (y - s * .004), Y, 32, closed_profile=True)
        for i in range(8):
            a = 2 * PI * i / 8
            p0, p1 = [c + Y * (y - s * .002) + np.array([r * math.cos(a + o), 0, r * math.sin(a + o)]) for r, o in ((.052, -.18), (r0 + .008, .12))]
            tube(G, grp, "Black", [p0, p1], .0065, 6, squash=.6)
        for k in range(28):
            for q, rr in enumerate((r0 + .010, r0 + .021, r0 + .032)):
                a = 2 * PI * k / 28 + q * .075
                for f in (-1, 1):
                    p = c + Y * (y + f * .0024) + np.array([rr * math.cos(a), 0, rr * math.sin(a)])
                    ang = np.linspace(0, 2 * PI, 7, endpoint=False)
                    G.add(grp, "BlackMatte", [p + np.array([.0031 * math.cos(t), 0, .0031 * math.sin(t)]) for t in ang], [tuple(range(7))], closed=False, ref=p - Y * f)
    cyl(G, grp, "Chrome", c - Y * (hw + .055), c + Y * (hw + .055), .0085, 14)
    return R


def _open_ring(pr, c, seg, s):
    V = [(c[0] + r * math.cos(2 * PI * i / seg), c[1] + h, c[2] + r * math.sin(2 * PI * i / seg)) for i in range(seg) for r, h in pr]
    F = grid_faces(seg, len(pr), True, False)
    V = np.array(V)
    f = F[0]
    n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
    return (V, F if n[1] * s > 0 else [tuple(reversed(q)) for q in F])


def caliper(G, grp, p, s, ang, big=True):
    a = math.radians(ang)
    ex, ez = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
    L = .10 if big else .078
    pillow(G, grp, "Black", rrect(L, .048, .016), p, ex, ez, Y, -.022, .026, .006)
    for k in (-.024, .024) if big else (0,):
        cyl(G, grp, "Alu", p + ex * k + Y * s * .020, p + ex * k + Y * s * .032, .0135, 18, .003)
    for k in (-L / 2 + .01, L / 2 - .01):
        bolt(G, grp, "Chrome", p + ex * k + Y * s * .026, Y * s, .005, .004)


# ------------------------------------------------------------------ engines

def covers(G, cx, cz, yR, yL, mat, style, twin):
    """Engine side covers with bolts, inspection caps and a polished crown."""
    for s, y in ((-1, yR), (1, yL)):
        if s < 0:
            circ = [(-.055, .012, .088), (.085, -.008, .062)] if not twin else [(-.095, .010, .088), (.115, .0, .070)]
        else:
            circ = [(.075, -.005, .078), (-.095, .012, .052)] if not twin else [(.105, .0, .082), (-.115, .010, .062)]
        o = hull(circ, 60)
        o = o * (1.26 if not twin else 1.16)
        o3 = np.array([cx, s * abs(y) * .62, cz])
        pillow(G, "Body", mat, o * 1.05, o3, X, Z, Y * s, 0, abs(y) * .38 - .008, .004)
        pillow(G, "Body", mat, o, o3, X, Z, Y * s, abs(y) * .38 - .014, abs(y) * .38 + .020, .013, dome=.007)
        face = o3 + Y * s * (abs(y) * .38 - .006)
        for q in offset2(o * 1.05, .006)[::8]:
            bolt(G, "Body", "Chrome", face + X * q[0] + Z * q[1], Y * s, .0046, .006)
        (a, b, r) = circ[0]
        f2 = o3 + Y * s * (abs(y) * .38 + .024) + X * a + Z * b
        lathe(G, "Body", mat, [(r * .60, -.006), (r * .60, .002), (r * .55, .006), (r * .30, .0085), (0, .009)], f2, Y * s, 40)
        lathe(G, "Body", "Chrome", [(r * .625, -.004), (r * .625, .0025), (r * .59, .0025), (r * .59, -.004)], f2, Y * s, 40, closed_profile=True)
        lathe(G, "Body", "Gold", [(r * .20, .004), (r * .20, .0098), (r * .17, .0108), (0, .0112)], f2, Y * s, 28)
        (a, b, r) = circ[1]
        f3 = o3 + Y * s * (abs(y) * .38 + .020) + X * a + Z * b
        lathe(G, "Body", mat, [(r * .50, -.004), (r * .50, .005), (r * .44, .009), (0, .010)], f3, Y * s, 32)
        box(G, "Body", "Chrome", (r * .5, .007, .003), f3 + Y * s * .0105, X, Z, .001, .003)


def engine(G, cx, cz, kind, finish, z_top):
    """kind: single | twin | liquid"""
    twin = kind == "twin"
    case = "Case"
    fin = "Fin"
    hl = .200 if not twin else .205
    yb = .085 if not twin else .125
    body = catmull([(hl, .03), (hl * .92, -.075), (.07, -.150), (-.10, -.146), (-hl * 1.05, -.070), (-hl * 1.18, .02), (-hl * .95, .118), (-.04, .148), (.10, .144), (hl * .92, .100)], 56, True)
    pillow(G, "Body", case, body, (cx, 0, cz), X, Z, Y, -yb, yb, .014)
    covers(G, cx, cz, yb * 1.62, yb * 1.62, case, kind, twin)
    # sump fins and filter
    for k in range(6):
        box(G, "Body", case, (.20, yb * 1.7, .004), (cx - .01, 0, cz - .145 - k * .0045 + .008), X, Y, .001, .02)
    lathe(G, "Body", "Black", [(.034, 0), (.034, .040), (.028, .048), (0, .049)], (cx + hl * .86, 0, cz - .02), unit((1, 0, -.12)), 28)
    tilt = math.radians(0 if kind == "single" else (6 if twin else 12))
    up = np.array([math.sin(tilt), 0, math.cos(tilt)])
    fx = np.array([math.cos(tilt), 0, -math.sin(tilt)])
    b0 = np.array([cx + .035, 0, cz + .126])
    H = (z_top - b0[2]) / up[2]
    wx, wy = (.206, .196) if not twin else (.200, .318)
    if kind == "liquid":
        pillow(G, "Body", case, rrect(.150, .150, .03), b0, fx, Y, up, 0, H * .46, .006)
        for k in range(3):
            pillow(G, "Body", case, rrect(.158, .158, .034), b0 + up * (H * (.10 + .11 * k)), fx, Y, up, 0, .010, .003)
        pillow(G, "Body", case, rrect(.176, .176, .03), b0 + up * H * .46, fx, Y, up, 0, H * .30, .008)
        pillow(G, "Body", "EngineBlack", rrect(.200, .182, .036), b0 + up * H * .77, fx, Y, up, 0, H * .23, .016, dome=.005)
        head_z = .60
    else:
        ncyl = 10 if not twin else 9
        nhead = 5
        hc = H * .56
        pillow(G, "Body", "EngineBlack" if finish == "black" else "Fin", rrect(wx * .70, wy * .78, .040), b0, fx, Y, up, 0, H * .84, .003)
        for k in range(ncyl):
            g = 1 if k else .92
            pillow(G, "Body", fin, rrect(wx * g, wy * g, .040, 7), b0 + up * (.010 + k * (hc - .006) / ncyl), fx, Y, up, 0, .0056, .0022, steps=1)
        for k in range(nhead):
            g = 1.10 - .03 * abs(k - 1)
            pillow(G, "Body", fin, rrect(wx * g, wy * (1.03 if twin else 1.08), .045, 7), b0 + up * (hc + .008 + k * (H * .28) / nhead), fx, Y, up, 0, .0064, .0026, steps=1)
        cap = b0 + up * H * .84
        pillow(G, "Body", case, rrect(wx * .90, wy * .84, .034), cap, fx, Y, up, 0, H * .16, .014, dome=.004)
        for sx in (-1, 1):
            for yy in ((-1, 1) if not twin else (-1, 0, 1)):
                bolt(G, "Body", "Chrome", cap + fx * sx * wx * .33 + Y * yy * wy * .31 + up * (H * .16 - .002), up, .0062, .007)
        if twin:
            for s in (-1, 1):
                lathe(G, "Body", "Chrome", [(.030, 0), (.030, .008), (.024, .013), (0, .014)], cap + up * H * .075 + Y * s * wy * .41, Y * s, 28)
        else:
            for s in (-1, 1):
                lathe(G, "Body", "Chrome", [(.026, 0), (.026, .006), (.020, .010), (0, .011)], cap + up * H * .075 + Y * s * wy * .41, Y * s, 28)
        head_z = .70
        for s in ((-1,) if not twin else (-1, 1)):
            p = b0 + up * H * .74 + Y * s * wy * .42
            tube(G, "Body", "BlackMatte", [p, p + Y * s * .040 + fx * .005, p + Y * s * .045 - fx * .05 + up * .03, p + Y * s * .01 - fx * .11 + up * .055], .0042, 7, 18)
            cyl(G, "Body", "BlackMatte", p, p + Y * s * .036, .0085, 12, .002)
    # intake
    ys = (0,) if not twin else (-.07, .07)
    for y in ys:
        q = b0 + up * H * head_z - fx * wx * .42 + Y * y
        tube(G, "Body", "Black", [q, q - X * .035 + Z * .004, q - X * .085 + Z * .006], [.021, .024, .027], 16, 10)
        lathe(G, "Body", "Chrome", [(.0265, 0), (.0265, .006), (.022, .006), (.022, 0)], q - X * .030 + Z * .003, -X, 24, closed_profile=True)
    port = [b0 + up * H * (head_z - .04) + fx * wx * .46 + Y * y for y in ys]
    # gear lever, brake pedal
    tube(G, "Body", "Chrome", [(cx - .11, yb * 1.70, cz - .035), (cx - .02, yb * 1.92, cz - .070), (cx + .075, yb * 1.95, cz - .062)], .0055, 8, 14)
    cyl(G, "Body", "Rubber", (cx + .078, yb * 1.80, cz - .061), (cx + .078, yb * 1.80 + .055, cz - .061), .009, 12, .002)
    return port, b0, up, H


# ------------------------------------------------------------------ exhaust

def exhaust(G, kind, ports, wb, cz, yb, zmul=0.0):
    mat = "ExhaustDark" if kind.endswith("_k") else "Chrome"
    k = kind.replace("_k", "")
    sides = [-1] if len(ports) == 1 or k == "2in1" else [-1, 1]
    for i, s in enumerate(sides):
        p = ports[0] if s < 0 else ports[-1]
        y = yb + .035
        lathe(G, "Body", "Alu", [(.030, 0), (.030, .010), (.022, .014), (.022, 0)], p - X * .004, unit((1, 0, -.15)), 24, closed_profile=True)
        fwd = p[0] + .085
        low = cz - .098
        if k in ("pea", "slash", "short", "mega"):
            hdr = [p, p + np.array([.050, s * .012, -.012]), (fwd + .012, s * (y * .80), p[2] - .10), (fwd - .010, s * y * .92, low + .10),
                   (fwd - .085, s * y, low + .012), (fwd - .22, s * y, low - .004)]
        elif k == "up":
            hdr = [p, p + np.array([.050, s * .012, -.010]), (fwd + .012, s * (y * .78), p[2] - .09), (fwd - .005, s * y * .95, low + .16),
                   (fwd - .10, s * (y + .004), low + .085), (fwd - .28, s * (y + .004), low + .085)]
        else:  # 2in1
            hdr = [p, p + np.array([.050, -.012, -.010]), (fwd + .012, -y * .78, p[2] - .09), (fwd - .005, -y * .95, low + .12), (fwd - .10, -y, low + .035), (fwd - .24, -y, low + .035)]
            q = ports[-1]
            tube(G, "Body", mat, catmull([q, q + np.array([.055, -.012, -.014]), (fwd + .030, q[1] * .3, q[2] - .11), (fwd + .012, -y * .35, low + .12), (fwd - .06, -y * .80, low + .03), (fwd - .16, -y * .98, low + .035)], 48), .0195, 16)
        e = np.array(hdr[-1], float)
        prof = {
            "pea": ([e, (.26, s * (y + .012), low + .004), (.08, s * (y + .020), low + .030), (-.10, s * (y + .026), low + .058), (-.30, s * (y + .030), low + .086)],
                    [.0205, .0212, .0270, .0370, .0440, .0465, .0468, .0455, .0410, .0340, .0275, .0245]),
            "slash": ([e, (.22, s * (y + .012), low + .010), (.02, s * (y + .018), low + .030), (-.17, s * (y + .022), low + .050)], [.0205, .026, .040, .041, .041, .041, .041]),
            "short": ([e, (.34, s * (y + .010), low + .010), (.20, s * (y + .016), low + .045), (.03, s * (y + .022), low + .095)], [.0215, .030, .050, .052, .052, .050, .044]),
            "mega": ([e, (.24, s * (y + .014), low + .020), (.02, s * (y + .024), low + .075), (-.28, s * (y + .034), low + .150)], [.0215, .023, .034, .040, .044, .046, .047, .045]),
            "up": ([e, (.36, s * (y + .010), low + .105), (.14, s * (y + .020), low + .190), (-.16, s * (y + .026), low + .300)], [.0215, .024, .044, .050, .050, .050, .048, .042]),
            "2in1": ([e, (.36, -(y + .008), low + .050), (.16, -(y + .018), low + .110), (-.08, -(y + .024), low + .185)], [.0235, .028, .048, .052, .052, .052, .050, .044]),
        }[k]
        hd = catmull(hdr, 60)
        tube(G, "Body", mat, hd, .0205, 18)
        P = catmull(np.array([np.asarray(q, float) for q in prof[0]]), 64)
        tube(G, "Body", mat if k not in ("up", "short", "2in1") else "ExhaustDark", P, prof[1], 24, caps=True)
        t = unit(P[-1] - P[-3])
        r = prof[1][-1]
        lathe(G, "Body", "Alu", [(r * .99, -.012), (r * .99, .003), (r * .72, .004), (r * .72, -.012)], P[-1], t, 28, closed_profile=True)
        lathe(G, "Body", "BlackMatte", [(r * .72, .0008), (0, .0008)], P[-1], t, 24)
        if k in ("up", "2in1", "short"):  # perforated heat shield
            j0, j1 = 24, 46
            sh = P[j0:j1]
            T, N, Bn = frames(sh)
            V = []
            m = 13
            rr = np.interp(np.arange(j0, j1), np.linspace(0, 63, len(prof[1])), prof[1]) + .006
            for a_i in range(len(sh)):
                nn = unit(np.cross(T[a_i], np.cross(Y * s, T[a_i])))
                bb = np.cross(T[a_i], nn)
                for a in np.linspace(-1.05, 1.05, m):
                    V.append(sh[a_i] + (nn * math.cos(a) + bb * math.sin(a)) * rr[a_i])
            G.add("Body", "Alu", V, grid_faces(len(sh), m), closed=False, ref=sh.mean(0) - Y * s * .2)
            for a_i in (3, len(sh) - 4):
                nn = unit(np.cross(T[a_i], np.cross(Y * s, T[a_i])))
                bolt(G, "Body", "Black", sh[a_i] + nn * rr[a_i], nn, .006, .004)
        # hanger
        h = P[int(len(P) * .62)]
        box(G, "Body", "Black", (.030, .005, .10), h + Z * .055 - Y * s * .030, X, Y, .0015, .008)


def shock(G, a, b, spring="Chrome", res=False):
    a, b = np.asarray(a, float), np.asarray(b, float)
    u = unit(b - a)
    L = np.linalg.norm(b - a)
    cyl(G, "Body", "Black", a + u * .02, a + u * L * .50, .017, 18, .003)
    cyl(G, "Body", "Chrome", a + u * L * .3, b - u * .02, .0075, 12)
    cyl(G, "Body", "Black", b - u * L * .22, b - u * .018, .023, 20, .004)
    lathe(G, "Body", "Alu", [(.028, 0), (.028, .010), (.018, .014), (.012, .014)], a + u * .045, u, 24)
    helix(G, "Body", spring, a + u * .058, b - u * L * .13, .0245, .0043, 10)
    for p in (a, b):
        cyl(G, "Body", "Black", p - Y * .013, p + Y * .013, .015, 16, .003)
        bolt(G, "Body", "Chrome", p + Y * .013 * (1 if p[1] > 0 else -1), Y * (1 if p[1] > 0 else -1), .009, .008)
    if res:
        cyl(G, "Body", "Gold", b - u * .03 - X * .045, b - u * .13 - X * .050, .016, 18, .004)


def indicator(G, grp, p, side, fwd=1, stalk=.05):
    p = np.asarray(p, float)
    q = p + Y * side * stalk
    tube(G, grp, "Black", [p, q], .0055, 8)
    ax = X * fwd
    lathe(G, grp, "Chrome", [(.006, -.026), (.017, -.018), (.022, -.004), (.0225, .006), (.019, .006)], q + Y * side * .012, ax, 24)
    lathe(G, grp, "Amber", [(.0205, .003), (.0195, .011), (.012, .017), (0, .019)], q + Y * side * .012, ax, 24)


def dial(G, p, axis, r, twin=False):
    p, axis = np.asarray(p, float), unit(axis)
    lathe(G, "Steer", "Black", [(r * .62, -.040), (r * .95, -.030), (r, -.006), (r, .002)], p, axis, 36)
    lathe(G, "Steer", "Chrome", [(r * 1.05, -.006), (r * 1.06, .004), (r * .98, .008), (r * .92, .005), (r * .92, -.006)], p, axis, 40, closed_profile=True)
    lathe(G, "Steer", "Dial", [(r * .93, .001), (0, .001)], p, axis, 36)
    ex, ey, ez = basis(axis)
    for i in range(11):
        a = math.radians(-40 + 26 * i)
        d = ex * math.cos(a) + ey * math.sin(a)
        box(G, "Steer", "BlackMatte", (r * .16, r * .035, .0008), p + d * r * .76 + ez * .0016, d, np.cross(ez, d), .0002, .0004)
    a = math.radians(38)
    d = ex * math.cos(a) + ey * math.sin(a)
    box(G, "Steer", "RedLens", (r * .72, r * .045, .0012), p + d * r * .28 + ez * .0024, d, np.cross(ez, d), .0003, .0005)
    lathe(G, "Steer", "Black", [(r * .09, .001), (r * .09, .004), (0, .0045)], p, axis, 16)
    lathe(G, "Steer", "Glass", [(r * .92, .0045), (r * .5, .0062), (0, .0068)], p, axis, 32, shell=True)


def headlamp(G, p, ax, r, shell="Paint", depth=.12, peak=False, bezel="Chrome", led=False):
    p, ax = np.asarray(p, float), unit(ax)
    if shell:
        lathe(G, "Steer", shell, [(r * .25, -depth), (r * .62, -depth * .88), (r * .90, -depth * .52), (r * 1.0, -depth * .15), (r * 1.0, 0)], p, ax, 48, open_end=True)
    lathe(G, "Steer", bezel, [(r * 1.02, -.008), (r * 1.055, .002), (r * 1.04, .012), (r * .97, .016), (r * .90, .010), (r * .90, -.004)], p, ax, 56, closed_profile=True)
    lathe(G, "Steer", "Reflector", [(r * .92, .004), (r * .80, -.012), (r * .55, -.030), (r * .25, -.042), (0, -.045)], p, ax, 48, shell=True)
    lathe(G, "Steer", "HeadlightGlow", [(r * .20, -.034), (r * .22, -.018), (r * .14, -.008), (0, -.005)], p, ax, 28)
    if led:
        lathe(G, "Steer", "HeadlightGlow", [(r * .86, .002), (r * .86, .0055), (r * .74, .0055), (r * .74, .002)], p, ax, 48, closed_profile=True)
        ex, ey, _ = basis(ax)
        box(G, "Steer", "Black", (r * 1.5, r * .10, .004), p + ax * .001, ex, ey, .001, .003)
    lathe(G, "Steer", "Glass", [(r * .91, .010), (r * .72, .017), (r * .40, .022), (0, .024)], p, ax, 48, shell=True)
    if peak:
        ex, ey, _ = basis(ax)
        a = math.degrees(math.atan2(np.dot(Z, ey), np.dot(Z, ex)))
        pr = [(r * 1.045, -.012), (r * 1.070, .010), (r * 1.078, .030), (r * 1.066, .031), (r * 1.052, .010), (r * 1.03, -.012)]
        lathe(G, "Steer", "Chrome", pr, p, ax, 28, True, a - 52, a + 52)
