// Brandung am Kiesstrand: eine Formel für das Meer (Wasser läuft den Strand hoch und zieht sich zurück) und für den
// Boden (nasser Kies, der langsam trocknet, Schaumsaum). g = Höhe über dem ruhigen Wasserspiegel.
export const brandU = { uBt: { value: 0 }, uBs: { value: 0.6 } }, WELLE = 6.8;
export const BRAND = `
  uniform float uBt,uBs;
  float brPh(vec2 p){ return uBt/${WELLE.toFixed(1)}+.34*sin(p.x*.041+.7)+.29*sin(p.y*.053+2.1)+.21*sin((p.x-p.y)*.024+4.)+.045*sin(p.x*.21+p.y*.13); }
  // Höhe, die Welle n an dieser Stelle erreicht: jede anders, mit Zungen entlang der Küste
  float brA(vec2 p,float n,float ruhe){ float a=.25+.09*sin(n*2.39+p.x*.037)+.07*sin(n*1.13+p.y*.049+2.); a+=.050*sin(p.x*.33+n*1.7)*sin(p.y*.29+n*2.9)+.026*sin(p.x*.93+n*3.1+p.y*.4)+.013*sin(p.x*2.1-p.y*1.7+n); return max(.05,a)*mix(.66,1.55,ruhe)*(.66+.62*uBs); }
  float brF(float s){ return s<.30?sin(s/.30*1.5708):.5+.5*cos((s-.30)/.70*3.14159); }
  // x: Wasserkante jetzt, y: Sekunden, seit hier Wasser stand (−1: steht darin), z: Weg der Welle 0..1, w: höchste Reichweite
  vec4 brandung(vec2 p,float g,float ruhe){ float ph=brPh(p), n=floor(ph), s=fract(ph), a=brA(p,n,ruhe), f=a*brF(s), t=99.; if(g<f) t=-1.; else { if(g<a){ float se=.30+.70*acos(clamp(2.*g/a-1.,-1.,1.))/3.14159; if(s>se) t=(s-se)*${WELLE.toFixed(1)}; } for(float i=1.;i<4.;i++){ if(t<98.) break; float b=brA(p,n-i,ruhe); if(g<b){ float se=.30+.70*acos(clamp(2.*g/b-1.,-1.,1.))/3.14159; t=(s+i-se)*${WELLE.toFixed(1)}; } } } return vec4(f,t,s,a); }`;

// Dieselbe Formel für das Programm: Hub des Wassers an einem Ort nahe der Küste (Gischt an Felsen, Wasserstand)
const { smoothstep: ss, lerp: mix } = { smoothstep: (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp: (a, b, t) => a + (b - a) * t }, S = Math.sin;
const hoehe = (x, z, n, r) => { let a = 0.25 + 0.09 * S(n * 2.39 + x * 0.037) + 0.07 * S(n * 1.13 + z * 0.049 + 2); a += 0.05 * S(x * 0.33 + n * 1.7) * S(z * 0.29 + n * 2.9) + 0.026 * S(x * 0.93 + n * 3.1 + z * 0.4); return Math.max(0.05, a) * mix(0.66, 1.55, r) * (0.66 + 0.62 * brandU.uBs.value); };
export const ruheBei = (x, z) => 0.4 + 0.6 * ss(Math.hypot(x, z + 88), 20, 80);
export function hubBei(x, z, g) { // [Hub, Kamm 0..1]
  if (g < -2.6 || g > 1.2) return [0, 0]; const ph = brandU.uBt.value / WELLE + 0.34 * S(x * 0.041 + 0.7) + 0.29 * S(z * 0.053 + 2.1) + 0.21 * S((x - z) * 0.024 + 4) + 0.045 * S(x * 0.21 + z * 0.13), n = Math.floor(ph), s = ph - n, r = ruheBei(x, z), a = hoehe(x, z, n, r), f = a * (s < 0.3 ? S(s / 0.3 * 1.5708) : 0.5 + 0.5 * Math.cos((s - 0.3) / 0.7 * Math.PI)), an = ss(s, 0.5, 0.985), gc = s < 0.2 ? mix(-0.02, 0.12, s / 0.16) : mix(-1.75, -0.02, an * an * 0.5 + an * 0.5), k = an * ss(1 - s, 0, 0.03) + 1 - ss(s, 0, 0.16), dg = g - gc, w = Math.exp(-dg * dg / (dg > 0 ? 0.010 : 0.060)), A = s > 0.4 ? hoehe(x, z, n + 1, r) : a; return [f * ss(g, -1.5, 0.02) + w * k * A, w * k * A];
}
