// Alles synthetisch: Schritte, Aufpraller, Stimme (Sägezahn durch Formanten), Radio-Beat.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.music = false; }
  unlock() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.ctx = new A(); } catch { return; } const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; const k = c.createDynamicsCompressor(); this.out.connect(k); k.connect(c.destination); const n = this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  setOn(v) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? 0.8 : 0, this.ctx.currentTime, 0.03); }
  noise(f, q, vol, dur, type = 'bandpass', delay = 0) { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random() * 0.5, dur + 0.05); }
  tone(f0, f1, vol, dur, type = 'sine', delay = 0) { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.05); }
  step(v) { this.noise(260 + Math.random() * 120, 1.2, 0.05 + Math.min(0.14, v * 0.04), 0.07); this.noise(1800, 0.7, 0.012, 0.04); }
  thud(i) { const v = Math.min(0.5, i * 0.06); this.tone(110, 45, v, 0.16); this.noise(320, 0.8, v * 0.8, 0.12); }
  knock(i) { const v = Math.min(0.35, i * 0.05); this.tone(210, 120, v, 0.07, 'triangle'); this.noise(900, 1.4, v * 0.5, 0.05); }
  bounce(i) { this.tone(180, 95, Math.min(0.3, i * 0.05), 0.12); }
  punch() { this.noise(700, 0.8, 0.5, 0.09); this.tone(130, 50, 0.5, 0.12); }
  shot() { this.noise(1200, 0.4, 0.8, 0.22, 'lowpass'); this.noise(3500, 0.6, 0.4, 0.05); this.tone(160, 40, 0.5, 0.15); }
  boom() { this.noise(180, 0.4, 1, 0.9, 'lowpass'); this.tone(70, 25, 0.9, 0.8); }
  bell() { for (const [f, v] of [[1180, 0.3], [2360, 0.14], [3310, 0.1], [4980, 0.05]]) this.tone(f, f * 0.997, v, 1.8); }
  slap(i) { this.noise(1300, 0.7, 0.18 + i * 0.12, 0.06); this.noise(420, 0.8, 0.2 * i, 0.09); }
  brush(v) { this.noise(3400 + Math.random() * 900, 0.8, 0.018 + Math.min(0.03, v * 0.015), 0.16); }
  rustle(k) { for (let i = 0; i < 3; i++) this.noise(4200 + Math.random() * 2500, 0.9, 0.06 * k, 0.09, 'bandpass', i * 0.045); }
  breath(inn, k) { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), d = inn ? 0.55 : 0.8; s.buffer = this.nb; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(inn ? 1100 : 900, t); b.frequency.linearRampToValueAtTime(inn ? 1900 : 520, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.075 * k, t + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random() * 0.4); s.stop(t + d + 0.02); }
  rain(on) { const c = this.ctx; if (!c) return; if (on && !this.rn) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; b.type = 'highpass'; b.frequency.value = 1400; g.gain.value = 0; g.gain.setTargetAtTime(0.09, c.currentTime, 0.8); s.connect(b); b.connect(g); g.connect(this.out); s.start(); this.rn = { s, g }; } else if (!on && this.rn) { const r = this.rn; this.rn = null; r.g.gain.setTargetAtTime(0, c.currentTime, 0.5); r.s.stop(c.currentTime + 3); } }
  gulp() { this.tone(190, 330, 0.09, 0.09); this.tone(300, 160, 0.06, 0.1, 'sine', 0.1); }
  crunch() { for (let i = 0; i < 4; i++) this.noise(2400 + Math.random() * 1500, 1.5, 0.13, 0.04, 'bandpass', i * 0.035 + Math.random() * 0.02); }
  crack(k = 1) { this.noise(1900, 1.4, 0.55 * k, 0.045); this.noise(700, 2.2, 0.5 * k, 0.08, 'bandpass', 0.018); this.tone(210, 90, 0.25 * k, 0.07); }
  slice(k = 1) { k = Math.min(1.5, k); this.noise(2600, 0.9, 0.16 + 0.12 * k, 0.12); this.noise(380, 1.1, 0.3 * k, 0.17, 'lowpass', 0.03); }
  clash(k = 1) { for (const [f, v] of [[2350, 0.16], [3710, 0.13], [5230, 0.09], [1490, 0.08]]) this.tone(f * (0.96 + Math.random() * 0.08), f * 0.985, v * k, 0.45); this.noise(5200, 0.8, 0.3 * k, 0.05); }
  swish(k = 1) { this.noise(900 + k * 500, 0.7, 0.05 + 0.08 * k, 0.16); }
  tear() { this.noise(3200, 1.2, 0.14, 0.28); }
  stimme(hoch) { const s = Object.create(this); s.hoch = hoch; return s; } // jeder hat seine eigene Stimmlage
  // Stimme: kind = au|uff|ah|hm|oh|lach|wein|wut|gaehn|schrei|puh
  voice(kind, k = 1) {
    const c = this.ctx; if (!c || !this.on) return; const now = c.currentTime; if (this.vEnd > now && k < this.vK) return; this.vK = k;
    const F = { a: [780, 1250, 2600], u: [340, 850, 2300], o: [480, 900, 2450], m: [260, 1100, 2200], e: [520, 1750, 2500], i: [320, 2150, 2900] };
    const D = { au: [[185, 235, 'a', 'u', 0.34]], uff: [[150, 105, 'u', 'm', 0.2]], ah: [[165, 210, 'a', 'a', 0.5]], hm: [[118, 138, 'm', 'm', 0.3]], oh: [[150, 190, 'o', 'o', 0.32]], puh: [[130, 95, 'u', 'u', 0.45]], schrei: [[240, 330, 'a', 'a', 0.75]], wut: [[130, 190, 'a', 'e', 0.45], [170, 120, 'a', 'o', 0.3]], gaehn: [[120, 170, 'a', 'o', 0.9], [160, 90, 'o', 'm', 0.5]], lach: [0, 1, 2, 3].map(i => [210 - i * 14, 180 - i * 14, 'a', 'e', 0.11]), wein: [0, 1, 2].map(i => [230 - i * 12, 195 - i * 10, 'u', 'a', 0.26]), stoehn: [[125, 100, 'o', 'm', 0.7]] }[kind]; if (!D) return;
    let t = now + 0.01; const p = (0.94 + Math.random() * 0.12) * (this.hoch || 1), ff = this.hoch > 1.2 ? 1.14 : 1;
    for (const [f0, f1, v0, v1, d] of D) {
      const o = c.createOscillator(), g = c.createGain(), nz = c.createBufferSource(), ng = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * p, t); o.frequency.linearRampToValueAtTime(f1 * p, t + d * 0.45); o.frequency.linearRampToValueAtTime(f1 * p * 0.82, t + d); nz.buffer = this.nb; ng.gain.value = 0.09;
      const vol = 0.32 * Math.min(1.2, 0.45 + k * 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      for (let i = 0; i < 3; i++) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = 7 + i * 2; b.frequency.setValueAtTime(F[v0][i] * ff, t); b.frequency.linearRampToValueAtTime(F[v1][i] * ff, t + d * 0.8); bg.gain.value = [1, 0.55, 0.22][i]; o.connect(b); ng.connect(b); b.connect(bg); bg.connect(g); } nz.connect(ng); g.connect(this.out); o.start(t); o.stop(t + d + 0.03); nz.start(t, 0, d); t += d + 0.045;
    } this.vEnd = t;
  }
  beat(dt) { if (!this.music || !this.ctx || !this.on) { this.bt = 0; return; } const n = this.ctx.currentTime; if (!this.bt || this.bt < n - 0.3) { this.bt = n + 0.05; this.bi = 0; } while (this.bt < n + 0.12) { const i = this.bi++ % 32, d = this.bt - n; if (i % 4 === 0) this.tone(120, 42, 0.3, 0.16, 'sine', d); if (i % 8 === 4) this.noise(1900, 0.7, 0.13, 0.12, 'bandpass', d); if (i % 2 === 1) this.noise(7500, 1, 0.03, 0.03, 'highpass', d); const bass = [55, 0, 55, 65.4, 0, 55, 49, 0, 43.7, 0, 43.7, 49, 0, 58.3, 49, 0][i % 16]; if (bass) this.tone(bass * 2, bass * 1.98, 0.1, 0.14, 'triangle', d); if ([0, 3, 6, 11, 14, 19, 22, 27].includes(i)) { const m = [220, 261.6, 329.6, 293.7, 220, 196, 261.6, 246.9][[0, 3, 6, 11, 14, 19, 22, 27].indexOf(i)]; this.tone(m, m, 0.045, 0.16, 'square', d); } this.bt += 60 / 104 / 4; } }
  phase() { return this.ctx ? this.ctx.currentTime * (104 / 60) : performance.now() / 1000 * (104 / 60); }
}
