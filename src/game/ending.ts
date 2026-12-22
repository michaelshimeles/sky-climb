import * as THREE from 'three';
import type { CharacterPose, V3 } from '../shared/types.ts';

const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** The kite, as seen in flight: two spars, four stitched panels and a tail of bows. Its nose points up, its face toward +Z. */
export function makeKite(size = 1.75): { group: THREE.Group; tail: THREE.Object3D[] } {
  const group = new THREE.Group();
  const top: V3 = [0, size, 0], bottom: V3 = [0, -size * 1.25, 0], left: V3 = [-size * 0.86, size * 0.35, 0], right: V3 = [size * 0.86, size * 0.35, 0], mid: V3 = [0, size * 0.35, 0.16 * size];
  const panel = (a: V3, b: V3, c: V3, color: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.75, emissive: color, emissiveIntensity: 0.18 })));
  };
  panel(top, left, mid, 0xd8322a); panel(top, mid, right, 0xb9241f); panel(left, bottom, mid, 0xb9241f); panel(mid, bottom, right, 0xe04a37);
  const spar = (a: V3, b: V3) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, d.length(), 6), new THREE.MeshStandardMaterial({ color: 0xe3cfa2, roughness: 0.7 }));
    m.position.copy(A).add(B).multiplyScalar(0.5); m.position.z -= 0.02;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    group.add(m);
  };
  spar(top, bottom); spar(left, right);
  const bow = new THREE.BufferGeometry();
  bow.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, -0.2, 0.1, 0.03, -0.2, -0.1, -0.03, 0, 0, 0, 0.2, -0.1, 0.03, 0.2, 0.1, -0.03]), 3));
  bow.computeVertexNormals();
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xf3e6c8, side: THREE.DoubleSide, roughness: 0.8 });
  const tail = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(bow, bowMat); group.add(m); return m; });
  group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  return { group, tail };
}

/**
 * After the finish the kite pulls free and carries the player down around the whole tower, past everything they climbed, and sets them
 * down in Tin Town.
 */
export class EndingFlight {
  readonly group = new THREE.Group();
  readonly seconds = 74;
  private readonly kite = makeKite();
  private readonly string: THREE.Line;
  private readonly from = new THREE.Vector3();
  private readonly pos = new THREE.Vector3();
  private readonly prev = new THREE.Vector3();
  private readonly cam = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly startAngle: number;
  private readonly startRadius: number;
  t = 0;

  constructor(start: V3, private readonly land: V3, camera: THREE.Vector3) {
    this.from.set(...start);
    this.pos.copy(this.from); this.prev.copy(this.from); this.cam.copy(camera);
    this.look.set(start[0], start[1] + 1.4, start[2]);
    this.startAngle = Math.atan2(camera.z - start[2], camera.x - start[0]);
    this.startRadius = 1;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    this.string = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xc92a24 }));
    this.string.frustumCulled = false;
    this.group.add(this.kite.group, this.string);
  }

  get done(): boolean { return this.t >= this.seconds; }

  private place(u: number, out: THREE.Vector3): THREE.Vector3 {
    // Lift off, swing out wide, spiral down three and a half turns, then come in to land.
    const lift = ease(u / 0.06), wide = ease((u - 0.03) / 0.14), home = ease((u - 0.9) / 0.1);
    const angle = this.startAngle + ease(u) * Math.PI * 7;
    const r = (this.startRadius + (86 - this.startRadius) * wide) * (1 - home);
    const down = Math.max(0, (u - 0.07) / 0.93);
    const y = this.from.y + lift * 9 - (this.from.y + 9 - this.land[1]) * (0.12 * down + 0.88 * ease(down));
    out.set(this.from.x * (1 - wide) + Math.cos(angle) * r, y, this.from.z * (1 - wide) + Math.sin(angle) * r);
    return out.lerp(new THREE.Vector3(this.land[0], Math.max(this.land[1], y), this.land[2]), home);
  }

  /** Advances the flight. Returns the pose for the character and where the camera goes. */
  update(dt: number): { pose: CharacterPose; camera: THREE.Vector3; look: THREE.Vector3 } {
    this.t = Math.min(this.seconds, this.t + dt);
    const u = this.t / this.seconds;
    this.prev.copy(this.pos);
    this.place(u, this.pos);
    const ahead = this.place(Math.min(1, u + 0.004), new THREE.Vector3());
    const v = ahead.clone().sub(this.pos).divideScalar(0.004 * this.seconds);
    const yaw = Math.hypot(v.x, v.z) > 0.2 ? Math.atan2(-v.x, -v.z) : 0;

    // The kite flies ahead and above; the player hangs from the string.
    const sway = Math.sin(this.t * 1.7) * 0.5;
    const hand = new THREE.Vector3(this.pos.x, this.pos.y + 1.72, this.pos.z);
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const k = this.kite.group;
    k.position.copy(hand).addScaledVector(dir, 2.6).add(new THREE.Vector3(sway * dir.z, 5.2 + Math.sin(this.t * 1.1) * 0.3, -sway * dir.x));
    k.rotation.set(-0.75 + Math.sin(this.t * 1.3) * 0.08, yaw + Math.PI, Math.sin(this.t * 1.7) * 0.16, 'YXZ');
    this.kite.tail.forEach((b, i) => {
      const f = i + 1;
      b.position.set(Math.sin(this.t * 4 - f * 0.8) * 0.1 * f, -2.2 - f * 0.42, -Math.cos(this.t * 3 - f * 0.6) * 0.07 * f);
      b.rotation.set(0, Math.sin(this.t * 3 + f) * 0.8, Math.sin(this.t * 5 - f) * 0.5);
    });
    const p = this.string.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 9; i++) { const f = i / 8; p.setXYZ(i, hand.x + (k.position.x - hand.x) * f, hand.y + (k.position.y - hand.y) * f - Math.sin(f * Math.PI) * 0.25, hand.z + (k.position.z - hand.z) * f); }
    p.needsUpdate = true;

    // Camera outside the spiral, a little above, looking past the player at the tower.
    const out = new THREE.Vector3(this.pos.x, 0, this.pos.z).normalize();
    if (out.lengthSq() < 0.5) out.set(0, 0, 1);
    const near = ease((u - 0.86) / 0.12);
    const want = this.pos.clone().addScaledVector(out, 9 - near * 4).addScaledVector(dir, -4.5).add(new THREE.Vector3(0, 3.2 - near * 1.2, 0));
    const at = this.pos.clone().add(new THREE.Vector3(0, 2.2 - near, 0)).lerp(new THREE.Vector3(0, this.pos.y - 14, 0), 0.24 * ease((u - 0.08) / 0.1) * (1 - near));
    const c = 1 - Math.exp(-2.2 * dt);
    this.cam.lerp(want, c); this.look.lerp(at, 1 - Math.exp(-3.5 * dt));
    const landed = u > 0.997;
    return {
      camera: this.cam, look: this.look,
      pose: { p: [this.pos.x, this.pos.y, this.pos.z], v: [v.x, v.y, v.z], yaw, mode: landed ? 'ground' : 'hang', modeTime: this.t, crouch: false, speed: 0, climb: 0, climbHigh: true,
        ledge: landed ? null : [hand.x, hand.y, hand.z], airTime: landed ? 0 : this.t, lookYaw: yaw, lookPitch: 0 },
    };
  }

  dispose(): void { this.group.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Line) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
