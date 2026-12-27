"""AZEEL motorcycle builder (Blender 5.x, headless).

  blender --background --factory-startup --python blender/build_bikes.py -- \
      --root E:/AZEEL [--only classic-350,hunter-350] [--glb] [--render side,hero,rear] [--colours] [--size 1600x1000]

Original AZEEL studio geometry. It is proportioned from published wheelbases and tyre
sizes; it is not manufacturer CAD and carries no manufacturer badges.
"""
import bpy, sys, os, json, math, time, traceback
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import numpy as np
from geo import *
from parts import *

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None):
    if name not in argv:
        return default
    i = argv.index(name)
    return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith("--") else True


ROOT = opt("--root", os.path.dirname(HERE))
LOG = open(opt("--log", os.path.join(ROOT, "blender", "build.log")), "w", encoding="utf8")


def log(*a):
    print(*a, file=LOG, flush=True)


# ---------------------------------------------------------------- styling parameters
D = dict(rake=26, fork_off=.045, fork_top=.930, fork="trad", wheel="spoke", whitewall=False, tread="road", tank="tear", tank_z=.935, tank_w=.136, seat="split",
         ff="valance", rf="valance", engine="single", exhaust="pea", bars="trad", lamp="nacelle", lamp_r=.094, panel="oval", screen=None, rack=False, rails=False,
         gaiter=False, guards=False, rear_disc=("R",), front_discs=("R",), stripes=True, shock="Chrome", mono=False, dials=1, seat_col="Leather", rim="Chrome", plate=False, cowl=False)
STYLE = {
    "classic-350": {},
    "bullet-350": dict(seat="bench", panel="box", stripes="double"),
    "goan-classic-350": dict(seat="solo", ff="short", rf="bob", bars="ape", whitewall=True, exhaust="slash", fork_top=.915, tank_z=.915),
    "classic-650": dict(engine="twin", fork_top=.935, tank_w=.146, dials=1),
    "bullet-650": dict(engine="twin", seat="bench", panel="box", stripes="double", tank_w=.146),
    "hunter-350": dict(wheel="alloy", tank="road", ff="short", rf="tail", seat="step", exhaust="short", bars="wide", lamp="pod", panel="tri", fork_top=.905, tank_z=.905, gaiter=True, rake=25, shock="Black"),
    "meteor-350": dict(wheel="alloy", tank="cruise", ff="mid", rf="cruise", seat="cruise", exhaust="pea_k", bars="cruiser", lamp="pod", panel="tri", rake=27, fork_top=.900, tank_z=.900, stripes="single", shock="Black"),
    "super-meteor-650": dict(engine="twin", wheel="alloy2", tank="cruise", ff="mid", rf="cruise", seat="cruise", bars="cruiser", lamp="pod", panel="tri", rake=28, fork="usd", fork_top=.905, tank_z=.905, tank_w=.158, stripes="single", lamp_r=.098),
    "shotgun-650": dict(engine="twin", wheel="alloy2", tank="cruise", ff="short", rf="bob", seat="solo", exhaust="pea_k", bars="wide", lamp="nacelle", panel="tri", rake=26, fork="usd", tank_w=.152, fork_top=.925, stripes="single", shock="Black"),
    "interceptor-650": dict(engine="twin", tank="road", ff="mid", rf="tail", seat="flat", exhaust="mega", bars="braced", lamp="pod", panel="tri", gaiter=True, rake=24, fork_top=.930, tank_z=.930, dials=2, shock="Gold", tank_w=.138),
    "continental-gt-650": dict(engine="twin", tank="cafe", ff="mid", rf="tail", seat="cafe", exhaust="mega", bars="clip", lamp="pod", panel="tri", gaiter=True, rake=24, fork_top=.905, tank_z=.920, dials=2, shock="Gold", tank_w=.146),
    "bear-650": dict(engine="twin", tank="road", ff="mid", rf="tail", seat="scram", exhaust="2in1", bars="braced", lamp="pod", panel="board", fork="usd", tread="knob", rake=26, fork_top=.985, tank_z=.965, plate=True, rim="Black"),
    "scram-440": dict(tank="adv", ff="mid", rf="tail", seat="scram", exhaust="up", bars="braced", lamp="pod", panel="tri", gaiter=True, tread="knob", fork_top=.985, tank_z=.985, mono=True, wheel="spoke", rim="Black", lamp_r=.086),
    "himalayan-440": dict(tank="adv", ff="beak", rf="tail", seat="adv", exhaust="up", bars="braced", lamp="pod", panel="tri", gaiter=True, tread="knob", fork_top=1.055, tank_z=1.035, mono=True, screen="tall", rack=True, rails=True, rim="Black", lamp_r=.088),
    "himalayan-450": dict(engine="liquid", tank="adv", ff="beak", rf="tail", seat="adv", exhaust="up", bars="braced", lamp="pod", panel="tri", fork="usd", tread="knob", fork_top=1.075, tank_z=1.060, mono=True, screen="tall", rack=True, rails=True, guards=True, rim="Black", tank_w=.160, lamp_r=.086),
    "guerrilla-450": dict(engine="liquid", wheel="alloy", tank="road", ff="short", rf="tail", seat="step", exhaust="short", bars="wide", lamp="pod", panel="tri", gaiter=True, rake=22, fork_top=.930, tank_z=.945, mono=True, tank_w=.158, lamp_r=.086),
    "himalayan-750": dict(engine="twin", tank="adv", ff="mid", rf="tail", seat="adv", exhaust="2in1", bars="braced", lamp="pod", cowl=True, panel="tri", fork="usd", tread="knob", fork_top=1.050, tank_z=1.050, mono=True, screen="tall", rack=True, guards=True, front_discs=("R", "L"), rim="Black", tank_w=.170, lamp_r=.092),
}


def build(b):
    P = dict(D, **STYLE[b["slug"]])
    G = Geo()
    sp = b["specs"]
    wb = sp["wheelbase"] / 1000
    Rf, Rr = [t[2] * .0254 / 2 + t[0] / 1000 * t[1] / 100 for t in b["tyres"]]
    wf, wr = b["tyres"][0][0] / 1000, b["tyres"][1][0] / 1000
    sz = (sp["seat"] or 800) / 1000
    cl = (sp["clearance"] or 160) / 1000
    twin, liquid = P["engine"] == "twin", P["engine"] == "liquid"
    Fc, Rc = np.array([wb, 0, Rf]), np.array([0, 0, Rr])
    r = math.radians(P["rake"])
    u, f = np.array([-math.sin(r), 0, math.cos(r)]), np.array([math.cos(r), 0, math.sin(r)])
    Lt = (P["fork_top"] - Rf) / math.cos(r)
    off = P["fork_off"]
    fk = lambda l, y=0: Fc + u * l + Y * y
    st = lambda l, y=0: Fc + u * l - f * off + Y * y
    fy = max(.092, wf / 2 + .045)
    S = "Steer"

    # ------------------------------------------------ wheels
    wst = "spoke" if P["wheel"] == "spoke" else P["wheel"]
    wheel(G, "FrontWheel", Fc, b["tyres"][0], wst, True, P["whitewall"], P["tread"], P["front_discs"], .150 if len(P["front_discs"]) == 1 else .140, P["rim"] if wst == "spoke" else "Wheel")
    wheel(G, "RearWheel", Rc, b["tyres"][1], wst, False, P["whitewall"], P["tread"], P["rear_disc"], .128, P["rim"] if wst == "spoke" else "Wheel")
    spr = np.array([[(.088 + (.006 if i % 4 < 2 else 0)) * math.cos(2 * PI * i / 144), (.088 + (.006 if i % 4 < 2 else 0)) * math.sin(2 * PI * i / 144)] for i in range(144)])
    G_y = .084
    pillow(G, "RearWheel", "Disc", spr, Rc + Y * G_y, X, Z, Y, 0, .006, .0005, steps=1)
    lathe(G, "RearWheel", "Black", [(.03, -.01), (.066, -.006), (.066, .009), (.03, .012)], Rc + Y * G_y, Y, 32, closed_profile=True)

    # ------------------------------------------------ fork
    for s in (-1, 1):
        y = s * fy
        if P["fork"] == "usd":
            cyl(G, S, "Chrome", fk(.02, y), fk(.27, y), .0205, 20)
            cyl(G, S, "ForkOuter", fk(.235, y), fk(Lt, y), .0280, 24, .004)
            cyl(G, S, "Black", fk(-.035, y), fk(.060, y), .027, 20, .006)
        else:
            cyl(G, S, "Alu", fk(-.030, y), fk(.275, y), .0285, 24, .006)
            lathe(G, S, "Black", [(.0215, 0), (.031, .001), (.031, .012), (.0215, .016)], fk(.272, y), u, 24)
            cyl(G, S, "Chrome", fk(.25, y), fk(Lt, y), .0205, 20)
            if P["gaiter"]:
                pr = [(.0215, 0)]
                g0, g1 = .285, Lt - .205
                n = max(5, int((g1 - g0) / .013))
                for i in range(n):
                    h = (g1 - g0) * i / n
                    pr += [(.035, h + .003), (.0265, h + .010)]
                pr += [(.0215, g1 - g0)]
                lathe(G, S, "Rubber", pr, fk(g0, y), u, 20)
            elif P["lamp"] == "nacelle":
                lathe(G, S, "Panel" if not twin else "Chrome", [(.0215, 0), (.0325, .001), (.0325, .012), (.0305, .016), (.0315, Lt - .415), (.0215, Lt - .41)], fk(.31, y), u, 28)
        cyl(G, S, "Alu", fk(0, y * .72), fk(0, y * 1.28), .019, 20, .004)
        bolt(G, S, "Chrome", fk(0, y * 1.28), Y * s, .012, .009)
        cyl(G, S, "Chrome", fk(Lt - .003, y), fk(Lt + .008, y), .0165, 6, .002)
    for l, th in ((Lt - .195, .032), (Lt - .018, .026)):
        o = hull([(0, fy, .038), (0, -fy, .038), (-.045, 0, .036)], 48)
        pillow(G, S, "Black" if l < Lt - .1 or P["fork"] == "usd" else "Alu", o, fk(l), f, Y, u, -th / 2, th / 2, .005)
    cyl(G, S, "Chrome", st(Lt - .003), st(Lt + .016), .017, 6, .003)
    cyl(G, "Body", "Frame", st(Lt - .175), st(Lt - .035), .030, 24, .004)
    for sd in P["front_discs"]:
        s = -1 if sd == "R" else 1
        caliper(G, S, Fc + np.array([-.115, s * .072, .062]), s, 118)
        tube(G, S, "BlackMatte", [Fc + np.array([-.135, s * .088, .115]), fk(.24, s * (fy - .012)) - f * .035, fk(Lt - .22, s * .05) - f * .02, st(Lt - .05, s * .06) + f * .06], .0035, 6, 28)

    # ------------------------------------------------ front mudguard
    c = Fc
    if P["ff"] == "valance":
        fender(G, S, "Panel", c, Rf + .027, wf + .056, 20, 192, .030, .034, (16, 16), lift=(.006, .012), bead=None)
        for s in (-1, 1):
            for a, a2 in ((190, 150), (176, 128)):
                p = c + np.array([(Rf + .008) * math.cos(math.radians(a - 4)), s * (wf / 2 + .027), (Rf + .008) * math.sin(math.radians(a - 4))])
                tube(G, S, "Chrome", [c + np.array([-.012, s * (fy - .008), 0]), p], .0042, 8)
    elif P["ff"] == "beak":
        fender(G, S, "Panel", c + Z * .02 + X * .015, Rf + .150, wf + .055, 48, 112, .024, 0, (20, 10), lift=(-.02, 0))
        fender(G, S, "Black", c, Rf + .022, wf + .034, 62, 168, .022, .012, (12, 14))
        for s in (-1, 1):
            tube(G, S, "Black", [fk(.30, s * (fy - .01)), c + np.array([(Rf + .02) * math.cos(1.9), s * (wf / 2 + .012), (Rf + .02) * math.sin(1.9)])], .006, 8)
    else:
        a0, a1 = {"short": (58, 156), "mid": (46, 170)}[P["ff"]]
        fender(G, S, "Panel", c, Rf + .019, wf + .034, a0, a1, .024, .014, (7, 9))
        for s in (-1, 1):
            tube(G, S, "Black" if P["rim"] == "Black" or P["wheel"] != "spoke" else "Chrome", catmull([fk(.27, s * (fy - .012)), c + np.array([(Rf + .012) * math.cos(1.75), s * (wf / 2 + .015), (Rf + .010) * math.sin(1.75)])], 8), .0058, 8)
            tube(G, S, "Black" if P["rim"] == "Black" or P["wheel"] != "spoke" else "Chrome", [c + np.array([-.012, s * (fy - .01), .02]), c + np.array([(Rf + .010) * math.cos(math.radians(a1 - 6)), s * (wf / 2 + .015), (Rf + .010) * math.sin(math.radians(a1 - 6))])], .0042, 8)

    # ------------------------------------------------ lamp, dials, nacelle
    lr = P["lamp_r"]
    if P["lamp"] == "nacelle":
        lp = fk(Lt - .085) + X * .108 + Z * .004
        k = [(lp[0] - .295, .070, lp[2] + .110, lp[2] + .040), (lp[0] - .225, fy + .020, lp[2] + .118, lp[2] - .008), (lp[0] - .13, fy + .040, lp[2] + .112, lp[2] - .070), (lp[0] - .05, lr * 1.09, lp[2] + .100, lp[2] - .094), (lp[0], lr, lp[2] + lr, lp[2] - lr)]
        nac = Body(k, .045, .0005, 2.3, 2.2, .46)
        nac.build(G, S, "Panel", 40, 44, open_front=True)
        headlamp(G, lp, (1, 0, -.04), lr, None, peak=True, bezel="Chrome" if b["slug"] != "shotgun-650" else "Black")
        for s in (-1, 1):
            q = lp + np.array([-.052, s * lr * .88, lr * .50])
            headlamp(G, q + X * .02, (1, s * .10, 0), .0195, "Chrome", .035)
        dial(G, (lp[0] - .165, 0, lp[2] + .116), (-.30, 0, .95), .050)
        lathe(G, S, "Chrome", [(.012, -.004), (.012, .007), (.009, .010), (0, .010)], (lp[0] - .245, 0, lp[2] + .108), (-.3, 0, .95), 20)
        for s in (-1, 1):
            lathe(G, S, "Black", [(.022, -.012), (.022, .003), (.017, .006), (0, .006)], (lp[0] - .172, s * .083, lp[2] + .104), (-.30, s * .22, .93), 24)
        bz = .040
    elif P["lamp"] == "pod":
        lp = fk(Lt - .115) + X * .142
        headlamp(G, lp, (1, 0, -.05), lr, "Black" if b["slug"] not in ("interceptor-650", "continental-gt-650", "super-meteor-650") else "Chrome", .118, bezel="Black" if P["rim"] == "Black" or P["wheel"] == "alloy" else "Chrome", led=b["slug"] not in ("interceptor-650", "continental-gt-650"))
        for s in (-1, 1):
            tube(G, S, "Black", [fk(Lt - .06, s * fy), fk(Lt - .085, s * (lr + .014)) + X * .075, lp + np.array([-.030, s * lr * .98, 0])], .0075, 8, 12)
        if P["cowl"]:
            cw = Body([(lp[0] - .275, .160, lp[2] + .020, lp[2] - .100), (lp[0] - .16, .166, lp[2] + .100, lp[2] - .130), (lp[0] - .06, .134, lp[2] + .122, lp[2] - .122), (lp[0] + .012, .106, lp[2] + .106, lp[2] - .106)], .03, .0005, 2.3, 2.3, .5)
            cw.build(G, "Body", "Paint", 44, 48, open_front=True)
            for s in (1, -1):
                cw.line(G, "Body", "Stripe", [(.12, (0 if s > 0 else PI) - s * .10), (.5, (0 if s > 0 else PI) + s * .10), (.94, (0 if s > 0 else PI) + s * .30)], .0020, 40)
        n = P["dials"]
        dp = st(Lt + .035) + X * .052
        for i in range(n):
            dial(G, dp + Y * ((i - .5) * .112 if n == 2 else 0) + Z * .012, (-.55, 0, .83), .046 if n == 2 else .052)
        if n == 1:
            dial(G, dp - Y * .088 + Z * .004, (-.55, 0, .83), .028)
        box(G, S, "Black", (.05, .15, .006), dp - Z * .030, X, Y, .002, .012)
        bz = .030
    else:  # fairing
        lp = fk(Lt - .115) + X * .190
        fair = Body([(lp[0] - .30, .150, lp[2] + .040, lp[2] - .130), (lp[0] - .18, .168, lp[2] + .095, lp[2] - .135), (lp[0] - .06, .140, lp[2] + .095, lp[2] - .105), (lp[0] + .035, .090, lp[2] + .055, lp[2] - .070), (lp[0] + .075, .045, lp[2] + .015, lp[2] - .045)], .02, .04, 2.6, 2.6, .5)
        fair.build(G, "Body", "Paint", 44, 44)
        for s in (-1, 1):
            headlamp(G, lp + np.array([.036, s * .058, .010]), (1, s * .18, -.02), lr, "Black", .06, bezel="Black", led=True)
        beak = Body([(lp[0] - .10, .075, lp[2] - .080, lp[2] - .110), (lp[0] + .06, .070, lp[2] - .072, lp[2] - .100), (lp[0] + .20, .035, lp[2] - .095, lp[2] - .110)], .02, .05, 2.4, 2.4, .5)
        beak.build(G, "Body", "Panel", 26, 28)
        box(G, S, "Black", (.012, .150, .095), st(Lt + .075) + X * .075, unit((.9, 0, .4)), Y, .004, .012)
        box(G, S, "Dial", (.002, .132, .078), st(Lt + .075) + X * .066, unit((.9, 0, .4)), Y, .0005, .008)
        bz = .030

    # ------------------------------------------------ handlebar
    C = st(Lt) + u * bz
    shp = {
        "trad": [(0, 0, 0), (0, .055, .002), (-.012, .125, .060), (-.055, .220, .088), (-.125, .305, .088), (-.215, .395, .066)],
        "cruiser": [(0, 0, 0), (0, .070, .0), (-.008, .130, .085), (-.060, .235, .130), (-.140, .325, .128), (-.250, .410, .100)],
        "ape": [(0, 0, 0), (0, .105, 0), (.012, .150, .120), (-.004, .205, .235), (-.085, .300, .252), (-.205, .385, .222)],
        "wide": [(0, 0, 0), (0, .060, 0), (-.004, .130, .052), (-.030, .235, .070), (-.075, .330, .070), (-.140, .425, .056)],
        "braced": [(0, 0, 0), (0, .060, 0), (-.002, .125, .070), (-.028, .225, .096), (-.072, .325, .096), (-.140, .425, .082)],
        "clip": None}[P["bars"]]
    barm = "Black" if P["bars"] in ("wide", "braced") and P["rim"] == "Black" or P["wheel"] == "alloy" else "Chrome"
    for s in (-1, 1):
        if shp:
            bar = catmull([C + np.array([a, s * yy, z]) for a, yy, z in shp], 46)
        else:
            q = fk(Lt - .045, s * fy)
            bar = catmull([q + f * .012 + Y * s * .02, q + np.array([-.030, s * .11, -.006]), q + np.array([-.085, s * .29, -.030])], 40)
            cyl(G, S, "Black", fk(Lt - .064, s * fy), fk(Lt - .026, s * fy), .031, 22, .004)
        tube(G, S, barm, bar, .0112, 14)
        d = unit(bar[-1] - bar[-6])
        e = bar[-1] + d * .004
        gl = .128
        pr = [(.0125, 0), (.0185, .003)] + [(.0165 + (.0014 if i % 2 else 0), .006 + i * (gl - .012) / 22) for i in range(23)] + [(.0190, gl - .003), (.0125, gl)]
        lathe(G, S, "Rubber", pr, e - d * gl, d, 18)
        lathe(G, S, "Chrome" if barm == "Chrome" else "Black", [(.0125, 0), (.0175, .002), (.0175, .014), (.012, .019), (0, .019)], e, d, 20)
        w0 = e - d * (gl + .034)
        fw = unit(np.array([1, 0, .05]) - d * np.dot(np.array([1, 0, .05]), d))
        upv = np.cross(d, fw) * (1 if np.cross(d, fw)[2] > 0 else -1)
        box(G, S, "Black", (.040, .034, .032), w0, d, fw, .006, .008)
        box(G, S, "Black", (.016, .012, .010), w0 + upv * .018 - fw * .010, d, fw, .002, .003)
        lv = catmull([w0 + fw * .022, w0 + fw * .046 + d * .030, w0 + fw * .054 + d * .100, w0 + fw * .046 + d * .172, w0 + fw * .044 + d * .182], 26)
        tube(G, S, "Alu" if barm == "Chrome" else "Black", lv, [.0070, .0062, .0056, .0054, .0068], 9, squash=.62)
        if s < 0:
            pillow(G, S, "Black", rrect(.052, .030, .008), w0 + upv * .024 + fw * .020, d, fw, upv, -.010, .012, .004)
        tube(G, S, "BlackMatte", catmull([w0 + fw * .026 - d * .005, w0 + fw * .070 - d * .070, (st(Lt - .02) + Y * s * .055 + X * .085), st(Lt - .20) + Y * s * .040 + X * .015], 30), .0033, 6)
        # mirror
        mp = w0 - d * .020
        top = mp + np.array([.006, s * .058, .118]) if P["bars"] != "clip" else mp + np.array([.035, s * .080, .125])
        tube(G, S, barm, catmull([mp + upv * .012, mp + np.array([.010, s * .012, .055]), top], 18), .0044, 8)
        ax = unit((1, -s * .18, -.02))
        mr = .050 if P["screen"] is None else .046
        lathe(G, S, barm, [(.012, .030), (mr * .7, .020), (mr, .004), (mr * 1.03, -.002), (mr * .98, -.006)], top + X * -.004 + Z * mr * .75, ax, 36)
        lathe(G, S, "Mirror", [(mr * .98, -.0045), (0, -.0045)], top + X * -.004 + Z * mr * .75, ax, 36)
        if P["guards"]:
            # a slim wind deflector: a rod from bar end to clamp, carrying a tapered shield ahead of the levers
            gd = catmull([e + d * .016, e + fw * .052 + d * .004, w0 + d * .085 + fw * .090, w0 + fw * .078 - d * .012, w0 + fw * .024 - d * .034], 34)
            tube(G, S, "BlackMatte", gd, .0052, 8)
            hh = pchip(np.array([0, .16, .45, .72, .9]), np.array([.007, .026, .037, .030, .010]), np.linspace(0, .9, 28))
            rings = [np.array([gd[int(i * 1.0)] + fw * .004 + upv * (al * h + h * .22) - fw * (al * al) * .012 + fw * be * .0024 for al, be in ellipse(1, 1, 2.2, 22)]) for i, h in enumerate(hh)]
            loft(G, S, "Black", rings)
        iq = (fk(Lt - .13, s * (fy + .018)) + X * .02) if P["lamp"] != "fairing" else fk(Lt - .10, s * (fy + .060))
        indicator(G, S, iq, s, 1, .062)
    if P["bars"] == "braced":
        z = C + np.array([-.006, 0, .078])
        tube(G, S, barm, [z - Y * .138, z + Y * .138], .0068, 10)
        cyl(G, S, "BlackMatte", z - Y * .062, z + Y * .062, .017, 20, .006)
    for s in (-1, 1):
        if shp:
            box(G, S, "Black" if barm == "Black" else "Alu", (.030, .026, .052 + bz * .4), C + Y * s * .038 - u * (bz * .3), f, Y, .004, .006)

    # ------------------------------------------------ anchor points for the chassis
    cx, cz = .475 * wb, cl + .190
    if P["seat"] in ("cruise",):
        cx = .485 * wb
    px, pz = cx - .245, cz + .015
    tz = P["tank_z"]
    tf = st(Lt - .10)[0] - .040
    tb = tz - {"tear": .185, "road": .180, "cruise": .180, "cafe": .165, "adv": .215}[P["tank"]]
    ztop = tb - .004
    ports, eb, eu, eH = engine(G, cx, cz, P["engine"], b["colours"][0]["engine"], ztop)
    yb = .085 if not twin else .125
    exhaust(G, P["exhaust"], ports, wb, cz, yb)
    if liquid or b["slug"] == "himalayan-750":
        rc = np.array([cx + .275, 0, cz + .150])
        n = unit((1, 0, -.20))
        ez = np.cross(n, Y)
        pillow(G, "Body", "Black", rrect(.225, .250 if liquid else .10, .012), rc, Y, ez, n, -.018, .018, .005)
        for i in range(15 if liquid else 6):
            box(G, "Body", "EngineBlack", (.200, .0035, .006), rc + n * .019 + ez * ((i - (7 if liquid else 2.5)) * .0152), Y, ez, .0008, .001)

    # ------------------------------------------------ frame
    fr = "Frame"
    tr = {"tear": .600, "road": .575, "cruise": .600, "cafe": .520, "adv": .560}[P["tank"]] + (wb - 1.39) * .45
    tube(G, "Body", fr, [st(Lt - .07), (tf - .05, 0, tb + .045), (tr + .10, 0, tb + .025), (tr - .06, 0, sz - .105), (.22, 0, sz - .110)], .021, 14, 40)
    for s in (-1, 1):
        tube(G, "Body", fr, [st(Lt - .165, s * .010), (cx + .285, s * .042, cz + .215), (cx + .232, s * .058, cz + .020), (cx + .190, s * .068, cz - .108), (cx + .080, s * .078, cz - .142),
                             (cx - .120, s * .082, cz - .140), (px + .012, s * .088, cz - .092), (px, s * .088, pz)], .0140, 12, 72)
        tube(G, "Body", fr, [(px, s * .088, pz), (px - .012, s * .088, pz + .12), (px - .020, s * .078, sz - .110)], .0140, 12, 20)
        tube(G, "Body", fr, ([(tr + .02, s * .050, sz - .112), (px - .02, s * .080, sz - .100), (.18, s * .088, sz - .078)] + ([(-.02, s * .085, sz - .056), (-.13, s * .070, sz - .046)] if P["seat"] != "solo" else [(.150, s * .080, sz - .074)])), .0125, 12, 40)
        tube(G, "Body", fr, [(px - .012, s * .088, pz + .10), (.20, s * .090, sz - .085)], .0110, 10, 12)
        sw = catmull([(px, s * .074, pz), (px - .10, s * .090, pz - .004), (.12, s * .112, Rr + .006), (0, s * .114, Rr)], 30)
        rings = []
        T_, N_, B_ = frames(sw)
        for i, q in enumerate(sw):
            rings.append(np.array([q + Z * a * .024 + Y * bb * .0125 for a, bb in ellipse(1, 1, 3.6, 18)]))
        loft(G, "Body", "Swing", rings)
        box(G, "Body", "Alu", (.075, .042, .010), (-.004, s * .127, Rr), X, Z, .002, .008)
        cyl(G, "Body", "Chrome", (px, s * .080, pz), (px, s * .108, pz), .014, 6, .002)
        # pegs
        fx = cx + (.135 if P["seat"] == "cruise" else (-.165 if P["seat"] == "cafe" else -.075))
        fz = cz - (.070 if P["seat"] != "cafe" else .020)
        ys = yb * 1.62 + .010
        tube(G, "Body", "Black", [(fx + .01, s * .080, fz - .03), (fx, s * ys, fz)], .0085, 10)
        cyl(G, "Body", "Rubber", (fx, s * ys, fz), (fx, s * (ys + .092), fz + .004), .0145, 16, .004)
        if P["seat"] != "solo":
            tube(G, "Body", "Black", [(px - .055, s * .090, pz + .055), (px - .100, s * .150, pz + .030)], .0075, 10)
            cyl(G, "Body", "Rubber", (px - .100, s * .150, pz + .030), (px - .104, s * .228, pz + .032), .0120, 14, .004)
    cyl(G, "Body", "Frame", (px, -.088, pz), (px, .088, pz), .017, 16)
    cyl(G, "Body", "Frame", (.18, -.088, sz - .078), (.18, .088, sz - .078), .0095, 12)
    tube(G, "Body", "Chrome", [(cx - .13, -yb * 1.62 - .004, cz - .085), (cx + .02, -yb * 1.62 - .016, cz - .115), (cx + .115, -yb * 1.62 - .022, cz - .092)], .0062, 8, 14)
    box(G, "Body", "Rubber", (.040, .036, .010), (cx + .118, -yb * 1.62 - .022, cz - .086), X, Y, .002, .006)
    tube(G, "Body", "Black", [(cx - .15, .082, cz - .115), (cx - .20, .150, cz - .185), (cx - .245, .205, max(.012, cz - .33))], .0085, 10, 16)
    box(G, "Body", "Black", (.060, .040, .006), (cx - .247, .208, max(.010, cz - .332)), X, Y, .001, .01)
    if P["seat"] in ("split", "bench"):
        for s in (-1, 1):
            tube(G, "Body", "Black", [(px + .05, s * .075, cz - .13), (px - .09, s * .115, cz - .165), (px - .20, s * .130, cz - .150)], .011, 10, 14)

    # chain run and guard
    for zz, z2 in ((.052, .087), (-.050, -.087)):
        a, bb = np.array([px + .085, G_y + .003, pz + zz * .72]), np.array([0, G_y + .003, Rr + z2])
        n = 46
        for i in range(n):
            q0, q1 = a + (bb - a) * (i + .08) / n, a + (bb - a) * (i + .92) / n
            box(G, "Body", "Disc" if i % 2 else "Black", (np.linalg.norm(q1 - q0), .0085, .008), (q0 + q1) / 2, bb - a, np.cross(Y, unit(bb - a)), .0008, .003)
    gpts = catmull([(px + .02, G_y + .004, pz + .082), (.16, G_y + .004, Rr + .125), (-.02, G_y + .004, Rr + .118)], 20)
    loft(G, "Body", "Chrome" if P["shock"] == "Chrome" else "Black", [np.array([q + Z * a * .020 + Y * v * .013 for a, v in ellipse(1, 1, 4, 14)]) for q in gpts])

    # suspension
    if P["mono"]:
        shock(G, (px - .085, 0, pz + .035), (px + .035, 0, sz - .130), "RedSpring" if b["slug"] == "guerrilla-450" else "Alu")
    else:
        lean = .115 if P["rf"] != "cruise" else .150
        for s in (-1, 1):
            y = max(.128, wr / 2 + .058)
            shock(G, (.045, s * y, Rr + .040), (.045 + lean, s * (y - .012), sz - .098 + (.0 if P["seat"] != "solo" else .045)), P["shock"] if P["shock"] != "Gold" else "Black", P["shock"] == "Gold")
    caliper(G, "Body", Rc + np.array([.086, -.084, .064]), -1, 40, False)

    # airbox, battery, tool space: keeps the middle of the bike believable
    box(G, "Body", "BlackMatte", (.250, .165, .200), ((tr + .155) / 2 - .02, 0, sz - .215), X, Y, .012, .03)
    box(G, "Body", "BlackMatte", (.120, .120, .120), (tr - .030, 0, cz + .215), X, Y, .010, .03)

    # ------------------------------------------------ tank
    tw = P["tank_w"]
    L = tf - tr
    at = lambda q: tr + L * q
    if P["tank"] == "tear":
        tk = Body([(tr, .078, tz - .070, tb + .030), (at(.18), .104, tz - .032, tb + .012), (at(.42), tw * .96, tz - .006, tb), (at(.66), tw, tz, tb - .002), (at(.86), tw * .88, tz - .006, tb + .006), (tf, .078, tz - .022, tb + .030)], .055, .085, 2.35, 3.4, .44, (.16, at(.20), .075, tb + .05, .065))
    elif P["tank"] == "road":
        tk = Body([(tr, .072, tz - .080, tb + .034), (at(.20), .092, tz - .040, tb + .012), (at(.45), tw * .93, tz - .010, tb), (at(.70), tw, tz, tb), (at(.88), tw * .92, tz - .010, tb + .010), (tf, .085, tz - .034, tb + .036)], .050, .075, 2.7, 3.6, .46, (.24, at(.24), .095, tb + .055, .070))
    elif P["tank"] == "cruise":
        tk = Body([(tr - .03, .055, tz - .100, tb + .024), (at(.16), .092, tz - .056, tb + .006), (at(.42), tw * .95, tz - .016, tb - .004), (at(.68), tw, tz, tb - .006), (at(.88), tw * .84, tz - .004, tb + .008), (tf + .01, .070, tz - .024, tb + .040)], .075, .090, 2.2, 3.2, .42)
    elif P["tank"] == "cafe":
        tk = Body([(tr, .080, tz - .056, tb + .022), (at(.16), .092, tz - .030, tb + .010), (at(.36), .112, tz - .010, tb), (at(.58), tw, tz, tb), (at(.84), tw * .97, tz - .004, tb + .004), (tf + .015, .098, tz - .026, tb + .028)], .045, .070, 3.0, 4.0, .48, (.30, at(.24), .110, tb + .06, .065))
    else:
        tk = Body([(tr, .074, tz - .130, tb + .020), (at(.14), .095, tz - .085, tb), (at(.36), tw * .84, tz - .024, tb - .012), (at(.62), tw, tz, tb - .020), (at(.86), tw * .98, tz - .006, tb - .004), (tf + .035, .108, tz - .040, tb + .030)], .055, .075, 3.0, 3.6, .50, (.22, at(.18), .090, tb + .07, .080))
    tk.build(G, "Body", "Paint", 64, 60)
    # filler cap
    tc = .66 if P["tank"] != "adv" else .60
    cp, cn = tk.pt(tc, PI / 2), tk.normal(tc, PI / 2)
    lathe(G, "Body", "Chrome", [(.036, -.006), (.036, .003), (.032, .006), (.030, .013), (.026, .017), (.010, .0185), (0, .0185)], cp, cn, 40)
    lathe(G, "Body", "Black", [(.006, .017), (.006, .0195), (0, .0195)], cp, cn, 12)
    # knee pads, medallion, pinstripes
    for s in (1, -1):
        th = 0.0 if s > 0 else PI
        flip = 1 if s > 0 else -1
        if P["tank"] in ("tear", "road", "cafe") and P["seat"] != "solo":
            o = ellipse(.105, .40, 2.8, 44)
            o = np.stack([o[:, 0], (o[:, 1] + o[:, 0] * 1.1) * flip], axis=1)
            tk.patch(G, "Body", "Rubber", .27, th - flip * .10, o, .0034, 8)
        md = ellipse(.052 if P["tank"] != "adv" else .045, .20 if P["tank"] != "adv" else .15, 2, 44)
        mt = .60 if P["tank"] != "adv" else .66
        tk.patch(G, "Body", "Stripe", mt, th + flip * .24, md * 1.10, .0022, 6)
        tk.patch(G, "Body", "Black", mt, th + flip * .24, md * .98, .0030, 6)
        tk.patch(G, "Body", "Stripe", mt, th + flip * .24, md * .40, .0044, 5)
        if P["stripes"]:
            if P["tank"] in ("tear", "cruise"):
                loop = [(.10, .10), (.17, .56), (.38, .86), (.64, .92), (.86, .72), (.95, .20), (.86, -.42), (.60, -.60), (.34, -.56), (.17, -.36)]
            elif P["tank"] == "adv":
                loop = None
            else:
                loop = [(.44, .02), (.50, .62), (.70, .80), (.90, .58), (.955, .05), (.88, -.42), (.66, -.52), (.50, -.38)]
            if loop:
                tk.line(G, "Body", "Stripe", [(a, th + flip * bb) for a, bb in loop], .0015, 120, True)
                if P["stripes"] == "double":
                    tk.line(G, "Body", "Stripe", [(.52 + (a - .52) * .93, th + flip * (.15 + (bb - .15) * .90)) for a, bb in loop], .0007, 120, True)
            else:
                tk.line(G, "Body", "Stripe", [(.34, th + flip * .02), (.55, th + flip * .10), (.80, th + flip * .16), (.95, th + flip * .14)], .0024, 50)
    if P["rails"]:
        for s in (-1, 1):
            q = [tk.pt(a, (0 if s > 0 else PI) + s * h) + tk.normal(a, (0 if s > 0 else PI) + s * h) * .030 for a, h in ((.42, .62), (.62, .60), (.90, .50))]
            lo = [tk.pt(a, (0 if s > 0 else PI) - s * h) + tk.normal(a, (0 if s > 0 else PI) - s * h) * .030 for a, h in ((.90, .30), (.62, .36), (.44, .30))]
            loop = catmull(np.array(q + [(q[-1] + lo[0]) / 2 + X * .035] + lo + [(lo[-1] + q[0]) / 2 - X * .02]), 64, True)
            tube(G, "Body", "Black", np.vstack([loop, loop[:2]]), .0080, 10)

    # ------------------------------------------------ side panels
    pcx = (tr + .175) / 2 + .005
    ph = sz - .205
    for s in (-1, 1):
        y0 = .092
        if P["panel"] == "oval":
            o = hull([(-.080, .020, .076), (.085, .024, .072), (.056, -.036, .060), (-.034, -.036, .056)], 56)
        elif P["panel"] == "box":
            o = rot2(rrect(.250, .165, .040, 8), 4)
        elif P["panel"] == "board":
            o = ellipse(.150, .112, 2.5, 60)
        else:
            o = hull([(-.105, .058, .022), (.095, .062, .024), (.055, -.060, .026)], 56)
        d = .036 if P["panel"] != "board" else .052
        pillow(G, "Body", "Panel", o, (pcx, s * y0, ph), X, Z, Y * s, 0, d, .012, dome=.007)
        fp = np.array([pcx, s * (y0 + d), ph])
        if P["panel"] in ("oval", "box"):
            cyl(G, "Body", "Chrome", fp + Y * s * .004 + X * .045, fp + Y * s * .012 + X * .045, .011, 20, .003)
            q = offset2(o, .017)
            q3 = np.array([fp + X * a + Z * bb + Y * s * .0022 for a, bb in np.vstack([q, q[:2]])])
            tube(G, "Body", "Stripe", q3, .0013, 5)
        elif P["panel"] == "board":
            q = offset2(o, .012)
            tube(G, "Body", "Stripe", np.array([fp + X * a + Z * bb + Y * s * .0015 for a, bb in np.vstack([q, q[:2]])]), .0022, 6)
        else:
            box(G, "Body", "Stripe", (.070, .0055, .003), fp + Z * .026 + Y * s * .0075, X, Z, .001, .002)
    if P["engine"] == "liquid" or P["tank"] == "adv":
        for s in (-1, 1):  # tank shrouds
            o = rot2(hull([(-.10, .020, .030), (.085, .045, .042), (.070, -.045, .022)], 48), 6)
            pillow(G, "Body", "Panel" if b["slug"] != "scram-440" else "Black", o, (tf - .065, s * (tw * .86), tb + .030), X, unit((0, -s * .10, 1)), Y * s, 0, .024, .010, dome=.006)

    # ------------------------------------------------ seat
    st_, sc = P["seat"], P["seat_col"]
    base = sz - .074
    if st_ == "split":
        s1 = Body([(.205, .118, sz + .012, base + .012), (.30, .140, sz - .006, base), (.42, .142, sz - .004, base), (.53, .108, sz + .008, base + .010), (tr + .030, .062, sz + .020, base + .028)], .040, .040, 3.2, 4, .40, scoop=.006)
        s1.build(G, "Body", sc, 46, 44)
        s2 = Body([(-.125, .086, sz + .034, sz - .032), (-.02, .104, sz + .042, sz - .034), (.10, .110, sz + .038, sz - .036), (.198, .108, sz + .028, sz - .034)], .035, .030, 3.4, 4, .40)
        box(G, "Body", "Black", (.270, .150, .016), (.045, 0, sz - .044), X, Y, .004, .02)
        s2.build(G, "Body", sc, 36, 40)
        ss = [(s1, .40), (s2, .40)]
    elif st_ == "bench":
        s1 = Body([(-.150, .098, sz + .030, base + .040), (-.02, .122, sz + .036, base + .030), (.14, .128, sz + .026, base + .014), (.26, .130, sz + .004, base + .004), (.40, .134, sz - .004, base), (.52, .108, sz + .006, base + .010), (tr + .030, .066, sz + .018, base + .026)], .035, .040, 3.4, 4, .40)
        s1.build(G, "Body", sc, 70, 44)
        ss = [(s1, .40)]
    elif st_ == "solo":
        s1 = Body([(.215, .105, sz + .040, base + .040), (.28, .138, sz + .014, base + .016), (.38, .142, sz - .002, base + .010), (.50, .108, sz + .004, base + .018), (tr + .020, .056, sz + .018, base + .036)], .045, .045, 2.9, 4, .44, scoop=.012)
        s1.build(G, "Body", sc, 46, 44)
        for s in (-1, 1):
            helix(G, "Body", "Chrome", (.235, s * .075, base - .030), (.240, s * .075, base + .046), .015, .0035, 4)
        ss = [(s1, .40)]
    elif st_ == "cafe":
        s1 = Body([(.235, .112, sz + .034, base + .020), (.33, .122, sz + .002, base + .004), (.44, .104, sz + .002, base + .008), (tr + .020, .072, sz + .014, base + .026)], .020, .035, 3.2, 4, .42)
        s1.build(G, "Body", sc, 46, 44)
        hp = Body([(-.165, .058, sz + .050, sz + .000), (-.06, .098, sz + .080, sz - .030), (.08, .116, sz + .100, sz - .046), (.180, .116, sz + .094, sz - .050), (.245, .112, sz + .050, base + .015)], .055, .040, 2.5, 3.2, .42)
        hp.build(G, "Body", "Paint", 44, 44)
        for s in (1, -1):
            th = 0 if s > 0 else PI
            hp.line(G, "Body", "Stripe", [(.10, th + s * .35), (.45, th + s * .42), (.90, th + s * .42)], .0016, 40)
        ss = [(s1, .42)]
    elif st_ in ("flat", "scram"):
        s1 = Body([(-.140, .092, sz + .030, base + .038), (.02, .114, sz + .024, base + .022), (.18, .124, sz + .008, base + .008), (.36, .126, sz - .002, base), (.50, .100, sz + .002, base + .006), (tr + .030, .066, sz + .016, base + .024)], .030, .040, 3.8, 4, .40, ribs=(.034, .0045, .00, .48))
        s1.build(G, "Body", sc, 150, 44)
        ss = [(s1, .40)]
    elif st_ == "step":
        s1 = Body([(-.135, .078, sz + .085, sz + .018), (-.02, .100, sz + .074, sz + .000), (.12, .112, sz + .050, base + .030), (.215, .122, sz + .010, base + .008), (.34, .130, sz - .004, base), (.48, .102, sz + .002, base + .008), (tr + .030, .062, sz + .018, base + .026)], .040, .040, 3.3, 4, .40)
        s1.build(G, "Body", sc, 70, 44)
        ss = [(s1, .40)]
    elif st_ == "cruise":
        s1 = Body([(.150, .142, sz + .070, base + .030), (.23, .166, sz + .018, base + .006), (.36, .166, sz - .002, base), (.49, .118, sz + .006, base + .012), (tr + .010, .058, sz + .024, base + .032)], .045, .045, 2.9, 4, .42, scoop=.010)
        s1.build(G, "Body", sc, 46, 44)
        s2 = Body([(-.170, .092, sz + .090, sz + .020), (-.06, .116, sz + .100, sz + .012), (.06, .124, sz + .096, sz + .006), (.158, .120, sz + .078, sz + .004)], .045, .035, 3.0, 4, .40)
        s2.build(G, "Body", sc, 36, 40)
        ss = [(s1, .42), (s2, .40)]
    else:  # adv
        s1 = Body([(.170, .120, sz + .038, base + .018), (.27, .140, sz + .004, base + .002), (.40, .130, sz - .002, base), (.52, .092, sz + .012, base + .014), (tr + .045, .056, sz + .040, base + .040)], .035, .045, 3.2, 4, .42)
        s1.build(G, "Body", sc, 46, 44)
        s2 = Body([(-.150, .096, sz + .070, sz + .002), (-.03, .118, sz + .074, sz - .004), (.10, .122, sz + .066, sz - .010), (.176, .118, sz + .050, sz - .006)], .030, .030, 3.4, 4, .40)
        s2.build(G, "Body", sc, 36, 40)
        ss = [(s1, .42), (s2, .40)]
    for body, mid in ss:  # piping
        for s in (1, -1):
            th = 0 if s > 0 else PI
            body.line(G, "Body", "Piping", [(.05, th + s * .12), (.3, th + s * .12), (.6, th + s * .12), (.93, th + s * .12)], .0026, 70)

    # ------------------------------------------------ rear mudguard, lamp, plate
    rfk = P["rf"]
    if rfk == "valance":
        fender(G, "Body", "Panel", Rc, Rr + .046, wr + .056, 58, 204, .032, .036, (8, 15), lift=(.02, .022))
        for s in (-1, 1):
            for a in (190, 172):
                p = Rc + np.array([(Rr + .012) * math.cos(math.radians(a)), s * (wr / 2 + .027), (Rr + .020) * math.sin(math.radians(a))])
                tube(G, "Body", "Chrome", [(-.01, s * .122, Rr + .012), p], .0045, 8)
        a = 153
        rr = Rr + .052
    elif rfk == "cruise":
        fender(G, "Body", "Panel", Rc, Rr + .044, wr + .060, 50, 186, .034, .030, (8, 16), lift=(.02, .018))
        a, rr = 160, Rr + .050
    elif rfk == "bob":
        fender(G, "Body", "Panel", Rc, Rr + .020, wr + .034, 38, 172, .026, .014, (12, 14))
        for s in (-1, 1):
            tube(G, "Body", "Chrome" if P["shock"] == "Chrome" else "Black", [(-.004, s * .126, Rr + .012), Rc + np.array([(Rr + .010) * math.cos(math.radians(150)), s * (wr / 2 + .017), (Rr + .010) * math.sin(math.radians(150))])], .0058, 8)
        a, rr = 152, Rr + .024
    else:
        fender(G, "Body", "Black", Rc, Rr + .034, wr + .030, 42, 136, .024, .014, (8, 12))
        a = None
    if a is not None:
        A = math.radians(a)
        tl = Rc + np.array([rr * math.cos(A), 0, rr * math.sin(A)])
        ax = unit((math.cos(A) - .35, 0, math.sin(A) * .35))
        plate_top = tl + np.array([-.030, 0, -.030])
    else:
        tl = np.array([-.175, 0, sz + (.020 if st_ != "step" else .052)])
        ax = np.array([-1.0, 0, .0])
        if st_ not in ("cafe",):
            tail = Body([(-.175, .046, tl[2] + .020, tl[2] - .026), (-.10, .078, tl[2] + .012, tl[2] - .034), (.02, .096, sz - .012, sz - .062)], .012, .02, 2.8, 3, .5)
            tail.build(G, "Body", "Panel" if P["tank"] != "adv" else "Black", 26, 30)
        hg = catmull([(-.120, 0, tl[2] - .030), (-.185, 0, tl[2] - .110), (-.235, 0, tl[2] - .220)], 16)
        loft(G, "Body", "Black", [np.array([q + Y * a_ * .040 + X * bb * .007 for a_, bb in ellipse(1, 1, 4, 16)]) for q in hg])
        plate_top = np.array([-.212, 0, tl[2] - .115])
    lathe(G, "Body", "Chrome" if P["rim"] == "Chrome" and P["wheel"] == "spoke" else "Black", [(.018, -.030), (.036, -.022), (.043, -.004), (.044, .006), (.038, .007)], tl, ax, 36)
    lathe(G, "Body", "TailGlow", [(.040, .004), (.038, .018), (.028, .028), (0, .031)], tl, ax, 36)
    lathe(G, "Body", "RedLens", [(.0415, .003), (.0415, .010), (.039, .016), (.0385, .003)], tl, ax, 36, closed_profile=True)
    pn = unit((-1, 0, .22))
    pe = np.cross(pn, Y)
    pe = pe if pe[2] > 0 else -pe
    pc = plate_top - pe * .068 + pn * .012
    pillow(G, "Body", "Black", rrect(.212, .112, .008), pc, Y, pe, pn, -.004, .000, .0015, steps=2)
    pillow(G, "Body", "Plate", rrect(.204, .104, .006), pc, Y, pe, pn, .000, .0018, .0008, steps=2)
    for s in (-1, 1):
        q = tl + np.array([.030, s * .040, -.012]) if a is not None else np.array([-.135, s * .050, tl[2] - .030])
        indicator(G, "Body", q, s, -1, .058)
    # grab rail
    if st_ in ("split", "bench", "flat", "step", "scram") and rfk != "bob":
        z = sz + (.022 if st_ in ("bench", "flat", "scram") else .040)
        zz = z + (.028 if st_ == "step" else 0)
        q = [(.10, .118, sz - .050), (.02, .128, z - .030), (-.10, .122, zz - .008), (-.178, .070, zz + .008), (-.192, 0, zz + .012)]
        q = q + [(a_, -bb, c_) for a_, bb, c_ in q[-2::-1]]
        tube(G, "Body", "Chrome" if P["rim"] == "Chrome" and P["wheel"] == "spoke" else "Black", q, .0078, 12, 70)

    # ------------------------------------------------ touring furniture
    if P["rack"]:
        z = sz + .082
        for s in (-1, 1):
            tube(G, "Body", "Black", [(.12, s * .120, z - .055), (.04, s * .128, z - .012), (-.16, s * .118, z), (-.290, s * .085, z + .002), (-.305, 0, z + .002)], .0075, 10, 40)
            tube(G, "Body", "Black", [(.02, s * .10, sz - .055), (-.12, s * .120, z - .010)], .0070, 8, 10)
        for x in (-.170, -.205, -.240, -.272):
            box(G, "Body", "Black", (.013, .205, .006), (x, 0, z + .004), X, Y, .0015, .003)
        for s in (-1, 1):  # crash bars around the engine
            tube(G, "Body", "Black", [(cx + .275, s * .045, cz + .210), (cx + .285, s * .175, cz + .160), (cx + .245, s * .215, cz + .030), (cx + .170, s * .165, cz - .085), (cx + .120, s * .080, cz - .135)], .0115, 12, 44)
        pillow(G, "Body", "Alu", rrect(.34, .190, .03), (cx + .02, 0, cz - .160), X, Y, -Z, 0, .012, .004)
    if P["screen"]:
        base_p = lp + np.array([-.055, 0, lr + .030]) if P["screen"] == "tall" else lp + np.array([-.075, 0, .078])
        hgt, hw = (.265, .135) if P["screen"] == "tall" else (.270, .150)
        V = []
        nu, nv = 18, 17
        for i in range(nu):
            v = i / (nu - 1)
            for j in range(nv):
                w = -1 + 2 * j / (nv - 1)
                wid = hw * (.92 + .10 * v) * math.sqrt(max(0, 1 - max(0, (v - .70) / .30) ** 2.4 * .75))
                V.append(base_p + np.array([-.135 * v - .055 * w * w + .028 * v * v, wid * w, hgt * v]))
        V = np.array(V)
        F = grid_faces(nu, nv)
        V2 = V + np.array([-.003, 0, -.001])
        G.add("Steer" if P["screen"] == "tall" else "Body", "Screen", V, F, closed=False, ref=base_p - X * .5)
        if P["screen"] == "tall":
            for s in (-1, 1):
                tube(G, S, "Black", [fk(Lt - .02, s * fy), base_p + np.array([-.030, s * hw * .70, .040]), base_p + np.array([-.110, s * hw * .72, .160])], .0060, 8, 16)
    if P["plate"]:
        o = ellipse(.105, .088, 2.4, 48)
        # headlight surround board for the scrambler
        lathe(G, S, "Panel", [(lr * 1.10, -.004), (lr * 1.38, -.012), (lr * 1.38, -.016), (lr * 1.10, -.010)], lp, (1, 0, -.05), 48, closed_profile=True)
    for s in (-1, 1):
        lathe(G, "Body", "Black", [(.034, -.03), (.040, .0), (.040, .004), (.030, .010), (.0, .012)], (tf - .02, s * .058, tb - .035), unit((1, s * .35, 0)), 28) if s > 0 else None

    anchors = {
        "HeadlightAnchor": ("Steer", lp + X * .03), "TailAnchor": ("Body", tl), "EngineAnchor": ("Body", np.array([cx, -yb * 1.7, cz + .05])),
        "TankAnchor": ("Body", tk.pt(.6, PI * .80)), "SeatAnchor": ("Body", np.array([.35, -.06, sz])), "ExhaustAnchor": ("Body", np.array([.05, -yb - .06, cz - .03])),
        "WheelAnchor": ("Steer", Fc + np.array([0, -.10, .16])), "CockpitAnchor": ("Steer", st(Lt + .06)),
    }
    return G, dict(Steer=(st(Lt - .1), u), FrontWheel=(Fc, None), RearWheel=(Rc, None)), anchors, dict(length=wb + Rf + Rr)


# ---------------------------------------------------------------- materials
def srgb(h):
    h = h.lstrip("#")
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (1.0,)


MAT = {  # colour, metallic, roughness, extras
    "Paint": ("#7E1518", 0, .28, dict(coat=1)), "Panel": ("#7E1518", 0, .28, dict(coat=1)), "Stripe": ("#C6A15B", .75, .30, {}),
    "Chrome": ("#DCDAD4", 1, .07, {}), "Alu": ("#A9A7A1", 1, .34, {}), "Case": ("#A5A29A", 1, .30, {}), "Fin": ("#8F8C85", 1, .44, {}),
    "EngineBlack": ("#17171A", .55, .42, {}), "Black": ("#121214", .30, .36, {}), "BlackMatte": ("#0C0C0D", 0, .72, {}), "Frame": ("#111113", .20, .30, dict(coat=.5)),
    "Swing": ("#141416", .25, .38, {}), "Wheel": ("#17181A", .45, .38, {}), "Rubber": ("#121211", 0, .86, {}), "Whitewall": ("#DAD3C2", 0, .70, {}), "Disc": ("#9D9C98", 1, .28, {}),
    "Leather": ("#2A1B13", 0, .55, {}), "Piping": ("#B08B55", 0, .50, {}), "ExhaustDark": ("#1C1B1B", .75, .38, {}), "ForkOuter": ("#141416", .60, .28, {}),
    "Reflector": ("#E6E4DE", 1, .10, {}), "Mirror": ("#D6DADD", 1, .02, {}), "Dial": ("#E9E0C8", 0, .55, {}), "Plate": ("#E8E4D8", 0, .45, {}), "Gold": ("#C39A4E", 1, .22, {}),
    "RedSpring": ("#8E1B1B", .30, .35, {}), "Amber": ("#C96A12", 0, .18, dict(alpha=.92)), "RedLens": ("#6E0B0D", 0, .14, {}),
    "Glass": ("#F4F4F0", 0, .03, dict(alpha=.16)), "Screen": ("#C9CCC6", 0, .05, dict(alpha=.24)),
    "HeadlightGlow": ("#FFF2D6", 0, .25, dict(emit=("#FFE6B8", 2.2))), "TailGlow": ("#8C0D10", 0, .20, dict(emit=("#FF1E12", .9))),
}


def material(n):
    if n in bpy.data.materials:
        return bpy.data.materials[n]
    h, m, r, x = MAT[n]
    mt = bpy.data.materials.new(n)
    mt.use_nodes = True
    p = next(q for q in mt.node_tree.nodes if q.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = srgb(h)
    p.inputs["Metallic"].default_value = m
    p.inputs["Roughness"].default_value = r
    if "coat" in x:
        p.inputs["Coat Weight"].default_value = x["coat"]
        p.inputs["Coat Roughness"].default_value = .04
    if "alpha" in x:
        p.inputs["Alpha"].default_value = x["alpha"]
        try:
            mt.surface_render_method = "BLENDED"
        except Exception:
            pass
    if "emit" in x:
        p.inputs["Emission Color"].default_value = srgb(x["emit"][0])
        p.inputs["Emission Strength"].default_value = x["emit"][1]
    return mt


def paint(col):
    def put(n, h, r=None, metal=None, coat=None):
        p = next(q for q in material(n).node_tree.nodes if q.type == "BSDF_PRINCIPLED")
        p.inputs["Base Color"].default_value = srgb(h)
        if r is not None: p.inputs["Roughness"].default_value = r
        if metal is not None: p.inputs["Metallic"].default_value = metal
        if coat is not None: p.inputs["Coat Weight"].default_value = coat
    mt = col["matte"]
    put("Paint", col["tank"], .58 if mt else .28, 0, .0 if mt else 1)
    put("Panel", col["panel"], .58 if mt else .28, 0, .0 if mt else 1)
    put("Stripe", col["stripe"], .30, .55 if col["stripe"].upper() in ("#C6A15B", "#C9A35A", "#D2AC63", "#C79A3F", "#D9B25F", "#B9914A", "#C99F4C") else 0)
    blk = col["engine"] == "black"
    put("Case", "#1B1B1D" if blk else "#A5A29A", .40 if blk else .30, .6 if blk else 1)
    put("Fin", "#161618" if blk else "#8F8C85", .48 if blk else .44, .5 if blk else 1)


# ---------------------------------------------------------------- scene assembly
def assemble(slug, G, pivots, anchors):
    from mathutils import Matrix, Vector
    for o in list(bpy.data.objects):
        if o.type != "CAMERA":
            bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("Motorcycle", None)
    col.objects.link(root)
    nodes, inv = {"Body": root}, {"Body": np.eye(4)}
    for g in ("Steer", "FrontWheel", "RearWheel"):
        o, ax = pivots[g]
        e = bpy.data.objects.new(g, None)
        col.objects.link(e)
        M = np.eye(4)
        if ax is not None:
            z = unit(ax); y = np.array([0, 1.0, 0]); x = np.cross(y, z)
            M[:3, 0], M[:3, 1], M[:3, 2] = x, y, z
        M[:3, 3] = o
        nodes[g], inv[g] = e, np.linalg.inv(M)
        par = "Steer" if g == "FrontWheel" else "Body"
        e.parent = nodes[par]
        e.matrix_local = Matrix((inv[par] @ M).tolist())
    tris = 0
    for g in ("Body", "Steer", "FrontWheel", "RearWheel"):
        V, F, mi, mats, n = [], [], [], [], 0
        for (gg, mat), lst in sorted(G.parts.items(), key=lambda q: q[0]):
            if gg != g:
                continue
            k = len(mats)
            mats.append(mat)
            for v, f in lst:
                V.append(v)
                F += [tuple(i + n for i in q) for q in f]
                mi += [k] * len(f)
                n += len(v)
        V = np.vstack(V)
        V = (np.c_[V, np.ones(len(V))] @ inv[g].T)[:, :3]
        me = bpy.data.meshes.new(g + "Mesh")
        me.from_pydata(V.tolist(), [], F)
        for m in mats:
            me.materials.append(material(m))
        me.polygons.foreach_set("material_index", mi)
        me.polygons.foreach_set("use_smooth", [True] * len(F))
        me.update()
        me.set_sharp_from_angle(angle=math.radians(38))
        me.validate()
        ob = bpy.data.objects.new(g + "Mesh", me)
        col.objects.link(ob)
        ob.parent = nodes[g]
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
    for name, (g, p) in anchors.items():
        e = bpy.data.objects.new(name, None)
        col.objects.link(e)
        e.parent = nodes[g]
        e.matrix_local = Matrix.Translation(Vector((inv[g] @ np.r_[p, 1])[:3]))
    bpy.context.view_layer.update()
    return tris


def studio():
    sc = bpy.context.scene
    w, h = 1024, 512
    v, uu = np.mgrid[0:h, 0:w]
    el = (v / h - .5) * 180
    az = (uu / w - .5) * 360
    img = np.zeros((h, w, 3))
    img += np.array([.030, .027, .024]) + np.clip((el + 20) / 110, 0, 1)[..., None] * np.array([.05, .047, .042])
    img += np.exp(-((el + 4) / 16) ** 2)[..., None] * np.array([.055, .048, .040])

    def soft(a, b, wa, wb, col, e=5):
        d = (az - a + 180) % 360 - 180
        m = 1 / (1 + np.exp((np.abs(d) - wa) / (e * .35))) / (1 + np.exp((np.abs(el - b) - wb) / (e * .35)))
        return m[..., None] * np.array(col)
    img += soft(0, 78, 180, 11, (7.5, 7.0, 6.2), 6)      # overhead bank
    img += soft(90, 34, 66, 12, (4.2, 3.9, 3.4), 5)      # long softbox, exhaust side
    img += soft(90, 4, 60, 15, (.62, .56, .48), 12)      # low fill so side-facing metal reads
    img += soft(-90, 34, 50, 11, (3.0, 2.8, 2.5), 5)
    img += soft(-90, 4, 55, 14, (.55, .50, .43), 12)
    img += soft(12, 22, 14, 26, (4.8, 4.4, 3.8), 4)      # front strip
    img += soft(176, 24, 14, 26, (5.5, 4.6, 3.5), 4)     # warm rear rim
    img += soft(135, 8, 6, 28, (2.6, 2.3, 1.9), 3)
    im = bpy.data.images.new("Studio", w, h, float_buffer=True)
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = img
    im.pixels.foreach_set(px.ravel())
    wd = bpy.data.worlds.new("Studio")
    sc.world = wd
    wd.use_nodes = True
    nt = wd.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    t = nt.nodes.new("ShaderNodeTexEnvironment")
    t.image = im
    nt.links.new(t.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .85
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.film_transparent = True
    ee = sc.eevee
    for k, val in dict(taa_render_samples=16 if opt('--draft') else 48, use_raytracing=not opt('--draft'), use_shadows=True).items():
        if hasattr(ee, k):
            setattr(ee, k, val)
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    sc.view_settings.exposure = .15
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.quality = 88
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return cam


def aim(cam, view, wb, tall):
    from mathutils import Vector
    c = Vector((wb * .5 - .01, 0, .545 if not tall else .60))
    k = (1.0 if not tall else 1.07) * (wb / 1.39) ** .8
    pos, lens = {
        "side": ((0, -7.2, .10), 98), "hero": ((4.05, -4.35, .75), 80), "rear": ((-4.3, -4.1, 1.05), 80), "left": ((0, 7.2, .1), 98),
        "front": ((6.2, -1.5, .35), 90), "tank": ((1.15, -1.7, 1.15), 60), "engine": ((.35, -2.0, .05), 85), "cockpit": ((-1.35, -.55, 1.35), 55),
    }[view]
    tgt = Vector(c)
    if view == "tank": tgt = Vector((wb * .62, 0, .86))
    if view == "engine": tgt = Vector((wb * .47, 0, .42)); 
    if view == "cockpit": tgt = Vector((wb * .72, 0, .90))
    cam.location = (tgt if view in ("engine",) else c) + Vector(pos) * k
    cam.data.lens = lens
    cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler()


def main():
    data = json.load(open(os.path.join(ROOT, "data", "motorcycles.json"), encoding="utf8"))["motorcycles"]
    only = opt("--only")
    if isinstance(only, str):
        data = [b for b in data if b["slug"] in only.split(",")]
    out_glb = os.path.join(ROOT, opt("--glb-dir", "blender/out"))  # relative paths are taken from the project, not from Blender's folder
    out_img = os.path.join(ROOT, opt("--img-dir", "public/images/bikes"))
    os.makedirs(out_glb, exist_ok=True)
    os.makedirs(out_img, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="io_scene_gltf2")
    views = opt("--render")
    cam = studio() if isinstance(views, str) else None
    W, H = map(int, opt("--size", "1600x1000").split("x"))
    for b in data:
        t = time.time()
        bpy.data.orphans_purge(do_recursive=True)
        G, piv, anc, info = build(b)
        tris = assemble(b["slug"], G, piv, anc)
        paint(b["colours"][0])
        log(b["slug"], "built", tris, "tris", round(time.time() - t, 1), "s")
        if opt("--glb"):
            sel = [o for o in bpy.data.objects if o.type != "CAMERA"]
            for o in bpy.data.objects:
                o.select_set(o in sel)
            bpy.ops.export_scene.gltf(filepath=os.path.join(out_glb, b["slug"] + ".glb"), export_format="GLB", use_selection=True, export_yup=True,
                                      export_apply=False, export_cameras=False, export_lights=False, export_animations=False, export_texcoords=False, export_extras=False)
            log("  glb", round(time.time() - t, 1), "s")
        if cam:
            sc = bpy.context.scene
            sc.render.resolution_x, sc.render.resolution_y = W, H
            tall = STYLE[b["slug"]].get("fork_top", .93) > 1.0
            for v in views.split(","):
                aim(cam, v, b["specs"]["wheelbase"] / 1000, tall)
                for i, c in enumerate(b["colours"] if opt("--colours") else b["colours"][:1]):
                    nm = b["slug"] + "-" + (c["id"] + "-" if opt("--colours") else "") + v + ".webp"
                    if opt("--resume") and os.path.exists(os.path.join(out_img, nm)):
                        continue
                    paint(c)
                    sc.render.filepath = os.path.join(out_img, nm)
                    bpy.ops.render.render(write_still=True)
                log("  render", v, round(time.time() - t, 1), "s")
    log("DONE")


try:
    main()
except Exception:
    log(traceback.format_exc())
    log("FAILED")
LOG.close()
