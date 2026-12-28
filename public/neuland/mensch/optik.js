// Haut- und Augenoptik nach Humanoit (https://github.com/azakhary/humanoit), auf unsere Leute und unser Licht umgebaut.
// MIT License, Copyright (c) 2026 Avetis Zakharyan and Humanoit contributors – voller Text in daten/auge/LICENSE-Humanoit.txt.
// Übernommen: Streuprofil als Tafel (Winkel × Krümmung), Hautrelief-Kachel, Irisfasern, Lederhaut, Hornhautbrechung, Lidschatten, Tränenfilm.
// Texturen daraus einmal vorgerechnet: werkzeug/auge.mjs → daten/auge/*.webp
import * as THREE from 'three';

// Streuung im Gewebe: sechs Gaußprofile (d'Eon u. a., GPU Gems 3), über eine gekrümmte Fläche aufsummiert. Gespeichert ist nur der Unterschied zu glattem Lambert
const PROFIL = [[0.080, 0.233, 0.455, 0.649], [0.220, 0.100, 0.336, 0.344], [0.432, 0.118, 0.198, 0], [0.753, 0.113, 0.007, 0.007], [1.411, 0.358, 0.004, 0], [2.722, 0.078, 0, 0]];
let TAFEL = null; export function streuTafel() {
  if (TAFEL) return TAFEL; const W = 129, H = 65, d = new Uint16Array(W * H * 4), h = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++) { const kr = 1.5 * (j / (H - 1)) ** 2, S = []; for (const [s, r, g, b] of PROFIL) for (let i = -24; i <= 24; i++) { const t = i / 6, a = kr * s * t; if (Math.abs(a) > Math.PI) continue; const w = Math.exp(-0.5 * t * t); S.push([Math.cos(a), Math.sin(a), w * r, w * g, w * b]); }
    for (let i = 0; i < W; i++) { const c = i * 2 / (W - 1) - 1, s = Math.sqrt(1 - c * c), c0 = Math.max(0, c); let r = 0, g = 0, b = 0, rw = 0, gw = 0, bw = 0; for (const [x, y, wr, wg, wb] of S) { const e = Math.max(0, x * c + y * s) - c0; r += e * wr; g += e * wg; b += e * wb; rw += wr; gw += wg; bw += wb; } const k = (j * W + i) * 4; d[k] = h(r / rw); d[k + 1] = h(g / gw); d[k + 2] = h(b / bw); } }
  TAFEL = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); TAFEL.magFilter = TAFEL.minFilter = THREE.LinearFilter; TAFEL.needsUpdate = true; return TAFEL;
}
const T = {}; const lade = (n, wdh, farbe) => T[n] ||= (() => { const t = new THREE.TextureLoader().load('daten/auge/' + n + '.webp'); t.wrapS = t.wrapT = wdh ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 4; if (farbe) t.colorSpace = THREE.SRGBColorSpace; return t; })();
export const optikUni = () => ({ tStreu: { value: streuTafel() }, tRelief: { value: lade('relief', 1) }, uLipG: { value: 0.35 }, uPor: { value: 1 }, uOel: { value: 1 }, uSpr: { value: 1 }, uRot2: { value: 1 } });

// ── Haut ──
export const HAUT_KOPF = `uniform sampler2D tStreu,tRelief; uniform float uLipG,uPor,uOel,uSpr,uRot2; varying float vKr; float gLip=0., gOel=0., gHoh=0.;
  vec3 streu(float c, vec3 k){ vec3 u=(sqrt(clamp(k/1.5,0.,1.))*64.+.5)/65.; float x=(c*64.+64.5)/129.; return vec3(texture(tStreu,vec2(x,u.r)).r,texture(tStreu,vec2(x,u.g)).g,texture(tStreu,vec2(x,u.b)).b); }
  // Kachel von 55 mm aus drei Richtungen: xyz Gefälle, w Vertiefung
  vec4 relief(vec3 p, float m){ vec3 dx=dFdx(p), dy=dFdy(p); float fu=max(length(dx),length(dy)); float fa=1.-smoothstep(.00030,.0011,fu); if(fa<=0.) return vec4(0.); vec3 w=abs(cross(dx,dy)); w/=max(1e-16,max(w.x,max(w.y,w.z))); w*=w; w*=w; w/=max(1e-6,w.x+w.y+w.z); float f=m/.055; vec3 q=p*f; dx*=f; dy*=f; vec3 a=textureGrad(tRelief,q.zy+.32,dx.zy,dy.zy).rgb,b=textureGrad(tRelief,q.xz-.08,dx.xz,dy.xz).rgb,c=textureGrad(tRelief,q.xy,dx.xy,dy.xy).rgb; const float n=128./255.; return vec4(vec3(0.,a.g-n,a.r-n)*w.x+vec3(b.r-n,0.,b.g-n)*w.y+vec3(c.r-n,c.g-n,0.)*w.z,dot(vec3(a.b,b.b,c.b),w))*fa; }`;
export const HAUT_LICHT = `
      // Haut: Streuung aus der Tafel (Rot läuft weit in den Schatten, Blau kaum), Gewebeglanz und Ölfilm, Lippen mit feuchtem Überzug. Stoff: Flaum im Streiflicht.
      void RE_Koerper(const in IncidentLight directLight, const in vec3 P, const in vec3 N, const in vec3 Vw, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight o){
        vec3 L=directLight.direction; float nl=dot(N,L), ns=clamp(dot(gNs,L),-1.,1.);
        if(gS>.5){ float n0=saturate(nl); vec3 weit=max(vec3(0.),vec3(max(ns,0.))+streu(ns,vec3(clamp(vKr*1.5,.012,1.4))*vec3(1.35,1.05,.9))); vec3 d=n0+(weit-n0)*vec3(.92,.70,.52); o.directDiffuse+=directLight.color*d*BRDF_Lambert(m.diffuseColor);
          vec3 ir=n0*directLight.color, H=normalize(L+Vw); float nv=saturate(dot(N,Vw))+1e-3, nh=saturate(dot(N,H)), vh=saturate(dot(Vw,H)), F=.030+.970*pow(1.-vh,5.); float a1=pow2(clamp(m.roughness*.62,.24,.55)), a2=pow2(min(1.,m.roughness*1.12)); float w=clamp((.16+.42*gOel)*uOel,0.,.80);
          float sp=D_GGX(a1,nh)*V_GGX_SmithCorrelated(a1,n0,nv)*w+D_GGX(a2,nh)*V_GGX_SmithCorrelated(a2,n0,nv)*(1.-w); sp*=gSpek*(1.-.75*gHoh)*(.55+.45*uOel); if(gLip>.01){ float a3=pow2(clamp(.50-.30*uLipG,.18,.5)), fl=gLip*(.25+.75*uLipG); sp=mix(sp,D_GGX(a3,nh)*V_GGX_SmithCorrelated(a3,n0,nv)*1.15,fl); } o.directSpecular+=ir*F*sp;
          float gz=1.-saturate(dot(gNs,Vw)); o.directSpecular+=directLight.color*gz*gz*gz*(.14+.86*max(ns,0.))*.028*gFlaum; }
        else { vec3 nn=vec3(nl); o.directDiffuse+=directLight.color*saturate(nn)*BRDF_Lambert(m.diffuseColor); o.directSpecular+=saturate(nl)*directLight.color*BRDF_GGX(L,Vw,N,m); } }`;

// ── Auge ── Maße in Millimetern, Iris in der Ebene der Regenbogenhaut
export const AUGE_UNI = () => ({ tIris: { value: lade('iris') }, tSkl: { value: lade('sklera', 0, 1) } });
export const AUGE_KOPF = `varying vec3 vO,vKam; varying vec2 vLi; uniform sampler2D tIris,tSkl; uniform float uPup,uRot,uS,uMus,uFeucht; uniform vec3 uIris,uIris2,uLidB,uHautF; uniform vec2 uZu,uSpan,uLider[17]; float gC=0., gOb=0., gUn=0., gQu=0., gOff=1., gEck=1.; vec3 gCap; vec2 gIr; const float RI=5.95; float gau(float x){ return exp(-x*x); }`;
export const AUGE_FARBE = `{ vec3 mm=vO*1118.; vec2 q=mm.xy; float r=length(q)/RI; gC=(1.-smoothstep(.86,1.07,r))*step(0.,mm.z); vec3 V=normalize(vKam-vO); vec2 dome=q/(RI*1.39); gCap=normalize(vec3(dome,sqrt(max(.01,1.-dot(dome,dome)))));
          // Hornhaut bricht den Blick auf die tiefer liegende Iris; am flachen Rand bleibt der Weg im Auge
          vec3 ra=refract(-V,gCap,1./1.376), ax=refract(vec3(0.,0.,-1.),gCap,1./1.376); vec2 weg=(ra.xy/max(.32,-ra.z)-ax.xy/max(.32,-ax.z))*2.9*max(0.,1.-r*r); if(dot(weg,weg)>1e-6){ vec2 di=normalize(weg); float d=dot(q,di), re=max(.001,sqrt(max(0.,d*d+RI*RI-dot(q,q)))-d); weg*=inversesqrt(1.+dot(weg,weg)/(re*re)); }
          vec2 ip=(q+weg)/RI; float ri=length(ip); gIr=ip; float pu=clamp(uPup*1118./RI,.12,.75); float rr=mix(.25,1.,clamp((ri-pu)/(1.-pu),0.,1.)); vec2 di=ip/max(ri,1e-4); vec2 ka=vec2(mod(uMus,2.),floor(uMus*.5)); vec3 f=textureGrad(tIris,(clamp(di*rr*.5*.985+.5,.004,.996)+ka)*.5,dFdx(q)/RI*.25,dFdy(q)/RI*.25).rgb;
          float hell=dot(uIris,vec3(.3,.55,.15)); vec3 ic=uIris*(.10+1.75*f.r*f.r+.55*f.g*f.r); ic=mix(ic,uIris2*(.25+1.5*f.r),(1.-smoothstep(.30,.62,rr+.18*(f.g-.6)))*.62); ic=mix(ic,vec3(dot(ic,vec3(.3,.55,.15))),.10); ic*=.42+.72*f.g; ic*=1.-.80*smoothstep(.76,1.0,ri+.05*(f.r-.5)); ic*=1.-.45*gau((rr-.25)/.07);
          vec3 co=mix(vec3(.0035,.003,.003),ic,smoothstep(pu-.022,pu+.030,ri+(.5-f.r)*.05));
          vec3 sk=texture(tSkl,q/36.6+.5).rgb; sk*=mix(vec3(1.),uHautF/max(.05,max(uHautF.r,max(uHautF.g,uHautF.b))),.16); float lu=dot(sk,vec3(.3,.55,.15)); sk=mix(sk,vec3(lu),.30-.30*uRot); sk*=mix(vec3(1.),vec3(1.,.62,.56),uRot*.55); sk*=1.12;
          diffuseColor.rgb=mix(sk,co,gC); diffuseColor.rgb*=1.-.42*gau((r-1.0)/.075);
          // Lider, Wimpern und Augenwinkel nehmen Licht weg
          gQu=clamp((vLi.x*uS-uSpan.x)/uSpan.y,0.,.9999); float sl=gQu*16.; int il=int(sl); vec2 li=mix(uLider[il],uLider[il+1],fract(sl)); float o0=mix(li.x-uLidB.y,li.y+uLidB.z,uLidB.x), u0=li.y+uLidB.z; gOb=o0-vLi.y; gUn=vLi.y-u0; gOff=smoothstep(.12,2.8,o0-u0); gEck=smoothstep(.015,.26,gQu)*(1.-smoothstep(.80,1.,gQu));
          float kn=(.13+.87*smoothstep(-.8,4.4,gOb))*(.36+.64*smoothstep(-.2,1.7,gUn))*mix(.50,1.,gEck); diffuseColor.rgb*=kn*mix(vec3(1.20,.72,.68),vec3(1.),gEck); }`;
export const AUGE_NORMAL = `mat3 aF=mat3(vA0,vA1,vA2); vec3 nK=normalize(mix(normal,normalize(aF*gCap),gC)); normal=normalize(mix(normal,normalize(aF*vec3(-gIr*.30,1.)),gC));`;
export const AUGE_GLANZ = `{ vec3 Vv=normalize(vViewPosition), Rf=reflect(-Vv,nK); float fr=.024+.976*pow(1.-saturate(dot(nK,Vv)),5.); float si=smoothstep(-.30,.62,gOb)*smoothstep(-.20,.60,gUn)*gOff; vec3 gl=vec3(0.), fo=vec3(0.), fi=vec3(0.); vec3 ob=viewMatrix[1].xyz; ob=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);
        #ifdef USE_ENVMAP
        gl+=getIBLRadiance(Vv,nK,.04)*3.1;
        #endif
        #if NUM_DIR_LIGHTS > 0
        { vec3 L=directionalLights[0].direction, po=directionalLights[0].color; float sc=1.;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          sc=receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]):1.;
          #endif
          po*=sc; float c=dot(Rf,L); gl+=po*(smoothstep(.9925,.9965,c)*22.+exp((c-1.)*60.)*.9); vec3 so=L*aF; fo+=po*smoothstep(.08,.48,-dot(gIr,so.xy))*max(0.,so.z)*gau((length(gIr)-.66)/.22); fi+=po*max(0.,dot(L,ob))*.20; }
        #endif
        #if NUM_POINT_LIGHTS > 0
        for(int i=0;i<NUM_POINT_LIGHTS;i++){ vec3 d=pointLights[i].position+vViewPosition; float l=length(d); vec3 po=pointLights[i].color*getDistanceAttenuation(l,pointLights[i].distance,pointLights[i].decay); float c=dot(Rf,d/l); gl+=po*(smoothstep(.985,.993,c)*14.+exp((c-1.)*60.)*.7); vec3 so=(d/l)*aF; fo+=po*smoothstep(.08,.48,-dot(gIr,so.xy))*max(0.,so.z)*gau((length(gIr)-.66)/.22); fi+=po*.12; }
        #endif
        #ifdef USE_ENVMAP
        fi+=getIBLRadiance(Vv,ob,.5)*.30;
        #endif
        float un=gUn-.20-.04*sin(41.*gQu), aa=max(.05,.55*fwidth(gUn)); float men=gau(un/(.075+aa))*.12/(.075+aa)+.12*gau((un-.12)/(.24+aa));
        outgoingLight=totalDiffuse*mix(1.,.86,gC)+diffuseColor.rgb*fo*gC*.42+si*mix(.30,1.,gC)*min(.24,fr)*gl*uFeucht+gOff*men*fi*gEck*uFeucht*(.7+.2*sin(127.*gQu)); }
        #include <opaque_fragment>`;
