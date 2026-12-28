// Schatten in zwei Lagen, beide unabhängig von der Blickrichtung. Nah: scharf, rund um den Spieler. Fern: grob, das halbe Dorf und der
// Waldrand, damit nichts am Rand der nahen Karte auf- oder zuklappt; dazwischen blendet der Schirm weich über (sonnenSchatten in haupt.js).
// Was fest steht, wird nur neu gezeichnet, wenn man ein Stück gegangen ist oder die Sonne gewandert ist; in jedem Schattenbild kommen dann
// nur Menschen, Tiere und Bewegtes dazu. Ebenen: 1 feste Dinge, 2 Werfer nur für fern, 3 Werfer nur für nah (die Hauptkamera sieht nur 0).
import * as THREE from 'three';
const kam = (...L) => { const c = new THREE.Camera(); c.layers.disableAll(); for (const l of L) c.layers.enable(l); return c; };
export class Schatten {
  constructor(r, licht, fern) {
    this.r = r; this.l = licht; this.f = fern; this.L = []; this.w = []; this.an = false; this.aus = false; this.t = 1e9; this.neu = true; this.fernNeu = false; this.C = null; this.ort = new THREE.Vector3(1e9, 0, 0); this.fo = new THREE.Vector3(1e9, 0, 0); this.fs = new THREE.Vector3(); this.kNah = kam(1, 3); this.kFern = kam(1, 2); this.kAlle = kam(0, 1, 3); const S = r.shadowMap, alt = S.render.bind(S), leer = r.clear.bind(r);
    S.render = (lichter, szene, k) => {
      if (S.autoUpdate === false && S.needsUpdate === false || !lichter.length) return; const L = this.L, nah = lichter.filter(x => x !== this.f);
      if (this.fernNeu && L.length) { this.fernNeu = false; alt([this.f], szene, this.kFern); }
      if (!nah.length) return; if (!L.length) return alt(nah, szene, k); if (!this.an && !this.aus) return alt(nah, szene, this.kAlle);
      const nur = this.aus; let frisch = false; if (!nur && (this.neu || !this.C)) { alt(nah, szene, this.kNah); this.kopie(true); this.neu = false; this.t = 0; frisch = true; }
      for (let i = 0; i < L.length; i++) { this.w[i] = L[i].castShadow; L[i].castShadow = false; } if (!nur) r.clear = frisch ? () => {} : () => this.kopie(false); try { alt(nah, szene, k); } finally { r.clear = leer; for (let i = 0; i < L.length; i++) L[i].castShadow = this.w[i]; }
    };
  }
  fest(wurzel) { wurzel.traverse(o => { if (!o.isMesh || !o.castShadow || o.userData.wurf) return; for (let p = o; p && p !== wurzel; p = p.parent) if (p.userData.lebt) return; o.layers.enable(1); this.L.push(o); }); this.neu = true; this.fo.x = 1e9; }
  kopie(rein) { // Schattenkarte sichern oder zurückholen: Farbe und Tiefe gehen in einem Zug über die Grafikkarte
    const r = this.r, g = r.getContext(), m = this.l.shadow.map; if (!m) return; if (!this.C || this.C.width !== m.width) { this.C?.dispose(); this.C = m.clone(); r.initRenderTarget(this.C); } const fb = t => r.properties.get(t).__webglFramebuffer, a = fb(rein ? m : this.C), b = fb(rein ? this.C : m), n = m.width; g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.READ_FRAMEBUFFER, a); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, b); g.blitFramebuffer(0, 0, n, n, 0, 0, n, n, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST); r.state.bindFramebuffer(g.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(g.DRAW_FRAMEBUFFER, null); r.state.bindFramebuffer(g.FRAMEBUFFER, fb(m)); g.bindFramebuffer(g.FRAMEBUFFER, fb(m)); }
  // Darf der nahe Schattenkasten in diesem Bild stehen bleiben? p: Mitte, die er haben sollte
  takt(dt, an, zwang, p) { this.t += dt; if (!an || zwang || !this.an) this.neu = true; this.an = an; if (this.t >= 0.6 || p.distanceToSquared(this.ort) > 4.8) this.neu = true; if (this.neu) this.ort.copy(p); return an && !this.neu; }
  // Ferne Karte: steht auf einem 24-m-Raster und folgt der Sonne in kleinen Schritten
  fernBox(p, L, R) {
    if (!this.L.length || this.aus) return; const x = Math.round(p.x / 24) * 24, z = Math.round(p.z / 24) * 24; if (Math.abs(x - this.fo.x) < 1 && Math.abs(z - this.fo.z) < 1 && this.fs.distanceToSquared(L) < 2.2e-5) return; this.fo.set(x, 0, z); this.fs.copy(L); const f = this.f, c = f.shadow.camera; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 460; c.updateProjectionMatrix(); f.shadow.normalBias = 2 * R / f.shadow.mapSize.x * 2.2; }
    const m = f.shadow.mapSize.x, tx = 2 * R / m, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), L), o = new THREE.Vector3(x, 4, z).applyQuaternion(q.clone().invert()); o.x = Math.round(o.x / tx) * tx; o.y = Math.round(o.y / tx) * tx; o.applyQuaternion(q); f.target.position.copy(o); f.position.copy(o).addScaledVector(L, 230); f.target.updateMatrixWorld(); f.updateMatrixWorld(); this.fernNeu = true;
  }
}
