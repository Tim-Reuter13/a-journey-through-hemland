#!/usr/bin/env python3
"""Malt die Haut der fünf Fischarten (Farbe, Relief, Rauheit) und schreibt ihre Umrisse nach src/fischform.js.
Aufruf im Ordner public/neuland: python3 werkzeug/fische.py    (braucht numpy, opencv, pillow)
Bild: links Maul, rechts Schwanzwurzel, unten Bauch, oben Rücken. relief: R,G = Neigung, B = Rauheit."""
import json, sys, numpy as np, cv2
from PIL import Image
W, H = 1024, 512
U, Vv = np.meshgrid((np.arange(W) + .5) / W, 1 - (np.arange(H) + .5) / H); U = U.astype(np.float32); Vv = Vv.astype(np.float32)
rng = np.random.default_rng(1412)
def rau(fx, fy, okt=4, k=.5, saat=None):
    r = np.random.default_rng(saat) if saat is not None else rng; s = np.zeros((H, W), np.float32); a = 1; g = 0
    for i in range(okt):
        n = r.random((max(3, int(fy * 2**i)) + 3, max(3, int(fx * 2**i)) + 3)).astype(np.float32); s += a * cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC); g += a; a *= k
    s /= g; return (s - s.mean()) / (s.std() * 5) + .5
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t[..., None]
F = lambda *c: np.array(c, np.float32) / 255 * np.ones((H, W, 3), np.float32)
def kurve(P, x): # glatt durch Stützpunkte
    from numpy import interp; xs = np.array([p[0] for p in P]); ys = np.array([p[1] for p in P]); m = np.gradient(ys, xs); i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2); h = xs[i + 1] - xs[i]; t = np.clip((x - xs[i]) / h, 0, 1); return ys[i] * (2*t**3 - 3*t**2 + 1) + h * m[i] * (t**3 - 2*t**2 + t) + ys[i + 1] * (-2*t**3 + 3*t**2) + h * m[i + 1] * (t**3 - t**2)
def schuppen(X, Y, s, R=.66, versatz=0): # Rand 0..1 und Kennzahl der obersten Schuppe; vordere liegen über hinteren
    px, py = X / s, Y / (s * .86) + versatz; r0 = np.ones_like(px); id0 = np.zeros_like(px); hoch = np.zeros_like(px)
    for di in (1.5, 1, .5, 0, -.5, -1):
        par = int(round(di * 2)) & 1
        for dj in (-1, 0, 1):
            cj = np.floor(py) + dj; sel = (np.mod(cj, 2) == par); ci = np.floor(px) + di; cx = ci + .25; cy = cj + .5; r = np.hypot(px - cx, (py - cy) * .95) / R; m = sel & (r < 1); r0 = np.where(m, r, r0); id0 = np.where(m, np.mod(np.sin(cx * 12.99 + cy * 78.2) * 43758.5, 1), id0); hoch = np.where(m, .5 + .5 * (px - cx) / R - .55 * r**5, hoch)
    return r0, id0, hoch
ARTEN = {}
def art(name, oben, unten, breit, auge, kiemen, maul, **k): ARTEN[name] = dict(oben=oben, unten=unten, breit=breit, auge=auge, kiemen=kiemen, maul=maul, **k)
art('dorsch', [(0,.004),(.03,.034),(.10,.066),(.20,.095),(.32,.108),(.45,.096),(.60,.070),(.75,.045),(.88,.028),(1,.026)], [(0,-.012),(.03,-.036),(.10,-.066),(.20,-.092),(.32,-.104),(.45,-.088),(.60,-.060),(.75,-.037),(.88,-.024),(1,-.024)], [(0,.006),(.03,.028),(.10,.055),(.20,.073),(.32,.074),(.45,.060),(.60,.042),(.75,.024),(.88,.013),(1,.008)], (.105,.70,.0165), .245, (.085,.34))
art('hering', [(0,.004),(.04,.026),(.12,.050),(.25,.074),(.38,.084),(.52,.078),(.68,.054),(.82,.031),(.93,.020),(1,.021)], [(0,-.004),(.04,-.030),(.12,-.058),(.25,-.092),(.38,-.108),(.52,-.098),(.68,-.064),(.82,-.033),(.93,-.020),(1,-.021)], [(0,.004),(.04,.018),(.12,.032),(.25,.042),(.38,.044),(.52,.038),(.68,.025),(.82,.014),(.93,.008),(1,.005)], (.088,.62,.0190), .205, (.060,.52))
art('makrele', [(0,.002),(.05,.026),(.14,.052),(.26,.070),(.40,.077),(.55,.068),(.70,.047),(.84,.025),(.94,.012),(1,.011)], [(0,-.006),(.05,-.030),(.14,-.055),(.26,-.076),(.40,-.083),(.55,-.073),(.70,-.049),(.84,-.025),(.94,-.012),(1,-.011)], [(0,.003),(.05,.020),(.14,.041),(.26,.056),(.40,.060),(.55,.050),(.70,.033),(.84,.016),(.94,.009),(1,.007)], (.105,.60,.0150), .235, (.095,.36))
art('lachs', [(0,.004),(.04,.030),(.12,.058),(.24,.083),(.38,.098),(.54,.086),(.70,.058),(.84,.037),(.93,.033),(1,.040)], [(0,-.010),(.04,-.032),(.12,-.060),(.24,-.090),(.38,-.106),(.54,-.092),(.70,-.060),(.84,-.037),(.93,-.032),(1,-.038)], [(0,.004),(.04,.021),(.12,.042),(.24,.056),(.38,.061),(.54,.050),(.70,.032),(.84,.017),(.93,.012),(1,.006)], (.098,.60,.0120), .215, (.100,.36))
art('scholle', [(0,.012),(.04,.052),(.12,.118),(.25,.186),(.40,.218),(.55,.200),(.72,.128),(.86,.055),(.94,.036),(1,.040)], [(0,-.018),(.04,-.056),(.12,-.128),(.25,-.198),(.40,-.226),(.55,-.206),(.72,-.130),(.86,-.055),(.94,-.036),(1,-.040)], [(0,.005),(.04,.014),(.12,.024),(.25,.031),(.40,.031),(.55,.025),(.72,.017),(.86,.010),(.94,.007),(1,.004)], (.085,.64,.0150), .235, (.045,.40), platt=1)
def male(name):
    a = ARTEN[name]; o, u = kurve(a['oben'], U), kurve(a['unten'], U); Y = u + (o - u) * Vv; X = U; h = np.zeros((H, W), np.float32); eu, ev, er = a['auge']; k0 = a['kiemen']; hell = rau(5, 3, 5); fein = rau(60, 30, 3); mitte = rau(16, 9, 4)
    kg = k0 + .030 * np.sin(np.pi * np.clip(Vv, 0, 1)) - .055 * (1 - Vv)**2 * 1.4; kv = kg - .052 + .012 * np.sin(Vv * 7); kopf = 1 - ss(X, kg - .010, kg + .004) # Kiemendeckel
    yS = lambda x, v: kurve(a['unten'], x) + (kurve(a['oben'], x) - kurve(a['unten'], x)) * v
    if name == 'dorsch':
        r, idn, hs = schuppen(X, Y, .0070); fl = rau(26, 13, 4, .55, 5); f2 = rau(58, 30, 3, .5, 6); c = mix(F(150, 134, 92), F(104, 92, 54), ss(Vv, .45, .95)); c = mix(c, F(72, 56, 30), ss(fl * .65 + f2 * .45, .535, .60) * ss(Vv, .24, .46) * .88); c = mix(c, F(176, 160, 112), ss(f2, .60, .72) * ss(Vv, .3, .5) * .45); c = mix(F(226, 220, 204), c, ss(Vv + (hell - .5) * .30, .20, .44)); li = .74 - .27 * ss(X, .30, .56); d = np.abs(Vv - li) * (o - u); lm = ss(-d, -.0050, -.0024) * (1 - kopf); c = mix(c, F(214, 206, 178), lm * .85); h += .35 * lm + (1 - kopf) * hs * .30; rh = .34 + .10 * fein; glanz = .05
    elif name == 'hering':
        r, idn, hs = schuppen(X, Y, .0165); ruecken = ss(Vv + (mitte - .5) * .07 + (idn - .5) * .05 * (1 - kopf), .62, .80); c = mix(F(206, 212, 214), F(232, 233, 228), ss(-Vv, -.36, -.05)); iri = .5 + .5 * np.sin(Vv * 21 + idn * 1.6 + hell * 5); c = mix(c, F(198, 190, 214), iri * .30); c = mix(c, F(186, 214, 206), (1 - iri) * .30 * ss(Vv, .3, .6)); c = mix(c, F(64, 104, 112), ruecken * .75); c = mix(c, F(22, 44, 58), ss(Vv + (mitte - .5) * .05, .78, .93)); c *= (1 + (idn - .5) * .22 * (1 - kopf))[..., None]; c *= (1 - .42 * ss(r, .80, .99) * (1 - kopf) * (.22 + .55 * ruecken))[..., None]; c = mix(c, F(214, 196, 140), kopf * ss(Vv, .2, .5) * ss(-Vv, -.8, -.5) * .35); h += (1 - kopf) * hs * .9; rh = .22 + .16 * ruecken + .10 * (idn - .5); glanz = .72
    elif name == 'makrele':
        r, idn, hs = schuppen(X, Y, .0045); ruecken = ss(Vv + (mitte - .5) * .05, .47, .57); c = mix(F(198, 206, 206), F(236, 236, 230), ss(-Vv, -.34, -.05)); c = mix(c, F(214, 190, 196), ss(rau(4, 6, 3), .5, .7) * .35 * ss(-Vv, -.52, -.2)); g = mix(F(44, 104, 98), F(30, 78, 104), ss(rau(6, 4, 3), .35, .65)); g = mix(g, F(86, 146, 118), ss(-np.abs(Vv - .60), -.07, -.01) * .5); w = X * 168 + 1.9 * np.sin(Vv * 15 + X * 11) + 1.1 * np.sin(Vv * 33 + X * 37) + 4.5 * (rau(12, 7, 3, .5, 9) - .5); st = ss(np.sin(w) + .9 * (rau(30, 14, 3, .5, 8) - .5), -.05, .40) * ss(Vv + .05 * np.sin(w * .5 + 1), .50, .56); g = mix(g, F(10, 20, 26), st * .92 * (1 - .75 * kopf)); g = mix(g, F(16, 40, 50), kopf * ss(Vv, .6, .85) * (.6 + .5 * (fein - .5))); c = mix(c, g, ruecken); fl = ss(rau(40, 20, 2, .5, 12), .70, .78) * ss(Vv, .36, .44) * (1 - ruecken); c = mix(c, F(70, 90, 96), fl * .5); h += (1 - kopf) * hs * .12; rh = .20 + .10 * fein; glanz = .60
    elif name == 'lachs':
        r, idn, hs = schuppen(X, Y, .0125); ruecken = ss(Vv + (mitte - .5) * .10, .56, .84); c = mix(F(196, 202, 204), F(236, 235, 230), ss(-Vv, -.36, -.06)); c = mix(c, F(214, 190, 186), ss(rau(3, 4, 3), .5, .75) * .30); c = mix(c, F(92, 108, 112), ruecken * .8); c = mix(c, F(44, 58, 62), ss(Vv + (mitte - .5) * .06, .80, .96)); c *= (1 + (idn - .5) * .16 * (1 - kopf))[..., None]; c *= (1 - .34 * ss(r, .82, .99) * (1 - kopf))[..., None]; rg = np.random.default_rng(77); m = np.zeros((H, W), np.float32)
        for _ in range(120):
            x = rg.uniform(.13, .97); v = np.clip(.60 + abs(rg.normal(0, .19)), .5, .97) if x > k0 + .04 else rg.uniform(.5, .85); y = yS(np.float32(x), v); s = rg.uniform(.0030, .0062); w0 = rg.uniform(0, 3.14); dx, dy = X - x, Y - y; d = np.minimum(np.hypot((dx * np.cos(w0) + dy * np.sin(w0)) / 1.5, (-dx * np.sin(w0) + dy * np.cos(w0)) / .55), np.hypot((dx * np.cos(w0 + 1.4) + dy * np.sin(w0 + 1.4)) / 1.3, (-dx * np.sin(w0 + 1.4) + dy * np.cos(w0 + 1.4)) / .55)); m = np.maximum(m, ss(-d - (fein - .5) * .004, -s, -s * .55))
        c = mix(c, F(20, 24, 26), m * .88); li = ss(-np.abs(Vv - .52) * (o - u), -.0030, -.0012) * (1 - kopf); c = mix(c, F(120, 128, 130), li * .5); h += (1 - kopf) * hs * .55 - li * .2; rh = .24 + .12 * ruecken; glanz = .62
    else:
        r, idn, hs = schuppen(X, Y, .0058); fl = rau(14, 9, 5, .58, 21); f2 = rau(80, 46, 3, .5, 22); c = mix(F(122, 102, 70), F(86, 70, 46), ss(fl, .40, .60)); c = mix(c, F(150, 132, 98), ss(f2, .58, .72) * .45); c = mix(c, F(56, 44, 28), ss(-f2, -.40, -.30) * .55); rg = np.random.default_rng(5); O = []
        for _ in range(900):
            x = rg.uniform(.16, .93); v = rg.uniform(.06, .94); y = float(yS(np.float32(x), v))
            if all((x - p)**2 + (y - q)**2 > .052**2 for p, q, _ in O): O.append((x, y, rg.uniform(.0062, .0115)))
        for x, y, s in O[:44]: d = np.hypot(X - x, Y - y) + (f2 - .5) * .006; c = mix(c, F(178, 158, 116), ss(-d, -s * 1.42, -s * 1.12) * .55); c = mix(c, F(208, 88, 30), ss(-d, -s, -s * .72) * .95)
        lz = .5 + .10 * np.exp(-((X - .27) / .05)**2); li = ss(-np.abs(Vv - lz) * (o - u), -.0034, -.0014) * (1 - kopf); c = mix(c, F(70, 58, 38), li * .5); h += (1 - kopf) * hs * .22 + li * .35; rand = ss(np.minimum(Vv, 1 - Vv), .0, .07); c *= (.72 + .28 * rand)[..., None]
        for i in range(6): d = np.hypot(X - (.125 + i * .020), (Vv - (.56 - i * .012)) * (o - u)); b = ss(-d, -.0062, -.001); h += b * .8; c = mix(c, F(150, 130, 96), b * .5)
        rh = .42 + .12 * f2; glanz = .0
    # Kopf: Kiemendeckel, Vordeckel, Maul, Nasenloch, Augenring, feine Poren
    d = X - kg; c *= (1 - .55 * np.exp(-(d / .0036)**2) * ss(np.minimum(Vv, 1 - Vv), .03, .16))[..., None]; h += .9 * ss(-d, -.004, .003) * ss(np.minimum(Vv, 1 - Vv), .0, .2) - .5 * np.exp(-((d - .003) / .004)**2); d2 = X - kv; c *= (1 - .20 * np.exp(-(d2 / .003)**2) * ss(Vv, .12, .3) * ss(-Vv, -.8, -.6))[..., None]; h -= .35 * np.exp(-(d2 / .0035)**2) * ss(Vv, .12, .3) * ss(-Vv, -.8, -.6); strahl = np.sin(np.arctan2((Vv - .45) * (o - u), X - (kg - .06)) * 34) * ss(X, kv, kv + .01) * kopf; h += .07 * strahl; c *= (1 + .03 * strahl)[..., None]
    mu, mv = a['maul']; vl = .5 + (mv - .5) * np.clip(X / mu, 0, 1)**.8; dm = (Vv - vl) * (o - u); an = ss(-X, -mu, -mu * .86); c *= (1 - .80 * np.exp(-(dm / .0021)**2) * an)[..., None]; c = mix(c, np.clip(c * 1.18 + .05, 0, 1), np.exp(-((dm + .006) / .0035)**2) * an * .6); h -= 1.0 * np.exp(-(dm / .0026)**2) * an; h += .35 * np.exp(-((dm - .006) / .004)**2) * an
    ye = yS(np.float32(eu), ev); de = np.hypot(X - eu, Y - ye); c *= (1 - .38 * np.exp(-((de - er * 1.12) / (er * .22))**2))[..., None]; h += .5 * np.exp(-((de - er * 1.25) / (er * .25))**2); 
    for q in (.0, .010): dn = np.hypot(X - (eu * .48 + q), Y - yS(np.float32(eu * .48), .74)); c *= (1 - .75 * ss(-dn, -.0030, -.0014))[..., None]; h -= ss(-dn, -.0034, -.0014)
    c *= (1 + (fein - .5) * .10 + (rau(170, 90, 2) - .5) * .08)[..., None]; h += (rau(170, 90, 2) - .5) * .10; c *= (1 - .25 * ss(X, .93, 1.0))[..., None]
    h = cv2.GaussianBlur(h, (0, 0), .7); lok = np.maximum(o - u, .03); nx = -np.gradient(h, axis=1) * 2.0; ny = np.gradient(h, axis=0) * (.2 / lok) * 1.4; nl = np.sqrt(nx**2 + ny**2 + 1); n = np.stack([nx / nl * .5 + .5, ny / nl * .5 + .5, np.clip(rh + kopf * .05, .08, .95) * np.ones_like(h)], -1)
    Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(f'daten/fisch/{name}.webp', quality=90, method=6); Image.fromarray((np.clip(n, 0, 1) * 255 + .5).astype(np.uint8)).save(f'daten/fisch/{name}_n.webp', quality=92, method=6); a['glanz'] = glanz
for n in ARTEN: male(n)
x = np.linspace(0, 1, 33); T = {n: dict(oben=[round(float(v), 4) for v in kurve(a['oben'], x)], unten=[round(float(v), 4) for v in kurve(a['unten'], x)], breit=[round(max(.002, float(v)), 4) for v in kurve(a['breit'], x)], auge=a['auge'], kiemen=a['kiemen'], glanz=a['glanz'], platt=a.get('platt', 0)) for n, a in ARTEN.items()}
open('src/fischform.js', 'w').write('// Umrisse der Fische, erzeugt von werkzeug/fische.py: 33 Stützstellen vom Maul zur Schwanzwurzel, in Körperlängen\nexport const FORM = ' + json.dumps(T, separators=(',', ':')) + ';\n')
