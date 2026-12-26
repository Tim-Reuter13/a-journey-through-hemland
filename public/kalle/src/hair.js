// Haare als feine Einzelhaare. Rund 190 Führungssträhnen werden physikalisch simuliert (Verlet: Trägheit, Schwerkraft,
// Wind, Luftwiderstand, Kollision mit Schädel, Händen, Schultern und Boden). Tausende schmale Bänder mit je
// mehreren Haaren von rund 0,1 mm folgen ihnen. Jedes Haar streut das Licht wie ein Glaszylinder: weißer Glanz an der Oberfläche,
// farbiger Glanz aus dem Inneren und Licht, das bei Gegenlicht hindurchgeht.
import * as THREE from 'three';
import { BONES } from './human.js';

const J = 7, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
const HC = BONES.head.c;
// Ellipsoide im Kopfraum (Grundpose minus Kopfschwerpunkt)
const ELL = [[0, 1.7025 - HC.y, -0.0085 - HC.z, 0.0728, 0.0848, 0.0942], [0, 1.655 - HC.y, 0.0 - HC.z, 0.0655, 0.075, 0.082], [0, 1.590 - HC.y, 0.030 - HC.z, 0.050, 0.036, 0.055]];

export const STYLES = {
  modern: { t: 'Modern', len: 0.046, front: 0.058, side: 0.24, fade: 0.0065, lift: 0.30, fall: 0.16, s0: 420, s1: 150, w: 0.00085, clump: 0.62, frizz: 0.0010, curl: 0 },
  kurz: { t: 'Kurz', len: 0.017, front: 0.021, side: 0.5, fade: 0.006, lift: 1.0, fall: 0.06, s0: 520, s1: 260, w: 0.00042, n: 3, clump: 0.35, frizz: 0.0009, curl: 0 },
  mittel: { t: 'Mittel', len: 0.088, front: 0.092, side: 0.62, lift: 0.62, fall: 0.26, s0: 110, s1: 12, w: 0.0009, clump: 0.6, frizz: 0.0026, curl: 0 },
  lang: { t: 'Lang', len: 0.3, front: 0.27, side: 0.8, lift: 0.3, fall: 0.55, s0: 45, s1: 0.8, w: 0.001, clump: 0.55, frizz: 0.003, curl: 0, part: 0.004 },
  locken: { t: 'Locken', len: 0.1, front: 0.075, side: 0.5, lift: 0.95, fall: 0.2, s0: 90, s1: 16, w: 0.0009, clump: 0.72, frizz: 0.0016, curl: 0.0085 },
  iro: { t: 'Iro', len: 0.01, front: 0.01, side: 1, lift: 1, fall: 0, s0: 300, s1: 60, w: 0.0010, clump: 0.55, frizz: 0.0018, curl: 0, mohawk: 0.105 },
  glatze: { t: 'Glatze', none: true },
};
export const COLORS = [['Braun', 0x24180f, 0x4a3525], ['Blond', 0x86683f, 0xcaa870], ['Schwarz', 0x0b0a0c, 0x22202a], ['Rot', 0x4e1c0c, 0x96421c], ['Grau', 0x4d4c4e, 0xa9a8a6], ['Türkis', 0x0c4a52, 0x2fc0b4]];

export class Hair {
  show(on) { this.mesh.visible = on; }
  constructor(human, scene, world, low) {
    Object.assign(this, { human, world, low }); this.max = low ? 6500 : 14000; this.G = 190;
    const n = J * this.G; this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.sl = new Float32Array(this.G); this.st = new Float32Array(this.G * J); this.on = 0;
    this.data = new Float32Array(J * this.G * 4); this.tex = new THREE.DataTexture(this.data, J, this.G, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    // Ein Haar: Band aus 9 Abschnitten
    const S = low ? 6 : 10, p = [], ix = []; for (let i = 0; i <= S; i++) { p.push(-1, i / S, 0, 1, i / S, 0); if (i < S) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.iR = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.iG = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.iW = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.iX = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    g.setAttribute('iRoot', this.iR); g.setAttribute('iG', this.iG); g.setAttribute('iW', this.iW); g.setAttribute('iX', this.iX); g.instanceCount = 0;
    this.u = { tG: { value: this.tex }, uHead: { value: new THREE.Matrix4() }, uW: { value: 0.001 }, uN: { value: 7 }, uClump: { value: 0.3 }, uFrizz: { value: 0.002 }, uCurl: { value: 0 }, uWet: { value: 0 }, uPx: { value: 0.001 }, uFat: { value: 1 }, uFar: { value: 0 }, uSun: { value: V(0.6, 0.5, 0.5).normalize() }, uSunC: { value: new THREE.Color(1.0, 0.80, 0.55).multiplyScalar(4.4) }, uSky: { value: new THREE.Color(0.40, 0.50, 0.64) }, uGnd: { value: new THREE.Color(0.17, 0.16, 0.12) }, uVis: { value: 1 }, uC0: { value: new THREE.Color(COLORS[0][1]) }, uC1: { value: new THREE.Color(COLORS[0][2]) }, uBl: { value: [new THREE.Vector4(0, -9, 0, 0), new THREE.Vector4(0, -9, 0, 0), new THREE.Vector4(0, -9, 0, 0)] }, uT: { value: 0 } };
    const VS = `
      precision highp float; precision highp sampler2D; uniform sampler2D tG; uniform mat4 uHead; uniform float uN,uW,uClump,uFrizz,uCurl,uWet,uPx,uFat,uT; uniform vec3 uSun;
      attribute vec3 iRoot, iG, iW; attribute vec4 iX; varying vec3 vT, vN, vP, vR; varying float vt, vTint, vE, vHo, vBr; flat varying vec4 vId;
      vec3 nd(int j, float g){ return texelFetch(tG, ivec2(clamp(j,0,${J - 1}), int(g)), 0).xyz; }
      vec3 gp(float g, float t){ float s=t*${(J - 1).toFixed(1)}; int j=int(min(floor(s),${(J - 2).toFixed(1)})); float f=s-float(j); vec3 a=nd(j-1,g),b=nd(j,g),c=nd(j+1,g),d=nd(j+2,g); if(j==0) a=b*2.-c; return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a))); }
      vec3 P(float t, vec3 root, vec3 g0){
        float u=t*iX.y; vec3 p=root; p+=iW.x*(gp(iG.x,u)-g0)+iW.y*(gp(iG.y,u)-nd(0,iG.y))+iW.z*(gp(iG.z,u)-nd(0,iG.z));
        float cl=mix(uClump,.93,uWet)*(.55+.45*iX.w)*smoothstep(.008,.030,length(gp(iG.x,1.)-g0)); p=mix(p, gp(iG.x,u)+(root-g0)*mix(.45,.12,uWet), cl*smoothstep(.05,1.,t));
        float a=iX.x*6.283, fz=uFrizz*(1.-uWet*.8); vec3 e=mat3(uHead)*vec3(cos(a),sin(a*1.7),sin(a));
        p+=e*fz*(sin(t*5.+a*3.)+.6*sin(t*13.+a*7.))*t;
        if(uCurl>0.){ float w=a*.35+iG.x*2.1+u*30.; float r=uCurl*(1.-uWet*.6)*smoothstep(0.,.25,t)*(.75+.5*iX.w); p+=mat3(uHead)*vec3(cos(w),sin(w)*.8,sin(w))*r; }
        return p; }`;
    const VM = `
      vec3 root=(uHead*vec4(iRoot,1.)).xyz, g0=nd(0,iG.x); float t=position.y; vec3 p=P(t,root,g0), q=P(min(t+.06,1.),root,g0), q0=P(max(t-.06,0.),root,g0); vec3 T=normalize(q-q0+vec3(1e-6));`;
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: VS + `
      void main(){ ${VM}
        vec3 v=cameraPosition-p; float d=length(v); vec3 s=normalize(cross(T,v)); float frei=step(.975,iX.w), kz=step(iX.z,-.5); float w=uW*uFat*(1.-.45*pow(t,2.))*(.75+.5*fract(iX.x*7.7))*(1.-uWet*.35)*mix(1.,.075/uW*.001,max(frei,kz)); w=max(w,uPx*d*mix(.62,.5,max(frei,kz)));
        if(frei>.5) p+=(root-uHead[3].xyz)*.10*t*t+vec3(sin(iX.x*40.+t*5.),cos(iX.x*31.),sin(iX.x*23.+t*7.))*.0025*t; // einzelne abstehende Haare
        p+=s*position.x*w; vT=T; vP=p; vt=t; vTint=abs(iX.z); vE=position.x; vR=iRoot; vBr=w/(uPx*d); vId=vec4(iX.x*91.7,mix(uN,1.,max(frei,kz)),iX.w,kz); vN=normalize(mat3(uHead)*(iRoot*vec3(1.6,.8,1.1)+vec3(0.,.02,0.)));
        vec3 l=(inverse(mat3(uHead))*(p-uHead[3].xyz))-vec3(0.,.003,-.014); vHo=length(l/vec3(.0745,.1185,.0965))-1.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `
      precision highp float; uniform vec3 uSun,uSunC,uSky,uGnd,uC0,uC1; uniform float uVis,uWet,uFar,uLen; uniform vec4 uBl[3]; varying vec3 vT,vN,vP,vR; varying float vt,vTint,vE,vHo,vBr; flat varying vec4 vId;
      float ha(float x){ return fract(sin(x*127.1)*43758.5453); } float gs(float b, float x){ return exp(-.5*x*x/(b*b))/(2.5066*b); }
      void main(){
        // Band in einzelne Haare zerlegen: jedes mit eigener Lage, Dicke, Länge und Farbe
        float n=vId.y, x=(vE*.5+.5)*n, k=floor(min(x,n-.001)), h0=ha(k+vId.x), h1=ha(k*3.1+vId.x+7.); float c0=k+.5+(h0-.5)*.5+.35*sin(vt*(4.+5.*h1)+h0*6.28)*step(1.5,n); float ds=(x-c0), hw=mix(.30,.17,h1)*(1.-.75*smoothstep(.55,1.,vt)); if(n<1.5) hw=.5; float en=mix(.72,1.,h0); if(vId.w>.5) en=1.;
        float px=fwidth(x)*.6; float al=smoothstep(hw+px,hw-px*.5,abs(ds))*smoothstep(en,en-.05-.1*h1,vt); float grob=smoothstep(.30,.95,px); al=mix(al,smoothstep(.95,.55,abs(vE))*smoothstep(1.02,.80,vt),grob); if(al<.12) discard;
        vec3 V=normalize(cameraPosition-vP), L=uSun, T=normalize(vT), N=normalize(vN), B=normalize(cross(T,V)); float cy=clamp(ds/hw,-1.,1.)*(1.-grob); T=normalize(T+N*(h0-.5)*.16);
        vec3 c=mix(uC0,uC1,clamp(vt*.6+(h1-.5)*.8+(vTint-.5)*.5,0.,1.)); c*=.70+.6*h0; c*=mix(1.,.36,uWet);
        for(int i=0;i<3;i++) if(uBl[i].w>0.) c=mix(c,vec3(.14,.004,.005),smoothstep(uBl[i].w,uBl[i].w*.4,length(vR-uBl[i].xyz)-.004*vTint)*.9);
        // Tiefe im Haar: innen dunkel und farbiger, außen frei
        float ti=clamp(vHo*9.+.18+vt*.45,0.,1.); float nl=dot(N,L), sh=smoothstep(-.32,.42,nl)*mix(.18,1.,ti)*uVis, ao=mix(.16,1.,ti)*mix(.45,1.,smoothstep(0.,.3,vt));
        float sl=clamp(dot(T,L),-1.,1.), sv=clamp(dot(T,V),-1.,1.), ti0=asin(sl), tr=asin(sv), td=cos(.5*abs(tr-ti0)), th=ti0+tr; vec3 Lp=L-T*sl, Vp=V-T*sv; float cp=dot(Lp,Vp)*inversesqrt(max(1e-4,dot(Lp,Lp)*dot(Vp,Vp))), ch=sqrt(clamp(.5+.5*cp,0.,1.)); float be=mix(.24,.13,uWet);
        vec3 S=vec3(0.); float F=.046+.954*pow(1.-clamp(td*ch,0.,1.),5.); S+=vec3(gs(be,th+.07*2.)*.32*ch*F*(1.+2.2*uWet)); // Glanz der Oberfläche
        S+=pow(c,vec3(.55/td))*gs(be*.5,th-.07)*exp(-3.65*cp-3.98)*pow(1.-F,2.)*mix(.3,1.,ti)*1.4; // Durchlicht
        S+=pow(c,vec3(.8/td))*gs(be*2.,th-.28)*exp(17.*cp-16.78)*pow(1.-F,2.)*F*3.; // Glanz aus dem Inneren
        float lum=dot(c,vec3(.3,.59,.11)); vec3 ms=sqrt(max(c,vec3(0.)))*pow(max(c/max(lum,1e-3),vec3(.02)),vec3(.34-.14*sh))*(.25+.75*clamp(nl*.6+.4,0.,1.))*.105; // Streuung von Haar zu Haar
        vec3 a=uSunC*vec3(.93,1.,1.12)*sh*(S+ms)*3.1416*.46; vec3 hi=mix(uGnd,uSky,clamp(N.y*.5+.5+cy*.12,0.,1.)); a+=hi*(c*.85+sqrt(c)*.10)*ao; vec3 R=reflect(-V,normalize(N+B*cy*.8)); float rl=pow(max(0.,1.-sv*sv),2.); a+=mix(uGnd,uSky*1.25,smoothstep(-.1,.6,R.y))*.045*rl*ao*(1.+2.*uWet);
        a*=1.-.28*abs(cy); gl_FragColor=vec4(a,al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
    if (!low) { // Haare werfen echte Schatten
      this.mesh.castShadow = true; this.mesh.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: VS + `void main(){ ${VM} vec3 s=normalize(cross(T,uSun)); p+=s*position.x*uW*.9; vT=T;vN=T;vP=p;vR=p;vt=t;vTint=0.;vE=0.;vHo=0.;vBr=1.;vId=vec4(0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `#include <packing>\nvoid main(){ gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }` });
    }
    this.wet = 0; this.wind = V(); this.beard = false; this.style = ''; this.hp = V(); this.hq = new THREE.Quaternion(); this.colorI = 0; this.setStyle('modern');
  }
  setColor(i) { this.colorI = i % COLORS.length; const c = COLORS[this.colorI]; this.u.uC0.value.set(c[1]); this.u.uC1.value.set(c[2]); this.human.setHairColor(c[1], c[2]); return c[0]; }
  setStyle(k) {
    const Z = STYLES[k]; this.style = k; this.Z = Z; let sd = 11; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const roots = []; const voll = this.max; const want = Z.none ? 0 : Math.floor(voll * (this.beard ? 0.68 : 1));
    for (let i = 0; roots.length < want && i < want * 40; i++) { const s = this.human.scalp(rnd(), rnd()); if (rnd() < s.d) { if (Z.mohawk) { const m = ss(0.024 - Math.abs(s.p.x), 0, 0.006); if (m <= 0 && rnd() > 0.35) continue; s.m = m; } roots.push(s); } }
    const nb = this.beard ? this.max - want : 0; let bc = 0; for (let i = 0; bc < nb && i < nb * 60; i++) { const s = this.human.beard(rnd(), rnd()); if (rnd() < s.d) { s.b = 1; roots.push(s); bc++; } }
    for (const s of roots) s.p.sub(HC);
    // Führungssträhnen: gut verteilt (Farthest-Point auf Stichprobe)
    const pickG = (list, n) => { const c = list.length > 700 ? list.filter((_, i) => i % Math.ceil(list.length / 700) === 0) : list.slice(); if (!c.length) return []; const out = [c[0]], d = c.map(o => o.p.distanceTo(c[0].p)); while (out.length < Math.min(n, c.length)) { let m = 0; for (let i = 1; i < c.length; i++) if (d[i] > d[m]) m = i; out.push(c[m]); for (let i = 0; i < c.length; i++) d[i] = Math.min(d[i], c[i].p.distanceTo(c[m].p)); } return out; };
    const gs = [...pickG(roots.filter(r => !r.b), this.beard ? 145 : this.G), ...pickG(roots.filter(r => r.b), 45)]; this.on = gs.length; const t = V(), part = Z.part ?? 0.026;
    gs.forEach((s, g) => {
      const p = s.p.clone(), n = s.n.clone(), front = ss(p.z + HC.z, 0.035, 0.085), top = ss(p.y + HC.y, 1.7, 1.77); let L = lerp(Z.len, Z.front, front) * (0.85 + 0.3 * rnd()), d = V(), fall = Z.fall;
      if (s.b) { L = 0.007 + 0.006 * rnd() + 0.008 * ss(1.575 - (p.y + HC.y), 0, 0.03); const sb = Math.sign(p.x) || 1, ob = p.y + HC.y > 1.594 && p.z > 0.05; d.copy(ob ? V(sb * (0.35 + 0.5 * ss(Math.abs(p.x), 0.004, 0.025)), -1, 0.05) : V(sb * 0.1, -1, 0.15)); d.addScaledVector(n, -d.dot(n)).normalize().addScaledVector(n, 0.42).normalize(); fall = 0.04; }
      else {
        const side = Math.sign(p.x - part) || 1; if (Z.mohawk && s.m > 0) { L = Z.mohawk * (0.75 + 0.25 * s.m) * (0.8 + 0.35 * top); d.set(0, 1, -0.25 + (p.z) * 1.5).normalize(); fall = 0.0; }
        else { const comb = V(side * (0.75 * top + 0.12), -0.55 + top * 0.35, front * 0.75 - (1 - front) * 0.3 * top - (p.z < -0.03 ? 0.15 : 0)); if (k === 'modern') comb.set(-0.42 * top - 0.1 * side * (1 - top), -0.95 + 1.0 * top, 0.55 + 0.25 * front - 0.75 * ss(-p.z, 0.02, 0.08)); d.copy(n).multiplyScalar(Z.fade ? Z.lift * lerp(0.22, 1, top) : Z.lift).add(comb.multiplyScalar(k === 'kurz' ? 0.5 : k === 'modern' ? 0.9 : k === 'locken' ? 0.55 : 0.9)).normalize(); L *= lerp(Z.side, 1, ss(p.y + HC.y, 1.655, 1.748)); if (Z.fade) L = lerp(Z.fade * (0.8 + 0.4 * rnd()), L, ss(p.y + HC.y - 0.35 * Math.max(0, -p.z - 0.02), 1.668, 1.742)); if (k === 'modern' && front > 0) { d.addScaledVector(V(-0.35, 1.0, -0.15), 0.8 * front).normalize(); } }
      }
      this.sl[g] = L / (J - 1); const dn = V(0, -1, 0); if (front && k === 'lang') dn.set(Math.sign(p.x - part) * 0.42, -0.9, -0.05).normalize(); if (front && k === 'mittel') dn.set(Math.sign(p.x - part) * 0.65, -0.62, 0.0).normalize();
      for (let j = 0; j < J; j++) { const q = (g * J + j) * 3; this.r[q] = p.x; this.r[q + 1] = p.y; this.r[q + 2] = p.z; const u = j / (J - 1); this.st[g * J + j] = s.b ? 400 : lerp(Z.s0, Z.s1, Math.pow(u, 0.6)); if (front > 0.1 && k === 'lang') { if (j < 2) dn.set(Math.sign(p.x - part) * 0.95, -0.6, -0.12).normalize(); else dn.set(0, -1, -0.05); } d.lerp(dn, fall).normalize(); t.copy(p).addScaledVector(d, this.sl[g]); this.pushOut(t, 0.004 + 0.005 * u + (g % 7) * 0.0011); d.copy(t).sub(p).normalize(); p.addScaledVector(d, this.sl[g]); }
    });
    // Sichtbare Haare an die drei nächsten Führungssträhnen binden
    const gb = gs.map(s => !!s.b); for (let i = roots.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0;[roots[i], roots[j]] = [roots[j], roots[i]]; }
    roots.forEach((s, i) => { const b = [[9, 0], [9, 0], [9, 0]]; gs.forEach((o, g) => { if (gb[g] !== !!s.b || (Z.mohawk && (o.m > 0) !== (s.m > 0))) return; const d = o.p.distanceTo(s.p); if (d < b[2][0]) { b[2] = [d, g]; b.sort((x, y) => x[0] - y[0]); } }); const w = b.map(o => 1 / (o[0] * o[0] + 1e-6)), W = w[0] + w[1] + w[2]; this.iR.setXYZ(i, s.p.x, s.p.y, s.p.z); this.iG.setXYZ(i, b[0][1], b[1][1], b[2][1]); this.iW.setXYZ(i, w[0] / W, w[1] / W, w[2] / W); this.iX.setXYZW(i, rnd(), (s.b ? 0.55 : 0.70) + 0.30 * rnd(), s.b ? -0.51 - 0.49 * rnd() : rnd(), rnd()); });
    for (const a of [this.iR, this.iG, this.iW, this.iX]) a.needsUpdate = true; this.count = roots.length; this.u.uW.value = Z.w || 0.001; this.u.uN.value = Z.n || 7; this.u.uClump.value = Z.clump || 0; this.u.uFrizz.value = Z.frizz || 0; this.u.uCurl.value = Z.curl || 0; this.human.uni.uScalp.value = Z.none ? 0.16 : Z.mohawk ? 0.45 : 1; this.fresh = true;
  }
  pushOut(l, m = 0.003) { // l im Kopfraum aus dem Schädel schieben
    for (const e of ELL) { const a = (l.x - e[0]) / (e[3] + m), b = (l.y - e[1]) / (e[4] + m), c = (l.z - e[2]) / (e[5] + m), d = a * a + b * b + c * c; if (d < 1 && d > 1e-6) { const k = 1 / Math.sqrt(d); l.x = e[0] + (l.x - e[0]) * k; l.y = e[1] + (l.y - e[1]) * k; l.z = e[2] + (l.z - e[2]) * k; } }
  }
  update(dt, npc, cam, H) {
    const hb = npc.human.bones.head, hp = hb.position, hq = hb.quaternion; const M = this.u.uHead.value.compose(hp, hq, V(1, 1, 1)); this.u.uT.value += dt;
    if (this.fresh || this.hp.distanceTo(hp) > 0.45) { this.fresh = false; const t = V(); for (let i = 0; i < this.on * J; i++) { t.set(this.r[i * 3], this.r[i * 3 + 1], this.r[i * 3 + 2]).applyMatrix4(M); this.x.set([t.x, t.y, t.z], i * 3); this.o.set([t.x, t.y, t.z], i * 3); } this.hp.copy(hp); this.hq.copy(hq); }
    const n = clamp(Math.ceil(dt * 110), 1, 3), h = dt / n, wet = this.wet, p0 = this.hp.clone(), q0 = this.hq.clone(), p = V(), q = new THREE.Quaternion();
    if (dt > 1e-5) {
      // Hände, Schultern und Hals als Kugeln
      const sp = []; for (const S of ['L', 'R']) { const b = npc.human.bones['hand' + S]; if (b.position.distanceTo(hp) < 0.45) { sp.push([V(0, 0.01, 0).applyQuaternion(b.quaternion).add(b.position), 0.038], [V(0, -0.06, 0).applyQuaternion(b.quaternion).add(b.position), 0.034], [V(0, 0.1, 0).applyQuaternion(b.quaternion).add(b.position), 0.036]); } }
      const c = npc.human.bones.chest; if (this.Z.len > 0.09) for (const o of [[0.085, 0.09, -0.012, 0.078], [-0.085, 0.09, -0.012, 0.078], [0.14, 0.075, -0.01, 0.07], [-0.14, 0.075, -0.01, 0.07], [0, 0.06, -0.01, 0.125], [0, 0.2, -0.014, 0.06]]) sp.push([V(o[0], o[1], o[2]).applyQuaternion(c.quaternion).add(c.position), o[3]]);
      const gy = this.world.heightAt(hp.x, hp.z, hp.y) + 0.006, X = this.x, O = this.o, R = this.r;
      for (let s = 1; s <= n; s++) {
        p.lerpVectors(p0, hp, s / n); q.slerpQuaternions(q0, hq, s / n); const qi = q.clone().conjugate();
        // Die Ruheform enthält die Schwerkraft schon: wirksam ist nur die Differenz zur aufrechten Haltung
        const gr = V(0, 9.81, 0).applyQuaternion(q); gr.y -= 9.81; gr.y -= wet * 7; const T = this.u.uT.value + s * h; const w = this.wind, drag = 2.6 * (1 - wet * 0.5), wl = w.length(), a = V(), l = V();
        for (let g = 0; g < this.on; g++) {
          const b = g * J, L = this.sl[g]; const gx = Math.sin(T * 7.3 + g * 1.7) * 0.5 + Math.sin(T * 3.1 + g * 0.6) * 0.6, gz = Math.cos(T * 6.1 + g * 2.3) * 0.5; const wx = w.x * (1 + gx * 0.55) + wl * gz * 0.25, wy = wl * gx * 0.22, wz = w.z * (1 + gz * 0.55) + wl * gx * 0.2;
          for (let j = 0; j < J; j++) {
            const i = (b + j) * 3; a.set(R[i], R[i + 1], R[i + 2]).applyQuaternion(q).add(p); if (j === 0) { X[i] = O[i] = a.x; X[i + 1] = O[i + 1] = a.y; X[i + 2] = O[i + 2] = a.z; continue; }
            let vx = (X[i] - O[i]) / h, vy = (X[i + 1] - O[i + 1]) / h, vz = (X[i + 2] - O[i + 2]) / h; O[i] = X[i]; O[i + 1] = X[i + 1]; O[i + 2] = X[i + 2];
            const k = Math.min(1, drag * h * (1 + wl * 0.12)); vx += (wx - vx) * k + gr.x * h; vy += (wy - vy) * k + gr.y * h; vz += (wz - vz) * k + gr.z * h; const vm = Math.hypot(vx, vy, vz); if (vm > 9) { vx *= 9 / vm; vy *= 9 / vm; vz *= 9 / vm; }
            const f = 1 - Math.exp(-this.st[b + j] * (1 - wet * 0.55) * h); X[i] += vx * h; X[i + 1] += vy * h; X[i + 2] += vz * h; X[i] += (a.x - X[i]) * f; X[i + 1] += (a.y - X[i + 1]) * f; X[i + 2] += (a.z - X[i + 2]) * f;
          }
          for (let it = 0; it < 3; it++) {
            for (let j = 1; j < J; j++) { const i = (b + j) * 3, m = i - 3; let dx = X[i] - X[m], dy = X[i + 1] - X[m + 1], dz = X[i + 2] - X[m + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - L) / d, wa = j === 1 ? 0 : 0.35, wb = 1 - wa; X[m] += dx * e * wa; X[m + 1] += dy * e * wa; X[m + 2] += dz * e * wa; X[i] -= dx * e * wb; X[i + 1] -= dy * e * wb; X[i + 2] -= dz * e * wb; }
            if (it !== 1) for (let j = 1; j < J; j++) {
              const i = (b + j) * 3; l.set(X[i] - p.x, X[i + 1] - p.y, X[i + 2] - p.z).applyQuaternion(qi); this.pushOut(l, 0.0035 + (j / J) * 0.004 * (1 - wet)); l.applyQuaternion(q); X[i] = l.x + p.x; X[i + 1] = l.y + p.y; X[i + 2] = l.z + p.z;
              for (const o of sp) { const dx = X[i] - o[0].x, dy = X[i + 1] - o[0].y, dz = X[i + 2] - o[0].z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < o[1] * o[1] && d2 > 1e-8) { const z = o[1] / Math.sqrt(d2); X[i] = o[0].x + dx * z; X[i + 1] = o[0].y + dy * z; X[i + 2] = o[0].z + dz * z; O[i] += (X[i] - O[i]) * 0.3; O[i + 1] += (X[i + 1] - O[i + 1]) * 0.3; O[i + 2] += (X[i + 2] - O[i + 2]) * 0.3; } }
              if (X[i + 1] < gy) { X[i + 1] = gy; O[i] += (X[i] - O[i]) * 0.5; O[i + 2] += (X[i + 2] - O[i + 2]) * 0.5; }
            }
          }
        }
      }
      this.hp.copy(hp); this.hq.copy(hq); const D = this.data; for (let i = 0, m = this.on * J; i < m; i++) { D[i * 4] = X[i * 3]; D[i * 4 + 1] = X[i * 3 + 1]; D[i * 4 + 2] = X[i * 3 + 2]; } this.tex.needsUpdate = true;
    }
    // Weniger, dafür breitere Haare in der Ferne
    const d = cam.position.distanceTo(hp), fr = clamp(1.25 - (d - 1.2) * (this.low ? 0.25 : 0.17), this.low ? 0.24 : 0.36, 1); this.geo.instanceCount = Math.floor(this.count * fr); this.u.uFat.value = Math.min(2.6, 1 / fr) * (this.low ? 1.15 : 1); this.u.uFar.value = ss(d, 1.6, 4.2); this.u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / H; this.u.uWet.value = wet;
    let k = 0; const B = this.u.uBl.value; for (const w of npc.wounds) if (w.bone === 'head' && w.stain > 0.02 && k < 3 && npc.fx.blood) B[k++].set(w.local.x, w.local.y, w.local.z, 0.02 + 0.045 * Math.sqrt(w.stain)); for (; k < 3; k++) B[k].w = 0;
  }
}
