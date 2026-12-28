// Haut, Stoff und Mimik im Shader. Alles entsteht rechnerisch: Poren, Äderchen, Sommersprossen, Streuung unter der Haut,
// Licht, das durch Ohren und Finger scheint, Muskelbäuche, Gesichtsfalten, Schweiß, Webstoff.
import * as THREE from 'three';

// Kachelbares 3D-Rauschen: R Gitterwert, G Porenbild, B weiches Mehrfachrauschen
let TEX = null; export function rausch() {
  if (TEX) return TEX; const n = 64, d = new Uint8Array(n * n * n * 4); let s = 1234567; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const base = new Float32Array(n * n * n); for (let i = 0; i < base.length; i++) base[i] = r();
  const c = 13, pt = Array.from({ length: c * c * c }, () => [r(), r(), r(), 0.5 + 0.5 * r()]), sm = t => t * t * (3 - 2 * t), at = (x, y, z, k) => { const q = n / k, m = v => ((Math.floor(v) % q) + q) % q, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z), g = (a, b, e) => base[(m(a) * k + 7 * k) % n + n * ((m(b) * k + 3 * k) % n + n * (m(e) * k % n))], L = (a, b, t) => a + (b - a) * t; return L(L(L(g(X, Y, Z), g(X + 1, Y, Z), u), L(g(X, Y + 1, Z), g(X + 1, Y + 1, Z), u), v), L(L(g(X, Y, Z + 1), g(X + 1, Y, Z + 1), u), L(g(X, Y + 1, Z + 1), g(X + 1, Y + 1, Z + 1), u), v), w); };
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = x + n * (y + n * z); let d1 = 9, d2 = 9; const fx = x / n * c, fy = y / n * c, fz = z / n * c, X = Math.floor(fx), Y = Math.floor(fy), Z = Math.floor(fz); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const p = pt[(X + a + c) % c + c * ((Y + b + c) % c + c * ((Z + e + c) % c))], dx = X + a + p[0] - fx, dy = Y + b + p[1] - fy, dz = Z + e + p[2] - fz, q = Math.sqrt(dx * dx + dy * dy + dz * dz); if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q; } d[i * 4] = base[i] * 255; d[i * 4 + 1] = 255 * Math.min(1, Math.max(0, (d2 - d1) * 1.1)); d[i * 4 + 2] = 255 * (at(x / 16, y / 16, z / 16, 16) * 0.5 + at(x / 8, y / 8, z / 8, 8) * 0.28 + at(x / 4, y / 4, z / 4, 4) * 0.14 + at(x / 2, y / 2, z / 2, 2) * 0.08); d[i * 4 + 3] = 255; }
  TEX = new THREE.Data3DTexture(d, n, n, n); TEX.format = THREE.RGBAFormat; TEX.wrapS = TEX.wrapT = TEX.wrapR = THREE.RepeatWrapping; TEX.minFilter = THREE.LinearMipmapLinearFilter; TEX.magFilter = THREE.LinearFilter; TEX.generateMipmaps = true; TEX.needsUpdate = true; return TEX;
}
export const NOISE = `uniform highp sampler3D uN3; float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return texture(uN3,(i+f+.5)/64.).r; } vec4 nt(vec3 x){ return texture(uN3,x); } vec4 ns(vec3 x){ return texture(uN3,x,-1.3); }`;

// Gesichtshöhen: neue Kopfform → Bezugshöhen der Masken
export const ALT = `float alt(float y){ return y>1.667?y:y>1.650?mix(1.652,1.667,(y-1.650)/.017):y>1.6205?mix(1.6285,1.652,(y-1.6205)/.0295):y>1.597?mix(1.588,1.6285,(y-1.597)/.0235):y>1.553?mix(1.543,1.588,(y-1.553)/.044):y>1.5?mix(1.5,1.543,(y-1.5)/.053):y; }`;
export const alt = y => { const P = [[1.5, 1.5], [1.553, 1.543], [1.597, 1.588], [1.6205, 1.6285], [1.65, 1.652], [1.667, 1.667]]; if (y <= 1.5 || y >= 1.667) return y; let i = 0; while (y > P[i + 1][0]) i++; return P[i][1] + (P[i + 1][1] - P[i][1]) * (y - P[i][0]) / (P[i + 1][0] - P[i][0]); };
// Mimik: Verschiebung aus der Ausdrucks-Textur (koerper.js), dazu Schwellungen ums Auge
export const MIMIK = `uniform highp sampler2D tK; uniform vec2 uKG; uniform vec3 uAuge; ${ALT}
  vec3 kf(float i, float l){ return texelFetch(tK,ivec2(int(mod(i,uKG.x)),int(floor(i/uKG.x)+l*uKG.y)),0).xyz; }
  vec3 schwell(vec3 w){ float a=abs(w.x); vec2 e=vec2(a,alt(w.y))-vec2(.036,1.659); float sw=w.x>0.?uAuge.x:uAuge.y; return w.z>.03&&w.y>1.6?normalize(vec3(w.x*.8,-.01,w.z))*.0070*sw*exp(-dot(e,e)/.00055):vec3(0.); }`;

export function hautUni(C) {
  const v4 = () => new THREE.Vector4(), c = h => new THREE.Color(h);
  return { uN3: { value: rausch() }, uW: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -9, 0, 0)) }, uC: { value: Array.from({ length: 12 }, v4) }, uI: { value: Array.from({ length: 12 }, v4) }, uPale: { value: 0 }, uRed: { value: 0 }, uScalp: { value: 0.9 }, uHairC: { value: c(0x3a2415) }, uStub: { value: 0.5 }, uBr: { value: 0 }, uBe: { value: 0 }, uNos: { value: 0 }, uCloth: { value: new THREE.Vector3() }, uFlut: { value: 0 }, uT: { value: 0 }, uWet: { value: 0 }, uSweat: { value: 0 }, uAuge: { value: new THREE.Vector3() }, uPov: { value: 0 }, uDreck: { value: new THREE.Vector2() },
    uHemd: { value: 1 }, uHose: { value: 1 }, uRock: { value: new THREE.Vector2(0, 0) }, uMim: { value: v4() }, uMin: { value: v4() }, tK: { value: null }, uKG: { value: new THREE.Vector2(256, 1) }, tHaut: { value: null }, tBrau: { value: null }, uBrau: { value: 1 }, uTon: { value: c(0xffffff) }, uFrau: { value: 0 }, uMake: { value: new THREE.Vector4() }, uMakeC: { value: new THREE.Color(0x1a0a18) }, uWaesche: { value: c(0x2a2d33) }, uFotoRauh: { value: 1 }, uZu: { value: new THREE.Vector2() }, uM: { value: new Float32Array(44) }, uAder: { value: 0 }, uGans: { value: 0 }, uWab: { value: new THREE.Vector3() }, uSonne: { value: 1 }, uFein: { value: 1 },
    uHaut: { value: c(C.skin) }, uLip: { value: c(C.lip || 0xb5655a) }, uLip0: { value: c(C.lip || 0xb5655a) } };
}

export function hautMaterial(uni) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aBl, aMi, aMw; attribute vec4 aMa, aMb, aZo, aZp, aX; attribute vec4 aUv; attribute float aKi; varying vec2 vBl; varying vec4 vHu; varying vec3 vB; varying vec4 vZo, vZp, vX; varying float vMu; flat varying float vTeil; flat varying vec3 vFl;
      uniform float uBr,uBe,uNos,uFlut,uT,uM[44],uHemd,uHose; uniform vec2 uRock; uniform vec3 uWab; ${MIMIK} vec3 gP;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vB=position; vBl=aBl; vZo=aZo; vZp=aZp; vX=aX; vHu=aUv; vTeil=floor(aZp.w*255.+.5); vFl=aMa.xyz; gP=position; vMu=0.;
      if(vTeil<.5){ // Muskelbäuche: heben sich an und nehmen ihre Normale mit
        float m1=uM[int(aMi.x+.5)], m2=uM[int(aMi.y+.5)], st=1.; gP+=objectNormal*(m1*aMw.x+m2*aMw.y)*st; objectNormal=normalize(objectNormal-(aMa.xyz*m1+aMb.xyz*m2)*100.*st); vMu=(abs(m1)*aMw.x+abs(m2)*aMw.y)*140.; }
      { // Atmung
        float tr=1.-smoothstep(.15,.215,abs(position.x)); vec3 od=normalize(vec3(position.x*.55,0.,position.z+.0001)); float fr=.45+.55*smoothstep(-.08,.1,position.z);
        float ch=exp(-pow((position.y-1.36)/.085,2.)), be=exp(-pow((position.y-1.13)/.075,2.)); gP+=od*(uBr*ch+uBe*be*smoothstep(-.02,.09,position.z))*fr*tr; gP.y+=uBr*.45*smoothstep(1.2,1.42,position.y)*(1.-smoothstep(1.46,1.5,position.y))*tr;
        if(position.y>1.610 && position.y<1.638 && position.z>.080) gP.x+=sign(position.x)*uNos*smoothstep(.004,.016,abs(position.x)); }
      if(aKi>-.5){ gP+=kf(aKi,0.)+schwell(position); objectNormal=normalize(objectNormal+kf(aKi,1.)); } gP-=objectNormal*max(.0065*aX.z*uHemd,.0095*aZo.z*uHose); if(uRock.x>.0&&position.y<1.02&&abs(position.x)<.24){ float k=smoothstep(uRock.x,uRock.x+.14,position.y)*(1.-smoothstep(.90,1.0,position.y))*uRock.y; vec2 m=vec2(sign(position.x)*.092,-.01); gP.xz=mix(gP.xz,m,k); }`)
      .replace('#include <begin_vertex>', 'vec3 transformed=gP;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      transformed+=uWab*aX.w;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vBl; varying vec4 vHu; varying vec3 vB; varying vec4 vZo, vZp, vX; varying float vMu; flat varying float vTeil; flat varying vec3 vFl; vec4 zO,zP,zX; uniform sampler2D tHaut,tBrau; uniform float uBrau; uniform float uFrau,uFotoRauh; uniform vec3 uTon,uWaesche,uLip0,uMakeC; uniform vec4 uMake;
      uniform float uScalp,uStub,uWet,uSweat,uPale,uRed,uPov,uHemd,uAder,uGans,uSonne,uT,uFein; uniform vec4 uC[12],uW[12],uI[12],uMim,uMin; uniform vec3 uHairC,uHaut,uLip,uAuge; uniform vec2 uDreck;
      float gyA=0., gBlood=0., gS=0., gDick=1., gAO=1., gH=0., gR=.5, gNaht=0., gFl2=0., gSpek=1., gFlaum=0.; vec3 gNs, gDh=vec3(0.); ${NOISE} ${ALT}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      // Haut: Streuung je Farbkanal verschieden weit, zwei Glanzanteile. Stoff: Flaum im Streiflicht.
      void RE_Koerper(const in IncidentLight directLight, const in vec3 P, const in vec3 N, const in vec3 Vw, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight o){
        vec3 L=directLight.direction; float nl=dot(N,L), ns=dot(gNs,L); vec3 wr=vec3(.21,.10,.06)*gS; vec3 nn=mix(vec3(nl),vec3(ns),vec3(.55,.25,.10)*gS), d=clamp((nn+wr)/((1.+wr)*(1.+wr)),0.,1.);
        o.directDiffuse+=directLight.color*d*BRDF_Lambert(m.diffuseColor); vec3 ir=saturate(nl)*directLight.color;
        if(gS>.5){ float a1=pow2(m.roughness*.80), a2=pow2(min(1.,m.roughness*1.30)); vec3 H=normalize(L+Vw); float nv=saturate(dot(N,Vw))+1e-3, nh=saturate(dot(N,H)), vh=saturate(dot(Vw,H)), F=.028+.972*pow(1.-vh,5.); float nls=saturate(nl); o.directSpecular+=ir*F*(D_GGX(a1,nh)*V_GGX_SmithCorrelated(a1,nls,nv)*.30+D_GGX(a2,nh)*V_GGX_SmithCorrelated(a2,nls,nv)*.70)*gSpek; float gz=1.-saturate(dot(gNs,Vw)); o.directDiffuse+=directLight.color*m.diffuseColor*gFlaum*gz*gz*gz*saturate(ns*.6+.4)*.16; }
        else { o.directSpecular+=ir*BRDF_GGX(L,Vw,N,m); } }
      #define HAUT_LICHT
      #undef RE_Direct
      #define RE_Direct RE_Koerper`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(uPov>.5){ if(vB.y>1.47 && abs(vB.x)<.14) discard; float dn=length(vViewPosition); if(dn<.17){ float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(smoothstep(.09,.17,dn)<=ig) discard; } } // Ego-Sicht: Kopf und zu nahe Arme stehen nicht im Bild
      zO=clamp(vZo,0.,1.); zP=clamp(vZp,.02,1.); zX=clamp(vX,0.,1.); float ax=abs(vB.x), y=vB.y, fa=uFein; vec4 t1=nt(vB*3.1), t2=nt(vB*11.+.37); vec3 al; gAO=clamp(zP.y,.02,1.); float vo=smoothstep(.0,.03,vB.z);
      if(vTeil<.5){ gS=1.; gDick=zP.x;
        vec4 po=nt(vB*64.), fe=nt(vB*27.+.7); float gesicht=smoothstep(1.52,1.56,y);
        vec3 foto=texture(tHaut,vHu.xy).rgb; float fl0=dot(foto,vec3(.3,.55,.15)), fl1=dot(texture(tHaut,vHu.xy,3.2).rgb,vec3(.3,.55,.15)), fd0=clamp((fl0-fl1)/(fl1+.02),-.6,.6); al=foto*uTon; float hell=clamp(fl0*1.6,.25,1.); gH+=fd0*.00075*uFotoRauh*fa; float hb=(t1.b-.5)*1.1+(t2.b-.5)*.9, me=(nt(vB*1.3+.2).b-.5); vec4 wa=(ns(vB*29.).rgb-.5).xyzz*.10+vec4(0.), g1=ns(vB*49.+.21+wa.xyz), g2=ns(vB*17.+.55); float fl=ns(vB*vec3(23.,19.,23.)+.4).b-.5, fk=ns(vB*vec3(61.,53.,61.)+.8).b-.5;
        al*=1.+me*.10; al*=mix(vec3(1.),vec3(1.07,.90,.87),clamp(hb*.6+fl*1.0+fk*.7,-1.,1.)*hell); al*=1.+fl*.08+fk*.09; // Blut und Pigment fleckig verteilt, in mehreren Größen
        al*=mix(vec3(1.),vec3(1.12,.74,.68),zO.w*.16*(.6+1.1*t2.b)*hell); { float pr=smoothstep(.42,.05,g1.g)*(.35+.65*gesicht); al*=1.-pr*.035; al*=.975+.04*po.g; } // dunkler Porengrund
        { float sp=smoothstep(.72,.84,n3(vB*230.))*smoothstep(.46,.60,t1.b+.10*gesicht*vo); al=mix(al,al*vec3(.74,.60,.48),sp*.30); float mal=smoothstep(.905,.93,n3(vB*61.+3.)); al=mix(al,vec3(.16,.075,.045),mal*.40*step(.95,n3(floor(vB*61.+3.)+.5))); float rt=smoothstep(.86,.93,n3(vB*97.+9.)); al*=mix(vec3(1.),vec3(1.06,.72,.66),rt*.42); } // Sommersprossen, Leberflecke, kleine Rötungen
        float ha=0.; { float st=smoothstep(.45,.80,nt(vB*58.+.13).r); float k=zX.x*uStub; al=mix(al,al*vec3(.66,.68,.74),k*.50); al=mix(al,uHairC*.4,k*st*.50); ha=clamp(smoothstep(.08,.85,zX.y+(nt(vB*47.).r-.5)*.55*smoothstep(.0,.2,zX.y))*uScalp,0.,1.); al=mix(al,mix(al*.4,uHairC*.42,.80),ha*.9); } // Bartschatten, Haaransatz
        al*=mix(vec3(1.),uLip/uLip0,zO.x); if(uMake.x+uMake.y+uMake.z>0.&&y>1.55){ float az=abs(vHu.z), wl=.135-1.5*(az-.47)*(az-.47); vec2 au=vec2((az-.52)*1.15,(vHu.w-wl)*(vHu.w>wl?.95:2.6)); float ld=length(au), sch=smoothstep(.36,.02,ld+(t2.b-.5)*.06)*vo; float rand=exp(-pow((vHu.w-wl-.012)/.040,2.))*smoothstep(.20,.34,az)*smoothstep(.80,.70,az); float fl=smoothstep(.045,.0,abs(vHu.w-.030-.95*max(0.,az-.70)))*smoothstep(.66,.74,az)*smoothstep(.92,.80,az); al=mix(al,uMakeC,clamp(sch*.72,0.,1.)*uMake.x); al=mix(al,vec3(.010,.007,.010),clamp(rand*.85+fl*.85,0.,1.)*uMake.x); al=mix(al,uLip*.72,zO.x*uMake.y); gR=mix(gR,.42,zO.x*uMake.y); float kn=smoothstep(.022,.0,abs(y-1.622+.55*(abs(vB.x)-.055)))*smoothstep(.034,.052,abs(vB.x))*smoothstep(.078,.06,abs(vB.x))*vo; al*=1.-kn*.30*uMake.z; } if(zO.y>.02) al*=1.+.10*zO.y;
        if(vHu.w>0.&&vHu.w<1.){ vec2 b=texture(tBrau,vec2(abs(vHu.z),vHu.w)).rg; float s=smoothstep(.0,.06,abs(vHu.z)); al=mix(al,al*mix(vec3(.62,.55,.52),uHairC*1.4+.02,.45),b.g*.62*uBrau*s); al=mix(al,uHairC*.62+vec3(.006,.004,.003),clamp(b.r*uBrau,0.,1.)*.90*s); gH+=b.r*.00012; gFl2=b.r*s; } // Augenbrauen
        // Adern: Unterarm, Bizeps, Hals, Schläfe, Handrücken
        { vec3 w=vB*vec3(1.,.55,1.); w+=(nt(vB*2.3).bgr-.5)*.05; float r1=1.-abs(2.*nt(w*2.7+.4).b-1.)*7.5; float arm=smoothstep(.27,.33,ax)*(1.-smoothstep(1.16,1.24,y)*.5)+smoothstep(1.40,1.50,y)*(1.-smoothstep(1.56,1.60,y))*.5+exp(-pow((ax-.064)/.014,2.)-pow((y-1.70)/.022,2.)); float ad=smoothstep(.15,.95,r1)*arm*(1.-zO.y); al=mix(al,al*vec3(.80,.90,.98),ad*(.32+.38*uAder)); gH+=ad*(.00018+.00085*uAder); }
        // Feinrelief: Poren, Fältchen, Lippenrillen, Gänsehaut
        float nah=smoothstep(3.6,.9,length(vViewPosition))*fa; if(nah>0.){ float e=.00045; vec3 X=vec3(e,0.,0.); vec3 q=vB*64., q1=vB*49.+.21+wa.xyz, q2=vB*vec3(23.,37.,23.)+.7, q0=vB*9.+.13; float gl=1.-zO.x, ko=mix(.6,1.,gesicht);
          vec3 g3=vec3(ns(q+X.xyy*64.).g,ns(q+X.yxy*64.).g,ns(q+X.yyx*64.).g)-ns(q).g, g5=vec3(ns(q1+X.xyy*49.).g,ns(q1+X.yxy*49.).g,ns(q1+X.yyx*49.).g)-g1.g, g4=vec3(ns(q2+X.xyy*23.).b,ns(q2+X.yxy*37.).b,ns(q2+X.yyx*23.).b)-ns(q2).b, g6=vec3(nt(q0+X.xyy*9.).b,nt(q0+X.yxy*9.).b,nt(q0+X.yyx*9.).b)-nt(q0).b;
          gDh+=(g3*.00005+g5*.00006*ko+g4*.00026+g6*.0009)/e*nah*(1.-ha*.6)*(1.-zO.y)*mix(.45,1.,gl); if(zO.x>.05){ vec3 q5=vec3(vB.x*32.,vB.y*5.,vB.z*32.); gDh+=vec3(nt(q5+vec3(e*32.,0.,0.)).b-nt(q5).b,0.,0.)*.0011/e*nah*zO.x; } if(uGans>.02){ vec3 q6=vB*21.; float g0=smoothstep(.55,.95,nt(q6).r); gH+=g0*.00035*uGans*(1.-gesicht); } }
        if(gesicht>0.&&vo>0.){ float st=smoothstep(1.700,1.712,y)*(1.-smoothstep(1.738,1.752,y))*smoothstep(.060,.030,ax)*vo; gH-=max(0.,uMin.x)*st*.0009*pow(.5+.5*sin((y+.0012*sin(vB.x*95.)+(t2.b-.5)*.004)*980.),3.); float zo=smoothstep(1.676,1.684,y)*(1.-smoothstep(1.698,1.706,y))*vo; gH-=max(0.,uMin.y)*zo*.0014*exp(-pow((ax-.0058)/.0016,2.)); gyA=alt(y); }
        gR=.66+.20*(.5-g1.g)+.22*(t2.b-.5)+.18*fl; gR-=.15*gesicht*(exp(-pow(ax/.017,2.))+.5*exp(-pow(ax/.045,2.))*smoothstep(1.69,1.71,y))*vo; gSpek=mix(.62,1.12,smoothstep(.05,.45,g1.g))*(.70+.6*t2.b); gFlaum=1.-ha; gR=mix(gR,.42+.12*fk,zO.x*.8); gR=mix(gR,.24,zO.y*.9); gR=mix(gR,.75,ha*.6); gR-=fd0*.10; gR=mix(gR,.62,gFl2*.8);
        { // Unterwäsche bleibt immer an
          float qy=-((ax-.183)*.644218-(y-1.43)*.764842), arm=smoothstep(-.055,-.075,qy)*step(.14,ax), sh=smoothstep(.7995,.8005,y+.012*sin(ax*22.)+.06*smoothstep(.05,.0,ax))*smoothstep(.9895,.9885,y)*step(ax,.27); float ob=uFrau>.5?(1.-arm)*smoothstep(1.2445,1.2455,y)*step(ax,.172-.35*max(0.,y-1.32))*max(smoothstep(1.3905,1.3895,y-.10*max(0.,ax-.07)+(vB.z<0.?-.05:0.)),step(y,1.52)*smoothstep(.0145,.0135,abs(ax-.082))):0.; float w=max(sh,ob); if(w>.01){ vec3 st=uWaesche*(.9+.2*t2.b); float rp=sin((vB.x+vB.z)*3600.)*smoothstep(1.3,.2,fwidth(vB.x+vB.z)*3600.); float bu=max(step(.9660,y)*sh,ob*step(y,1.2640)); st*=1.+rp*.10-bu*.18; al=mix(al,st,w); gS=1.-w; gR=mix(gR,.88,w); gFlaum*=1.-w; gH+=w*.0011+rp*.00004*w; gDick=mix(gDick,1.,w); } }
      } else if(vTeil<4.5){ float ti=smoothstep(.060,.100,vB.z); al=vec3(.34,.09,.075)*(.35+.65*ti); gR=.42; gS=1.; gDick=1.; gAO=max(gAO,.12+.6*ti*uMin.w); } // Mundhöhle
      else if(vTeil>7.5){ al=vec3(.55,.24,.20); gR=.3; gS=1.; gDick=1.; } // Augenhöhle
      else if(vTeil>5.5){ float ti=smoothstep(.055,.098,vB.z); if(vTeil<6.5){ al=vec3(.70,.64,.52)*(.90+.2*nt(vB*60.).b); gR=.22; gS=.5; } else { al=vec3(.52,.17,.15)*(.75+.5*nt(vB*90.).b); gR=.32; gS=1.; gH+=nt(vB*190.).r*.00025; } gDick=1.; gAO=mix(.10,.72,ti)*(.45+.55*clamp(uMin.w*1.6+uMim.x,0.,1.)); } // Zähne, Zahnfleisch, Zunge
      else { al=abs(vFl); gR=.46; gS=1.; gDick=1.; gAO=.8; al*=.6+.8*nt(vB*37.).b; gH+=nt(vB*19.).b*.0016; } // Schnittfläche
      diffuseColor.rgb=al; float vS=vTeil<.5?gS:0.;
      diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.5,.2))*vec3(1.18,1.10,.95)+.04,vS*uPale*.6);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.62,.55),vS*uRed*.7*(.35+.65*smoothstep(1.50,1.60,y)));
      diffuseColor.rgb*=1.-uWet*.45*(1.-vS)*step(vTeil,.5);
      if(y>1.45&&vS>.5){ float sw=vB.x>0.?uAuge.x:uAuge.y; vec2 e=vec2(ax-.035,(y-1.662)*1.1); float k=exp(-dot(e,e)/.0007)*sw*step(.04,vB.z); k*=.75+.5*n3(vB*190.); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.30,.08,.10),vec3(.10,.04,.12),clamp(k*1.4,0.,1.)),clamp(k*.95,0.,.85)); // Veilchen
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.68,1.),uAuge.z*.75*(smoothstep(1.46,1.56,y)*.6+zO.x*.4)); }
      { float f=smoothstep(-.03,.05,vB.z)*uDreck.x+smoothstep(.03,-.05,vB.z)*uDreck.y; if(f>.01){ float q=n3(vB*13.)*.62+n3(vB*47.)*.26+n3(vB*160.)*.12; diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.34,.25)*(.8+.4*q),clamp(smoothstep(.86-f*.42,1.04-f*.36,q)*.95,0.,.9)*(1.-vS*.5)); } }
      float nz=n3(vB*70.)*.6+n3(vB*170.)*.4;
      for(int i=0;i<12;i++){ // uW: Bindeposition+Radius, uI: Blut, Bluterguss, Verband, Laufnase
        if(uW[i].w<=0.) continue; vec3 d=vB-uW[i].xyz; float r=uW[i].w; if(dot(d,d)>.09) continue;
        float drip=d.y<0.?1.+uI[i].w*(.6+1.6*n3(vec3(vB.x*95.,0.,vB.z*95.))):1.;
        float l=length(vec3(d.x,d.y/drip,d.z)); if(uC[i].w>0.){ vec3 e=d-uC[i].xyz*clamp(dot(d,uC[i].xyz),-uC[i].w,uC[i].w); float le=length(e); l=min(l+r*.35,length(vec3(e.x,e.y/drip,e.z))*1.7); float gap=smoothstep(.0055,.0025,le+(nz-.5)*.002); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.02,.016),gap); gH-=gap*.004; }
        float br=smoothstep(r*1.5,r*.2,l+nz*r*.5)*uI[i].y; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.05,.13),br*.6*vS);
        float bl=smoothstep(r,r*.72,l+(nz-.5)*r*.9)*uI[i].x; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.165,.0050,.0042),vec3(.050,.0014,.0016),smoothstep(r*.7,0.,l)),bl*.94); gBlood=max(gBlood,bl); gH+=bl*.0005; if(uC[i].w>0.){ vec3 e=d-uC[i].xyz*clamp(dot(d,uC[i].xyz),-uC[i].w,uC[i].w); float le=length(e)+(nz-.5)*.0018; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.07,.001,.002),vec3(.50,.10,.07),smoothstep(.0015,.0048,le)),smoothstep(.0068,.005,le)*(1.-uI[i].z)); }
        if(uI[i].z>0.){ float a=abs(dot(d,normalize(vec3(sign(uW[i].x)*step(.2,abs(uW[i].x))*-.84,1.,0.)))); float bd=step(a,.034*uI[i].z)*step(length(d),.16); vec3 bc=vec3(.80,.77,.69)*(.86+.14*step(.5,fract(a*70.)))*(.9+.2*nt(vB*50.).r); bc=mix(bc,vec3(.36,.02,.02),smoothstep(.034,.012,length(d))*.7); diffuseColor.rgb=mix(diffuseColor.rgb,bc,bd); gS*=1.-bd; gR=mix(gR,.95,bd); gH+=bd*.0012; }
      }
      if(vBl.x>.01){ float q=n3(vB*48.)*.5+n3(vB*130.)*.32+n3(vec3(vB.x*210.,vB.y*26.,vB.z*210.))*.3,k=smoothstep(1.06-vBl.x*1.05,1.16-vBl.x*1.05,q+.12); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.150,.0048,.0040),vec3(.048,.0014,.0016),smoothstep(.5,.95,vBl.x)*.8+.2*q),k*.95); gBlood=max(gBlood,k); gH+=k*.0004; }
      if(vBl.y>.01){ float q=n3(vB*150.); diffuseColor.rgb*=mix(1.,.62+.75*q,vBl.y); gBlood=max(gBlood,vBl.y*(.6+.4*q)); }
      if(uSweat>.02&&vS>.5){ float tr=smoothstep(.72,.86,nt(vB*34.+vec3(0.,uT*.004,0.)).g)*smoothstep(.35,.9,uSweat)*smoothstep(1.9,.6,length(vViewPosition)); gH+=tr*.0005; gR=mix(gR,.12,tr); } // Schweißperlen`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(gR,.05,1.); roughnessFactor=mix(roughnessFactor,.16,gBlood*.85); roughnessFactor=mix(roughnessFactor,mix(.55,.24,vS),clamp(uWet*.8+uSweat*vS*(.45+.55*t2.b),0.,1.)*.85);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gNaht;')
      .replace('#include <normal_fragment_maps>', `gNs=normal; { // Relief über Bildschirmableitungen
        vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), bx=dFdx(vB), by=dFdy(vB); vec2 dh=vec2(dFdx(gH),dFdy(gH))+vec2(dot(gDh,bx),dot(gDh,by)); vec3 R1=cross(dy,normal), R2=cross(normal,dx); float fd=dot(dx,R1)*faceDirection; vec3 gr=sign(fd)*(dh.x*R1+dh.y*R2); float lg=length(gr); if(abs(fd)>0. && lg>0. && lg<1e8){ gr*=min(1.,abs(fd)*1.4/lg); vec3 nn=normal-gr/abs(fd); float q=dot(nn,nn); if(q>.05&&q<9.) normal=nn/sqrt(q); } }`)
      .replace('#include <aomap_fragment>', `if(vTeil>3.5&&vTeil<4.5||vTeil>5.5&&vTeil<7.5){ reflectedLight.indirectSpecular*=vTeil<4.5?0.:.25*gAO; reflectedLight.directSpecular*=gAO; reflectedLight.directDiffuse*=smoothstep(.0,.5,gAO); }
      { vec3 a3=gS>.5?pow(vec3(gAO),vec3(.72,1.05,1.18)):vec3(gAO); a3=mix(vec3(.10),vec3(1.),a3); reflectedLight.indirectDiffuse*=a3; float nv=saturate(dot(normal,normalize(vViewPosition))); float sao=saturate(pow(nv+gAO,2.)-1.+gAO); reflectedLight.indirectSpecular*=sao*mix(1.,.62*gSpek,step(.5,gS))*mix(1.,.55,step(.5,vTeil)*step(vTeil,1.5)); reflectedLight.directDiffuse*=mix(.62,1.,gAO); reflectedLight.directSpecular*=smoothstep(.1,.6,gAO);
        #if NUM_DIR_LIGHTS > 0
        if(gS>.5&&gDick<.9){ vec3 L=directionalLights[0].direction, Vw=normalize(vViewPosition), H=normalize(L+gNs*.35); float b=pow(saturate(dot(Vw,-H)),2.)*1.1+.35*saturate(-dot(gNs,L)); vec3 tr=exp(-gDick*vec3(7.5,24.,34.)); reflectedLight.directDiffuse+=directionalLights[0].color*uSonne*tr*vec3(1.,.42,.26)*b*.55*clamp(dot(diffuseColor.rgb,vec3(.8)),.05,1.); } // Licht durch Ohren, Nasenflügel, Finger
        #endif
      }`);
  };
  return mat;
}
