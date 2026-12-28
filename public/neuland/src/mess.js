// Messanzeige (Pause → Einstellungen → Messanzeige): Bilder je Sekunde, Rechenzeit im Programm und auf der Grafikkarte
export class Mess {
  constructor(r) { this.r = r; this.an = false; this.g = r.getContext(); this.x = this.g.getExtension('EXT_disjoint_timer_query_webgl2'); this.Q = []; this.js = this.gpu = this.b = this.max = 0; this.n = 0; this.t = performance.now(); try { if (localStorage.getItem('neuland-mess') === '1') this.setze(true); } catch { /* egal */ } }
  setze(an) { this.an = an; try { localStorage.setItem('neuland-mess', an ? '1' : '0'); } catch { /* egal */ } if (an && !this.e) { const e = this.e = document.createElement('pre'); e.id = 'mess'; e.setAttribute('aria-hidden', 'true'); document.body.append(e); } if (this.e) this.e.hidden = !an; }
  vor() { if (!this.an) return; this.t0 = performance.now(); if (this.x && this.Q.length < 4) { this.q = this.g.createQuery(); this.g.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); } }
  nach(info, d) {
    if (!this.an) return; const g = this.g; if (this.q) { g.endQuery(this.x.TIME_ELAPSED_EXT); this.Q.push(this.q); this.q = null; } while (this.Q.length && g.getQueryParameter(this.Q[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.Q.shift(); if (!g.getParameter(this.x.GPU_DISJOINT_EXT)) { const v = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.gpu += (v - this.gpu) * (this.gpu ? 0.1 : 1); } g.deleteQuery(q); }
    const jetzt = performance.now(); this.js += (jetzt - this.t0 - this.js) * 0.1; this.n++; this.max = Math.max(this.max, d); const s = jetzt - this.t; if (s > 700) { this.e.textContent = `${Math.round(this.n / s * 1000)} Bilder/s   langsamstes ${Math.round(this.max)} ms\nProgramm ${this.js.toFixed(1)} ms   Grafik ${this.x ? this.gpu.toFixed(1) + ' ms' : 'nicht messbar'}\n${info.render.calls} Aufrufe   ${(info.render.triangles / 1e6).toFixed(2)} Mio Dreiecke   ${this.r.domElement.width}×${this.r.domElement.height}`; this.n = 0; this.max = 0; this.t = jetzt; }
  }
}
