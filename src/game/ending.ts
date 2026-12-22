import * as THREE from 'three';
import { merge, type MaterialLibrary } from '../render/worldView.ts';
import type { CharacterPose, V3, VisualDef } from '../shared/types.ts';
import { KITE_BOW_TINTS, kiteBow, kiteParts, type KitePart } from '../world/sections/quiet/kite.ts';

const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

const HEIGHT = 3.5;

/** The kite from the lamp, with its tail of bows, ready to fly. Nose up, face toward +Z. */
function makeKite(mats: MaterialLibrary): { group: THREE.Group; tail: THREE.Object3D[] } {
  const group = new THREE.Group();
  const build = (parts: KitePart[], tint?: number) => {
    const g = new THREE.Group(), by = new Map<string, VisualDef[]>();
    for (const p of parts) { let l = by.get(p.mat); if (!l) by.set(p.mat, (l = [])); l.push({ geom: p.geom, mat: p.mat, m: new THREE.Matrix4(), tint: new THREE.Color(tint !== undefined && p.kind === 'panel' ? tint : p.tint), detail: false }); }
    for (const [mat, l] of by) { const m = new THREE.Mesh(merge(l), mats.get(mat)); m.castShadow = true; g.add(m); }
    return g;
  };
  group.add(build(kiteParts(HEIGHT)));
  const tail = Array.from({ length: 9 }, (_, i) => { const b = build(kiteBow(0.3), KITE_BOW_TINTS[i % KITE_BOW_TINTS.length]); group.add(b); return b; });
  return { group, tail };
}

/**
 * After the finish the kite pulls free and carries the player down around the whole tower, past everything they climbed, and sets them
 * down in Tin Town.
 */
export class EndingFlight {
  readonly group = new THREE.Group();
  readonly seconds = 74;
  private readonly kite: ReturnType<typeof makeKite>;
  private readonly string: THREE.Line;
  private readonly from = new THREE.Vector3();
  private readonly pos = new THREE.Vector3();
  private readonly prev = new THREE.Vector3();
  private readonly cam = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly startAngle: number;
  private readonly startRadius: number;
  t = 0;

  constructor(start: V3, private readonly land: V3, camera: THREE.Vector3, mats: MaterialLibrary) {
    this.kite = makeKite(mats);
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
      b.position.set(Math.sin(this.t * 4 - f * 0.8) * 0.1 * f, -HEIGHT * 0.58 - f * 0.42, -Math.cos(this.t * 3 - f * 0.6) * 0.07 * f);
      b.rotation.set(0, Math.sin(this.t * 3 + f) * 0.8, Math.sin(this.t * 5 - f) * 0.5);
    });
    const p = this.string.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 9; i++) { const f = i / 8; p.setXYZ(i, hand.x + (k.position.x - hand.x) * f, hand.y + (k.position.y - hand.y) * f - Math.sin(f * Math.PI) * 0.25, hand.z + (k.position.z - hand.z) * f); }
    p.needsUpdate = true;

    // Camera outside the spiral, a little above, looking past the player at the tower.
    const out = new THREE.Vector3(this.pos.x, 0, this.pos.z).normalize();
    if (out.lengthSq() < 0.5) out.set(0, 0, 1);
    const near = ease((u - 0.86) / 0.12);
    const want = this.pos.clone().addScaledVector(out, 9.5 - near * 4.5).addScaledVector(dir, -6).add(new THREE.Vector3(0, 3.4 - near * 1.4, 0));
    // The last card covers the bottom of the picture, so the player sits above the middle.
    const at = this.pos.clone().add(new THREE.Vector3(0, 0.6 - near * 0.8, 0)).lerp(new THREE.Vector3(0, this.pos.y - 10, 0), 0.07 * ease((u - 0.08) / 0.1) * (1 - near));
    const c = 1 - Math.exp(-2.2 * dt);
    this.cam.lerp(want, c); this.look.lerp(at, 1 - Math.exp(-3.5 * dt));
    const landed = u > 0.997;
    return {
      camera: this.cam, look: this.look,
      pose: { p: [this.pos.x, this.pos.y, this.pos.z], v: [v.x, v.y, v.z], yaw, mode: landed ? 'ground' : 'hang', modeTime: this.t, crouch: false, speed: 0, climb: 0, climbHigh: true,
        ledge: landed ? null : [hand.x, hand.y, hand.z], airTime: landed ? 0 : this.t, lookYaw: yaw, lookPitch: 0 },
    };
  }

  /** The materials belong to the world and stay. */
  dispose(): void { this.group.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Line) o.geometry.dispose(); }); (this.string.material as THREE.Material).dispose(); }
}
