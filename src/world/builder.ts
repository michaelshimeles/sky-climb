import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, Matrix4, Quaternion, SphereGeometry,
  TubeGeometry, Vector3,
} from 'three';
import type {
  ColliderDef, LightDef, ModelDef, Motion, MoverDef, Q4, RouteNode, SectionInfo, ShapeDef, Surface, TriggerDef, V3, VisualDef, WorldDef,
} from '../shared/types.ts';
import { MATERIALS, type MatName } from './materials.ts';
import { modelCollision } from './models/index.ts';

/** Rotation in degrees: a number turns around Y, a triple is X, Y, Z (applied Y first, then X, then Z). */
export type Rot = number | V3;

export interface PieceOpts {
  rot?: Rot;
  tint?: number;
  /** Small trim, dropped when far away. Trim has no collider unless `solid: true`. */
  detail?: boolean;
  /** false makes the piece scenery you pass through. */
  solid?: boolean;
  surface?: Surface;
  bounce?: number;
  belt?: V3;
  noGrab?: boolean;
  /** Edge chamfer in metres for boxes. Default 0.03. 0 gives sharp edges. */
  chamfer?: number;
}

const D = Math.PI / 180;
const UP = new Vector3(0, 1, 0);
const cache = new Map<string, BufferGeometry>();
const cached = (key: string, make: () => BufferGeometry) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
const quat = (r: Rot | undefined, out = new Quaternion()): Quaternion => {
  if (r === undefined) return out.identity();
  if (typeof r === 'number') return out.setFromAxisAngle(UP, r * D);
  return out.setFromEuler(new Euler(r[0] * D, r[1] * D, r[2] * D, 'YXZ'));
};

/** Box with chamfered edges, so that edges catch the light. 44 triangles. */
export function chamferBox(w: number, h: number, d: number, c: number): BufferGeometry {
  c = Math.min(c, w * 0.24, h * 0.24, d * 0.24);
  if (c < 0.002) return cached(`b${w},${h},${d}`, () => new BoxGeometry(w, h, d));
  return cached(`c${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${c.toFixed(3)}`, () => {
    const H = [w / 2, h / 2, d / 2];
    const pos: number[] = [];
    const v = (s: number[], full: number): number[] => s.map((x, i) => x * (H[i]! - (i === full ? 0 : c)));
    const tri = (p: number[], q: number[], r: number[]) => {
      const ux = q[0]! - p[0]!, uy = q[1]! - p[1]!, uz = q[2]! - p[2]!, wx = r[0]! - p[0]!, wy = r[1]! - p[1]!, wz = r[2]! - p[2]!;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (nx * (p[0]! + q[0]! + r[0]!) + ny * (p[1]! + q[1]! + r[1]!) + nz * (p[2]! + q[2]! + r[2]!) < 0) pos.push(...p, ...r, ...q); else pos.push(...p, ...q, ...r);
    };
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, e = (a + 2) % 3;
      for (const s of [-1, 1]) {
        const k = (x: number, y: number) => { const o = [0, 0, 0]; o[a] = s; o[b] = x; o[e] = y; return v(o, a); };
        tri(k(-1, -1), k(1, -1), k(1, 1)); tri(k(-1, -1), k(1, 1), k(-1, 1));
      }
      for (const s of [-1, 1]) for (const t of [-1, 1]) { // edges running along axis a
        const k = (x: number, f: number) => { const o = [0, 0, 0]; o[a] = x; o[b] = s; o[e] = t; return v(o, f); };
        tri(k(-1, b), k(1, b), k(1, e)); tri(k(-1, b), k(1, e), k(-1, e));
      }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(v([x, y, z], 0), v([x, y, z], 1), v([x, y, z], 2));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Deterministic random numbers: the world must come out the same on every machine. */
export function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Places pieces for one section. All positions are in the current frame (world space unless inside `at` or `mover`).
 *
 * Pieces whose name says you stand on them (`slab`, `plank`, `disc`, ...) take the centre of their TOP surface as `p`,
 * so `p` is also where the player's feet go and can be passed straight to `way`.
 */
export class Builder {
  readonly rand: () => number;
  private frame = new Matrix4();
  private target: { colliders: ColliderDef[]; visuals: VisualDef[]; models: ModelDef[]; lights: LightDef[] };
  private inMover: string | null = null;

  constructor(private readonly def: WorldDef, readonly section: SectionInfo) {
    this.rand = rng(section.id);
    this.target = def;
  }

  range(a: number, b: number): number { return a + (b - a) * this.rand(); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.rand() * list.length)]!; }
  chance(p: number): boolean { return this.rand() < p; }

  /** Runs `fn` with a moved and turned frame. */
  at(p: V3, rot: Rot, fn: () => void): void {
    const old = this.frame;
    this.frame = old.clone().multiply(new Matrix4().compose(new Vector3(...p), quat(rot), new Vector3(1, 1, 1)));
    fn();
    this.frame = old;
  }

  /** Current frame position of a local point, in the parent space (world, or the mover). */
  point(p: V3): V3 { const v = new Vector3(...p).applyMatrix4(this.frame); return [v.x, v.y, v.z]; }

  // ---- raw access ----

  /** Adds any geometry. `m` places it in the current frame. Collision is separate: see `collider`. */
  mesh(geom: BufferGeometry, mat: MatName, m: Matrix4, opts: { tint?: number; detail?: boolean; keepUv?: boolean } = {}): void {
    this.target.visuals.push({ geom, mat, m: this.frame.clone().multiply(m), tint: new Color(opts.tint ?? 0xffffff), detail: !!opts.detail, keepUv: opts.keepUv });
  }
  collider(shape: ShapeDef, p: V3, rot: Rot | Quaternion, surface: Surface, opts: Pick<PieceOpts, 'bounce' | 'belt' | 'noGrab'> = {}): void {
    const pos = new Vector3(), q = new Quaternion(), s = new Vector3();
    this.frame.clone().multiply(new Matrix4().compose(new Vector3(...p), rot instanceof Quaternion ? rot : quat(rot), s.set(1, 1, 1))).decompose(pos, q, s);
    let belt = opts.belt;
    if (belt) { const b = new Vector3(...belt).transformDirection(this.frame).multiplyScalar(Math.hypot(...belt)); belt = [b.x, b.y, b.z]; }
    this.target.colliders.push({ shape, p: [pos.x, pos.y, pos.z], q: [q.x, q.y, q.z, q.w], surface, bounce: opts.bounce, belt, noGrab: opts.noGrab });
  }
  private piece(geom: BufferGeometry, mat: MatName, p: V3, q: Quaternion, shape: ShapeDef | null, o: PieceOpts): void {
    this.mesh(geom, mat, new Matrix4().compose(new Vector3(...p), q, new Vector3(1, 1, 1)), o);
    if (shape && o.solid !== false && (!o.detail || o.solid)) this.collider(shape, p, q, o.surface ?? MATERIALS[mat].surface, o);
  }

  // ---- shapes ----

  /** Box centred on `p`. */
  box(p: V3, size: V3, mat: MatName, o: PieceOpts = {}): void {
    this.piece(chamferBox(size[0], size[1], size[2], o.chamfer ?? 0.03), mat, p, quat(o.rot), { t: 'box', h: [size[0] / 2, size[1] / 2, size[2] / 2] }, o);
  }
  /** Box whose top face is centred on `p`. The standard thing to stand on. */
  slab(p: V3, size: V3, mat: MatName, o: PieceOpts = {}): void {
    const q = quat(o.rot);
    const c = new Vector3(0, -size[1] / 2, 0).applyQuaternion(q);
    this.piece(chamferBox(size[0], size[1], size[2], o.chamfer ?? 0.03), mat, [p[0] + c.x, p[1] + c.y, p[2] + c.z], q,
      { t: 'box', h: [size[0] / 2, size[1] / 2, size[2] / 2] }, o);
  }
  /** Beam between two points; the points lie on the middle of its top face at each end. `width` across, `depth` down. */
  plank(a: V3, b: V3, width: number, depth: number, mat: MatName, o: PieceOpts & { roll?: number } = {}): void {
    const A = new Vector3(...a), B = new Vector3(...b), dir = B.clone().sub(A);
    const len = dir.length();
    const q = basis(dir, o.roll ?? 0);
    const mid = A.add(B).multiplyScalar(0.5).add(new Vector3(0, -depth / 2, 0).applyQuaternion(q));
    this.piece(chamferBox(width, depth, len, o.chamfer ?? 0.02), mat, [mid.x, mid.y, mid.z], q, { t: 'box', h: [width / 2, depth / 2, len / 2] }, o);
  }
  /** Round bar or pipe between two centre points. */
  rod(a: V3, b: V3, r: number, mat: MatName, o: PieceOpts & { segs?: number; r2?: number } = {}): void {
    const A = new Vector3(...a), B = new Vector3(...b), dir = B.clone().sub(A);
    const len = dir.length();
    const q = new Quaternion().setFromUnitVectors(UP, dir.normalize());
    const mid = A.add(B).multiplyScalar(0.5);
    const segs = o.segs ?? (r < 0.06 ? 6 : r < 0.3 ? 12 : r < 1 ? 18 : 28);
    const r2 = o.r2 ?? r;
    const g = cached(`r${r.toFixed(3)},${r2.toFixed(3)},${len.toFixed(3)},${segs}`, () => new CylinderGeometry(r2, r, len, segs));
    this.piece(g, mat, [mid.x, mid.y, mid.z], q, { t: 'cyl', r: Math.max(r, r2), hh: len / 2 }, o);
  }
  /** Upright cylinder with the centre of its top at `p`. */
  disc(p: V3, r: number, h: number, mat: MatName, o: PieceOpts & { segs?: number; rBottom?: number } = {}): void {
    const segs = o.segs ?? (r < 0.3 ? 14 : r < 1.5 ? 24 : 36);
    const q = quat(o.rot);
    const c = new Vector3(0, -h / 2, 0).applyQuaternion(q);
    const g = cached(`d${r.toFixed(3)},${(o.rBottom ?? r).toFixed(3)},${h.toFixed(3)},${segs}`, () => new CylinderGeometry(r, o.rBottom ?? r, h, segs));
    this.piece(g, mat, [p[0] + c.x, p[1] + c.y, p[2] + c.z], q, { t: 'cyl', r, hh: h / 2 }, o);
  }
  ball(p: V3, r: number, mat: MatName, o: PieceOpts & { segs?: number } = {}): void {
    const n = o.segs ?? (r < 0.2 ? 8 : r < 1.5 ? 18 : 32);
    this.piece(cached(`s${r.toFixed(3)},${n}`, () => new SphereGeometry(r, n, Math.ceil(n * 0.7))), mat, p, quat(o.rot), { t: 'ball', r }, o);
  }
  /** Bent pipe through points. The collider is a chain of short cylinders, so it can be walked on. */
  tube(pts: V3[], r: number, mat: MatName, o: PieceOpts & { segs?: number; closed?: boolean; tension?: number } = {}): void {
    const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), o.closed, 'catmullrom', o.tension ?? 0.5);
    const n = Math.max(4, Math.ceil(curve.getLength() / Math.max(0.35, r * 1.2)));
    this.mesh(new TubeGeometry(curve, n, r, o.segs ?? (r < 0.06 ? 5 : 12), o.closed), mat, new Matrix4(), o);
    if (o.solid === false || (o.detail && !o.solid)) return;
    const steps = Math.max(2, Math.ceil(curve.getLength() / Math.max(0.6, r * 2)));
    let a = curve.getPointAt(0);
    for (let i = 1; i <= steps; i++) {
      const b = curve.getPointAt(i / steps);
      const dir = b.clone().sub(a);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      this.collider({ t: 'cyl', r, hh: dir.length() / 2 + r * 0.15 }, [mid.x, mid.y, mid.z], new Quaternion().setFromUnitVectors(UP, dir.normalize()), o.surface ?? MATERIALS[mat].surface, o);
      a = b;
    }
  }
  /** Any closed convex or concave geometry of your own. `collide` picks the collider built from its vertices. */
  shape(geom: BufferGeometry, p: V3, mat: MatName, o: PieceOpts & { collide?: 'hull' | 'mesh' | 'none'; scale?: number | V3; keepUv?: boolean } = {}): void {
    const sc = typeof o.scale === 'number' ? new Vector3(o.scale, o.scale, o.scale) : new Vector3(...(o.scale ?? [1, 1, 1]));
    const q = quat(o.rot);
    this.mesh(geom, mat, new Matrix4().compose(new Vector3(...p), q, sc), o);
    if (o.collide === 'none' || o.solid === false || (o.detail && !o.solid)) return;
    const src = geom.getAttribute('position');
    const pts = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) { pts[i * 3] = src.getX(i) * sc.x; pts[i * 3 + 1] = src.getY(i) * sc.y; pts[i * 3 + 2] = src.getZ(i) * sc.z; }
    const idx = geom.index ? new Uint32Array(geom.index.array) : Uint32Array.from({ length: src.count }, (_, i) => i);
    this.collider(o.collide === 'mesh' ? { t: 'mesh', pos: pts, idx } : { t: 'hull', pts }, p, q, o.surface ?? MATERIALS[mat].surface, o);
  }
  /** Straight flight of steps from the foot `a` to the top `b`. Each step stays under the walk-up height. */
  stairs(a: V3, b: V3, width: number, mat: MatName, o: PieceOpts & { open?: boolean } = {}): void {
    const rise = b[1] - a[1];
    const n = Math.max(1, Math.ceil(rise / 0.24));
    const run = new Vector3(b[0] - a[0], 0, b[2] - a[2]);
    const len = run.length();
    const yaw = Math.atan2(run.x, run.z) / D;
    const tread = len / n;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const h = rise / n;
      this.slab([a[0] + run.x * f, a[1] + h * (i + 1), a[2] + run.z * f], [width, o.open ? 0.07 : h + 0.12, tread + 0.04], mat, { ...o, rot: yaw });
    }
  }
  /** Hanging rope or wire. Scenery only. */
  cable(a: V3, b: V3, sag: number, r = 0.02, tint = 0x1a1a1c): void {
    const pts: V3[] = [];
    for (let i = 0; i <= 8; i++) { const f = i / 8; pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f]); }
    this.tube(pts, r, 'paint', { tint, solid: false, segs: 4, detail: true });
  }

  /** One of the scanned models in public/models. `p` is the centre of its base; `scale` 1 is real-world size. */
  model(name: string, p: V3, o: { scale?: number; rot?: Rot; tint?: number; collide?: 'mesh' | 'hull' | 'box' | 'none'; surface?: Surface; bounce?: number; noGrab?: boolean } = {}): void {
    const s = o.scale ?? 1, q = quat(o.rot);
    this.target.models.push({ name, m: this.frame.clone().multiply(new Matrix4().compose(new Vector3(...p), q, new Vector3(s, s, s))), tint: o.tint });
    if (o.collide === 'none') return;
    const c = modelCollision(name);
    if (o.collide === 'box') {
      const h: V3 = [c.size[0] * s / 2, c.size[1] * s / 2, c.size[2] * s / 2];
      const mid = new Vector3(0, h[1], 0).applyQuaternion(q);
      this.collider({ t: 'box', h }, [p[0] + mid.x, p[1] + mid.y, p[2] + mid.z], q, o.surface ?? 'stone', o);
      return;
    }
    const pos = Float32Array.from(c.pos, (v) => v * s);
    this.collider(o.collide === 'hull' ? { t: 'hull', pts: pos } : { t: 'mesh', pos, idx: Uint32Array.from(c.idx) }, p, q, o.surface ?? 'stone', o);
  }

  /** Glow sprite, plus a real light when the player is close if `power` > 0. */
  light(p: V3, color: number, size = 0.6, power = 0): void {
    this.target.lights.push({ p: this.point(p), color, size, power });
  }

  // ---- moving pieces ----

  /**
   * A moving piece. Everything built inside `fn` belongs to it and uses its own space: (0,0,0) is `p`.
   * `motion` must be a pure function of time (see Motion), which keeps it in the same place for everyone in a room.
   */
  mover(id: string, p: V3, motion: Motion, fn: () => void, rot?: Rot): string {
    if (this.inMover) throw new Error(`${id}: movers cannot be nested`);
    const full = `${this.section.id}/${id}`;
    if (this.def.movers.some((m) => m.id === full)) throw new Error(`duplicate mover ${full}`);
    const pos = new Vector3(), q = new Quaternion(), s = new Vector3();
    this.frame.clone().multiply(new Matrix4().compose(new Vector3(...p), quat(rot), new Vector3(1, 1, 1))).decompose(pos, q, s);
    const mv: MoverDef = { id: full, section: this.section.id, p: [pos.x, pos.y, pos.z], q: [q.x, q.y, q.z, q.w] as Q4, motion, colliders: [], visuals: [], models: [], lights: [], radius: 0 };
    const oldFrame = this.frame, oldTarget = this.target;
    this.frame = new Matrix4(); this.target = mv; this.inMover = full;
    fn();
    this.frame = oldFrame; this.target = oldTarget; this.inMover = null;
    let r = 0;
    for (const c of mv.colliders) r = Math.max(r, Math.hypot(...c.p) + shapeRadius(c.shape));
    mv.radius = r + motionReach(motion);
    this.def.movers.push(mv);
    return full;
  }

  // ---- route ----

  /**
   * The intended climb, one call per place the player's feet should go next. Call these in climbing order.
   * With `on`, `p` is in that mover's space. The checker climbs the whole list with real inputs.
   */
  way(p: V3, o: Omit<RouteNode, 'p'> = {}): void {
    this.def.route.push({ ...o, p: o.on ? p : this.point(p) });
  }
  /** Narration or a sound cue when the player first gets within `r` metres. */
  trigger(id: string, p: V3, r: number, say: string, repeat = false): void {
    this.def.triggers.push({ id: `${this.section.id}/${id}`, p: this.point(p), r, say, repeat });
  }
}

/** Rotation that points +Z along `dir` with +Y as close to up as possible, then rolls around it. */
export function basis(dir: Vector3, rollDeg = 0): Quaternion {
  const z = dir.clone().normalize();
  const x = new Vector3().crossVectors(Math.abs(z.y) > 0.999 ? new Vector3(1, 0, 0) : UP, z).normalize();
  const y = new Vector3().crossVectors(z, x);
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  return rollDeg ? q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rollDeg * D)) : q;
}

function shapeRadius(s: ShapeDef): number {
  switch (s.t) {
    case 'box': return Math.hypot(...s.h);
    case 'cyl': return Math.hypot(s.r, s.hh);
    case 'ball': return s.r;
    default: { const a = s.t === 'hull' ? s.pts : s.pos; let r = 0; for (let i = 0; i < a.length; i += 3) r = Math.max(r, Math.hypot(a[i]!, a[i + 1]!, a[i + 2]!)); return r; }
  }
}
function motionReach(m: Motion): number {
  switch (m.k) {
    case 'path': return Math.max(...m.pts.map((p) => Math.hypot(...p)));
    case 'bob': return Math.hypot(...m.amp);
    case 'orbit': return m.radius;
    case 'swing': return m.pivot ? 2 * Math.hypot(...m.pivot) * Math.sin(Math.min(Math.PI, m.amp) / 2) : 0;
    case 'spin': return 0;
    case 'all': return m.of.reduce((a, b) => a + motionReach(b), 0);
  }
}
