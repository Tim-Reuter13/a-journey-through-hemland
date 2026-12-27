// Haare als feine Einzelhaare. Rund 190 Führungssträhnen werden physikalisch simuliert (Verlet: Trägheit, Schwerkraft,
// Wind, Luftwiderstand, Kollision mit Schädel, Händen, Schultern und Boden). Tausende schmale Bänder mit je
// mehreren Haaren von rund 0,1 mm folgen ihnen. Jedes Haar streut das Licht wie ein Glaszylinder: weißer Glanz an der Oberfläche,
// farbiger Glanz aus dem Inneren und Licht, das bei Gegenlicht hindurchgeht.
import * as THREE from 'three';
import { BONES } from './human.js';

import { kern, feld, drin, zeiger as z_ } from './kern.js';
const J = 7, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
const HC = BONES.head.c;
// Ellipsoide im Kopfraum (Grundpose minus Kopfschwerpunkt)
const ELL = [[0, 1.6920 - HC.y, 0.0035 - HC.z, 0.0748, 0.0800, 0.0915], [0, 1.655 - HC.y, 0.0 - HC.z, 0.0655, 0.075, 0.082], [0, 1.590 - HC.y, 0.030 - HC.z, 0.050, 0.036, 0.055]];

// len/front/side: Haarlänge oben, an der Stirn, an der Seite. kamm: Kämmrichtung oben. lift: Winkel an der Wurzel. vol: Höhe der Lagen.
export const STYLES = {
  modern: { t: 'Zurückgekämmt', len: 0.085, front: 0.095, side: 0.060, lift: 0.30, vol: 0.010, kamm: [0, 0.1, -1.6], stirn: 0.38, fall: 0.22, s0: 420, s1: 60, w: 0.0017, n: 9, clump: 0.42, sub: 0.55, frizz: 0.0006, curl: 0, welle: 0.002 },
  scheitel: { t: 'Scheitel', len: 0.085, front: 0.090, side: 0.050, lift: 0.26, vol: 0.008, part: 0.030, kamm: [0, 0, -0.25], stirn: 0.40, fall: 0.16, s0: 420, s1: 80, w: 0.0017, n: 9, clump: 0.42, sub: 0.55, frizz: 0.0005, curl: 0 },
  kurz: { t: 'Kurz', len: 0.026, front: 0.030, side: 0.016, fade: 0.0080, lift: 0.48, vol: 0.004, kamm: [-0.25, 0, 0.75], stirn: 0.25, fall: 0.05, s0: 520, s1: 260, w: 0.0011, n: 7, clump: 0.25, sub: 0.45, frizz: 0.0005, curl: 0 },
  topf: { t: 'Topfschnitt', len: 0.105, front: 0.082, side: 0.070, lift: 0.22, vol: 0.010, kamm: [0, 0, 0.45], stirn: 0.12, fall: 0.40, s0: 260, s1: 50, w: 0.0020, n: 10, clump: 0.34, sub: 0.45, frizz: 0.0004, curl: 0, gleich: 1 },
  mittel: { t: 'Kinnlang', len: 0.165, front: 0.165, side: 0.125, lift: 0.22, vol: 0.010, part: 0.004, kamm: [0, 0, -0.35], stirn: 0.30, fall: 0.40, s0: 140, s1: 16, w: 0.0022, n: 11, clump: 0.42, sub: 0.50, frizz: 0.0007, curl: 0, welle: 0.005 },
  schulter: { t: 'Schulterlang', len: 0.245, front: 0.235, side: 0.200, lift: 0.20, vol: 0.010, part: 0.004, kamm: [0, 0, -0.55], stirn: 0.26, fall: 0.44, s0: 110, s1: 9, w: 0.0024, n: 12, clump: 0.46, sub: 0.50, frizz: 0.0007, curl: 0, welle: 0.007 },
  bob: { t: 'Bob', len: 0.215, front: 0.200, side: 0.165, lift: 0.20, vol: 0.009, part: 0.022, kamm: [0, 0, 0], stirn: 0.15, fall: 0.42, s0: 90, s1: 9, w: 0.0024, n: 12, clump: 0.36, sub: 0.46, frizz: 0.0004, curl: 0, gleich: 1 },
  lang: { t: 'Lang', len: 0.34, front: 0.32, side: 0.27, lift: 0.18, vol: 0.009, part: 0.004, kamm: [0, 0, -0.2], stirn: 0.15, fall: 0.46, s0: 90, s1: 5, w: 0.0026, n: 13, clump: 0.42, sub: 0.50, frizz: 0.0006, curl: 0, welle: 0.006 },
  sehrlang: { t: 'Sehr lang', len: 0.44, front: 0.42, side: 0.37, lift: 0.18, vol: 0.009, part: 0.012, kamm: [0, 0, -0.55], stirn: 0.12, fall: 0.46, s0: 90, s1: 4, w: 0.0028, n: 14, clump: 0.44, sub: 0.50, frizz: 0.0006, curl: 0, welle: 0.008 },
  wellen: { t: 'Lange Wellen', len: 0.46, front: 0.44, side: 0.40, lift: 0.16, vol: 0.007, part: 0.016, kamm: [0, 0, -0.7], stirn: 0.22, fall: 0.44, s0: 90, s1: 4, w: 0.0028, n: 14, clump: 0.40, sub: 0.50, frizz: 0.0004, curl: 0, welle: 0.012 },
  locken: { t: 'Locken', len: 0.078, front: 0.070, side: 0.045, lift: 0.75, vol: 0.018, kamm: [0, 0, 0.2], stirn: 0.4, fall: 0.18, s0: 90, s1: 16, w: 0.0013, n: 7, clump: 0.60, sub: 0.70, frizz: 0.0010, curl: 0.0070 },
  iro: { t: 'Iro', len: 0.01, front: 0.01, side: 0.006, lift: 1, vol: 0.003, kamm: [0, 0, 0.3], stirn: 0, fall: 0, s0: 300, s1: 60, w: 0.0012, clump: 0.55, sub: 0.6, frizz: 0.0008, curl: 0, mohawk: 0.075 },
  glatze: { t: 'Glatze', none: true },
};
const KU = 64, KV_ = 32, KC = [0, 1.688 - HC.y, 0.002 - HC.z]; // Abstandskarte des Schädels
const WIRBEL = V(0.012, 1.7585 - HC.y, -0.040 - HC.z);
export const COLORS = [['Braun', 0x24180f, 0x4a3525], ['Dunkelbraun', 0x140d09, 0x2c1f17], ['Blond', 0x6b5231, 0xb0925f], ['Schwarz', 0x0b0a0c, 0x22202a], ['Rot', 0x36140a, 0x6a3218], ['Grau', 0x5a5149, 0xb3a89a], ['Türkis', 0x0c4a52, 0x2fc0b4], ['Nachtviolett', 0x07050d, 0x2a1548], ['Silber', 0x77757c, 0xdedce4]];

export const ZITTER = { value: 0 }; // Bildnummer: der Rand der Haare flimmert fein und wird zeitlich geglättet
export class Hair {
  show(on) { this.mesh.visible = on; }
  constructor(human, scene, world, low) {
    Object.assign(this, { human, world, low }); this.max = low ? 8500 : 15000; this.G = 190;
    const n = J * this.G; this.x = feld(Float32Array, n * 3); this.o = feld(Float32Array, n * 3); this.r = feld(Float32Array, n * 3); this.sl = feld(Float32Array, this.G); this.st = feld(Float32Array, this.G * J); this.gl = feld(Float32Array, this.G + 60); this.sp = feld(Float32Array, 80); this.pk = feld(Float32Array, 24); this.on = 0;
    this.data = feld(Float32Array, J * this.G * 4); this.tex = new THREE.DataTexture(this.data, J, this.G, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    this.km = feld(Float32Array, KU * KV_); this.kt = new THREE.DataTexture(this.km, KU, KV_, THREE.RedFormat, THREE.FloatType);
    // Ein Haar: Band aus 9 Abschnitten
    const S = low ? 6 : 10, p = [], ix = []; for (let i = 0; i <= S; i++) { p.push(-1, i / S, 0, 1, i / S, 0); if (i < S) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.iR = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.iG = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.iW = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3), 3); this.iX = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.iS = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    g.setAttribute('iRoot', this.iR); g.setAttribute('iG', this.iG); g.setAttribute('iW', this.iW); g.setAttribute('iX', this.iX); g.setAttribute('iS', this.iS); g.instanceCount = 0;
    this.u = { tG: { value: this.tex }, tS: { value: this.kt }, uHead: { value: new THREE.Matrix4() }, uW: { value: 0.001 }, uN: { value: 7 }, uClump: { value: 0.3 }, uFrizz: { value: 0.002 }, uCurl: { value: 0 }, uSub: { value: 0 }, uWelle: { value: 0 }, uWet: { value: 0 }, uPx: { value: 0.001 }, uFat: { value: 1 }, uFar: { value: 0 }, uSun: { value: V(0.6, 0.5, 0.5).normalize() }, uSunC: { value: new THREE.Color(1.0, 0.80, 0.55).multiplyScalar(4.4) }, uSky: { value: new THREE.Color(0.40, 0.50, 0.64) }, uGnd: { value: new THREE.Color(0.17, 0.16, 0.12) }, uVis: { value: 1 }, uJit: ZITTER, uC0: { value: new THREE.Color(COLORS[0][1]) }, uC1: { value: new THREE.Color(COLORS[0][2]) }, uHut: { value: new THREE.Vector2(9, 0) }, uBl: { value: [new THREE.Vector4(0, -9, 0, 0), new THREE.Vector4(0, -9, 0, 0), new THREE.Vector4(0, -9, 0, 0)] }, uT: { value: 0 } };
    const VS = `
      precision highp float; precision highp sampler2D; uniform sampler2D tG,tS; uniform mat4 uHead; uniform float uN,uW,uClump,uSub,uWelle,uFrizz,uCurl,uWet,uPx,uFat,uT; uniform vec3 uSun; uniform vec2 uHut;
      attribute vec3 iRoot, iG, iW; attribute vec4 iX, iS; varying vec3 vT, vN, vP, vR; varying float vt, vTint, vE, vHo, vBr, vKl; flat varying vec4 vId;
      vec3 nd(int j, float g){ return texelFetch(tG, ivec2(clamp(j,0,${J - 1}), int(g)), 0).xyz; }
      vec3 gp(float g, float t){ float s=t*${(J - 1).toFixed(1)}; int j=int(min(floor(s),${(J - 2).toFixed(1)})); float f=s-float(j); vec3 a=nd(j-1,g),b=nd(j,g),c=nd(j+1,g),d=nd(j+2,g); if(j==0) a=b*2.-c; return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a))); }
      float schaedel(vec3 l){ vec3 d=l-vec3(0.,${KC[1].toFixed(4)},${KC[2].toFixed(4)}); float r=length(d); float u=(atan(d.x,d.z)/6.28318+.5)*64.-.5, v=acos(clamp(d.y/r,-1.,1.))/3.14159*32.-.5; vec2 a=floor(vec2(u,v)), f=vec2(u,v)-a; ivec2 A=ivec2(int(a.x),clamp(int(a.y),0,30)); f.y=clamp(v-float(A.y),0.,1.); int x0=(A.x+64)%64, x1=(A.x+65)%64; float R=mix(mix(texelFetch(tS,ivec2(x0,A.y),0).r,texelFetch(tS,ivec2(x1,A.y),0).r,f.x),mix(texelFetch(tS,ivec2(x0,A.y+1),0).r,texelFetch(tS,ivec2(x1,A.y+1),0).r,f.x),f.y); return r-R; }
      vec3 P(float t, vec3 root, vec3 g0){
        float u=t*iX.y; vec3 p=root; p+=iW.x*(gp(iG.x,u)-g0)+iW.y*(gp(iG.y,u)-nd(0,iG.y))+iW.z*(gp(iG.z,u)-nd(0,iG.z));
        float cl=mix(uClump,.93,uWet)*(.55+.45*iX.w)*smoothstep(.008,.030,length(gp(iG.x,1.)-g0)); p=mix(p, gp(iG.x,u)+(root-g0)*mix(.45,.12,uWet), cl*smoothstep(.05,1.,t)); p+=mat3(uHead)*iS.xyz*uSub*(1.-.5*cl)*smoothstep(.06,.75,t)*(.8+.2*iX.w); // feine Unterstränge laufen zusammen
        if(uWelle>0.&&iX.z>-.5){ float w=iG.x*1.7+iS.w*2.6+u*13.; p+=mat3(uHead)*vec3(cos(w),0.,sin(w))*uWelle*smoothstep(.15,.7,t)*(1.-uWet*.5); }
        float bt=1.-step(iX.z,-.5); float a=mix(iS.w*6.283,iX.x*6.283,.35), fz=(uFrizz+step(iX.z,-.5)*.0016)*(1.-uWet*.8); vec3 e=mat3(uHead)*vec3(cos(a),sin(a*1.7),sin(a));
        p+=e*fz*(sin(t*5.+a*3.)+.6*sin(t*13.+a*7.))*t;
        if(uCurl>0.&&iX.z>-.5){ float w=a*.35+iG.x*2.1+u*30.; float r=uCurl*(1.-uWet*.6)*smoothstep(0.,.25,t)*(.75+.5*iX.w); p+=mat3(uHead)*vec3(cos(w),sin(w)*.8,sin(w))*r; }
        return p; }`;
    const VM = `
      vec3 root=(uHead*vec4(iRoot,1.)).xyz, g0=nd(0,iG.x); float t=position.y; vec3 p=P(t,root,g0), T; if(uCurl>0.||uWelle>0.) T=normalize(P(min(t+.06,1.),root,g0)-P(max(t-.06,0.),root,g0)+vec3(1e-6)); else { /* glattes Haar: Richtung aus der Führungssträhne statt zwei weiterer ganzer Kurven */ float ua=max(t-.06,0.)*iX.y, ub=min(t+.06,1.)*iX.y; vec3 a=gp(iG.x,ua), b=gp(iG.x,ub); T=b-a; if(iW.y>.05) T=mix(T,gp(iG.y,ub)-gp(iG.y,ua),iW.y); T=normalize(T+vec3(1e-6)); }
      if(uHut.x<5.){ vec3 l=transpose(mat3(uHead))*(p-uHead[3].xyz), m=l-vec3(0.,${KC[1].toFixed(4)},${KC[2].toFixed(4)}); float x=schaedel(l), ob=smoothstep(uHut.x-.022,uHut.x+.002,l.y+uHut.y*l.z); p-=mat3(uHead)*normalize(m)*max(x-.0022,0.)*ob; }`;
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: VS + `
      void main(){ ${VM}
        vec3 v=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-p; float d=length(v); vec3 s=normalize(cross(T,v)); float frei=step(.990,iX.w), kz=step(iX.z,-.5), an=step(fract(iG.x)/.9,.55)*(1.-kz); float w=uW*uFat*(1.-.55*pow(t,3.))*mix(1.,.45,an)*(.75+.5*fract(iX.x*7.7))*(1.-uWet*.35)*mix(1.,.11/uW*.001,max(frei,step(iX.z,-.5))); w*=mix(.55,1.,smoothstep(.006,.026,length(gp(iG.x,1.)-g0))); w=max(w,uPx*d*mix(.62,.5,max(frei,kz)));
        if(frei>.5) p+=(root-uHead[3].xyz)*.10*t*t+vec3(sin(iX.x*40.+t*5.),cos(iX.x*31.),sin(iX.x*23.+t*7.))*.0025*t; // einzelne abstehende Haare
        p+=s*position.x*w; vT=T; vP=p; vt=t; vTint=abs(iX.z); vE=position.x; vR=iRoot; vBr=w/(uPx*d); vId=vec4(iX.x*91.7,mix(uN,1.,max(frei,kz)),iX.w,kz); vN=normalize(mat3(uHead)*(iRoot*vec3(1.6,.8,1.1)+vec3(0.,.02,0.)));
        vHo=schaedel(transpose(mat3(uHead))*(p-uHead[3].xyz))/.09; vKl=length(iS.xyz)/.0065;
        vP=(modelMatrix*vec4(p,1.)).xyz; vT=mat3(modelMatrix)*vT; vN=mat3(modelMatrix)*vN; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fragmentShader: `
      precision highp float; uniform vec3 uSun,uSunC,uSky,uGnd,uC0,uC1; uniform float uVis,uWet,uFar,uLen,uJit; uniform vec4 uBl[3]; varying vec3 vT,vN,vP,vR; varying float vt,vTint,vE,vHo,vBr,vKl; flat varying vec4 vId;
      float ha(float x){ return fract(sin(x*127.1)*43758.5453); } float gs(float b, float x){ return exp(-.5*x*x/(b*b))/(2.5066*b); }
      void main(){
        // Band in einzelne Haare zerlegen: jedes mit eigener Lage, Dicke, Länge und Farbe
        float n=vId.y, x=(vE*.5+.5)*n, k=floor(min(x,n-.001)), h0=ha(k+vId.x), h1=ha(k*3.1+vId.x+7.); float c0=k+.5+(h0-.5)*.5+.35*sin(vt*(4.+5.*h1)+h0*6.28)*step(1.5,n); float ds=(x-c0), hw=mix(.62,.40,h1)*(1.-.72*smoothstep(.50,1.,vt))*mix(1.,.62,smoothstep(.10,.0,vt)); if(n<1.5) hw=.5; float en=mix(.80,1.,h0); if(vId.w>.5) en=1.;
        float px=fwidth(x)*.6; float al=smoothstep(hw+px,hw-px*.5,abs(ds))*smoothstep(en,en-.05-.1*h1,vt); float grob=smoothstep(.30,.95,px); al=mix(al,smoothstep(.95,.55,abs(vE))*smoothstep(1.02,.80,vt),grob); if(al<.10+.80*fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(vId.x*7.)*vec2(3.1,7.7)+uJit*vec2(5.588,3.17),vec2(.06711056,.00583715))))) discard;
        vec3 V=normalize(cameraPosition-vP), L=uSun, T=normalize(vT), N=normalize(vN), B=normalize(cross(T,V)); float cy=clamp(ds/hw,-1.,1.)*(1.-grob); T=normalize(T+N*(h0-.5)*.16);
        vec3 c=mix(uC0,uC1,clamp(vt*.6+(h1-.5)*.8+(vTint-.5)*.5,0.,1.)); c*=(.74+.5*h0)*(.80+.40*ha(floor(vId.x*0.)+vTint*17.3)); float tal=smoothstep(.35,1.25,vKl)*smoothstep(.0,.5,vt); c*=mix(1.,.36,uWet);
        for(int i=0;i<3;i++) if(uBl[i].w>0.) c=mix(c,vec3(.14,.004,.005),smoothstep(uBl[i].w,uBl[i].w*.4,length(vR-uBl[i].xyz)-.004*vTint)*.9);
        // Tiefe im Haar: innen dunkel und farbiger, außen frei
        float ti=clamp(vHo*6.5+.10+vt*.38-.42*tal,0.,1.); if(vId.w>.5) ti=max(ti,.50+.3*vt); float nl=dot(N,L), sh=smoothstep(-.32,.42,nl)*mix(.18,1.,ti)*uVis, ao=mix(.16,1.,ti)*mix(.45,1.,smoothstep(0.,.3,vt));
        float sl=clamp(dot(T,L),-1.,1.), sv=clamp(dot(T,V),-1.,1.), ti0=asin(sl), tr=asin(sv), td=cos(.5*abs(tr-ti0)), th=ti0+tr; vec3 Lp=L-T*sl, Vp=V-T*sv; float cp=dot(Lp,Vp)*inversesqrt(max(1e-4,dot(Lp,Lp)*dot(Vp,Vp))), ch=sqrt(clamp(.5+.5*cp,0.,1.)); float be=mix(.24,.13,uWet);
        vec3 S=vec3(0.); float F=.046+.954*pow(1.-clamp(td*ch,0.,1.),5.); S+=vec3(gs(be,th+.07*2.)*.30*ch*F*(1.+3.2*uWet)); // Glanz der Oberfläche
        S+=pow(c,vec3(.55/td))*gs(be*.5,th-.07)*exp(-3.65*cp-3.98)*pow(1.-F,2.)*mix(.3,1.,ti)*1.4; // Durchlicht
        S+=pow(c,vec3(.8/td))*gs(be*2.,th-.28)*exp(17.*cp-16.78)*pow(1.-F,2.)*F*3.; // Glanz aus dem Inneren
        float lum=dot(c,vec3(.3,.59,.11)); vec3 ms=sqrt(max(c,vec3(0.)))*pow(max(c/max(lum,1e-3),vec3(.02)),vec3(.42-.14*sh))*(.25+.75*clamp(nl*.6+.4,0.,1.))*.085*(.25+.75*smoothstep(.0,.07,lum)); // Streuung von Haar zu Haar
        vec3 a=uSunC*vec3(.93,1.,1.12)*sh*(S+ms)*3.1416*.46; vec3 hi=mix(uGnd,uSky,clamp(N.y*.5+.5+cy*.12,0.,1.)); a+=hi*(c*.95+sqrt(c)*.045*smoothstep(-.01,.08,dot(c,vec3(.33))))*ao; vec3 R=reflect(-V,normalize(N+B*cy*.8)); float rl=pow(max(0.,1.-sv*sv),2.); a+=mix(uGnd,uSky*1.25,smoothstep(-.1,.6,R.y))*.024*rl*ao*(1.+3.*uWet);
        a*=1.-.28*abs(cy); gl_FragColor=vec4(a,al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
    if (!low) { // Haare werfen echte Schatten
      this.mesh.castShadow = true; this.mesh.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: VS + `void main(){ ${VM} vec3 s=normalize(cross(T,uSun)); p+=s*position.x*uW*.9; vT=T;vN=T;vP=p;vR=p;vt=t;vTint=0.;vE=0.;vHo=0.;vBr=1.;vKl=0.;vId=vec4(0.); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`, fragmentShader: `#include <packing>\nvoid main(){ gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }` });
    }
    this.wet = 0; this.wind = V(); this.beard = false; this.style = ''; this.hp = V(); this.hq = new THREE.Quaternion(); this.colorI = 0; if (!Hair.spaet) this.setStyle('modern');
  }
  setColor(i) { this.colorI = i % COLORS.length; const c = COLORS[this.colorI]; this.u.uC0.value.set(c[1]); this.u.uC1.value.set(c[2]); this.human.setHairColor(c[1], c[2]); return c[0]; }
  setStyle(k) {
    this.karte(); const Z = STYLES[k]; this.gl.fill(0); this.frei = Z.len > 0.12; this.style = k; this.Z = Z; let sd = 11; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const roots = []; const voll = this.max; const want = Z.none ? 0 : Math.floor(voll * (this.beard ? 0.68 : 1));
    for (let i = 0; roots.length < want && i < want * 40; i++) { const s = this.human.scalp(rnd(), rnd()); if (rnd() < s.d && !(s.p.y < 1.640 && s.p.z > -0.022)) { if (Z.mohawk) { const m = ss(0.024 - Math.abs(s.p.x), 0, 0.006); if (m <= 0 && rnd() > 0.35) continue; s.m = m; } roots.push(s); } }
    const nb = this.beard ? this.max - want : 0; let bc = 0; for (let i = 0; bc < nb && i < nb * 60; i++) { const s = this.human.beard(rnd(), rnd()); if (rnd() < s.d) { s.b = 1; roots.push(s); bc++; } }
    for (const s of roots) s.p.sub(HC);
    // Führungssträhnen: gut verteilt (Farthest-Point auf Stichprobe)
    const pickG = (list, n) => { const c = list.length > 700 ? list.filter((_, i) => i % Math.ceil(list.length / 700) === 0) : list.slice(); if (!c.length) return []; const out = [c[0]], d = c.map(o => o.p.distanceTo(c[0].p)); while (out.length < Math.min(n, c.length)) { let m = 0; for (let i = 1; i < c.length; i++) if (d[i] > d[m]) m = i; out.push(c[m]); for (let i = 0; i < c.length; i++) d[i] = Math.min(d[i], c[i].p.distanceTo(c[m].p)); } return out; };
    const gs = [...pickG(roots.filter(r => !r.b), this.beard ? 145 : this.G), ...pickG(roots.filter(r => r.b), 45)]; this.on = gs.length; const t = V(), part = Z.part, w = V(), nn = V(), kv = Z.kamm ? V(...Z.kamm) : V();
    // Wuchsrichtung: vom Wirbel weg über den Kopf, am Wirbel gedreht, oben gekämmt, am Scheitel geteilt
    const nrm = q => { const e = ELL[q.y > ELL[0][1] - 0.03 ? 0 : 1]; return nn.set((q.x - e[0]) / e[3] ** 2, (q.y - e[1]) / e[4] ** 2, (q.z - e[2]) / e[5] ** 2).normalize(); };
    const feld = (q, wz, o) => { const n = nrm(q), y = q.y + HC.y, oben = ss(y, 1.705, 1.750), vorn = ss(q.z + HC.z, 0.03, 0.085); w.copy(q).sub(WIRBEL); const r = w.length(); w.addScaledVector(n, -w.dot(n)).normalize(); o.copy(w).addScaledVector(t.crossVectors(n, w), 1.1 * Math.exp(-r / 0.022)); o.y -= 2.4 * (1 - oben); if (part !== undefined) { const s = Math.sign(wz.x - part) || 1; o.x += s * (1.0 * oben + 1.5 * vorn); o.z -= (this.frei ? 1.0 : 0.45) * vorn; } o.addScaledVector(kv, Math.max(oben, kv.z < -0.6 ? vorn * 0.9 : 0) * 1.3 * (1 - 0.6 * Math.exp(-r / 0.03))); if (wz.z + HC.z < -0.05) o.y -= 0.3; o.addScaledVector(n, -o.dot(n)); return o.normalize(); };
    const F = V();
    gs.forEach((s, g) => {
      const p = s.p.clone(), n = s.n.clone(), y0 = p.y + HC.y, front = ss(p.z + HC.z, 0.045, 0.088) * ss(y0, 1.69, 1.72), top = ss(y0, 1.70, 1.755), dy = 0.35 * Math.max(0, -p.z - 0.02); let L, d = V(), fall = Z.fall, bart = s.b;
      if (bart) { const bl = this.bartL ?? 0.016; L = bl * (0.55 + 0.35 * rnd()) + bl * 0.75 * ss(1.578 - y0, 0, 0.03); if (y0 > 1.594) L = Math.min(L, 0.014 + 0.25 * bl); const sb = Math.sign(p.x) || 1, ob = y0 > 1.594 && p.z > 0.05; d.copy(ob ? V(sb * (0.35 + 0.5 * ss(Math.abs(p.x), 0.004, 0.025)), -1, 0.05) : V(sb * 0.1, -1, 0.15)); d.addScaledVector(n, -d.dot(n)).normalize().addScaledVector(n, 0.42).normalize(); }
      else if (Z.mohawk && s.m > 0) { L = Z.mohawk * (0.75 + 0.25 * s.m) * (0.8 + 0.35 * top); d.set(0, 1, -0.25 + p.z * 1.5).normalize(); }
      else { L = lerp(Z.side, lerp(Z.len, Z.front, front), ss(y0 - dy, 1.690, 1.752)) * (Z.gleich ? 0.96 + 0.08 * rnd() : 0.88 + 0.24 * rnd()); if (Z.fade) L = lerp(Z.fade * (0.8 + 0.4 * rnd()), L, ss(y0 - dy, 1.655, 1.722)); const li = Z.lift * lerp(0.35, 1, top) * (0.75 + 0.5 * rnd()) + (Z.stirn || 0) * front; d.copy(feld(p, s.p, F)).multiplyScalar(Math.cos(li)).addScaledVector(n, Math.sin(li)).normalize(); }
      this.sl[g] = L / (J - 1); const lage = (Z.vol || 0.006) * (0.25 + 0.75 * ((g * 0.618) % 1)) * lerp(0.45, 1, top), lang = L > 0.09;
      const TS = L > 0.05 ? 6 : 2, h = this.sl[g] / TS; for (let j = 0; j < J; j++) { const q = (g * J + j) * 3, u = j / (J - 1); this.r[q] = p.x; this.r[q + 1] = p.y; this.r[q + 2] = p.z; this.st[g * J + j] = bart ? 400 : lerp(Z.s0, Z.s1, Math.pow(u, 0.6));
        for (let k = 0; k < TS; k++) { const weg = (j + (k + 1) / TS) * this.sl[g]; if (!bart && !(Z.mohawk && s.m > 0)) { const f = feld(p, s.p, F), frei = lang ? ss(1.700 - (p.y + HC.y), 0, 0.045) : 0; f.lerp(w.set((Math.sign(p.x) || 1) * 0.05, -1, s.p.z > 0.045 ? -0.12 : p.z > 0.02 ? -0.26 : p.z < -0.05 ? 0.10 : -0.10), frei).normalize(); d.lerp(f, lang ? 1 - Math.exp(-h / lerp(0.045, 0.008, Math.max(frei, 0.35))) : (0.16 + 0.30 * fall + 0.4 * frei) * (TS > 2 ? 0.55 : 0.7)); d.y -= fall * (0.25 + 0.4 * u) / TS * 2; d.normalize(); } t.copy(p).addScaledVector(d, h); if (bart) this.pushOut(t, 0.004); else if (L > 0.035) this.pushOut(t, 0.0025 + lage * Math.min(1, weg / 0.03)); d.copy(t).sub(p).normalize(); p.addScaledVector(d, h); } }
      this.gl[g] = L;
    });
    // Unterstränge: jedes Haar gehört zu einem dünnen Büschel in seiner Nähe
    const zelle = new Map(), gr = 0.0078, kc = q => Math.floor(q.x / gr) + ',' + Math.floor(q.y / gr) + ',' + Math.floor(q.z / gr); for (const r of roots) { const k0 = kc(r.p); let c = zelle.get(k0); if (!c) zelle.set(k0, c = { p: r.p.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(gr * 0.6)), id: rnd() }); r.c = c; } for (const r of roots) { let b = r.c, m = b.p.distanceToSquared(r.p); for (let i = 0; i < 6; i++) { const q = t.copy(r.p); q.setComponent(i >> 1, q.getComponent(i >> 1) + (i & 1 ? gr : -gr) * 0.6); const c = zelle.get(kc(q)); if (c && c.p.distanceToSquared(r.p) < m) { m = c.p.distanceToSquared(r.p); b = c; } } r.c = b; }
    // Sichtbare Haare an die drei nächsten Führungssträhnen binden
    const ng = gs.length, GX = Float64Array.from(gs, o => o.p.x), GY = Float64Array.from(gs, o => o.p.y), GZ = Float64Array.from(gs, o => o.p.z), GA = Uint8Array.from(gs, o => (o.b ? 1 : 0) | (Z.mohawk && o.m > 0 ? 2 : 0)), GR = Uint8Array.from(gs, o => part !== undefined && o.p.x > part ? 1 : 0); for (let i = roots.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0;[roots[i], roots[j]] = [roots[j], roots[i]]; }
    roots.forEach((s, i) => { let d0 = 81, d1 = 81, d2 = 81, g0 = 0, g1 = 0, g2 = 0; const sx = s.p.x, sy = s.p.y, sz = s.p.z, sb = s.b ? 1 : 0, sm = s.m > 0 ? 2 : 0, art = Z.mohawk ? sb | sm : sb, teil = part !== undefined && !s.b && this.frei, re = sx > part ? 1 : 0; for (let g = 0; g < ng; g++) { if (GA[g] !== art || teil && GR[g] !== re) continue; const x = GX[g] - sx, y = GY[g] - sy, z = GZ[g] - sz, d = x * x + y * y + z * z; if (d >= d2) continue; if (d < d1) { d2 = d1; g2 = g1; if (d < d0) { d1 = d0; g1 = g0; d0 = d; g0 = g; } else { d1 = d; g1 = g; } } else { d2 = d; g2 = g; } } const b = [[Math.sqrt(d0), g0], [Math.sqrt(d1), g1], [Math.sqrt(d2), g2]]; const w = b.map(o => 1 / (o[0] * o[0] + 1e-6)), W = w[0] + w[1] + w[2]; this.iR.setXYZ(i, s.p.x, s.p.y, s.p.z); this.iG.setXYZ(i, b[0][1] + 0.9 * (s.b ? 1 : Math.min(1, s.d)), b[1][1], b[2][1]); this.iW.setXYZ(i, w[0] / W, w[1] / W, w[2] / W); this.iX.setXYZW(i, rnd(), ((s.b ? 0.55 : Z.gleich ? 0.92 : 0.80) + (Z.gleich ? 0.08 : 0.20) * rnd()) * (s.b ? 1 : lerp(0.30, 1, Math.min(1, s.d * 1.05))), s.b ? -0.51 - 0.49 * rnd() : s.c.id * 0.5, rnd()); const kl = ss(this.gl[b[0][1]], 0.010, 0.040) * (0.35 + 0.65 * Math.min(1, s.d)); this.iS.setXYZW(i, (s.c.p.x - s.p.x) * kl, (s.c.p.y - s.p.y) * kl, (s.c.p.z - s.p.z) * kl, s.c.id); });
    for (const a of [this.iR, this.iG, this.iW, this.iX, this.iS]) a.needsUpdate = true; this.count = roots.length; this.u.uW.value = Z.w || 0.001; this.u.uN.value = Z.n || 7; this.u.uClump.value = Z.clump || 0; this.u.uFrizz.value = Z.frizz || 0; this.u.uCurl.value = Z.curl || 0; this.u.uSub.value = Z.sub || 0; this.u.uWelle.value = Z.welle || 0; this.human.uni.uScalp.value = Z.none ? 0.16 : Z.mohawk ? 0.45 : Z.len < 0.03 ? 0.95 : 0.82; this.fresh = true;
  }
  // Schädelform als Abstandskarte: Richtung vom Kopfinneren → Abstand der Kopfhaut
  karte() {
    const K = this.human.form.K, R = this.km, s = new Float32Array(R.length), zn = new Uint16Array(R.length); R.fill(0); for (let i = 0; i < K.length; i += 3) { if (K[i + 1] < 1.5 || K[i + 1] < 1.565 && Math.abs(K[i]) > 0.058 || Math.abs(K[i]) > 0.079 && K[i + 1] < 1.69 && K[i + 1] > 1.61) continue; const x = K[i], y = K[i + 1] - HC.y - KC[1], z = K[i + 2] - HC.z - KC[2], r = Math.hypot(x, y, z), u = (Math.atan2(x, z) / 6.28318 + 0.5) * KU, v = Math.acos(clamp(y / r, -1, 1)) / Math.PI * KV_, a = ((Math.floor(u) % KU) + KU) % KU, b = Math.min(KV_ - 1, Math.floor(v)); { const q = b * KU + a; R[q] += r; zn[q]++; } } for (let i = 0; i < R.length; i++) if (zn[i]) R[i] = R[i] / zn[i] + 0.0008;
    for (let it = 0; it < 12; it++) { s.set(R); let leer = 0; for (let v = 0; v < KV_; v++) for (let u = 0; u < KU; u++) if (!s[v * KU + u]) { let q = 0, n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = s[clamp(v + b, 0, KV_ - 1) * KU + (u + a + KU) % KU]; if (w) { q += w; n++; } } if (n) R[v * KU + u] = q / n; else leer++; } if (!leer) break; }
    for (let it = 0; it < 2; it++) { s.set(R); for (let v = 0; v < KV_; v++) for (let u = 0; u < KU; u++) { let q = s[v * KU + u] * 2, n = 2; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { q += s[clamp(v + b, 0, KV_ - 1) * KU + (u + a + KU) % KU]; n++; } R[v * KU + u] = q / n; } } this.kmx = 0; for (const r of R) this.kmx = Math.max(this.kmx, r); this.kt.needsUpdate = true;
  }
  haut(l) { const x = l.x, y = l.y - KC[1], z = l.z - KC[2], r = Math.hypot(x, y, z) || 1e-6, R = this.km; let u = (Math.atan2(x, z) / 6.28318 + 0.5) * KU - 0.5, v = Math.acos(clamp(y / r, -1, 1)) / Math.PI * KV_ - 0.5; const a = Math.floor(u), b = clamp(Math.floor(v), 0, KV_ - 2), f = u - a, g = clamp(v - b, 0, 1), A = (a + KU) % KU, B = (A + 1) % KU; this.sr = r; return (R[b * KU + A] * (1 - f) + R[b * KU + B] * f) * (1 - g) + (R[(b + 1) * KU + A] * (1 - f) + R[(b + 1) * KU + B] * f) * g; }
  pushOut(l, m = 0.003) { // l im Kopfraum aus dem Schädel schieben
    const y0 = l.y - KC[1], z0 = l.z - KC[2]; if (l.x * l.x + y0 * y0 + z0 * z0 > (this.kmx + m) ** 2) { if (!this.frei) return; } else { const q = this.haut(l) + m, r = this.sr; if (r < q) { const k = q / r; l.x *= k; l.y = KC[1] + (l.y - KC[1]) * k; l.z = KC[2] + (l.z - KC[2]) * k; } }
    if (this.frei && l.z > 0.038 && l.y < 0.045) { const a = Math.abs(l.x), g = 0.070 + m * 0.6 - 0.35 * Math.max(0, l.y - 0.02); if (a < g && a > 1e-5) { const s = Math.sign(l.x); l.x += s * (g - a) * 0.6; l.z -= (g - a) * 0.35; } } // langes Haar rahmt das Gesicht
  }
  update(dt, npc, cam, H) { dt = Math.min(dt, 1 / 24);
    const hb = npc.human.bones.head, hp = hb.position, hq = hb.quaternion; const M = this.u.uHead.value.compose(hp, hq, V(1, 1, 1)); this.u.uT.value += dt;
    if (this.fresh || this.hp.distanceTo(hp) > 0.45) { this.fresh = false; const t = V(); for (let i = 0; i < this.on * J; i++) { t.set(this.r[i * 3], this.r[i * 3 + 1], this.r[i * 3 + 2]).applyMatrix4(M); this.x.set([t.x, t.y, t.z], i * 3); this.o.set([t.x, t.y, t.z], i * 3); } this.hp.copy(hp); this.hq.copy(hq); }
    const n = clamp(Math.ceil(dt * 110), 1, this.spar > 1 ? 1 : 3), h = dt / n, wet = this.wet, p0 = this.hp.clone(), q0 = this.hq.clone(), p = V(), q = new THREE.Quaternion();
    if (dt > 1e-5) {
      // Hände, Schultern und Hals als Kugeln
      const sp = []; for (const S of ['L', 'R']) { const b = npc.human.bones['hand' + S]; if (b.position.distanceTo(hp) < 0.45) { sp.push([V(0, 0.01, 0).applyQuaternion(b.quaternion).add(b.position), 0.038], [V(0, -0.06, 0).applyQuaternion(b.quaternion).add(b.position), 0.034], [V(0, 0.1, 0).applyQuaternion(b.quaternion).add(b.position), 0.036]); } }
      const c = npc.human.bones.chest; if (this.Z.len > 0.09) for (const o of [[0.085, 0.09, -0.012, 0.078], [-0.085, 0.09, -0.012, 0.078], [0.14, 0.075, -0.01, 0.07], [-0.14, 0.075, -0.01, 0.07], [0, 0.06, -0.01, 0.125], [0, 0.2, -0.014, 0.06]]) sp.push([V(o[0], o[1], o[2]).applyQuaternion(c.quaternion).add(c.position), o[3]]);
      const gy = this.world.heightAt(hp.x, hp.z, hp.y) + 0.006, X = this.x, O = this.o, R = this.r, schnell = drin(X, O, R, this.sl, this.st, this.gl, this.km, this.sp, this.pk, this.data);
      for (let s = 1; s <= n; s++) {
        p.lerpVectors(p0, hp, s / n); q.slerpQuaternions(q0, hq, s / n); const qi = q.clone().conjugate();
        // Die Ruheform enthält die Schwerkraft schon: wirksam ist nur die Differenz zur aufrechten Haltung
        const gr = V(0, 9.81, 0).applyQuaternion(q); gr.y -= 9.81; gr.y -= wet * 7; const T = this.u.uT.value + s * h; const w = this.wind, drag = 2.6 * (1 - wet * 0.5), wl = w.length(), a = V(), l = V();
        if (schnell) { const P = this.pk; P[0] = p.x; P[1] = p.y; P[2] = p.z; P[3] = q.x; P[4] = q.y; P[5] = q.z; P[6] = q.w; P[7] = h; P[8] = w.x; P[9] = w.y; P[10] = w.z; P[11] = wet; P[12] = T % 600; P[13] = gy; P[14] = this.kmx; P[15] = this.frei ? 1 : 0; P[16] = this.low ? 1 : 0; P[17] = KC[1]; P[18] = KC[2]; P[19] = gr.x; P[20] = gr.y; P[21] = gr.z; const ns = Math.min(20, sp.length); for (let i = 0; i < ns; i++) { const c = sp[i]; this.sp[i * 4] = c[0].x; this.sp[i * 4 + 1] = c[0].y; this.sp[i * 4 + 2] = c[0].z; this.sp[i * 4 + 3] = c[1]; } kern.haar(this.on, z_(P), ns, z_(this.sp), z_(X), z_(O), z_(R), z_(this.sl), z_(this.st), z_(this.gl), z_(this.km)); continue; }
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
            if ((it === 2 || it === 0 && !this.low) && this.gl[g] > 0.035) for (let j = 1; j < J; j++) {
              const i = (b + j) * 3; l.set(X[i] - p.x, X[i + 1] - p.y, X[i + 2] - p.z).applyQuaternion(qi); this.pushOut(l, 0.0035 + (j / J) * 0.004 * (1 - wet)); l.applyQuaternion(q); X[i] = l.x + p.x; X[i + 1] = l.y + p.y; X[i + 2] = l.z + p.z;
              for (const o of sp) { const dx = X[i] - o[0].x, dy = X[i + 1] - o[0].y, dz = X[i + 2] - o[0].z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < o[1] * o[1] && d2 > 1e-8) { const z = o[1] / Math.sqrt(d2); X[i] = o[0].x + dx * z; X[i + 1] = o[0].y + dy * z; X[i + 2] = o[0].z + dz * z; O[i] += (X[i] - O[i]) * 0.3; O[i + 1] += (X[i + 1] - O[i + 1]) * 0.3; O[i + 2] += (X[i + 2] - O[i + 2]) * 0.3; } }
              if (X[i + 1] < gy) { X[i + 1] = gy; O[i] += (X[i] - O[i]) * 0.5; O[i + 2] += (X[i + 2] - O[i + 2]) * 0.5; }
            }
          }
        }
      }
      this.hp.copy(hp); this.hq.copy(hq); const D = this.data; if (schnell) kern.nachTex(this.on * J, z_(X), z_(D)); else for (let i = 0, m = this.on * J; i < m; i++) { D[i * 4] = X[i * 3]; D[i * 4 + 1] = X[i * 3 + 1]; D[i * 4 + 2] = X[i * 3 + 2]; } this.tex.needsUpdate = true;
    }
    // Weniger, dafür breitere Haare in der Ferne
    const d = cam.position.distanceTo(hp), fr = clamp(1.25 - (d - 1.2) * (this.low ? 0.25 : 0.17), this.low ? 0.24 : 0.36, 1); this.geo.instanceCount = Math.floor(this.count * fr); this.u.uFat.value = Math.min(2.6, 1 / fr) * (this.low ? 1.15 : 1); this.u.uFar.value = ss(d, 1.6, 4.2); this.u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / H; this.u.uWet.value = wet;
    let k = 0; const B = this.u.uBl.value; for (const w of npc.wounds) if (w.bone === 'head' && w.stain > 0.02 && k < 3 && npc.fx.blood) B[k++].set(w.local.x, w.local.y, w.local.z, 0.02 + 0.045 * Math.sqrt(w.stain)); for (; k < 3; k++) B[k].w = 0;
  }
}
