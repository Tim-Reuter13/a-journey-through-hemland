import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skipHiddenBranches } from '../src/systems/sceneMatrices.js';
import { mergeParts } from '../src/world/batching.js';

const x = o => o.matrixWorld.elements[12], tree = () => { const s = new THREE.Scene(); skipHiddenBranches(s); const a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Mesh(); s.add(a); a.add(b); b.add(c); c.position.x = 1; s.updateMatrixWorld(); return { s, a, b, c }; };

test('a moved parent carries its children, unmoved things are left alone', () => {
  const { s, a, b, c } = tree(); assert.equal(x(c), 1); a.position.x = 5; s.updateMatrixWorld(); assert.equal(x(c), 6);
  const before = b.matrixWorld.elements.slice(); s.updateMatrixWorld(); assert.deepEqual(b.matrixWorld.elements, before);
});
test('hidden branches catch up when they are seen again', () => {
  const { s, a, b, c } = tree(); b.visible = false; a.position.x = 5; s.updateMatrixWorld(); a.updateMatrix(); s.updateMatrixWorld(); assert.equal(x(c), 1);
  assert.equal(c.getWorldPosition(new THREE.Vector3()).x, 6, 'asking for a place always answers right');
  b.visible = true; s.updateMatrixWorld(); assert.equal(x(c), 6);
  b.visible = false; a.position.x = 7; s.updateMatrixWorld(true); assert.equal(x(c), 8, 'forced: everything');
});
test('siblings are not forgotten when one of them asked for the parent', () => {
  const { s, a, b, c } = tree(), d = new THREE.Mesh(); a.add(d); s.updateMatrixWorld(); a.position.x = 3; c.updateWorldMatrix(true, false); s.updateMatrixWorld(); assert.equal(x(d), 3); assert.equal(x(c), 4); assert.equal(x(b), 3);
});
test('a new parent moves an object that did not move itself', () => {
  const { s, a, c } = tree(), e = new THREE.Group(); e.position.x = 20; s.add(e); s.updateMatrixWorld(); e.add(c); s.updateMatrixWorld(); assert.equal(x(c), 21);
  a.attach(c); s.updateMatrixWorld(); assert.ok(Math.abs(x(c) - 21) < 1e-9);
});
test('the same moves as plain three.js over many random steps', () => {
  let seed = 3; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, s = new THREE.Scene(); skipHiddenBranches(s); const all = [s];
  for (let i = 0; i < 40; i++) { const o = new THREE.Group(); all[Math.floor(r() * all.length)].add(o); all.push(o); }
  for (let k = 0; k < 300; k++) {
    for (let j = 0; j < 4; j++) { const o = all[1 + Math.floor(r() * 40)]; if (r() < .3) o.visible = !o.visible; else if (r() < .5) o.rotation.y = r() * 6; else o.position.set(r(), r(), r()); if (r() < .2) o.updateWorldMatrix(true, false); if (r() < .1) o.updateMatrixWorld(); }
    s.updateMatrixWorld();
    s.traverseVisible(o => { const m = new THREE.Matrix4(); for (let p = o; p; p = p.parent) m.premultiply(new THREE.Matrix4().compose(p.position, p.quaternion, p.scale)); m.elements.forEach((v, i) => assert.ok(Math.abs(v - o.matrixWorld.elements[i]) < 1e-6)); });
  }
});
test('furniture becomes one mesh per material and keeps its shape', () => {
  const g = new THREE.Group(), wood = new THREE.MeshBasicMaterial(), iron = new THREE.MeshBasicMaterial(), box = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(box, i < 3 ? wood : iron); m.position.x = i; g.add(m); } const flame = new THREE.Mesh(box, wood); flame.name = 'flame'; g.add(flame);
  const size = new THREE.Box3().setFromObject(g); assert.equal(mergeParts(g), 2); assert.equal(g.children.length, 3); assert.ok(g.children.includes(flame)); assert.deepEqual(new THREE.Box3().setFromObject(g), size);
});
