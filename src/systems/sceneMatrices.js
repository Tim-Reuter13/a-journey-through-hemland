import { Object3D } from 'three';

// three.js works out the matrices of every object anew each frame, also of the thousands that never move and of whole towns that
// are hidden because they are far away. Here an object's matrix is only made again when its place, turn or size (or its parent)
// changed, and the renderer's own pass leaves hidden branches alone: they catch up the moment they are seen again.
//
// Why nothing goes stale: `matrixWorldNeedsUpdate` is set on every real change and only cleared by updateMatrixWorld(), which then
// hands the change to all children. A hidden branch keeps (or gets) the flag, so the first visible pass renews it whole.
const base = Object3D.prototype, compose = base.updateMatrix, updateWorld = base.updateMatrixWorld, add = base.add;
let skipHidden = false;

base.updateMatrix = function () {
  const p = this.position, q = this.quaternion, s = this.scale, m = this._made;
  if (m && m[0] === p.x && m[1] === p.y && m[2] === p.z && m[3] === q._x && m[4] === q._y && m[5] === q._z && m[6] === q._w && m[7] === s.x && m[8] === s.y && m[9] === s.z) return;
  const made = m || (this._made = new Array(10).fill(0));
  made[0] = p.x; made[1] = p.y; made[2] = p.z; made[3] = q._x; made[4] = q._y; made[5] = q._z; made[6] = q._w; made[7] = s.x; made[8] = s.y; made[9] = s.z;
  compose.call(this);
};
base.updateMatrixWorld = function (force) {
  if (skipHidden && !this.visible) { if (force) this.matrixWorldNeedsUpdate = true; return; }
  updateWorld.call(this, force);
};
// A new parent moves an object even if its own place stays the same.
base.add = function (...objects) { for (const o of objects) if (o?.isObject3D) o.matrixWorldNeedsUpdate = true; return add.apply(this, objects); };

/** Lets the per-frame pass over this scene (renderer.render) skip hidden branches; updateMatrixWorld(true) still reaches everything. */
export function skipHiddenBranches(scene) {
  scene.updateMatrixWorld = function (force) {
    if (force) return base.updateMatrixWorld.call(this, true);
    skipHidden = true;
    try { base.updateMatrixWorld.call(this); } finally { skipHidden = false; }
  };
}
