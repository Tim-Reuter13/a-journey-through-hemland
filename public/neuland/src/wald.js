// Nadelwald aus gescannten Bäumen (Poly Haven, CC0): nahe Zweigkarten mit Stamm, ferne drei gekreuzte Bilder. Wind, Durchlicht, Farbe je Baum.
import * as THREE from 'three';
import { nass } from '../mensch/stoffe.js';
import { bildnis } from './foto.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); let D = null;
export const wehen = { uT: { value: 0 }, uWind: { value: V() } };
export async function ladeWald() {
  const b = await new Response((await fetch('daten/wald/wald.gz')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], K = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o0 = 4 + n, netz = L => { const F = i => new Float32Array(b, o0 + L[i][0], L[i][1]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(F(0), 3)); g.setAttribute('normal', new THREE.BufferAttribute(F(1), 3)); g.setAttribute('uv', new THREE.BufferAttribute(F(2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o0 + L[3][0], L[3][1]), 1)); return g; };
  D = new Map(K.map(k => [k.n, { h: k.h, nah: netz(k.nah), fern: netz(k.fern), stamm: k.stamm && netz(k.stamm) }])); for (const k of K) { bildnis(`daten/wald/${k.n}.webp`, true, false); if (k.stamm) bildnis(`daten/wald/${k.n}_stamm.webp`, true); }
}
const WIND = `{ vec3 o=instanceMatrix[3].xyz; float w=length(uWind.xz), p=o.x*.13+o.z*.11, k=smoothstep(1.,14.,position.y); transformed.xz+=uWind.xz*.006*k*k*(1.2+sin(uT*.9+p)); #ifdef NADEL
    transformed+=vec3(sin(uT*2.3+p*9.+position.y*1.7),.6*sin(uT*3.1+position.x*2.+p*5.),cos(uT*2.+position.z*1.5+p*7.))*(.006+.0035*w)*length(position.xz);
  #endif
  }`.replace('#ifdef', '\n  #ifdef');
function nadelMat(n, atlas) {
  const m = new THREE.MeshStandardMaterial({ map: bildnis(`daten/wald/${n}.webp`, true, false), roughness: 0.75, side: THREE.DoubleSide, alphaTest: 0.45 }); m.shadowSide = THREE.DoubleSide; const kiefer = n[0] === 'k';
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, wehen, { uNass: nass }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n#define NADEL\nattribute vec3 aT; varying vec3 vT; varying float vHo,vRa; uniform float uT; uniform vec3 uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n vT=aT; vHo=position.y; vRa=length(position.xz)/(.35+max(0.,22.-position.y)*.115);\n${WIND}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying float vHo,vRa; uniform float uNass;').replace('#include <map_fragment>', `vec2 uS=vMapUv*vec2(${atlas[0]}.,${atlas[1]}.), gx=dFdx(uS), gy=dFdy(uS); float lo=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy)))); vec4 tx=texture2D(map,vMapUv); tx.a*=1.+lo*.16; diffuseColor=tx; { float l=dot(tx.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(vec3(l),tx.rgb,${kiefer ? '.75' : '.62'})*${kiefer ? 'vec3(.80,1.02,.86)' : 'vec3(.78,.98,.96)'}*vT*mix(.62,1.15,smoothstep(1.,12.,vHo))*(.86+.20*sin(vHo*${kiefer ? '2.6' : '3.7'}+6.*sin(vMapUv.x*23.)+vT.x*40.))*mix(.34,1.22,smoothstep(.10,1.05,vRa+.16*sin(vHo*5.1+vMapUv.x*31.)))*(1.-.22*uNass); }`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectSpecular*=.12; reflectedLight.directSpecular*=.12;
        #if NUM_DIR_LIGHTS > 0
        { vec3 L=directionalLights[0].direction; float b=pow(saturate(dot(normalize(vViewPosition),-L)),3.); reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.1,1.2,.5)*(.05+.45*b)*.25; }
        #endif`); }; m.customProgramCacheKey = () => 'nadel' + kiefer + atlas; return m;
}
function rindeMat(n) { const m = new THREE.MeshStandardMaterial({ map: bildnis(`daten/wald/${n}_stamm.webp`, true), roughness: 0.95, color: n[0] === 'k' ? 0xffffff : 0xc9c4c0 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, wehen); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec3 uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND}`); }; m.customProgramCacheKey = () => 'rinde'; return m; }
export class Wald { // staende: { art: [{ p, s, r, t: [r,g,b] }] }
  constructor(ziel, staende, low) {
    this.low = low; this.t = 0; this.A = []; const Q = new THREE.Quaternion(), Y = V(0, 1, 0); this.fr = new THREE.Frustum(); this.k = new THREE.Sphere(); this.PM = new THREE.Matrix4();
    for (const [n, L] of Object.entries(staende)) { if (!L.length) continue; const d = D.get(n), at = n === 'tanne1' || n === 'kiefer1' ? [1024, 2048] : [1024, 1536], N = nadelMat(n, at), mk = (g, m, ton) => { if (ton) { g = g.clone(); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(L.length * 3), 3)); } const x = new THREE.InstancedMesh(g, m, L.length); x.frustumCulled = false; x.castShadow = x.receiveShadow = true; x.count = 0; ziel.add(x); return x; }; this.A.push({ L, mats: L.map(o => new THREE.Matrix4().compose(o.p, Q.setFromAxisAngle(Y, o.r), V(o.s, o.s * (o.h || 1), o.s))), nah: mk(d.nah, N, true), fern: mk(d.fern, N, true), stamm: d.stamm && mk(d.stamm, rindeMat(n)) }); }
  }
  update(dt, cam, weit) {
    if ((this.t -= dt) > 0) return; this.t = 0.25; this.fr.setFromProjectionMatrix(this.PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = cam.position, nah = this.low ? 24 : 46;
    for (const a of this.A) { let n = 0, f = 0; const tn = a.nah.geometry.attributes.aT, tf = a.fern.geometry.attributes.aT; /* von vorn nach hinten: verdeckte Nadeln fallen vor dem Rechnen weg */ const E = a.E ||= new Float32Array(a.L.length), R = a.R ||= Uint16Array.from(a.L, (_, i) => i); for (let i = 0; i < E.length; i++) E[i] = Math.hypot(a.L[i].p.x - c.x, a.L[i].p.z - c.z); R.sort((x, y) => E[x] - E[y]); R.forEach(i => { const o = a.L[i], d = E[i]; this.k.center.set(o.p.x, o.p.y + 6, o.p.z); this.k.radius = 13; if (d > 22 && !this.fr.intersectsSphere(this.k)) return; if (d < nah) { a.nah.setMatrixAt(n, a.mats[i]); a.stamm?.setMatrixAt(n, a.mats[i]); tn.setXYZ(n++, ...o.t); } else { a.fern.setMatrixAt(f, a.mats[i]); tf.setXYZ(f++, ...o.t); } }); a.nah.count = n; a.fern.count = f; a.nah.visible = n > 0; a.fern.visible = f > 0; a.nah.instanceMatrix.needsUpdate = a.fern.instanceMatrix.needsUpdate = tn.needsUpdate = tf.needsUpdate = true; if (a.stamm) { a.stamm.count = n; a.stamm.visible = n > 0; a.stamm.instanceMatrix.needsUpdate = true; } a.fern.castShadow = weit < 260 && !(this.hoch > 0.42); a.nah.castShadow = weit < 300; }
  }
}
