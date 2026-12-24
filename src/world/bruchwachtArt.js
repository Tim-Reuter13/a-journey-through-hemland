import * as THREE from 'three';
import { block, blockOn, beam } from '../art/blocks.js';
import { pixelMaterial } from '../art/pixelTextures.js';

export const standing = { solid: true };
export function frame(parent, x, y, z, yaw = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = yaw; parent.add(g);
  return g;
}

const paintings = new Map();
export function pictureMaterial(file) {
  if (!paintings.has(file)) {
    const texture = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? './') + 'textures/bruchwacht/' + file + '.png');
    texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestMipmapLinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshLambertMaterial({ map: texture, alphaTest: .45, side: THREE.DoubleSide });
    material.userData.atlas = true;
    paintings.set(file, material);
  }
  return paintings.get(file);
}
export function painting(parent, file, w, h, x, y, z, yaw = 0) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w,h), pictureMaterial(file));
  face.position.set(x,y,z); face.rotation.y = yaw; face.receiveShadow = true; parent.add(face);
  return face;
}
export function pennon(parent, x, y, z, yaw = 0, size = 1) {
  const g = frame(parent,x,y,z,yaw);
  blockOn(g,.16,3.65*size,.16,'timber',0,0,0,0,standing);
  block(g,1.85*size,.12,.12,'darkPlanks',.68*size,3.45*size,0);
  painting(g,'brueckenbanner',1.25*size,2.5*size,.69*size,2.18*size,.01);
}

const jitter = n => { const h = Math.sin(n * 127.1 + 11.7) * 43758.5453; return h - Math.floor(h); };
/** Cloth on a pole high up: a long swallow-tailed flag in three pieces that droop one after the other. */
export function flag(parent, x, y, z, height = 3.6, yaw = 0, cloth = 'clothRed') {
  const g = frame(parent, x, y, z, yaw);
  blockOn(g, .16, height, .16, 'timber', 0, 0, 0); blockOn(g, .28, .28, .28, 'brass', 0, height, 0);
  block(g, .95, 1.25, .07, cloth, .55, height - .8, 0, 0, 0, -.05); block(g, .9, 1.1, .07, cloth, 1.4, height - .95, .06, 0, .15, -.14); block(g, .75, .42, .07, cloth, 2.15, height - .8, .16, 0, .25, -.22); block(g, .75, .42, .07, cloth, 2.1, height - 1.4, .12, 0, .2, -.3);
}
/** A long hanging of the band: red cloth with a black border, the painted bridge on it, torn at the foot. */
export function hanging(parent, x, y, z, w, h, yaw = 0) {
  const g = frame(parent, x, y, z, yaw);
  block(g, w + .5, .16, .16, 'darkPlanks', 0, .1, .1);
  block(g, w, h, .06, 'clothRed', 0, -h / 2, .06); for (const m of [-1, 1]) block(g, .16, h, .08, 'darkPlanks', m * (w / 2 - .04), -h / 2, .06);
  for (let i = 0; i < 4; i++) block(g, w / 4 - .04, .5 + jitter(i + h) * .9, .06, 'clothRed', (i - 1.5) * w / 4, -h - .2 - jitter(i + h) * .3, .07);
  const pw = Math.min(w * .78, h * .42); painting(g, 'brueckenbanner', pw, pw * 2, 0, -h * .46, .11);
}
/** Sharpened logs, driven side by side, bound with two rails; none like the next. */
export function palisade(parent, ax, az, bx, bz, height, groundAt, seed = 1) {
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / .46)), yaw = Math.atan2(az - bz, bx - ax);
  for (let i = 0; i < n; i++) {
    const k = (i + .5) / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, y = groundAt(x, z), h = height * (.86 + jitter(seed * 31 + i) * .26), t = .4 + jitter(seed * 7 + i) * .1;
    const log = blockOn(parent, t, h, t, i % 4 === 1 ? 'timber' : 'bark', x, y - .4, z, yaw + (jitter(i + seed) - .5) * .5);
    log.rotation.z = (jitter(i * 3 + seed) - .5) * .08; blockOn(parent, t * .62, .34, t * .62, 'logTop', x, y - .4 + h, z, yaw + .3); blockOn(parent, t * .3, .26, t * .3, 'logTop', x, y - .06 + h, z, yaw + .3);
  }
  const g = frame(parent, (ax + bx) / 2, groundAt((ax + bx) / 2, (az + bz) / 2), (az + bz) / 2, yaw);
  blockOn(g, len, height * .7, .34, 'bark', 0, 0, 0, 0, standing).visible = false;
  for (const y of [.8, height * .62]) block(g, len, .2, .2, 'darkPlanks', 0, y, .3);
}
/**
 * A stretch of curtain wall that still does its work: battered foot, courses that change stone, a string course, a parapet with
 * merlons (some lost), and inside a timber walk on posts. a → b with the ward on local +z (`inner` 1) or −z (−1).
 */
export function rampart(parent, ax, az, bx, bz, base, { height = 6, inner = 1, walk = true, seed = 1, ends = [0, 0] } = {}) {
  const len = Math.hypot(bx - ax, bz - az), g = frame(parent, ax, base, az, Math.atan2(az - bz, bx - ax)), out = -inner;
  blockOn(g, len, 1.6, 2.3, 'ashlarMossy', len / 2, -1, 0, 0, standing); blockOn(g, len, .3, 2.1, 'stoneLight', len / 2, .6, 0);
  const n = Math.max(1, Math.round(len / 3.4)), step = len / n;
  for (let i = 0; i < n; i++) {
    const x = (i + .5) * step, r = jitter(seed * 13 + i);
    blockOn(g, step + .02, height - 1.8, 1.7, r > .62 ? 'ashlar' : 'fieldstone', x, .9, 0, 0, standing);
    if (r > .78) blockOn(g, step * .55, 1.1, 1.76, 'ashlarMossy', x + step * .1, 1.4 + r, 0);
    if (i % 2) { const h = height * .72; blockOn(g, 1.1, h, 1, 'ashlar', x - step / 2, -.8, out * 1.15, 0, standing); block(g, 1.1, .9, 1, 'ashlarMossy', x - step / 2, h - .95, out * 1.0, out * .6); }
    block(g, .16, 1.25, .1, 'windowDark', x, height * .56, out * .86); block(g, .5, .16, .16, 'stoneLight', x, height * .56 + .72, out * .87);
  }
  blockOn(g, len, .32, 2.05, 'stoneLight', len / 2, height - .95, 0); blockOn(g, len, .65, 1.85, 'ashlar', len / 2, height - .65, 0, 0, standing);
  blockOn(g, len, .5, .55, 'ashlar', len / 2, height, out * .66);
  const teeth = Math.max(1, Math.round(len / 1.9));
  for (let i = 0; i < teeth; i++) { const r = jitter(seed * 5 + i * 3); if (r < .13) continue; const h = r < .3 ? .4 : 1.02; blockOn(g, 1.05, h, .6, r > .7 ? 'ashlarMossy' : 'ashlar', (i + .5) * len / teeth, height + .5, out * .66); if (h > 1) blockOn(g, 1.2, .16, .76, 'stoneLight', (i + .5) * len / teeth, height + 1.52, out * .66); }
  if (!walk) return g;
  const from = ends[0], to = len - ends[1], w = to - from, posts = Math.max(1, Math.round(w / 3.6)), z = inner * 1.55, deck = height - 1.25;
  blockOn(g, w, .16, 1.7, 'planksWeathered', (from + to) / 2, deck, z); block(g, w, .22, .22, 'timber', (from + to) / 2, deck - .1, inner * 2.25);
  for (let i = 0; i <= posts; i++) {
    const x = from + .15 + (w - .3) * i / posts; blockOn(g, .24, deck, .24, 'timber', x, 0, inner * 2.25, 0, standing); beam(g, [x, deck - 1.2, inner * 2.2], [x, deck - .1, inner * 1.05], .16, 'timber');
    blockOn(g, .14, 1.05, .14, 'timber', x, deck + .16, inner * 2.3);
  }
  block(g, w, .12, .1, 'darkPlanks', (from + to) / 2, deck + 1.1, inner * 2.3); block(g, w, .1, .08, 'darkPlanks', (from + to) / 2, deck + .65, inner * 2.3);
  return g;
}
/** Four sloping faces that meet in a point, built of overlapping courses of shingle. */
export function spire(parent, y, w, height, texture = 'slate', courses = 7) {
  for (let i = 0; i < courses; i++) { const k = i / courses, s = w * (1 - k); blockOn(parent, s, height / courses + .06, s, i % 3 === 2 ? 'woodShingle' : texture, 0, y + height * k, 0); blockOn(parent, s + .22, .12, s + .22, 'darkPlanks', 0, y + height * k - .02, 0); }
}
/**
 * A square tower. `top`: 'spire' (a steep roof over the parapet), 'open' (parapet and a deck), 'ragged' (one corner gone and
 * closed with timber). Local +x is the side it shows to the road.
 */
export function squareTower(parent, x, z, base, { w = 7, height = 11, top = 'open', seed = 1, lit = true, yaw = 0 } = {}) {
  const g = frame(parent, x, base, z, yaw), r = w / 2;
  blockOn(g, w + 1.2, 2, w + 1.2, 'ashlarMossy', 0, -1.2, 0, 0, standing); blockOn(g, w + .7, .9, w + .7, 'ashlar', 0, .8, 0, 0, standing); blockOn(g, w + .5, .26, w + .5, 'stoneLight', 0, 1.7, 0);
  const storeys = Math.max(2, Math.round(height / 4.2)), body = height - 1.9, each = body / storeys;
  for (let i = 0; i < storeys; i++) {
    const y = 1.9 + i * each; blockOn(g, w, each, w, i % 2 ? 'fieldstone' : 'ashlar', 0, y, 0, 0, standing);
    if (i) blockOn(g, w + .32, .28, w + .32, 'stoneLight', 0, y - .14, 0);
    // Corner stones, long and short in turn.
    for (let j = 0; j * .9 < each - .3; j++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const long = (j + i) % 2; blockOn(g, long ? 1.1 : .7, .82, long ? .7 : 1.1, 'stoneLight', sx * (r - (long ? .45 : .25)), y + .1 + j * .9, sz * (r - (long ? .25 : .45))); }
    // Openings: slits below, a lit window with a hood above.
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hall = i === storeys - 1 && lit && jitter(seed + nx * 3 + nz * 7) > .25, a = Math.atan2(nx, nz), f = frame(g, nx * r, y + each * .5, nz * r, a);
      if (hall) { block(f, 1.3, 1.7, .16, 'stoneLight', 0, 0, .02); block(f, .84, 1.24, .12, 'windowWarm', 0, 0, .08); block(f, .09, 1.24, .1, 'darkPlanks', 0, 0, .15); block(f, .84, .09, .1, 'darkPlanks', 0, .1, .15); block(f, 1.6, .2, .4, 'stoneLight', 0, .98, .16); }
      else { block(f, .52, 1.7, .1, 'stoneLight', 0, 0, .02); block(f, .2, 1.4, .1, 'windowDark', 0, 0, .06); }
    }
  }
  // The head of the tower stands out on corbels.
  const o = r + .5, y = height; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const u = (i - 2) * (w - .6) / 4; blockOn(g, .42, .8, .5, 'ashlar', u, y - .8, s * (r + .22)); blockOn(g, .5, .8, .42, 'ashlar', s * (r + .22), y - .8, u); }
  blockOn(g, w + 1, .34, w + 1, 'stoneLight', 0, y, 0); blockOn(g, w + .6, .1, w + .6, 'planksWeathered', 0, y + .34, 0);
  for (const s of [-1, 1]) for (const across of [0, 1]) {
    const gone = top === 'ragged' && s === 1 && across === 0;
    if (gone) { for (let i = 0; i < 12; i++) { const h = 1.5 + jitter(seed + i) * .9; blockOn(g, .34, h, .3, i % 3 ? 'planksWeathered' : 'darkPlanks', (i - 5.5) * (w + .6) / 12, y + .34, s * (o - .1)); } block(g, w + .6, .16, .14, 'timber', 0, y + 1.2, s * (o + .12)); continue; }
    const wall = frame(g, across ? s * (o - .22) : 0, y + .34, across ? 0 : s * (o - .22), across ? Math.PI / 2 : 0);
    blockOn(wall, w + 1, .75, .46, 'ashlar', 0, 0, 0);
    const teeth = Math.round((w + 1) / 1.75); for (let i = 0; i < teeth; i++) { if (top !== 'spire' && jitter(seed * 9 + i + s * 3 + across * 17) < .14) continue; const tx = (i - (teeth - 1) / 2) * (w + .1) / (teeth - 1); blockOn(wall, .95, .95, .5, i % 3 === 1 ? 'ashlarMossy' : 'ashlar', tx, .75, 0); blockOn(wall, 1.1, .14, .64, 'stoneLight', tx, 1.7, 0); }
  }
  if (top === 'spire') { for (const sx of [-1, 1]) for (const sz of [-1, 1]) blockOn(g, .34, 2.3, .34, 'timber', sx * (r - .4), y + .4, sz * (r - .4)); spire(g, y + 2.6, w + 1.5, w * .95, 'slate', 8); }
  return g;
}
// Dressed arch stones have radial joints and a proud, pale keystone.
export function arch(parent, x, y, z, yaw, width, spring) {
  const g = frame(parent,x,y,z,yaw), radius = width/2;
  for (const side of [-1,1]) {
    blockOn(g,.62,spring,.95,'ashlarMossy',side*(radius+.27),0,0,0,standing);
    blockOn(g,.84,.24,1.12,'sandstone',side*(radius+.27),spring-.23,0);
  }
  for (let i=0;i<9;i++) {
    const a = (i+.5)*Math.PI/9;
    block(g,(radius+.26)*.36,i===4?.74:.56,i===4?1.17:.96,i===4?'sandstone':'ashlar',
      Math.cos(a)*(radius+.26),spring+Math.sin(a)*(radius+.26),0,0,0,a-Math.PI/2,standing);
  }
}
// The parapet keeps its original courses where the wall stands. Missing bays have
// slumped to different heights, with blocks of coping still hanging over the joint.
export function curtain(parent, ax, az, bx, bz, heights, base) {
  const len=Math.hypot(bx-ax,bz-az), step=len/heights.length;
  const g=frame(parent, ax,base,az,Math.atan2(az-bz,bx-ax));
  heights.forEach((h,i)=>{
    const x=(i+.5)*step;
    blockOn(g,step+.025,h+1,1.55,'fieldstone',x,-1,0,0,standing);
    blockOn(g,step+.12,.26,1.74,'ashlarMossy',x,h-.16,0);
    if(h>4.4 && i%3!==1) blockOn(g,1.15,.8,1.25,'granite',x-.24,h+.09,0,0,standing);
    if(i%3===0) blockOn(g,.72,h*.72,1.95,'ashlarMossy',x-step*.3,-.12,0,0,standing);
  });
}
export function ruinTower(root,x,y,z,height,broken) {
  const g=frame(root,x,y,z);
  const stone = pixelMaterial('granite',{tint:0xbbbdbe});
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4, h=height-(broken[i]||0), side=frame(g,Math.sin(a)*3.6,0,Math.cos(a)*3.6,a);
    blockOn(side,3.12,3.1,1.04,'ashlarMossy',0,-.6,0,0,standing);
    // Narrow embrasures break up the silhouette and catch light behind the rim.
    for(const sign of [-1,1]) blockOn(side,1.32,h-2.5,.84,stone,sign*.9,2.5,0,0,standing);
    blockOn(side,3.14,.5,1.13,'ashlar',0,h-.34,0,0,standing);
    if(i%3!==2) blockOn(side,1.04,.94,.93,'granite',-.62,h+.16,0);
    if(h>8) blockOn(side,3.1,.24,1.16,'ashlarMossy',0,5.25,0);
  }
  beam(g,[-2.2,height-2,-.8],[2,height+.8,1],.32,'timber');
}
