# Bewegungsdatenbank für Motion Matching aus CMU-Aufnahmen (mocap.cs.cmu.edu)
import sys, json, struct, numpy as np
sys.path.insert(0, '/home/claude/moc')
from bvh import load
from scipy.ndimage import gaussian_filter1d as gf, median_filter
from scipy.spatial.transform import Rotation as Ro
R = Ro.from_matrix
WURZEL = sys.argv[1] if len(sys.argv) > 1 else '/tmp/moc/una'; ZIEL = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/npc/daten/bewegung.bin'
gehen = '16_11 16_12 16_13 16_17 16_18 16_19 16_20 16_33 16_34 16_47 16_58 38_04 15_01 47_01 56_01 91_03 91_29 91_31 91_62 104_02 104_19 104_22 104_27 104_36 104_39 113_05 113_06 113_25 131_12 133_11 133_14 133_15 133_17 133_24 136_20 137_29 35_01 35_28'
dreh = '09_12 69_06 69_11 69_12 69_13 69_15 69_16 69_17 69_18 69_20 69_24 69_28 69_31 69_34 69_38 69_39 69_42 69_45 69_48 69_50 69_56 113_17 131_09'
renn = '16_08 16_35 16_36 16_37 16_39 16_41 16_42 16_43 16_44 16_45 16_48 16_49 16_51 16_53 16_55 16_57 35_17 35_19 35_22 09_01 09_03 104_06 104_08 104_09 104_10 104_53 104_54 104_56 104_57 127_03 127_04 127_05 127_09 127_11 127_16 127_17 127_18 127_19 127_20'
steh = '137_28 40_10 113_21'
boxen = '13_17 13_18 14_01 14_02 14_03 15_13 17_10 79_08 80_10'
tritt = '141_14 143_24 144_05 144_10 135_04 135_07 135_11 74_04 74_05 74_06'
stil = {1: '91_13 113_10', 2: '91_09', 3: '91_26', 4: '91_16 91_24 91_25 139_22'}
CL = [(c, 0, a) for a, l in (('g', gehen), ('d', dreh), ('r', renn), ('s', steh), ('k', boxen), ('f', tritt)) for c in l.split()] + [(c, k, 't') for k, l in stil.items() for c in l.split()]
FPS = 30; BEIN = .838; DY = .085
def roty(a): return Ro.from_euler('y', np.asarray(a)[:, None])
def yaw_of(M): return np.unwrap(np.arctan2(M[:, 0, 2], M[:, 2, 2]))
from ereig import tritte
FAUST = __import__('pickle').load(open('/home/claude/moc/faust.pkl', 'rb'))
def clip(name, art='g'):
    m = load(f'{WURZEL}/data/{int(name.split("_")[0]):03d}/{name}.bvh'); st = max(1, round(1 / FPS / m['dt'])); ix = m['ix']; P0 = m['P'] * BEIN / .86
    G0 = m['G'][0]; P = gf(P0[1:], 1.2, axis=0)[::st]; G = m['G'][1:][::st]; D = lambda b: G[:, ix[b]] @ G0[ix[b]].T
    p = lambda b: P[:, ix[b]]
    H, C = D('Hips'), D('Spine1'); dt = st * m['dt']; n = len(P); r = 1 / dt
    # Blickrichtung des Körpers: Becken und Schultern geglättet
    sh = p('LeftArm') - p('RightArm'); hp = p('LeftUpLeg') - p('RightUpLeg'); w = sh / np.linalg.norm(sh, axis=1)[:, None] + hp / np.linalg.norm(hp, axis=1)[:, None]
    yaw = np.unwrap(np.arctan2(-w[:, 2], w[:, 0])); yaw = gf(yaw, .17 * r, mode='nearest')
    ereig = []; kampf = art in 'kf'
    if kampf: # Blickrichtung = dorthin, wo die Schläge und Tritte hingehen
        E = [(a / 4, c / 4, an, h[0]) for f, h, a, c, an in FAUST if f == name] if art == 'k' else [(q['a'] / 4, q['c'] / 4, q['an'], q['s'][0]) for q in tritte(name)]
        if art == 'f': ereig = [[q['s'][0], round(q['a'] / 4, 1), round(q['c'] / 4, 1), round(q['e'] / 4, 1), q['h'], q['weit'], q['sp']] for q in tritte(name)]
        basis = gf(yaw, .45 * r, mode='nearest'); d = np.array([(e[2] - basis[min(n - 1, int(e[1]))] + np.pi) % (2 * np.pi) - np.pi for e in E]); t0 = np.array([e[1] for e in E]); med = np.median(d); gut = abs(d - med) < .7; gut |= not gut.any(); W0 = np.exp(-(((np.arange(n)[:, None] - t0[gut]) / (.7 * r)) ** 2) / 2) + 1e-6
        yaw = basis + (W0 * d[gut]).sum(1) / W0.sum(1); yaw = gf(yaw, .15 * r, mode='nearest')
    root = gf((p('LeftUpLeg') + p('RightUpLeg'))[:, [0, 2]] / 2, .16 * r, axis=0, mode='nearest'); Y = roty(yaw); Yi = Y.inv()
    # Füße
    F = []; boden = []
    for S in ('Left', 'Right'):
        a = p(S + 'Foot'); t = p(S + 'ToeBase'); v = t - a; l = np.linalg.norm(v, axis=1); fy = np.arctan2(v[:, 0], v[:, 2]); ok = np.hypot(v[:, 0], v[:, 2]) / l > .45; rel = (fy - yaw + np.pi) % (2 * np.pi) - np.pi; ok &= abs(rel) < 1.3; ok[0] |= not ok.any()
        rel = gf(np.interp(np.arange(n), np.flatnonzero(ok), rel[ok]), .6); fy = rel + yaw; pit = np.arctan2(-v[:, 1], v[:, 0] * np.sin(fy) + v[:, 2] * np.cos(fy)); pit = np.unwrap(pit); F.append([a, pit, fy])
    allp = np.concatenate([f[1] for f in F]); ay = np.concatenate([f[0][:, 1] for f in F]); spd = np.concatenate([np.linalg.norm(np.gradient(f[0], dt, axis=0), axis=1) for f in F]); ruh = (spd < .12) & (ay < np.percentile(ay, 5) + .05)
    if ruh.sum() < 8: ruh = ay < np.percentile(ay, 12)
    pit0, ay0 = np.median(allp[ruh]), np.median(ay[ruh]); out = {}
    fe = []; kon = []
    for i, (a, pit, fy) in enumerate(F):
        pi = np.clip(pit - pit0, -.6, 1.25); pz = np.where(pi > 0, .118, -.075); dz = -pz; c, s = np.cos(pi), np.sin(pi); vy = DY * c - dz * s; vz = pz + DY * s + dz * c
        # Bei stark gestrecktem Fuß ist die Fußrichtung unsicher
        k = np.cos(np.clip(pit, -1.4, 1.4)); g = np.stack([a[:, 0] - np.sin(fy) * vz, a[:, 2] - np.cos(fy) * vz], 1); hub = a[:, 1] - ay0 + DY - vy
        v = np.linalg.norm(np.gradient(gf(g, .6, axis=0), dt, axis=0), axis=1); ko = (v < .33 + .12 * np.linalg.norm(np.gradient(root, dt, axis=0), axis=1)) & (hub < .035); ko = median_filter(ko.astype(int), 5) > 0
        ko[0] = ko[0] or ko[1]; fe.append((g, hub, pi, fy)); kon.append(ko)
    # Höhenfehler der Aufnahme: stehende Füße auf 0
    hy = [np.where(kon[i], 0, np.maximum(0, fe[i][1])) for i in (0, 1)]; hy = [gf(h, .5) for h in hy]
    kor = np.zeros(n); wt = np.zeros(n) + 1e-3
    for i in (0, 1): kor += np.where(kon[i], fe[i][1], 0); wt += kon[i]
    kor = gf(kor / wt * (wt > .5), 2)
    loc = lambda q: Yi.apply(np.stack([q[:, 0] - root[:, 0], q[:, 1] if q.shape[1] > 2 else np.zeros(n), q[:, -1] - root[:, 1]], 1))
    hm = (p('LeftUpLeg') + p('RightUpLeg')) / 2; pc = hm + R(H).apply([0, .035, 0]); pc[:, 1] += DY - ay0 - kor
    pl = loc(pc); mz = np.mean([loc(fe[i][0])[:, 2] for i in (0, 1)], 0); vv = np.linalg.norm(np.gradient(root, dt, axis=0), axis=1); m0 = (vv < .12) & kon[0] & kon[1]; hv = np.median((pl[:, 2] - mz)[m0]) if m0.sum() > 15 else .095
    ver = .05 if kampf else np.clip(hv - .04, 0, .1); pl[:, 1] += .009; Qh = Yi * R(H); Qc = R(H).inv() * R(C); Qk = R(C).inv() * R(D('Head'))
    eh, ec, ek = [q.as_euler('YXZ')[:, [1, 0, 2]] for q in (Qh, Qc, Qk)]
    # Neutralhaltung angleichen: jeder Darsteller steht im Skelett etwas anders, Kalle aber immer gleich
    v0 = np.median(np.linalg.norm(np.gradient(root, dt, axis=0), axis=1)); ze = (.02 + .03 * v0, .05 + .02 * v0); roh = (np.median(eh[:, 0]), np.median(ec[:, 0]))
    if kampf: ze = (np.clip(roh[0], -.05, .15), np.clip(roh[1], .06, .3))
    eh[:, 0] += ze[0] - np.median(eh[:, 0]); ec[:, 0] += ze[1] - np.median(ec[:, 0]); ek[:, 0] -= np.median(ek[:, 0] + eh[:, 0] + ec[:, 0]) - .03
    for e in (eh, ec, ek): e[:, 2] -= np.clip(np.median(e[:, 2]), -.08, .08)
    if name[:4] == '127_': pl[:, 1] += .03
    cols = [pl, eh, ec, ek]
    for S, s in (('Left', 1), ('Right', -1)): # Arme als ZXY-Winkel relativ zur Brust, Ellbogen als Beugewinkel
        ci = R(C).inv(); d = ci.apply(p(S + 'ForeArm') - p(S + 'Arm')); f = ci.apply(p(S + 'Hand') - p(S + 'ForeArm')); d /= np.linalg.norm(d, axis=1)[:, None]; f /= np.linalg.norm(f, axis=1)[:, None]
        x = -np.arcsin(np.clip(d[:, 2], -1, 1)); z = np.unwrap(np.arctan2(d[:, 0], -d[:, 1])); f2 = Ro.from_euler('ZX', np.stack([z, x], 1)).inv().apply(f); e = np.arccos(np.clip(-f2[:, 1], -1, 1))
        b = np.stack([f2[:, 0] - .02 * s, f2[:, 2] + .12], 1); b = gf(b, .8, axis=0); y = np.arctan2(b[:, 0], b[:, 1]); cols += [np.stack([x, np.clip(y, -1.6, 1.6), z, np.maximum(.05, e - .12 * np.exp(-(e / 1.1) ** 2))], 1)]
    for i in (0, 1):
        g, hub, pi, fy = fe[i]; l = loc(g); l[:, 2] += ver; fyl = fy - yaw
        kn = Yi.apply(p(('Left', 'Right')[i] + 'Leg') - hm); an = Yi.apply(F[i][0] - hm); hi = Yi.apply(p(('Left', 'Right')[i] + 'UpLeg') - hm); u = an - hi; u /= np.linalg.norm(u, axis=1)[:, None]; q = kn - hi; q -= u * (q * u).sum(1)[:, None]; q[:, 2] += .02; kp = gf(np.arctan2(q[:, 0], q[:, 2]), 1)
        cols += [np.stack([l[:, 0], hy[i], l[:, 2], fyl, np.where(kon[i] & (abs(pi) < .05), 0, pi), kp], 1)]
    vr = np.gradient(root, dt, axis=0); vl = Yi.apply(np.stack([vr[:, 0], np.zeros(n), vr[:, 1]], 1)); yr = np.gradient(yaw, dt)
    cols += [np.stack([vl[:, 0], vl[:, 2], yr, kon[0] * 1., kon[1] * 1.], 1)]
    if art == 'k': # Schläge kennzeichnen, damit die Beinarbeit nicht mitten in einem Schlag einsteigt
        fl = np.zeros(n); 
        for a, c, an, _ in E: fl[max(0, int(a) - 1):int(c) + 7] = 1
        for S in ('Left', 'Right'): h = Yi.apply(p(S + 'Hand') - p('Spine1')); fl[np.linalg.norm(np.gradient(gf(h, 1, axis=0), dt, axis=0), axis=1) > 2.2] = 1
        cols[-1] = np.concatenate([cols[-1], fl[:, None]], 1)
    else: cols[-1] = np.concatenate([cols[-1], np.zeros((n, 1))], 1)
    print(name, art, 'neigung', np.round(roh, 2), 'vorn', round(float(np.median(cols[6][:, 2] - cols[7][:, 2])), 2)) if kampf else None
    return dict(ereig=ereig, name=name, D=np.concatenate(cols, 1), root=root, yaw=yaw, n=n, dt=dt, ay0=ay0, pit0=pit0)
if __name__ == '__main__':
    A = []
    for c, s, a in CL:
        try: q = clip(c, a)
        except Exception as e: print(c, 'FEHLER', repr(e)[:100]); continue
        q['stil'] = s; q['art'] = a; A.append(q)
    print(len(A), 'Clips', sum(q['n'] for q in A), 'Bilder', sum(q['n'] for q in A) / FPS, 's')
    import pickle; pickle.dump(A, open('/home/claude/moc/mm.pkl', 'wb'))
    # Packen: zweite Differenzen als Zickzack-Varints
    SK = 2000; out = bytearray(); kopf = []
    for q in A:
        D = q['D'].copy(); D = np.concatenate([D[:, :-3], (D[:, -3:-2] + 2 * D[:, -2:-1] + 4 * D[:, -1:]) / SK], 1); I = np.round(D * SK).astype(np.int64); d = I.copy(); d[1:] = np.diff(I, axis=0); d2 = d.copy(); d2[2:, :-1] = np.diff(d[1:, :-1], axis=0); z = np.where(d2 >= 0, 2 * d2, -2 * d2 - 1).T.ravel()
        for x in z.tolist():
            while x > 127: out.append(x & 127 | 128); x >>= 7
            out.append(x)
        kopf.append([q['name'], q['n'], q['stil'], q['art']] + ([q['ereig']] if q['ereig'] else []))
    H = json.dumps(dict(sk=SK, sp=I.shape[1], fps=FPS, clips=kopf), separators=(',', ':')).encode()
    import os; os.makedirs(os.path.dirname(ZIEL), exist_ok=True); open(ZIEL, 'wb').write(struct.pack('<I', len(H)) + H + bytes(out)); print('Spalten', I.shape[1], 'Größe', os.path.getsize(ZIEL))
