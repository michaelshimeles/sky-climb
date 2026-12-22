import * as THREE from 'three';
import { BONES, REST } from './rig.ts';

/** Joint positions and turns of every bone in object space. Turns are measured from the rest pose. */
export interface Joints { pos: THREE.Vector3[]; rot: THREE.Quaternion[]; /** Height scale of the eyes, for blinking. */ blink: number }
export const newJoints = (): Joints => ({ pos: REST.map((p) => new THREE.Vector3(...p)), rot: REST.map(() => new THREE.Quaternion()), blink: 1 });

/** The animation writes bone matrices straight into the texture, so three.js has no bone tree to walk. */
class DirectSkeleton extends THREE.Skeleton {
  constructor() { super(BONES.map(() => new THREE.Bone()), BONES.map(() => new THREE.Matrix4())); }
  override update(): void { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}

const EYES = BONES.indexOf('eyes');

export function heroMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bindMode = 'detached';
  mesh.bind(new DirectSkeleton(), new THREE.Matrix4());
  mesh.boundingSphere = geometry.boundingSphere!.clone();
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function writeSkin(mesh: THREE.SkinnedMesh, j: Joints): void {
  const m = mesh.skeleton.boneMatrices!;
  for (let b = 0, o = 0; b < BONES.length; b++, o += 16) {
    const q = j.rot[b]!, p = j.pos[b]!, r = REST[b]!;
    const x2 = q.x + q.x, y2 = q.y + q.y, z2 = q.z + q.z;
    const xx = q.x * x2, xy = q.x * y2, xz = q.x * z2, yy = q.y * y2, yz = q.y * z2, zz = q.z * z2, wx = q.w * x2, wy = q.w * y2, wz = q.w * z2;
    const s = b === EYES ? j.blink : 1;
    m[o] = 1 - yy - zz; m[o + 1] = xy + wz; m[o + 2] = xz - wy; m[o + 3] = 0;
    m[o + 4] = (xy - wz) * s; m[o + 5] = (1 - xx - zz) * s; m[o + 6] = (yz + wx) * s; m[o + 7] = 0;
    m[o + 8] = xz + wy; m[o + 9] = yz - wx; m[o + 10] = 1 - xx - yy; m[o + 11] = 0;
    m[o + 12] = p.x - (m[o]! * r[0] + m[o + 4]! * r[1] + m[o + 8]! * r[2]);
    m[o + 13] = p.y - (m[o + 1]! * r[0] + m[o + 5]! * r[1] + m[o + 9]! * r[2]);
    m[o + 14] = p.z - (m[o + 2]! * r[0] + m[o + 6]! * r[1] + m[o + 10]! * r[2]);
    m[o + 15] = 1;
  }
}
