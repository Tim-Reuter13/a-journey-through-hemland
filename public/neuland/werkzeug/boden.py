#!/usr/bin/env python3
"""Legt sieben Bodenarten Stück für Stück aus: Nadeln, Sand, Tang, Laub, Heide, Geröll, Moos. Jedes Teil (Nadel, Blatt, Stein, Tangband)
wird mit seiner Höhe über die anderen gelegt; Relief, Schatten in den Ritzen und Rauheit folgen daraus. Alle Bilder sind kachelbar.
Aufruf in public/neuland: python3 werkzeug/boden.py    (numpy, opencv, pillow) -> daten/foto/<name>.webp und <name>_n.webp"""
import sys, numpy as np, cv2
from PIL import Image
N = 1024; TAU = 6.28318
class Bild:
    def __init__(s, saat): s.r = np.random.default_rng(saat); s.H = np.zeros((N, N), np.float32); s.C = np.zeros((N, N, 3), np.float32); s.R = np.full((N, N), .9, np.float32)
    def rau(s, f, okt=5, k=.55):
        a, g, o = 1, 0, np.zeros((N, N), np.float32)
        for i in range(okt):
            n = max(2, int(f * 2**i))
            if n > N // 2: break
            q = s.r.random((n, n)).astype(np.float32); q = np.pad(q, 3, mode='wrap'); t = cv2.resize(q, None, fx=N / n, fy=N / n, interpolation=cv2.INTER_CUBIC); e = int(3 * N / n); o += a * t[e:e + N, e:e + N][:N, :N]; g += a; a *= k
        o /= g; return (o - o.mean()) / (o.std() * 5) + .5
    def teil(s, x, y, w, l, b, z, col, form='nadel', dick=1., rau=.85, bieg=0., var=.12, einsink=None):
        rr = int(max(l, b) * .62 + abs(bieg) * l * .5 + 3); xi, yi = int(x), int(y); gx, gy = np.meshgrid(np.arange(-rr, rr + 1), np.arange(-rr, rr + 1)); c, q = np.cos(w), np.sin(w); fx, fy = x - xi, y - yi; u = ((gx - fx) * c + (gy - fy) * q) / (l * .5); v = (-(gx - fx) * q + (gy - fy) * c) / (b * .5); v = v - bieg * (u * u - .33) * l / b
        co = np.array(col, np.float32)
        if form == 'nadel': m = (np.abs(u) < 1) & (np.abs(v) < 1.0); h = np.sqrt(np.clip(1 - v * v, 0, 1)) * dick; f = 1 + .25 * (v < 0) - .2 * np.abs(u)
        elif form == 'blatt':
            br = np.sin(np.clip((u + 1) * .5, 0, 1)**.85 * np.pi)**.8; m = (np.abs(u) < 1) & (np.abs(v) < br); wo = v / np.maximum(br, .01); h = dick * (.5 + .7 * np.abs(wo)**1.5 * (1 if bieg >= 0 else -1) + .3 * np.cos(u * 3)); ad = np.abs(np.mod((u * 7 + np.abs(v) * 4), 1) - .5); f = 1.05 - .35 * np.exp(-(v / .06)**2) - .15 * (ad < .10) - .15 * np.abs(wo)**3; h = h - .5 * dick * np.exp(-(v / .08)**2)
        elif form == 'stein':
            k = s.r.uniform(0, TAU, 7); d = s.r.uniform(.72, 1.0, 7); e = np.zeros_like(u, dtype=np.float32) - 9
            for i in range(7): e = np.maximum(e, (u * np.cos(k[i]) + v * np.sin(k[i])) / d[i])
            e = np.maximum(e, np.hypot(u, v) * .98); m = e < 1; h = dick * np.minimum(1, (1 - np.clip(e, 0, 1)) * 2.6)**.6 + dick * .25 * (u * np.cos(k[0]) + v * np.sin(k[0])); f = .78 + .35 * np.clip((1 - e) * 3, 0, 1)
        elif form == 'kiesel': e = np.hypot(np.abs(u)**1.1, np.abs(v)**1.1); m = e < 1; h = dick * np.sqrt(np.clip(1 - e * e, 0, 1)); f = .75 + .35 * np.sqrt(np.clip(1 - e * e, 0, 1))
        elif form == 'muschel': e = np.hypot(u, v); m = (e < 1) & (u > -.82); ri = np.sin(np.arctan2(v, u + 1.15) * 46); h = dick * (np.sqrt(np.clip(1 - e * e, 0, 1)) + .10 * ri); f = .86 + .12 * ri + .10 * np.sin(e * 22)
        elif form == 'zapfen': br = np.sqrt(np.clip(1 - u * u, 0, 1)) * (1 - .25 * u); m = np.abs(v) < br; q1 = np.mod(u * 5 + np.abs(v) * 1.2, 1); q2 = np.mod(v * 3 + np.floor(u * 5 + np.abs(v) * 1.2) * .5, 1); h = dick * (np.sqrt(np.clip(1 - v * v / np.maximum(br * br, .01), 0, 1)) + .35 * q1); f = .5 + .75 * q1 * (np.abs(q2 - .5) < .42)
        elif form == 'blase': e = np.hypot(u, v); m = e < 1; h = dick * np.sqrt(np.clip(1 - e * e, 0, 1)); f = .7 + .5 * h / dick
        Z = z + h; iy = (yi + gy) % N; ix = (xi + gx) % N; o = m & (Z > s.H[iy, ix])
        if not o.any(): return
        iy, ix = iy[o], ix[o]; s.H[iy, ix] = Z[o]; s.C[iy, ix] = np.clip(co * f[o][:, None] * (1 + var * (s.r.random() - .5) * 2), 0, 1); s.R[iy, ix] = rau
    def band(s, x, y, w, l, b, z, col, dreh=.5, rau=.3, dick=1.5): # Tangband aus kurzen Stücken
        n = max(3, int(l / (b * .45))); q = s.r.uniform(-dreh, dreh); d = l / n; zz = z
        for i in range(n): t = i / n; bb = b * (.55 + .9 * np.sin(np.pi * min(1, .12 + t * .9))); s.teil(x, y, w, d * 2.0, bb, zz + .8 * np.sin(i * .7 + x), col, 'nadel', dick, rau, 0, .05); x += np.cos(w) * d; y += np.sin(w) * d; q += s.r.uniform(-.16, .16); q *= .93; w += q * .30
    def fertig(s, name, mm, tief=1.0, ao=1.0, saett=1.0): # mm: Millimeter je Bildpunkt
        H = s.H; P = np.pad(H, 32, mode='wrap'); a1 = cv2.GaussianBlur(P, (0, 0), 3)[32:-32, 32:-32]; a2 = cv2.GaussianBlur(P, (0, 0), 12)[32:-32, 32:-32]; oc = np.clip(1 - ao * (np.clip((a1 - H) * .10, 0, .55) + np.clip((a2 - H) * .055, 0, .45)), .12, 1); Hs = cv2.GaussianBlur(P, (0, 0), .6)[32:-32, 32:-32]
        gx = (np.roll(Hs, -1, 1) - np.roll(Hs, 1, 1)) * .5 * tief; gy = (np.roll(Hs, -1, 0) - np.roll(Hs, 1, 0)) * .5 * tief; l = np.sqrt(gx**2 + gy**2 + 1); n = np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, s.R], -1)
        C = np.clip(s.C, 0, 1) * oc[..., None]; g = C.mean(-1, keepdims=True); C = g + (C - g) * saett; C = np.where(C < .0031308, C * 12.92, 1.055 * np.clip(C, 1e-6, 1)**(1 / 2.4) - .055)
        Image.fromarray((np.clip(C, 0, 1) * 255).astype(np.uint8)).save(f'daten/foto/{name}.webp', quality=84, method=6); Image.fromarray((np.clip(n, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f'daten/foto/{name}_n.webp', quality=86, method=6)
def w(r, L): return L[r.integers(len(L))]
def grund(s, c0, c1, f, hoch=3): a = s.rau(f); b = s.rau(90, 3); s.H = (a - .5) * hoch + (b - .5) * 1.6; t = np.clip(a * .7 + b * .5 - .1, 0, 1)[..., None]; s.C = np.array(c0, np.float32) * (1 - t) + np.array(c1, np.float32) * t
def nadeln(s, n, L=(16, 30), z=(1, 7), farben=((.20, .105, .045), (.27, .155, .07), (.14, .07, .032), (.33, .21, .105), (.10, .052, .026))):
    r = s.r; f = s.rau(4)
    for i in range(n):
        x, y = r.uniform(0, N, 2); 
        if f[int(y), int(x)] < r.uniform(.15, .55): continue
        s.teil(x, y, r.uniform(0, TAU), r.uniform(*L), r.uniform(1.8, 2.8), z[0] + (z[1] - z[0]) * i / n, w(r, farben), 'nadel', 1.0, .7, r.uniform(-.1, .1))
def zweig(s, l, z): 
    r = s.r; x, y = r.uniform(0, N, 2); a = r.uniform(0, TAU); c = w(r, ((.13, .085, .055), (.20, .15, .11), (.09, .06, .042))); b = l * r.uniform(.022, .04) + 2; n = int(l / 14)
    for i in range(n):
        s.teil(x, y, a, 22, b * (1 - .6 * i / n), z, c, 'nadel', b * .55, .8, 0, .06); x += np.cos(a) * 14; y += np.sin(a) * 14; a += r.uniform(-.10, .10)
        if r.random() < .16: q = a + r.choice([-1, 1]) * r.uniform(.5, .9); m = r.uniform(18, 60); s.teil(x + np.cos(q) * m / 2, y + np.sin(q) * m / 2, q, m, b * .5, z, c, 'nadel', b * .3, .8, r.uniform(-.1, .1))
def machen(was):
    if was == 'nadeln':
        s = Bild(1); r = s.r; grund(s, (.030, .020, .012), (.075, .048, .028), 7, 5); nadeln(s, 15000); [zweig(s, r.uniform(80, 260), r.uniform(5, 9)) for _ in range(26)]
        for _ in range(11): s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), r.uniform(48, 66), r.uniform(26, 34), 6, (.17, .10, .055), 'zapfen', 13, .8)
        nadeln(s, 3500, z=(8, 11)); s.fertig('nadeln', 1, 1.0)
    elif was == 'laub':
        s = Bild(2); r = s.r; grund(s, (.028, .019, .012), (.070, .045, .026), 7, 5); nadeln(s, 5000); F = ((.55, .30, .045), (.62, .40, .07), (.36, .15, .03), (.24, .115, .04), (.48, .22, .03), (.17, .085, .035), (.40, .32, .09))
        for i in range(1150): s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), r.uniform(38, 70), r.uniform(26, 46), 5 + 9 * i / 1150, w(r, F), 'blatt', r.uniform(1.2, 3), .62, r.uniform(-.18, .18), .25)
        [zweig(s, r.uniform(80, 220), 15) for _ in range(8)]; nadeln(s, 1500, z=(15, 17)); s.fertig('laub', 1.2, .9)
    elif was == 'moosteppich':
        s = Bild(3); r = s.r; a = s.rau(5); grund(s, (.020, .026, .008), (.040, .055, .014), 6, 16); f = s.rau(6)
        for i in range(17000):
            x, y = r.uniform(0, N, 2); q = f[int(y), int(x)]; c = np.array((.075, .115, .018)) * (1 - q) + np.array((.20, .235, .040)) * q; s.teil(x, y, r.uniform(0, TAU), r.uniform(9, 20), r.uniform(2.2, 4.0), 16 * (a[int(y), int(x)] - .5) + 1 + 7 * i / 17000, c, 'nadel', 1.6, .85, r.uniform(-.2, .2), .25)
        nadeln(s, 700, z=(10, 14)); s.fertig('moosteppich', .8, .8, .8)
    elif was == 'sand':
        s = Bild(4); r = s.r; k = s.rau(200, 2, .7); g = s.rau(5); yy, xx = np.mgrid[0:N, 0:N] / N; ri = np.sin(TAU * (yy * 9 + .55 * np.sin(TAU * xx) + 1.3 * (g - .5))); s.H = 3.0 * ri + 2.4 * (k - .5) + 5 * (g - .5); t = np.clip(.5 + (k - .5) * 1.5 + .10 * ri, 0, 1)[..., None]; s.C = (np.array((.19, .16, .12)) * (1 - t) + np.array((.40, .35, .27)) * t).astype(np.float32); kn = s.rau(256, 1); s.C[kn > .86] = (.09, .085, .08); s.C[kn < .10] = (.62, .58, .50); s.R[:] = .88
        for i in range(900): c = w(r, ((.25, .24, .23), (.36, .31, .25), (.13, .125, .125), (.42, .40, .37), (.29, .19, .14))); l = 4 + 26 * r.random()**4; s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), l, l * r.uniform(.6, .9), 3 - l * .10, c, 'kiesel', l * .28, .5)
        for i in range(90): l = r.uniform(9, 34); s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), l, l * r.uniform(.7, .95), 2, w(r, ((.62, .57, .49), (.70, .66, .60), (.20, .22, .30), (.52, .38, .30))), 'muschel', l * .16, .35)
        for i in range(40): s.band(*r.uniform(0, N, 2), r.uniform(0, TAU), r.uniform(20, 70), r.uniform(3, 6), 5, (.045, .038, .014), .5, .4, 1)
        s.fertig('sand', 1, .8, .8)
    elif was == 'tang':
        s = Bild(5); r = s.r; grund(s, (.018, .015, .008), (.045, .036, .018), 6, 4); F = ((.060, .048, .012), (.085, .070, .016), (.032, .024, .010), (.105, .060, .018), (.050, .060, .014), (.075, .020, .016))
        for i in range(620): s.band(*r.uniform(0, N, 2), r.uniform(0, TAU), r.uniform(60, 330), r.uniform(9, 26), 2 + 20 * i / 620, w(r, F), .7, r.uniform(.22, .40), 2.2)
        for i in range(260): l = r.uniform(9, 17); s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), l * 1.3, l, 18, (.115, .095, .022), 'blase', l * .45, .2)
        for i in range(24): l = r.uniform(16, 34); s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), l, l * .85, 18, w(r, ((.62, .57, .49), (.10, .12, .18))), 'muschel', l * .2, .3)
        s.fertig('tang', 1.4, .8, .9)
    elif was == 'heide':
        s = Bild(6); r = s.r; grund(s, (.030, .024, .014), (.070, .055, .032), 6, 10); f = s.rau(4); g = s.rau(5)
        for i in range(12000):
            x, y = r.uniform(0, N, 2); q = f[int(y), int(x)]; c = (.105, .110, .045) if r.random() < .55 else (.15, .085, .045); s.teil(x, y, r.uniform(0, TAU), r.uniform(12, 26), r.uniform(2.5, 4.2), 2 + 10 * i / 12000 + 6 * q, c, 'nadel', 1.6, .85, r.uniform(-.2, .2), .3)
        for i in range(5200):
            x, y = r.uniform(0, N, 2)
            if g[int(y), int(x)] > .47: l = r.uniform(5, 9); s.teil(x, y, r.uniform(0, TAU), l, l * .8, 14 + 6 * f[int(y), int(x)], w(r, ((.34, .115, .27), (.44, .19, .36), (.25, .07, .17), (.30, .16, .12))), 'blase', 2.6, .8, 0, .3)
            elif g[int(y), int(x)] < .37: l = r.uniform(6, 13); s.teil(x, y, r.uniform(0, TAU), l, l * .7, 13 + 4 * f[int(y), int(x)], (.40, .43, .35), 'nadel', 2.4, .95, r.uniform(-.3, .3), .2)
        s.fertig('heide', 1, .8, .9)
    else:
        s = Bild(7); r = s.r; grund(s, (.030, .027, .024), (.085, .078, .068), 8, 4); fl = s.rau(9); k = s.rau(120, 3); L = np.sort(9 + 120 * r.random(2100)**4.5)
        for i, l in enumerate(L): h = r.uniform(.72, 1.22); c = np.array(w(r, ((.20, .20, .205), (.26, .25, .235), (.155, .16, .17), (.24, .205, .17), (.31, .30, .28)))) * h; s.teil(*r.uniform(0, N, 2), r.uniform(0, TAU), l, l * r.uniform(.6, .95), l * .10, c, 'stein', l * .26, .8)
        s.C *= (.75 + .5 * k)[..., None]; m = (np.clip((fl - .54) * 9, 0, 1) * np.clip((k - .35) * 4, 0, 1) * (s.H > 5))[..., None]; s.C = s.C * (1 - m * .7) + np.array((.30, .32, .23)) * m * .7; m = (np.clip((.40 - fl) * 9, 0, 1) * (s.H < 7))[..., None]; s.C = s.C * (1 - m * .8) + np.array((.055, .072, .018)) * m * .8; s.H += (k - .5) * 1.6; s.fertig('geroell', 1.6, .8)
for a in sys.argv[1:] or ['nadeln', 'laub', 'moosteppich', 'sand', 'tang', 'heide', 'geroell']: machen(a); print(a, flush=True)
