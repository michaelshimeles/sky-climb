import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import { TICK } from '../shared/constants.ts';
import { moverPose, newPose, type Pose } from '../shared/motion.ts';
import type { ColliderDef, MoverDef, Surface, WorldDef } from '../shared/types.ts';

let ready: Promise<void> | null = null;
export const initPhysics = (): Promise<void> => (ready ??= RAPIER.init());

export interface ColliderInfo {
  surface: Surface;
  bounce: number;
  belt: [number, number, number] | null;
  noGrab: boolean;
  /** Index into `movers`, or -1 for static scenery. */
  mover: number;
}

export interface MoverState {
  def: MoverDef;
  body: RAPIER.RigidBody;
  colliders: RAPIER.Collider[];
  prev: Pose;
  cur: Pose;
}

function desc(c: ColliderDef): RAPIER.ColliderDesc | null {
  const s = c.shape;
  let d: RAPIER.ColliderDesc | null;
  switch (s.t) {
    case 'box': d = RAPIER.ColliderDesc.cuboid(s.h[0], s.h[1], s.h[2]); break;
    case 'cyl': d = RAPIER.ColliderDesc.cylinder(s.hh, s.r); break;
    case 'ball': d = RAPIER.ColliderDesc.ball(s.r); break;
    case 'hull': d = RAPIER.ColliderDesc.convexHull(s.pts); break;
    case 'mesh': d = RAPIER.ColliderDesc.trimesh(s.pos, s.idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES); break;
  }
  if (!d) return null;
  d.setTranslation(c.p[0], c.p[1], c.p[2]);
  d.setRotation({ x: c.q[0], y: c.q[1], z: c.q[2], w: c.q[3] });
  return d;
}

/** Rapier world holding the scenery. Moving pieces are placed from world time, never integrated. */
export class PhysWorld {
  readonly world: RAPIER.World;
  readonly movers: MoverState[] = [];
  readonly moverIndex = new Map<string, number>();
  readonly info = new Map<number, ColliderInfo>();
  time = 0;

  constructor(def: WorldDef, startTime = 0) {
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = TICK;
    for (const c of def.colliders) {
      const d = desc(c);
      if (d) this.register(this.world.createCollider(d), c, -1);
    }
    for (const m of def.movers) {
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
      const index = this.movers.length;
      const colliders: RAPIER.Collider[] = [];
      for (const c of m.colliders) {
        const d = desc(c);
        if (!d) continue;
        const col = this.world.createCollider(d, body);
        colliders.push(col);
        this.register(col, c, index);
      }
      this.movers.push({ def: m, body, colliders, prev: newPose(), cur: newPose() });
      this.moverIndex.set(m.id, index);
    }
    this.setTime(startTime);
    this.setTime(startTime);
  }

  private register(col: RAPIER.Collider, c: ColliderDef, mover: number) {
    this.info.set(col.handle, { surface: c.surface, bounce: c.bounce ?? 0, belt: c.belt ?? null, noGrab: !!c.noGrab, mover });
  }

  /**
   * Places every moving piece at world time `t` and refreshes the query structures.
   * `focus` limits the work to pieces near a point, which is all a single player needs.
   */
  setTime(t: number, focus?: { x: number; y: number; z: number }, range = 45): void {
    this.time = t;
    for (const m of this.movers) {
      if (focus) {
        const dx = m.def.p[0] - focus.x, dy = m.def.p[1] - focus.y, dz = m.def.p[2] - focus.z;
        const r = range + m.def.radius;
        if (dx * dx + dy * dy + dz * dz > r * r) continue;
      }
      m.prev.p.copy(m.cur.p);
      m.prev.q.copy(m.cur.q);
      moverPose(m.def.p, m.def.q, m.def.motion, t, m.cur);
      m.body.setTranslation(m.cur.p, false);
      m.body.setRotation(m.cur.q, false);
    }
    this.world.step();
  }

  free(): void {
    this.world.free();
  }
}

const a = new Vector3();
const q = new Quaternion();
/** Moves a world point with a moving piece over the last tick. Writes into `p` and returns the yaw change. */
export function carry(m: MoverState, p: { x: number; y: number; z: number }): number {
  a.set(p.x - m.prev.p.x, p.y - m.prev.p.y, p.z - m.prev.p.z);
  q.copy(m.prev.q).invert().premultiply(m.cur.q);
  a.applyQuaternion(q);
  p.x = m.cur.p.x + a.x;
  p.y = m.cur.p.y + a.y;
  p.z = m.cur.p.z + a.z;
  return 2 * Math.atan2(q.y, q.w);
}
export function toLocal(m: MoverState, x: number, y: number, z: number): [number, number, number] {
  a.set(x - m.cur.p.x, y - m.cur.p.y, z - m.cur.p.z).applyQuaternion(q.copy(m.cur.q).invert());
  return [a.x, a.y, a.z];
}
export function toWorld(m: MoverState, l: readonly [number, number, number]): [number, number, number] {
  a.set(l[0], l[1], l[2]).applyQuaternion(m.cur.q);
  return [a.x + m.cur.p.x, a.y + m.cur.p.y, a.z + m.cur.p.z];
}
/** Velocity of the point of a moving piece that sits at x, y, z, over the last tick of `dt` world seconds. */
export function velocityAt(m: MoverState, x: number, y: number, z: number, dt: number): [number, number, number] {
  const l = toLocal(m, x, y, z);
  a.set(l[0], l[1], l[2]).applyQuaternion(m.prev.q);
  return [(x - a.x - m.prev.p.x) / dt, (y - a.y - m.prev.p.y) / dt, (z - a.z - m.prev.p.z) / dt];
}
