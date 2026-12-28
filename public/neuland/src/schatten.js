// Schattenkarte in zwei Lagen: Was fest steht (Gelände, Häuser, Bäume, Felsen) wird höchstens zwölfmal je Sekunde gezeichnet und
// aufgehoben; in jedem Schattenbild kommen nur noch Menschen, Tiere und Bewegtes dazu. Sieht gleich aus, kostet am Waldrand einen Bruchteil.
import * as THREE from 'three';
export class Schatten {
  constructor(r, licht) {
    this.r = r; this.l = licht; this.L = []; this.w = []; this.an = false; this.aus = false; this.t = 1e9; this.neu = true; this.C = null; this.cam = new THREE.Camera(); this.cam.layers.mask = 2; const S = r.shadowMap, alt = S.render.bind(S), leer = r.clear.bind(r);
    S.render = (lichter, szene, kam) => {
      if (S.autoUpdate === false && S.needsUpdate === false || !lichter.length) return alt(lichter, szene, kam); const L = this.L; if (!L.length || !this.an && !this.aus) return alt(lichter, szene, kam);
      const nur = this.aus; let frisch = false; if (!nur && (this.neu || !this.C)) { const w = S.autoUpdate; S.autoUpdate = true; alt(lichter, szene, this.cam); S.autoUpdate = w; this.kopie(true); this.neu = false; this.t = 0; frisch = true; }
      for (let i = 0; i < L.length; i++) { this.w[i] = L[i].castShadow; L[i].castShadow = false; } if (!nur) r.clear = frisch ? () => {} : () => this.kopie(false); try { alt(lichter, szene, kam); } finally { r.clear = leer; for (let i = 0; i < L.length; i++) L[i].castShadow = this.w[i]; }
    };
  }
  fest(wurzel) { wurzel.traverse(o => { if (!o.isMesh || !o.castShadow) return; for (let p = o; p && p !== wurzel; p = p.parent) if (p.userData.lebt) return; o.layers.enable(1); this.L.push(o); }); this.neu = true; }
  kopie(rein) { // Schattenkarte sichern oder zurückholen: Farbe und Tiefe gehen in einem Zug über die Grafikkarte
    const r = this.r, g = r.getContext(), m = this.l.shadow.map; if (!m) return; if (!this.C || this.C.width !== m.width) { this.C?.dispose(); this.C = m.clone(); r.initRenderTarget(this.C); } const fb = t => r.properties.get(t).__webglFramebuffer, a = fb(rein ? m : this.C), b = fb(rein ? this.C : m), n = m.width; g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.READ_FRAMEBUFFER, a); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, b); g.blitFramebuffer(0, 0, n, n, 0, 0, n, n, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, g.NEAREST); r.state.bindFramebuffer(g.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(g.DRAW_FRAMEBUFFER, null); r.state.bindFramebuffer(g.FRAMEBUFFER, fb(m)); g.bindFramebuffer(g.FRAMEBUFFER, fb(m)); }
  // Darf der Schattenkasten in diesem Bild stehen bleiben?
  takt(dt, an, zwang) { this.t += dt; if (!an || zwang || !this.an) this.neu = true; this.an = an; if (this.t >= 0.08) this.neu = true; return an && !this.neu; }
}
