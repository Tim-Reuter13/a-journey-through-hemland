// Gerechnete Oberflächen: Holz mit Maserung, Beton mit Poren und Schlieren, Metall, Lack, Gummi, Stein. Keine Bilddateien.
import * as THREE from 'three';
import { rausch, NOISE } from './haut.js';

export const RELIEF = `vec3 relief(vec3 n, float h, float k){ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), R1=cross(dy,n), R2=cross(n,dx); float fd=dot(dx,R1); vec3 g=(dFdx(h)*R1+dFdy(h)*R2); if(!(abs(fd)>0.)) return n; g/=fd; float l=length(g); if(!(l<1e6)) return n; return normalize(n-g*min(1.,k/max(l,1e-6))); }`;
export const nass = { value: 0 }; // Regen macht alles dunkler und glatt
const ART = {
  holz: `float s=dot(vP,vA); vec3 q=vP-vA*s; vec3 b=abs(vA.y)>.5?q.xzy:abs(vA.x)>.5?q.yzx:q.xyz; vec2 u=b.xy+vec2(.031,.047)+uOff.xy; u+=(nt(vec3(s*.55,u*3.)+uOff).rg-.5)*.012; float ri=.5+.5*sin(nt(vec3(s*.055,u*.8)+uOff).b*130.+nt(vec3(s*.35,u*9.)).b*3.); float fa=nt(vec3(s*2.2,u*62.)+uOff).b, po=smoothstep(.70,.86,nt(vec3(s*6.,u*170.)).r);
    c*=mix(vec3(.62,.55,.48),vec3(1.12,1.08,1.02),ri*.26+fa*.66+.08); c*=1.-po*.35; c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.02,1.,.95),.28); float kr=smoothstep(.62,.8,nt(vP*4.3+uOff).b); c*=1.-kr*.25; ro=.62+.22*fa; h=(ri*.12+fa*.6-po*.8)*.0008;`,
  beton: `float a=nt(vP*.9+uOff).b, b=nt(vP*5.1).b, d=nt(vP*31.).b, po=smoothstep(.80,.92,n3(vP*55.+uOff)); c*=.62+.42*a+.22*b+.16*(d-.5); c*=1.-po*.45; float st=smoothstep(.52,.72,nt(vec3(vP.x*2.4,vP.y*.22,vP.z*2.4)+uOff).b)*step(vN0.y,.5); c*=mix(vec3(1.),vec3(.66,.63,.58),st*.7); float ri=1.-abs(2.*nt(vP*1.7+.3).b-1.)*28.; c*=1.-clamp(ri,0.,1.)*.4; ro=.90-.08*b; h=(d*.6+b*.8-po*1.6-clamp(ri,0.,1.))*.0012;`,
  metall: `float a=nt(vP*7.+uOff).b, k=nt(vec3(vP.x*9.,vP.y*150.,vP.z*9.)).b, ro2=smoothstep(.56,.74,nt(vP*13.+uOff).b*.7+nt(vP*49.).b*.3); c*=.8+.35*a; ro=.30+.18*k+.10*a; me=.92; c=mix(c,vec3(.17,.075,.035)*(.6+.8*nt(vP*60.).b),ro2*uRost); ro=mix(ro,.92,ro2*uRost); me*=1.-ro2*uRost; h=(k*.12+ro2*uRost*.9)*.0007;`,
  lack: `float a=nt(vP*2.3+uOff).b, b=nt(vP*17.).b, kr=smoothstep(.93,.99,1.-abs(2.*nt(vec3(vP.x*3.+vP.y*2.,vP.y*3.-vP.z*5.,vP.z*4.)*1.7+uOff).b-1.)); c*=.80+.26*a+.12*(b-.5); float st=smoothstep(.2,.9,vN0.y)*(.10+.35*smoothstep(.45,.65,b)); c=mix(c,vec3(.33,.29,.23),st*.35); c=mix(c,c*1.5+.03,kr*.35); ro=clamp(.46+.20*b+st*.35+kr*.2,0.,1.); h=(b*.25-kr*.8)*.0004;`,
  gummi: `float b=nt(vP*21.+uOff).b; c*=.75+.5*b; float st=smoothstep(.1,.9,vN0.y); c=mix(c,vec3(.24,.21,.17),st*.22*smoothstep(.4,.7,b)); ro=.86; h=b*.0009;`,
  stein: `float a=nt(vP*6.+uOff).b, b=nt(vP*37.).b, m=smoothstep(.55,.7,nt(vP*11.).b); c*=.55+.6*a+.35*(b-.4); c=mix(c,vec3(.12,.13,.06),m*.3*smoothstep(-.2,.7,vN0.y)); ro=.9; h=(a*2.2+b)*.0022;`,
  leder: `float a=nt(vP*9.+uOff).b, b=nt(vP*70.).g; c*=.62+.55*a; c*=.86+.2*b; ro=.52+.2*a; h=(b*.4+a*.6)*.0009;`,
};
export function stoff(art, farbe, o = {}) {
  const { rost = 0.35, ...rest } = o; delete rest.flatShading; delete rest.metalness; delete rest.roughness; const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.8, ...rest }), off = new THREE.Vector3(Math.sin(m.id * 12.9) * 0.5 + 0.5, Math.sin(m.id * 7.3) * 0.5 + 0.5, Math.sin(m.id * 3.1) * 0.5 + 0.5);
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uN3: { value: rausch() }, uOff: { value: off }, uRost: { value: rost }, uNass: nass });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aL; varying vec3 vP, vN0; flat varying vec3 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP=position; vN0=normalize(mat3(modelMatrix)*normal); vA=dot(aL,aL)>.5?aL:vec3(0.,1.,0.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vN0; flat varying vec3 vA; uniform vec3 uOff; uniform float uRost,uNass; float gH=0.,gRo=.8,gMe=0.; ${NOISE}\n${RELIEF}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { vec3 c=diffuseColor.rgb; float ro=.8, me=0., h=0.; ${ART[art]} float na=uNass*smoothstep(-.3,.6,vN0.y+.25); c*=1.-na*.42*(1.-me); ro=mix(ro,.16,na*.8); diffuseColor.rgb=c; gRo=ro; gMe=me; gH=h; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMe;').replace('#include <normal_fragment_maps>', 'normal=relief(normal,gH,.9);'); };
  m.customProgramCacheKey = () => 'stoff-' + art; return m;
}
const HOLZ = new Set([0xb98550, 0x93663a, 0xc89a5c, 0x7d5835, 0x9a7a50, 0x54381f, 0x7a5638]), BETON = new Set([0xd8c9ac, 0xc4b08c, 0x8d989a]), GUMMI = new Set([0x23272a, 0x2c3438]), C = new THREE.Color(), HS = {};
const fuer = (c, o) => o.art || (o.metalness > 0 ? 'metall' : HOLZ.has(c) ? 'holz' : BETON.has(c) ? 'beton' : GUMMI.has(c) ? 'gummi' : c === 0x8d8a83 ? 'stein' : 'lack');
// Bunte Comicfarben werden auf glaubwürdige Farbtöne gezogen
export function lam(c, o = {}) { const art = fuer(c, o), { art: _, ...r } = o; C.set(c).getHSL(HS); C.setHSL(HS.h, HS.s * (art === 'holz' ? 0.72 : art === 'metall' ? 0.6 : art === 'beton' ? 0.42 : 0.78), HS.l * (art === 'holz' ? 0.66 : art === 'beton' ? 0.70 : art === 'metall' ? 0.95 : 0.80)); return stoff(art, C.getHex(), r); }

// Kasten mit gebrochenen Kanten: fängt Licht wie ein echter Gegenstand
export function kante(w, h, d, b = Math.min(0.012, 0.16 * Math.min(w, h, d))) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), q = new THREE.Vector3(), L = new Float32Array(p.count * 3), ax = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], c = a.map((x, k) => { const u = x / H[k]; return Math.abs(u) > 0.9 ? Math.sign(u) * H[k] : Math.sign(u) * (H[k] - b); }); v.set(...c); q.set(...c.map((x, k) => Math.max(-(H[k] - b), Math.min(H[k] - b, x)))); v.sub(q); if (v.lengthSq() > 1e-14) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); q.addScaledVector(v, b); } p.setXYZ(i, q.x, q.y, q.z); L[i * 3 + ax] = 1; }
  g.setAttribute('aL', new THREE.BufferAttribute(L, 3)); return g;
}
