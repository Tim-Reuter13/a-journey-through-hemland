# Aufstehen vom Boden: ganze Aufnahmen im Bezug zur Lage am Anfang
import sys, json, struct, numpy as np
sys.path.insert(0, '/home/claude/moc')
from bvh import load
from scipy.ndimage import gaussian_filter1d as gf
from scipy.spatial.transform import Rotation as Ro
R = Ro.from_matrix; BEIN = .838
CL = dict([('139_16', (1.1, 4.2)), ('139_17', (1.2, 5.3)), ('139_18', (1.2, 5.2)), ('140_01', (1.3, 5.0)), ('140_02', (1.6, 5.6)), ('140_03', (1.2, 6.6)), ('140_04', (1.4, 7.1)), ('140_08', (1.1, 5.9)), ('140_09', (.7, 5.2)), ('113_08', (9.9, 14.2))])
out = bytearray(); kopf = []; SK = 1000
for c, (t0, t1) in CL.items():
    m = load(f'/tmp/moc/una/data/{c[:3]}/{c}.bvh'); ix = m['ix']; P = gf(m['P'][1:] * BEIN / .86, 1.2, axis=0)[::4]; G = m['G'][1:][::4]; G0 = m['G'][0]; a, b = int(t0 * 30), min(len(P), int(t1 * 30)); p = lambda n: P[:, ix[n]]; D = lambda n: R(G[:, ix[n]] @ G0[ix[n]].T)
    # Boden: Füße am Ende stehen auf Knöchelhöhe
    e = slice(b - 8, b); fl = min(np.median(p('LeftFoot')[e, 1]), np.median(p('RightFoot')[e, 1])) - .085; P = P.copy(); P[..., 1] -= fl
    H, C, K = D('Hips'), D('Spine1'), D('Head'); pc = (p('LeftUpLeg') + p('RightUpLeg')) / 2 + H.apply([0, .035, 0]); up = H[a].apply([0, 1, 0]); vor = H[a].apply([0, 0, 1]); rueck = vor[1] > -.1; d = -up if rueck else up; yaw = np.arctan2(d[0], d[2]); Yi = Ro.from_euler('y', -yaw); o = pc[a] * [1, 0, 1]; L = lambda q: Yi.apply(q - o); Hq = Yi * H
    w = p('LeftArm') - p('RightArm'); hp = p('LeftUpLeg') - p('RightUpLeg'); w = w[b - 6:b].mean(0) + hp[b - 6:b].mean(0); ende = np.arctan2(-w[2], w[0]) - yaw; ende = (ende + np.pi) % (2 * np.pi) - np.pi
    q = Hq.as_quat(); s = np.sign((q[1:] * q[:-1]).sum(1)); q[1:] *= np.cumprod(s)[:, None]
    ec = (H.inv() * C).as_euler('YXZ')[:, [1, 0, 2]]; ek = (C.inv() * K).as_euler('YXZ')[:, [1, 0, 2]]; ec = np.unwrap(ec, axis=0); ek = np.unwrap(ek, axis=0); cols = [L(pc), q, ec, ek]
    for S in ('Left', 'Right'):
        f = Yi * D(S + 'Foot'); fq = f.as_quat(); s = np.sign((fq[1:] * fq[:-1]).sum(1)); fq[1:] *= np.cumprod(s)[:, None]
        an, hi, kn = p(S + 'Foot'), p(S + 'UpLeg'), p(S + 'Leg'); u = an - hi; u /= np.linalg.norm(u, axis=1)[:, None]; k = kn - hi; k -= u * (k * u).sum(1)[:, None]; k = k + H.apply([0, 0, .015]); k /= np.linalg.norm(k, axis=1)[:, None]
        ha, sh, el = p(S + 'HandIndex1'), p(S + 'Arm'), p(S + 'ForeArm'); u = ha - sh; u /= np.linalg.norm(u, axis=1)[:, None]; g = el - sh; g -= u * (g * u).sum(1)[:, None]; g = g + H.apply([0, -.01, -.02]); g /= np.linalg.norm(g, axis=1)[:, None]
        cols += [L(an), fq, Yi.apply(k), L(ha), Yi.apply(g)]
    A = np.concatenate(cols, 1)[a:b]; I = np.round(A * SK).astype(np.int64); d2 = I.copy(); d2[1:] = np.diff(I, axis=0); t = d2.copy(); t[2:] = np.diff(d2[1:], axis=0); z = np.where(t >= 0, 2 * t, -2 * t - 1).T.ravel()
    for x in z.tolist():
        while x > 127: out.append(x & 127 | 128); x >>= 7
        out.append(x)
    seite = round(float(H[a].apply([1, 0, 0])[1]), 2); kopf.append([c, len(A), 'rücken' if rueck else 'bauch', seite, round(float(ende), 3)]); print(kopf[-1], 'becken', np.round(A[[0, -1], 1], 2), 'hand min', A[:, 26].min().round(2) if A.shape[1] > 26 else '', 'fuss', np.round(A[-1, [14, 29]], 2))
H = json.dumps(dict(sk=SK, sp=A.shape[1], fps=30, clips=kopf), separators=(',', ':')).encode(); open('/home/claude/npc/daten/aufstehen.bin', 'wb').write(struct.pack('<I', len(H)) + H + bytes(out)); print('Spalten', A.shape[1], 'Größe', len(out))
