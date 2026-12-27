// Brandung am Kiesstrand: eine Formel für das Meer (Wasser läuft den Strand hoch und zieht sich zurück) und für den
// Boden (nasser Kies, der langsam trocknet, Schaumsaum). g = Höhe über dem ruhigen Wasserspiegel.
export const brandU = { uBt: { value: 0 }, uBs: { value: 0.6 } }, WELLE = 6.8;
export const BRAND = `
  uniform float uBt,uBs;
  float brPh(vec2 p){ return uBt/${WELLE.toFixed(1)}+.34*sin(p.x*.041+.7)+.29*sin(p.y*.053+2.1)+.21*sin((p.x-p.y)*.024+4.)+.045*sin(p.x*.21+p.y*.13); }
  // Höhe, die Welle n an dieser Stelle erreicht: jede anders, mit Zungen entlang der Küste
  float brA(vec2 p,float n,float ruhe){ float a=.25+.09*sin(n*2.39+p.x*.037)+.07*sin(n*1.13+p.y*.049+2.); a+=.050*sin(p.x*.33+n*1.7)*sin(p.y*.29+n*2.9)+.026*sin(p.x*.93+n*3.1+p.y*.4)+.013*sin(p.x*2.1-p.y*1.7+n); return max(.05,a)*mix(.62,1.25,ruhe)*(.72+.5*uBs); }
  float brF(float s){ return s<.30?sin(s/.30*1.5708):.5+.5*cos((s-.30)/.70*3.14159); }
  // x: Wasserkante jetzt, y: Sekunden, seit hier Wasser stand (−1: steht darin), z: Weg der Welle 0..1, w: höchste Reichweite
  vec4 brandung(vec2 p,float g,float ruhe){ float ph=brPh(p), n=floor(ph), s=fract(ph), a=brA(p,n,ruhe), f=a*brF(s), t=99.; if(g<f) t=-1.; else { if(g<a){ float se=.30+.70*acos(clamp(2.*g/a-1.,-1.,1.))/3.14159; if(s>se) t=(s-se)*${WELLE.toFixed(1)}; } for(float i=1.;i<4.;i++){ if(t<98.) break; float b=brA(p,n-i,ruhe); if(g<b){ float se=.30+.70*acos(clamp(2.*g/b-1.,-1.,1.))/3.14159; t=(s+i-se)*${WELLE.toFixed(1)}; } } } return vec4(f,t,s,a); }`;
