// Himmel aus echten Himmelsfotos (Poly Haven, CC0): je nach Uhrzeit und Wetter werden zwei bis drei überblendet, das Sonnenlicht im
// Foto folgt dem Sonnenstand. Nachts kommen Sterne, Mond und Nordlicht dazu. Liefert auch Lichtfarben und Umgebungslicht.
import * as THREE from 'three';
import { rausch, NOISE } from '../mensch/haut.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils;

// Von allen benutzt, die Himmelsfarbe in eine Richtung brauchen (NOISE muss davor stehen)
export const HIMMEL = `uniform sampler2D tP0,tP1,tP2; uniform vec3 uS,uMo,uSL,uRo,uEx,uDu; uniform float uMix,uStu,uNacht,uHt;
  vec3 foto(sampler2D t,float az,float v,float l){ vec3 e=textureLod(t,vec2(az,v),l).rgb; return -2.*log(max(1.-e*e,.004)); }
  vec3 nordlicht(vec3 d){ if(uNacht<.3||d.y<.015) return vec3(0.); vec3 c=vec3(0.); float r=nt(vec3(d.xz*3.1,uHt*.01)).r*.09; for(int i=0;i<9;i++){ float f=(float(i)+r*6.)/9.; vec2 p=d.xz/(d.y+.10)*(1.+f*.55); float n=nt(vec3(p*vec2(.050,.085)+vec2(uHt*.0011,.21),uHt*.0021)).b; float k=exp(-pow((n-.50)*30.,2.)); float s=.35+1.2*pow(nt(vec3(p*1.1,uHt*.013)).b,1.6); c+=k*s*mix(vec3(.05,.60,.30),vec3(.36,.10,.55),smoothstep(.15,.95,f))*(1.-f*.72); } return c*.050*smoothstep(.3,1.,uNacht)*smoothstep(.015,.20,d.y)*smoothstep(-.75,.35,d.z); }
  vec3 himmelF(vec3 d,float l){ float az=atan(d.x,d.z)*.1591549, v=asin(clamp(d.y,0.,1.))*.63662*.996+.002; vec3 c=foto(tP0,az+uRo.x,v,l)*uEx.x; if(uMix>.002) c=mix(c,foto(tP1,az+uRo.y,v,l)*uEx.y,uMix); if(uStu>.002) c=mix(c,foto(tP2,az+uRo.z,v,l)*uEx.z,uStu); c=mix(c,uDu,smoothstep(.09,-.01,d.y)*.55); if(uNacht>.01){ float m=max(dot(d,uMo),0.); c+=uNacht*(vec3(.0016,.0034,.0080)*(1.2-.5*max(d.y,0.))+vec3(.010,.013,.018)*pow(m,14.)); c+=nordlicht(d)*(1.-.8*uStu); } return c; }`;

// Durchlässigkeit der Luft zur Sonne, gleiche Rechnung wie im Shader (für Licht- und Wolkenfarben)
export function sonnenfarbe(S, h = 0.05, dunst = 1) {
  const RE = 6360, RA = 6440, bR = [5.8e-3, 13.5e-3, 33.1e-3], bM = 5.2e-3, bO = [0.65e-3, 1.881e-3, 0.085e-3], o = [0, RE + h, 0], b = o[1] * S.y, c = o[1] * o[1] - RA * RA, t = -b + Math.sqrt(b * b - c), g = b * b - (o[1] * o[1] - RE * RE); if (S.y < 0 && g > 0) return [0, 0, 0];
  let s0 = 0, s1 = 0, s2 = 0; const n = 24; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = u * u, w = 2 * u / n, x = S.x * t * a, y = o[1] + S.y * t * a, z = S.z * t * a, H = Math.max(0, Math.hypot(x, y, z) - RE); s0 += Math.exp(-H / 8) * w * t; s1 += Math.exp(-H / 1.25) * dunst * w * t; s2 += Math.max(0, 1 - Math.abs(H - 25) / 15) * w * t; }
  return bR.map((r, i) => Math.exp(-(r * s0 + bM * 1.1 * s1 + bO[i] * s2)));
}

// Fotos: az = Lage der Sonne im Bild (0..1), k = Helligkeit, s = wie viel Sonne durchkommt
const FOTO = { tag: { az: 1227 / 2048, k: 0.56, s: 0.42 }, gold: { az: 1236 / 2048, k: 0.46, s: 1.0 }, abend: { az: 1231 / 2048, k: 0.30, s: 0.55 }, sturm: { az: 958 / 2048, k: 0.30, s: 0.06 } };
const TAG = [[0, 'abend', 0.006], [4.9, 'abend', 0.006], [6.2, 'abend', 0.75], [7.6, 'gold', 1], [9.2, 'tag', 1], [15.6, 'tag', 1], [17.2, 'gold', 1], [18.8, 'gold', 0.85], [19.7, 'abend', 0.8], [20.6, 'abend', 0.22], [21.6, 'abend', 0.006], [24, 'abend', 0.006]];
export class Himmel {
  constructor(renderer, scene, low) {
    Object.assign(this, { r: renderer, scene, low }); this.S = V(0.6, 0.3, 0.5).normalize(); this.M = V(-0.4, 0.6, -0.5).normalize(); this.L = V(0, 1, 0); this.stunde = 17; this.regen = 0; this.zeit = 0; this.am = V(); this.ho = V(); this.sonne = V(); this.nacht = 0; this.dr = 0;
    const lade = n => new Promise((ok, no) => new THREE.TextureLoader().load(`daten/himmel/${n}.webp`, t => { t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const c = document.createElement('canvas'); c.width = 8; c.height = 4; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, 8, 4); const d = g.getImageData(0, 0, 8, 4).data, mw = z => { const o = V(); for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) { const e = d[(z * 8 + i) * 4 + k] / 255; o.setComponent(k, o.getComponent(k) - 2 * Math.log(Math.max(0.004, 1 - e * e)) / 8); } return o; }; FOTO[n].oben = mw(0).add(mw(1)).multiplyScalar(0.5); FOTO[n].unten = mw(3); FOTO[n].t = t; ok(); }, undefined, no));
    this.bereit = Promise.all(Object.keys(FOTO).map(lade)).then(() => { this.u.tP2.value = FOTO.sturm.t; this.setzeZeit(this.stunde); });
    this.u = { tP0: { value: null }, tP1: { value: null }, tP2: { value: null }, uRo: { value: V() }, uEx: { value: V(1, 1, 1) }, uDu: { value: V() }, uMix: { value: 0 }, uStu: { value: 0 }, uHt: { value: 0 }, uS: { value: this.S }, uMo: { value: this.M }, uSL: { value: V() }, uNacht: { value: 0 } };
    this.tri = new THREE.BufferGeometry(); this.tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new THREE.Scene(); this.q = new THREE.Mesh(this.tri); this.q.frustumCulled = false; this.qs.add(this.q);
    const dm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...this.u, uN3: { value: rausch() }, uEnv: { value: 0 }, uBo: { value: V(0.02, 0.05, 0.06) } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=vec4(q.xy,q.w*.9999995,q.w); }',
      fragmentShader: `varying vec3 p; uniform float uEnv; uniform vec3 uBo; ${NOISE} ${HIMMEL} float hs(vec3 x){ return fract(sin(dot(x,vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){ vec3 d=normalize(p); vec3 c=himmelF(d,0.);
        if(uEnv<.5){ float ld=dot(c,vec3(.3,.6,.1)); c*=1.+.10*(nt(vec3(d.xz/(d.y+.25)*1.9,.3)).b-.5)*smoothstep(.0,.25,d.y);
          if(uNacht>.01){ float T=smoothstep(.030,.006,ld*(1.-.0))*.75+.10; T*=1.-.9*uStu; vec3 g=d*220., k=floor(g); float h=hs(k); vec3 o=fract(g)-.5; float s=step(.984,h)*smoothstep(.34,.0,length(o))*(h-.984)*62.; s*=.6+.4*sin(uHt*(2.+h*40.)+h*600.); float mw=smoothstep(.45,.0,abs(dot(d,normalize(vec3(.42,.55,-.72)))))*nt(d*1.7).b; float s2=step(.972,hs(k+7.))*smoothstep(.3,0.,length(o))*mw*.5; c+=(s*vec3(.9,.95,1.1)*.55+s2*vec3(.6,.7,1.)*.25+mw*mw*vec3(.010,.010,.016))*uNacht*T*smoothstep(.0,.2,d.y);
            float mm=dot(d,uMo); if(mm>.99985){ vec3 mx=normalize(cross(uMo,vec3(0.,1.,0.))), my=cross(mx,uMo); vec2 q=vec2(dot(d,mx),dot(d,my))/.0172; float r=length(q); float cr=nt(vec3(q*.21,.3)).b*.7+nt(vec3(q*.8,.6)).b*.3; vec3 mc=vec3(.95,.97,1.)*mix(.42,1.05,smoothstep(.35,.62,cr)); c=mix(c,mc*1.5,smoothstep(1.,.96,r)*uNacht*(1.-uStu)); } c+=vec3(.5,.6,.8)*pow(max(mm,0.),900.)*.35*uNacht*(1.-uStu); } }
        else c=mix(c,uBo,smoothstep(.03,-.06,d.y)); if(uEnv<.5) c=mix(c,uBo*.55,step(d.y,-.012)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); this.dom = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), dm); this.dom.frustumCulled = false; this.dom.renderOrder = 0.9; scene.add(this.dom);
    this.pm = new THREE.PMREMGenerator(renderer); this.es = new THREE.Scene(); this.em = new THREE.Mesh(this.dom.geometry, dm); this.es.add(this.em); this.envZ = 0;
  }
  // Bildfüllender Rechenschritt, auch von Meer und Bild benutzt
  pass(m, ziel) { const r = this.r, a = r.autoClear, s = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; this.q.material = m; r.setRenderTarget(ziel); r.render(this.qs, this.oc); r.setRenderTarget(null); r.autoClear = a; r.shadowMap.autoUpdate = s; }
  // Sonnenstand aus der Uhrzeit (6 auf, 20 unter); im Norden bleibt die Sonne tief
  setzeZeit(h) {
    this.stunde = h = (h % 24 + 24) % 24; const a = (h - 13) / 14 * Math.PI, el = Math.cos(a), sy = Math.max(-0.6, el > 0 ? el * 0.56 : el), az = 1.30 + a * 0.92, r = Math.sqrt(1 - sy * sy); this.S.set(Math.sin(az) * r, sy, Math.cos(az) * r).normalize();
    const n = (h + 12) % 24, am = (n - 13) / 14 * Math.PI, em = Math.cos(am) * 0.8, zm = 0.6 + am * 0.8; this.M.set(Math.sin(zm), Math.max(-0.4, em) * 1.1 + 0.12, Math.cos(zm)).normalize();
    let i = 0; while (i < TAG.length - 2 && TAG[i + 1][0] <= h) i++; const A = TAG[i], B = TAG[i + 1], m = smoothstep(h, A[0], B[0]), fa = FOTO[A[1]], fb = FOTO[B[1]], fs = FOTO.sturm, S = this.S, U = this.u, g = this.regen; if (!fa.t) return;
    const nah = clamp(smoothstep(g, 0.05, 0.75), 0, 1), azS = Math.atan2(S.x, S.z) / (2 * Math.PI), ro = f => f.az - azS + this.dr, ga = fa.k * A[2], gb = fb.k * B[2], tk = lerp(A[2], B[2], m); U.tP0.value = fa.t; U.tP1.value = fb.t; U.uMix.value = A[1] === B[1] ? 0 : m; U.uEx.value.set(A[1] === B[1] ? lerp(ga, gb, m) : ga, gb, fs.k * tk); U.uRo.value.set(ro(fa), ro(fb), ro(fs)); U.uStu.value = nah;
    const f = sonnenfarbe(S, 0.05, 1), t = smoothstep(S.y, -0.045, 0.02), klar = lerp(lerp(fa.s, fb.s, m), fs.s, nah); this.sonne.set(f[0], f[1], f[2]).multiplyScalar(t * klar); this.nacht = 1 - smoothstep(S.y, -0.20, -0.02); U.uNacht.value = this.nacht; U.uSL.value.copy(this.sonne);
    const mi = k => fa[k].clone().multiplyScalar(ga).lerp(fb[k].clone().multiplyScalar(gb), m).lerp(fs[k].clone().multiplyScalar(fs.k * tk), nah); this.am.copy(mi('oben')).add(V(0.003, 0.006, 0.011).multiplyScalar(this.nacht)); this.ho.copy(mi('unten')).add(V(0.003, 0.005, 0.009).multiplyScalar(this.nacht)); { const l = this.ho.x * 0.3 + this.ho.y * 0.6 + this.ho.z * 0.1; U.uDu.value.copy(this.ho).lerp(V(l * 0.96, l, l * 1.06), 0.45); }
  }
  sofort() { this.setzeZeit(this.stunde); this.umgebung(); }
  umgebung() { const U = this.em.material.uniforms, tm = this.r.toneMapping; U.uEnv.value = 1; U.uBo.value.copy(this.ho).multiplyScalar(0.16); this.r.toneMapping = THREE.NoToneMapping; const t = this.pm.fromScene(this.es, 0.02, 0.1, 2000); this.r.toneMapping = tm; this.env?.dispose(); this.env = t; this.scene.environment = t.texture; U.uEnv.value = 0; U.uBo.value.set(0.06, 0.09, 0.11).multiply(this.am).multiplyScalar(2.2); this.envZ = 0; }
  update(dt, wind, cam) { this.zeit += dt; this.dr += dt * 0.00012; this.u.uHt.value = this.zeit; this.envZ += dt; if (this.envZ > 14) this.umgebung(); this.dom.position.copy(cam.position); this.L.copy(this.S.y > -0.03 ? this.S : this.M); }
}
