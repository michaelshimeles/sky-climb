// Railway objects made of parts: track, wheels, wagons, signals, station furniture. Origins sit on the rail tops unless noted.
import { BoxGeometry, BufferAttribute, BufferGeometry, LatheGeometry, Matrix4, Vector2, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder, Rot } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { path, quatOf, sweep, weldHere, word, type Path } from './kit.ts';

/** Loose Rails palette. The accent is signal green. */
export const C = {
  rust: 0xd0a488, brown: 0xdcae92, coal: 0x77757a, black: 0x2e2e33, cream: 0xf2e6c4, green: 0x35bd78, darkgreen: 0x3c7a60, sleeper: 0xf0dcc4, sleeper2: 0xcdb7a2, sleeper3: 0xffeedb,
  iron: 0x8d898e, steel: 0xd6dadd, brass: 0xe0b45c, slate: 0x8a99a0, glow: 0xffd890,
} as const;
export const GAUGE = 1.5;
const RAIL: [number, number][] = [[0.15, 0], [0.15, 0.045], [0.035, 0.07], [0.035, 0.135], [0.095, 0.15], [0.095, 0.21], [-0.095, 0.21], [-0.095, 0.15], [-0.035, 0.135], [-0.035, 0.07], [-0.15, 0.045], [-0.15, 0]];
/** Height of a rail above the sleepers. */
export const RAIL_H = 0.21;

type Range = [number, number];
/** What is left of `whole` after cutting `holes` out. */
function without(whole: Range, holes: Range[]): Range[] {
  let out: Range[] = [whole];
  for (const [a, c] of holes) out = out.flatMap(([s, e]) => [[s, Math.min(e, a)], [Math.max(s, c), e]] as Range[]).filter(([s, e]) => e - s > 0.05);
  return out.sort((x, y) => x[0] - y[0]);
}

export interface TrackOpts {
  from?: number; to?: number;
  /** Stretches without sleepers, in metres along the path. Real holes. */
  gaps?: Range[];
  /** Stretches where the left (-x) or right (+x) rail is missing. */
  noLeft?: Range[]; noRight?: Range[];
  /** false for scenery that nobody can reach. */
  solid?: boolean;
  /** false leaves the rails without colliders, for stretches off the main route. */
  rails?: boolean;
  /** Share of sleepers that sit crooked. */
  loose?: number;
  /** Plate girders underneath, for stretches that cross open air. */
  girders?: Range[];
  railTint?: number;
}
/** Cuts a stretch into pieces short enough to follow the bend. */
export function cuts(p: Path, a: number, c: number, max = 6, sag = 0.045): [number, number][] {
  const out: [number, number][] = [];
  for (let s = a; c - s > 0.02;) {
    const l0 = Math.min(max, c - s), turn = p.at(s).z.angleTo(p.at(s + l0).z), l = turn < 1e-3 ? l0 : Math.min(l0, Math.max(0.8, Math.sqrt((8 * sag * l0) / turn)));
    out.push([s, Math.min(c, c - (s + l) < 0.4 ? c : s + l)]); s = out[out.length - 1]![1];
  }
  return out;
}
/** Railway track along a path that runs through the tops of the sleepers. */
export function track(b: Builder, p: Path, o: TrackOpts = {}): void {
  const from = o.from ?? 0, to = o.to ?? p.len, gaps = o.gaps ?? [], solid = o.solid !== false;
  // Sleepers, welded in lengths of about 14 m
  const gap = 0.62, n = Math.floor((to - from) / gap), lots: { m: Matrix4; tint: number }[][] = [];
  for (let i = 0; i <= n; i++) {
    const s = from + 0.13 + (i / Math.max(1, n)) * (to - from - 0.26);
    if (gaps.some(([a, c]) => s > a - 0.1 && s < c + 0.1)) continue;
    const f = p.at(s), q = quatOf(f), w = b.chance(o.loose ?? 0.12);
    const m = new Matrix4().compose(f.p.clone().addScaledVector(f.x, w ? b.range(-0.16, 0.16) : b.range(-0.03, 0.03)).addScaledVector(f.y, -0.1), q, new Vector3(1, 1, 1));
    if (w) m.multiply(new Matrix4().makeRotationY(b.range(-0.09, 0.09)));
    (lots[Math.floor((s - from) / 14)] ??= []).push({ m, tint: b.pick([C.sleeper, C.sleeper, C.sleeper2, C.sleeper3]) });
  }
  for (const lot of lots) if (lot) weldHere(b, (t) => { for (const k of lot) t.mesh(o.rails === false ? LOG : sleeper(), 'beam', k.m, { tint: k.tint }); }, false);
  if (solid) for (const [a, c] of without([from, to], gaps)) for (const [s0, s1] of cuts(p, a, c, 7, 0.07)) {
    const f = p.at((s0 + s1) / 2), v = f.p.clone().addScaledVector(f.y, -0.1);
    b.collider({ t: 'box', h: [1.3, 0.1, (s1 - s0) / 2 + 0.03] }, [v.x, v.y, v.z], quatOf(f), 'wood');
  }
  // Rails
  for (const side of [-1, 1]) for (const [a, c] of without([from, to], (side < 0 ? o.noLeft : o.noRight) ?? [])) rail(b, p, a, c, (side * GAUGE) / 2, solid && o.rails !== false ? gaps.map(([x, y]) => [x - 1.7, y + 1.7]) : [], o.railTint);
  // Girders
  for (const [a, c] of o.girders ?? []) weldHere(b, (t) => {
    for (const side of [-0.85, 0.85]) for (const [s0, s1] of cuts(p, a, c, 3.2)) {
      const g = (lift: number, w: number, h: number) => t.plank(p.pt(s0, side, lift), p.pt(s1, side, lift), w, h, 'rust', { tint: C.iron, solid: false, chamfer: 0 });
      g(-0.2, 0.3, 0.06); g(-0.26, 0.06, 0.62); g(-0.88, 0.3, 0.06);
      for (const k of [0, 0.5]) t.plank(p.pt(s0 + (s1 - s0) * k, side, -0.26), p.pt(s0 + (s1 - s0) * k, side, -0.88), 0.26, 0.05, 'rust', { tint: C.iron, detail: true, chamfer: 0 });
    }
  }, false);
}
/** One rail. It has colliders only within `solid`: where the sleepers are gone and it is all there is to walk on. */
export function rail(b: Builder, p: Path, a: number, c: number, side: number, solid: Range[] = [], tint: number = C.rust): void {
  const pieces = Math.max(1, Math.ceil((c - a) / 14));
  for (let k = 0; k < pieces; k++) {
    const s0 = a + ((c - a) * k) / pieces, s1 = a + ((c - a) * (k + 1)) / pieces;
    const fr = [s0, ...cuts(p, s0, s1, 7, 0.02).map((q) => q[1])].map((s) => { const f = p.at(s); f.p.addScaledVector(f.x, side); return f; });
    const mid = p.at((s0 + s1) / 2).p;
    b.mesh(sweep(RAIL, fr, mid), 'rust', new Matrix4().makeTranslation(mid), { tint });
    // The top of the head is worn bright.
    b.mesh(sweep([[-0.07, 0.214], [0.07, 0.214], [0, 0.216]], fr, mid), 'steel', new Matrix4().makeTranslation(mid), { tint: 0xb4a89c, detail: true });
  }
  for (const [x, y] of solid) for (const [s0, s1] of Math.min(c, y) > Math.max(a, x) ? cuts(p, Math.max(a, x), Math.min(c, y)) : []) {
    const f = p.at((s0 + s1) / 2), v = f.p.clone().addScaledVector(f.x, side).addScaledVector(f.y, RAIL_H / 2);
    b.collider({ t: 'box', h: [0.12, RAIL_H / 2, (s1 - s0) / 2 + 0.03] }, [v.x, v.y, v.z], quatOf(f), 'metal');
  }
}
const LOG = new BoxGeometry(2.6, 0.2, 0.3);
let sleeperGeom: BufferGeometry | null = null;
/** Sleeper with worn, uneven ends. */
function sleeper(): BufferGeometry {
  if (sleeperGeom) return sleeperGeom;
  const x = 1.3, h = 0.1, z = 0.15, c = 0.025, pos: number[] = [];
  const out: [number, number][] = [[-h, -z], [-h, z], [h - c, z], [h, z - c], [h, -z + c], [h - c, -z]];
  const v = (s: number, i: number) => new Vector3(s * x, out[i % 6]![0], out[i % 6]![1]);
  const put = (...a: Vector3[]) => a.forEach((q) => pos.push(q.x, q.y, q.z));
  for (let i = 0; i < 6; i++) put(v(-1, i), v(1, i + 1), v(1, i), v(-1, i), v(-1, i + 1), v(1, i + 1));
  for (let i = 1; i < 5; i++) { put(v(1, 0), v(1, i), v(1, i + 1)); put(v(-1, 0), v(-1, i + 1), v(-1, i)); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  return (sleeperGeom = fixWinding(g));
}
/** Turns every triangle of a convex shape around the origin to face outward. */
export function fixWinding(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute('position'), a = new Vector3(), c = new Vector3(), d = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); c.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
    const n = c.clone().sub(a).cross(d.clone().sub(a));
    if (n.dot(a.clone().add(c).add(d)) < 0) { p.setXYZ(i + 1, d.x, d.y, d.z); p.setXYZ(i + 2, c.x, c.y, c.z); }
  }
  g.computeVertexNormals();
  return g;
}

/** Rails torn apart at an end: they bend away and carry a few hanging sleepers. `dir` is 1 at the far end, -1 at the start. */
export function torn(b: Builder, p: Path, s: number, dir: 1 | -1, len = 3.4, bend = -1): void {
  for (const side of [-1, 1]) {
    const f = p.at(s), z = f.z.clone().multiplyScalar(dir), o = f.p.clone().addScaledVector(f.x, (side * GAUGE) / 2);
    const l = len * b.range(0.7, 1.15), drop = bend * b.range(0.35, 0.75), away = side * b.range(0, 0.35);
    const pts = [0, 0.33, 0.66, 1].map((k) => { const v = o.clone().addScaledVector(z, l * k * (1 - 0.15 * k)).addScaledVector(f.y, l * drop * k * k).addScaledVector(f.x, away * l * k * k); return [v.x, v.y, v.z] as V3; });
    rail(b, path(pts, () => f.y), 0, l * 0.98, 0);
  }
}

// ---- wheels and wagons ----

const wheels = new Map<string, { rim: BufferGeometry }>();
/** Wheel standing in the YZ plane, axle along X, flange toward -X when `side` is 1. */
export function wheel(b: Builder, p: V3, r: number, w: number, side: number, o: { spokes?: number; tint?: number; rim?: number; detail?: boolean } = {}): void {
  const key = `${r},${w}`; let g = wheels.get(key);
  if (!g) {
    const t = r * 0.16;
    const pr = (r > 0.7 ? [[r - t, -w / 2], [r + 0.05, -w / 2], [r + 0.05, -w / 2 + 0.05], [r, -w / 2 + 0.07], [r - 0.01, w / 2], [r - t, w / 2], [r - t, -w / 2]] : [[r * 0.5, -w / 2], [r + 0.05, -w / 2], [r, -w / 2 + 0.06], [r - 0.01, w / 2], [r * 0.5, w / 2]]).map(([x, y]) => new Vector2(x, y));
    const rim = new LatheGeometry(pr, r > 0.7 ? 28 : 14).rotateZ(-Math.PI / 2); // axis onto X
    wheels.set(key, (g = { rim }));
  }
  const tint = o.tint ?? C.black, n = o.spokes ?? 0;
  b.at(p, [0, side > 0 ? 0 : 180, 0], () => {
    b.shape(g.rim, [0, 0, 0], 'steel', { tint: o.rim ?? 0x8f8a86, collide: 'none', detail: r < 0.7 });
    b.rod([-w * 0.75, 0, 0], [w * 0.75, 0, 0], r * 0.2, 'paint', { tint, solid: false, segs: 8 });
    if (!n) b.rod([-w * 0.3, 0, 0], [w * 0.3, 0, 0], r * 0.6, 'rust', { tint, solid: false, segs: 10 });
    else for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.box([0, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5], [r * 0.09, r * 0.74, r * 0.1], 'paint', { tint, solid: false, chamfer: 0, rot: [(i / n) * 360, 0, 0] }); }
  });
}

function bogie(b: Builder, z: number): void {
  const r = 0.44;
  for (const s of [-1, 1]) {
    for (const dz of [-0.85, 0.85]) {
      wheel(b, [(s * GAUGE) / 2, r, z + dz], r, 0.14, s);
      b.box([s * 1.02, r, z + dz], [0.16, 0.3, 0.34], 'rust', { tint: C.iron, solid: false });
    }
    b.box([s * 1.02, 0.62, z], [0.12, 0.2, 2.3], 'rust', { tint: C.iron, solid: false });
    b.box([s * 1.02, 0.42, z], [0.14, 0.24, 0.7], 'rust', { tint: C.iron, solid: false });
    for (const dz of [-0.2, 0, 0.2]) b.rod([s * 1.04, 0.32, z + dz], [s * 1.04, 0.64, z + dz], 0.06, 'steel', { tint: 0x6a6664, detail: true });
  }
  for (const dz of [-0.85, 0.85]) b.rod([-0.9, r, z + dz], [0.9, r, z + dz], 0.07, 'steel', { tint: 0x6a6664, solid: false, segs: 8 });
  b.box([0, 0.66, z], [2.1, 0.18, 0.4], 'rust', { tint: C.iron, solid: false });
}
function underframe(b: Builder, len: number, w: number, floor: number): void {
  const y = floor - 0.12;
  for (const s of [-1, 1]) {
    b.slab([s * (w / 2 - 0.1), y, 0], [0.14, 0.3, len], 'rust', { tint: C.iron, solid: false });
    b.slab([s * 0.35, y, 0], [0.12, 0.26, len], 'rust', { tint: C.iron, solid: false });
    b.rod([s * 0.8, y - 0.2, -len * 0.32], [s * 0.8, y - 0.62, -len * 0.1], 0.03, 'paint', { tint: C.black, detail: true });
    b.rod([s * 0.8, y - 0.62, -len * 0.1], [s * 0.8, y - 0.62, len * 0.1], 0.03, 'paint', { tint: C.black, detail: true });
    b.rod([s * 0.8, y - 0.62, len * 0.1], [s * 0.8, y - 0.2, len * 0.32], 0.03, 'paint', { tint: C.black, detail: true });
  }
  b.rod([-0.55, y - 0.38, -0.6], [-0.55, y - 0.38, 0.6], 0.17, 'rust', { tint: C.iron, solid: false });
  for (const e of [-1, 1]) {
    b.box([0, y - 0.15, e * (len / 2)], [w, 0.34, 0.16], 'rust', { tint: C.iron, solid: false });
    // Knuckle coupler
    b.box([0, y - 0.24, e * (len / 2 + 0.28)], [0.2, 0.2, 0.5], 'rust', { tint: C.iron, solid: false });
    b.box([0.07, y - 0.24, e * (len / 2 + 0.55)], [0.3, 0.28, 0.16], 'rust', { tint: C.iron, solid: false });
    b.tube([[0.4, y - 0.2, e * (len / 2 + 0.05)], [0.44, y - 0.62, e * (len / 2 + 0.25)], [0.3, y - 0.55, e * (len / 2 + 0.5)]], 0.035, 'plastic', { tint: C.black, detail: true });
  }
  bogie(b, -len * 0.33); bogie(b, len * 0.33);
  b.collider({ t: 'box', h: [w / 2 - 0.1, 0.46, len / 2 - 0.15] }, [0, floor - 0.56, 0], 0, 'metal');
}

export const FLOOR = 1.15;
export interface BoxcarOpts { len?: number; tint: number; wood?: MatName; trim?: number; doorL?: 'open' | 'shut' | 'ajar'; doorR?: 'open' | 'shut' | 'ajar'; endF?: boolean; endB?: boolean; text?: string; mark?: string; wheels?: boolean; roof?: boolean }
export const CAR = { w: 2.9, h: 2.95 } as const;
/** Top of the running board on a boxcar roof. */
export const ROOF = FLOOR + CAR.h + 0.36;
/** Covered goods wagon with sliding doors. Doors and ends can be open, so it can be run through. */
export function boxcar(b: Builder, o: BoxcarOpts): void {
  const L = o.len ?? 9, w = CAR.w, h = CAR.h, trim = o.trim ?? C.iron, door = 2.3, wood = o.wood ?? 'planks';
  if (o.wheels !== false) underframe(b, L, w, FLOOR);
  b.slab([0, FLOOR, 0], [w, 0.12, L], 'planks', { tint: 0xfff0e0, surface: 'wood' });
  const closed = (o.doorL ?? 'shut') === 'shut' && (o.doorR ?? 'shut') === 'shut' && o.endF !== false && o.endB !== false;
  if (closed) b.collider({ t: 'box', h: [w / 2, h / 2, L / 2] }, [0, FLOOR + h / 2, 0], 0, 'wood');
  const wall = (s: number, mode: 'open' | 'shut' | 'ajar') => {
    const x = s * (w / 2 - 0.05), side = (L - door) / 2;
    for (const e of [-1, 1]) {
      const n = 3;
      for (let i = 0; i < n; i++) b.box([x, FLOOR + h / 2, e * (door / 2 + (side / n) * (i + 0.5))], [0.08, h, side / n - 0.02], wood, { tint: o.tint, solid: false });
      if (!closed) b.collider({ t: 'box', h: [0.05, h / 2, side / 2] }, [x, FLOOR + h / 2, e * (door / 2 + side / 2)], 0, 'wood');
      for (let i = 0; i <= n; i++) b.box([x + s * 0.07, FLOOR + h / 2, e * (door / 2 + (side / n) * i)], [0.07, h, 0.1], 'rust', { tint: trim, solid: false, chamfer: 0 });
      b.plank([x + s * 0.1, FLOOR + 0.15, e * (door / 2 + 0.05)], [x + s * 0.1, FLOOR + h - 0.12, e * (L / 2 - 0.1)], 0.05, 0.09, 'rust', { tint: trim, detail: true, chamfer: 0 });
    }
    b.box([x + s * 0.06, FLOOR + 0.03, 0], [0.1, 0.16, L], 'rust', { tint: trim, solid: false, chamfer: 0 });
    b.box([x + s * 0.06, FLOOR + h - 0.06, 0], [0.12, 0.14, L], 'rust', { tint: trim, solid: false, chamfer: 0 });
    b.box([x + s * 0.12, FLOOR + h - 0.14, door * 0.35], [0.06, 0.08, door * 2.1], 'steel', { tint: 0x77716c, detail: true });
    const dz = mode === 'shut' ? 0 : mode === 'open' ? door * 0.98 : door * 0.45;
    b.at([x + s * 0.14, FLOOR + h / 2 - 0.05, dz], 0, () => {
      for (const k of [-1, 0, 1]) b.box([0, 0, (k * door) / 3], [0.06, h - 0.2, door / 3 - 0.015], wood, { tint: o.tint, solid: false });
      for (const y of [-1, 1]) b.box([s * 0.04, y * (h / 2 - 0.2), 0], [0.05, 0.12, door], 'rust', { tint: trim, solid: false, chamfer: 0 });
      b.plank([s * 0.05, -h / 2 + 0.3, -door / 2 + 0.1], [s * 0.05, h / 2 - 0.3, door / 2 - 0.1], 0.05, 0.1, 'rust', { tint: trim, detail: true, chamfer: 0 });
      b.rod([s * 0.08, -0.25, -door / 2 + 0.25], [s * 0.08, 0.25, -door / 2 + 0.25], 0.03, 'steel', { tint: 0x888380, detail: true });
      if (mode !== 'open' && !closed) b.collider({ t: 'box', h: [0.05, h / 2, door / 2] }, [0, 0, 0], 0, 'wood');
    });
  };
  wall(-1, o.doorL ?? 'shut'); wall(1, o.doorR ?? 'shut');
  for (const e of [-1, 1]) {
    if ((e > 0 ? o.endF : o.endB) === false) { // end knocked out: only the corner posts and a splintered rim are left
      for (const s of [-1, 1]) b.box([s * (w / 2 - 0.07), FLOOR + h / 2, e * (L / 2 - 0.06)], [0.14, h, 0.12], 'rust', { tint: trim, solid: false });
      for (let i = 0; i < 6; i++) b.box([(-w / 2 + 0.3) + i * 0.47, FLOOR + h - 0.2 - b.range(0, 0.18), e * (L / 2 - 0.05)], [0.4, b.range(0.25, 0.6), 0.06], wood, { tint: o.tint, detail: true, rot: [0, 0, b.range(-5, 5)] });
      continue;
    }
    for (const k of [-1, 0, 1]) b.box([(k * w) / 3, FLOOR + h / 2, e * (L / 2 - 0.05)], [w / 3 - 0.015, h, 0.08], wood, { tint: o.tint, solid: false });
    if (!closed) b.collider({ t: 'box', h: [w / 2, h / 2, 0.05] }, [0, FLOOR + h / 2, e * (L / 2 - 0.05)], 0, 'wood');
    for (const y of [0.1, 0.9, 1.7, 2.5]) b.box([0, FLOOR + y, e * (L / 2 + 0.02)], [w, 0.1, 0.07], 'rust', { tint: trim, solid: false, chamfer: 0 });
    // Ladder and hand brake
    for (let i = 0; i < 7; i++) b.rod([0.62, FLOOR + 0.2 + i * 0.42, e * (L / 2 + 0.13)], [1.18, FLOOR + 0.2 + i * 0.42, e * (L / 2 + 0.13)], 0.022, 'steel', { tint: 0x88827c, detail: true });
    if (e > 0) { b.rod([-0.8, FLOOR + 1.6, e * (L / 2 + 0.1)], [-0.8, FLOOR + 1.6, e * (L / 2 + 0.2)], 0.24, 'paint', { tint: trim, detail: true, segs: 14 }); b.rod([-0.8, FLOOR, e * (L / 2 + 0.13)], [-0.8, FLOOR + 1.6, e * (L / 2 + 0.13)], 0.025, 'steel', { tint: 0x88827c, detail: true }); }
  }
  if (o.roof !== false) {
    const y = FLOOR + h;
    for (const s of [-1, 1]) {
      b.at([s * (w / 4 + 0.02), y + 0.13, 0], [0, 0, -s * 8], () => {
        const n = 5;
        for (let i = 0; i < n; i++) b.box([0, 0, (i - (n - 1) / 2) * (L / n)], [w / 2 + 0.16, 0.05, L / n - 0.01], 'corrugated', { tint: 0xf4ece2, solid: false, chamfer: 0 });
        for (let i = 0; i <= n; i++) b.box([0, 0.04, (i - n / 2) * (L / n) * 0.995], [w / 2 + 0.17, 0.05, 0.07], 'corrugated', { tint: 0xd8cec4, solid: false, chamfer: 0 });
        b.collider({ t: 'box', h: [w / 4 + 0.08, 0.05, L / 2] }, [0, 0, 0], 0, 'metal');
      });
    }
    for (const x of [-0.22, 0, 0.22]) b.slab([x, ROOF, 0], [0.2, 0.05, L + 0.3], 'planks', { tint: C.sleeper3, solid: false, chamfer: 0.01 });
    b.collider({ t: 'box', h: [0.33, 0.06, L / 2 + 0.15] }, [0, ROOF - 0.06, 0], 0, 'wood');
    for (let i = -2; i <= 2; i++) b.box([0, ROOF - 0.09, i * L * 0.22], [0.66, 0.08, 0.08], 'rust', { tint: trim, detail: true });
  }
  for (const s of [-1, 1]) {
    const z = -(L / 2 - (L - door) / 4), x = s * (w / 2 + 0.03);
    if (o.text) word(b, o.text, [x, FLOOR + 1.95, z], s * 90, 0.42);
    if (o.mark) word(b, o.mark, [x, FLOOR + 1.4, z], s * 90, 0.2);
  }
}

/** Open wagon with a heap of coal that slopes up toward the front end. */
export function coalwagon(b: Builder, o: { len?: number; tint: number; text?: string; load?: boolean }): void {
  const L = o.len ?? 8.6, w = 2.9, h = 1.35;
  underframe(b, L, w, FLOOR);
  b.slab([0, FLOOR, 0], [w, 0.12, L], 'plate', { tint: 0xd8ccc0 });
  for (const s of [-1, 1]) {
    b.box([s * (w / 2 - 0.05), FLOOR + h / 2, 0], [0.1, h, L], 'container', { tint: o.tint, surface: 'metal' });
    b.box([s * (w / 2 - 0.05), FLOOR + h, 0], [0.18, 0.1, L + 0.1], 'rust', { tint: C.iron, solid: false });
    for (let i = 0; i <= 6; i++) b.box([s * (w / 2 + 0.04), FLOOR + h / 2, (i / 6 - 0.5) * (L - 0.2)], [0.1, h, 0.12], 'rust', { tint: C.iron, solid: false, chamfer: 0 });
    if (o.text) word(b, o.text, [s * (w / 2 + 0.012), FLOOR + 0.75, s * -L * 0.08], s * 90, 0.46);
  }
  // Tail end is let down to walk over; the head end stands.
  b.box([0, FLOOR + h / 2, L / 2 - 0.05], [w - 0.2, h, 0.1], 'container', { tint: o.tint });
  b.at([0, FLOOR - 0.02, -L / 2 - 0.02], [0, 0, 0], () => b.box([0, -0.02, -0.38], [w - 0.24, 0.07, 0.8], 'container', { tint: o.tint }));
  if (o.load === false) return;
  // Coal: a ragged ramp of lumps over a plain sloping collider.
  const z0 = -L * 0.3, z1 = L / 2 - 0.5, top = h + 0.35, nx = 7, nz = 12, H: number[][] = [];
  for (let j = 0; j <= nz; j++) H.push(Array.from({ length: nx + 1 }, (_, i) => { const f = j / nz, u = i / nx * 2 - 1; const y = Math.min(1, f * 1.18) * top * (1 - 0.22 * u * u); return Math.max(0, y + (f > 0 ? b.range(-0.07, 0.07) : 0)); }));
  const pos: number[] = [], V = (i: number, j: number): V3 => [((i / nx) * 2 - 1) * (w / 2 - 0.1), FLOOR + H[j]![i]!, z0 + ((z1 - z0) * j) / nz];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pos.push(...V(i, j), ...V(i, j + 1), ...V(i + 1, j + 1), ...V(i, j), ...V(i + 1, j + 1), ...V(i + 1, j));
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  b.shape(g, [0, 0, 0], 'rock', { tint: 0x5a5452, collide: 'none' });
  for (let i = 0; i < 46; i++) { const j = 1 + Math.floor(b.rand() * (nz - 1)), k = Math.floor(b.rand() * nx), v = V(k, j); b.box([v[0] + b.range(0, 0.3), v[1] + 0.04, v[2] + b.range(-0.1, 0.1)], [b.range(0.14, 0.34), b.range(0.12, 0.26), b.range(0.14, 0.3)], 'rock', { tint: b.pick([0x4a4648, 0x6a6460, 0x38363a]), detail: true, rot: [b.range(0, 60), b.range(0, 90), 0], chamfer: 0.05 }); }
  const hull = [[-1, 0, z0], [1, 0, z0], [-1, top * 0.94, z0 + (z1 - z0) * 0.85], [1, top * 0.94, z0 + (z1 - z0) * 0.85], [-1, top * 0.94, z1], [1, top * 0.94, z1], [-1, 0, z1], [1, 0, z1]];
  b.collider({ t: 'hull', pts: new Float32Array(hull.flatMap(([x, y, z]) => [x! * (w / 2 - 0.15), FLOOR + y!, z!])) }, [0, 0, 0], 0, 'stone');
}

/** Height of the walkway on a tank wagon. */
export const TANK_TOP = FLOOR + 2.95;
export function tankcar(b: Builder, o: { len?: number; tint: number; band?: number; text?: string }): void {
  const L = o.len ?? 8.8, r = 1.32, y = FLOOR + 0.22 + r;
  underframe(b, L, 2.6, FLOOR);
  b.slab([0, FLOOR, 0], [2.6, 0.1, L], 'plate', { tint: 0xd0c4b8 });
  b.rod([0, y, -L / 2 + 0.55], [0, y, L / 2 - 0.55], r, 'rust', { tint: o.tint, segs: 30 });
  for (const e of [-1, 1]) {
    b.rod([0, y, e * (L / 2 - 0.55)], [0, y, e * (L / 2 - 0.3)], r, 'rust', { tint: o.tint, r2: r * 0.72, segs: 30, solid: false });
    b.box([0, FLOOR + 0.3, e * L * 0.32], [2.3, 0.6, 0.35], 'rust', { tint: C.iron, solid: false });
  }
  for (const z of [-0.36, -0.12, 0.12, 0.36]) b.rod([0, y, z * L - 0.05], [0, y, z * L + 0.05], r + 0.025, 'paint', { tint: o.band ?? C.cream, solid: false, segs: 30 });
  if (o.text) for (const s of [-1, 1]) word(b, o.text, [s * (r + 0.035), y + 0.05, 0], s * 90, 0.55, C.black);
  // Dome and hatch
  b.disc([0, y + r + 0.5, 0], 0.55, 0.7, 'rust', { tint: o.tint, segs: 22 }); b.disc([0, y + r + 0.58, 0], 0.4, 0.1, 'steel', { tint: 0x8a8580, solid: false });
  b.rod([-0.3, y + r + 0.64, 0], [0.3, y + r + 0.64, 0], 0.035, 'paint', { tint: C.green, detail: true });
  // Walkway planks on both sides of the dome
  for (const e of [-1, 1]) {
    for (const x of [-0.24, 0, 0.24]) b.slab([x, TANK_TOP, e * L * 0.27], [0.21, 0.06, L * 0.36], 'planks', { tint: C.sleeper3, solid: false, chamfer: 0.01 });
    b.collider({ t: 'box', h: [0.36, 0.08, L * 0.18] }, [0, TANK_TOP - 0.08, e * L * 0.27], 0, 'wood');
    for (const z of [0.14, 0.28, 0.42]) b.box([0, TANK_TOP - 0.11, e * L * z], [0.8, 0.1, 0.07], 'rust', { tint: C.iron, solid: false });
  }
  // Side ladder and handrail
  for (const s of [-1, 1]) {
    b.rod([s * (r + 0.1), y + 0.35, -L / 2 + 0.7], [s * (r + 0.1), y + 0.35, L / 2 - 0.7], 0.03, 'steel', { tint: C.steel, detail: true });
    for (let i = 0; i < 7; i++) b.rod([s * 1.36, FLOOR + 0.2 + i * 0.32, 0.65], [s * 1.36, FLOOR + 0.2 + i * 0.32, 1.1], 0.022, 'steel', { tint: C.steel, detail: true });
  }
}

/** Brake van with a lookout on the roof, a stove pipe and warm windows: someone lives in it. */
export const VAN = { len: 7.6, floor: FLOOR, roof: FLOOR + 2.95, lookout: FLOOR + 4.15 } as const;
export function brakevan(b: Builder, o: { tint: number; text?: string }): void {
  const L = VAN.len, w = 2.8, h = 2.75, body = L - 2.2;
  underframe(b, L, w, FLOOR);
  b.slab([0, FLOOR, 0], [w, 0.12, L], 'planks', { tint: 0xfff0e0 });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.05);
    b.box([x, FLOOR + 0.5, 0], [0.08, 1, body], 'container', { tint: o.tint, solid: false });
    b.box([x, FLOOR + h - 0.35, 0], [0.08, 0.7, body], 'container', { tint: o.tint, solid: false });
    for (const z of [-0.42, -0.14, 0.14, 0.42]) b.box([x, FLOOR + 1.52, z * body], [0.08, 1.06, body * (Math.abs(z) > 0.3 ? 0.16 : 0.12)], 'container', { tint: o.tint, solid: false });
    for (const z of [-0.28, 0, 0.28]) { b.box([x, FLOOR + 1.52, z * body], [0.03, 1, body * 0.17], 'glow', { tint: 0x9a6228, solid: false, chamfer: 0 }); for (const k of [-1, 1]) b.box([x + s * 0.05, FLOOR + 1.52 + k * 0.52, z * body], [0.07, 0.08, body * 0.19], 'paint', { tint: C.cream, solid: false }); b.box([x + s * 0.04, FLOOR + 1.52, z * body], [0.05, 1, 0.05], 'paint', { tint: C.cream, detail: true }); }
    if (s > 0) b.collider({ t: 'box', h: [w / 2, h / 2, body / 2 + 0.04] }, [0, FLOOR + h / 2, 0], 0, 'wood');
    b.box([x + s * 0.05, FLOOR + 1.0, 0], [0.06, 0.09, body], 'paint', { tint: C.cream, solid: false });
    for (const e of [-1, 1]) { // end platform railings
      b.rod([s * 1.28, FLOOR, e * (L / 2 - 0.1)], [s * 1.28, FLOOR + 1.05, e * (L / 2 - 0.1)], 0.035, 'paint', { tint: C.cream, solid: false });
      b.rod([s * 1.28, FLOOR + 1.05, e * (L / 2 - 0.1)], [s * 0.45, FLOOR + 1.05, e * (L / 2 - 0.1)], 0.035, 'paint', { tint: C.cream, solid: false });
      b.rod([s * 1.28, FLOOR, e * (L / 2 - 0.1)], [s * 1.28, VAN.roof - 0.1, e * (L / 2 - 0.1)], 0.04, 'paint', { tint: C.cream, solid: false });
    }
    if (o.text) word(b, o.text, [x + s * 0.045, FLOOR + 0.5, 0], s * 90, 0.36);
  }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) { b.box([s * 0.95, FLOOR + h / 2, e * (body / 2)], [0.9, h, 0.08], 'container', { tint: o.tint, solid: false }); }
    b.box([0, FLOOR + 1.05, e * (body / 2 - 0.02)], [1, 2.1, 0.06], 'finewood', { tint: 0xc0d0b8, solid: false }); b.box([0, FLOOR + 2.42, e * (body / 2)], [1, 0.66, 0.08], 'container', { tint: o.tint, solid: false });
    b.ball([0.36, FLOOR + 1.05, e * (body / 2 + 0.05)], 0.05, 'brass', { tint: C.brass, detail: true });
  }
  b.slab([0, VAN.roof, 0], [w + 0.25, 0.14, L + 0.1], 'corrugated', { tint: 0xe0eae0 });
  b.box([0, VAN.roof - 0.13, 0], [w + 0.3, 0.08, L + 0.16], 'paint', { tint: C.cream, solid: false });
  // Lookout
  const cy = VAN.roof + 0.55;
  for (const s of [-1, 1]) { b.box([s * 1.1, cy, -0.3], [0.07, 1.1, 2], 'container', { tint: o.tint, solid: false }); b.box([s * 1.14, cy + 0.12, -0.3], [0.04, 0.5, 1.4], 'glow', { tint: 0x9a6228, solid: false, chamfer: 0 }); }
  for (const e of [-1, 1]) { b.box([0, cy, -0.3 + e], [2.2, 1.1, 0.07], 'container', { tint: o.tint, solid: false }); b.box([0, cy + 0.12, -0.3 + e * 1.04], [1.5, 0.5, 0.04], 'glow', { tint: 0x9a6228, solid: false, chamfer: 0 }); }
  b.collider({ t: 'box', h: [1.12, 0.55, 1.03] }, [0, cy, -0.3], 0, 'wood');
  b.slab([0, VAN.lookout, -0.3], [2.5, 0.12, 2.35], 'corrugated', { tint: 0xe0eae0 });
  b.rod([0.8, VAN.roof, 2.1], [0.8, VAN.roof + 0.95, 2.1], 0.11, 'rust', { tint: C.coal, solid: false }); b.disc([0.8, VAN.roof + 1.12, 2.1], 0.05, 0.16, 'rust', { tint: C.coal, rBottom: 0.22, solid: false });
  b.light([1.55, FLOOR + 1.5, 0], C.glow, 0.9, 0); b.light([-1.55, FLOOR + 1.5, 0], C.glow, 0.9, 0);
  for (const s of [-1, 1]) { b.box([s * 1.1, FLOOR + 1.7, -L / 2], [0.2, 0.28, 0.18], 'paint', { tint: C.black, solid: false }); b.disc([s * 1.1, FLOOR + 1.9, -L / 2], 0.05, 0.08, 'paint', { tint: C.black, solid: false, rBottom: 0.1 }); b.rod([s * 1.1, FLOOR + 1.7, -L / 2 - 0.09], [s * 1.1, FLOOR + 1.7, -L / 2 - 0.12], 0.075, 'glow', { tint: 0x55ff9a, solid: false }); b.light([s * 1.1, FLOOR + 1.7, -L / 2 - 0.2], 0x55ff9a, 0.4); }
}

// ---- lineside ----

/** Lattice post between two heights, square plan. */
export function lattice(b: Builder, p: V3, w: number, h: number, o: { tint?: number; rot?: number; solid?: boolean; bay?: number } = {}): void {
  const t = o.tint ?? C.cream, r = 0.05, n = Math.max(1, Math.round(h / (o.bay ?? w * 1.4)));
  b.at(p, o.rot ?? 0, () => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box([(x * w) / 2, h / 2, (z * w) / 2], [r * 2, h, r * 2], 'paint', { tint: t, solid: false, chamfer: 0 });
    for (let i = 0; i < n; i++) {
      const y0 = (h * i) / n, y1 = (h * (i + 1)) / n, f = i % 2 ? 1 : -1;
      for (const s of [-1, 1]) {
        b.rod([(-f * w) / 2, y0, (s * w) / 2], [(f * w) / 2, y1, (s * w) / 2], r * 0.55, 'paint', { tint: t, solid: false, segs: 4 });
        b.rod([(s * w) / 2, y0, (f * w) / 2], [(s * w) / 2, y1, (-f * w) / 2], r * 0.55, 'paint', { tint: t, solid: false, segs: 4 });
      }
    }
    if (o.solid !== false) b.collider({ t: 'box', h: [w / 2 + r, h / 2, w / 2 + r] }, [0, h / 2, 0], 0, 'metal');
  });
}

/** Lattice girder from `a` to `c`; the points lie on the middle of its top. */
export function girder(b: Builder, a: V3, c: V3, w: number, h: number, o: { tint?: number; deck?: 'planks' | 'plate' | null; solid?: boolean; bays?: number } = {}): void {
  const t = o.tint ?? C.cream, A = new Vector3(...a), dir = new Vector3(...c).sub(A), len = dir.length();
  const yaw = (Math.atan2(dir.x, dir.z) * 180) / Math.PI, pitch = (-Math.asin(dir.y / len) * 180) / Math.PI;
  b.at(a, [pitch, yaw, 0], () => {
    const n = o.bays ?? Math.max(2, Math.round(len / (h * 1.15)));
    for (const s of [-1, 1]) for (const y of [-0.05, -h]) b.box([(s * w) / 2, y - 0.02, len / 2], [0.1, 0.12, len], 'paint', { tint: t, solid: false, chamfer: 0 });
    for (let i = 0; i <= n; i++) {
      const z = (len * i) / n;
      for (const s of [-1, 1]) {
        b.box([(s * w) / 2, -h / 2, z], [0.07, h, 0.07], 'paint', { tint: t, solid: false, chamfer: 0 });
        if (i < n) b.rod([(s * w) / 2, i % 2 ? -0.08 : -h, z], [(s * w) / 2, i % 2 ? -h : -0.08, z + len / n], 0.035, 'paint', { tint: t, solid: false, segs: 4 });
      }
      b.box([0, -h, z], [w, 0.07, 0.07], 'paint', { tint: t, solid: false, chamfer: 0 });
      if (!o.deck) b.box([0, -0.05, z], [w, 0.07, 0.07], 'paint', { tint: t, solid: false, chamfer: 0 });
    }
    if (o.deck) {
      const k = Math.round(len / 0.34);
      if (o.deck === 'planks') for (let i = 0; i < k; i++) b.slab([b.range(-0.03, 0.03), 0.05, ((i + 0.5) * len) / k], [w + 0.16, 0.06, len / k - 0.03], 'planks', { tint: b.pick([C.sleeper3, C.sleeper, 0xcdbba4]), solid: false, chamfer: 0 });
      else b.slab([0, 0.05, len / 2], [w + 0.1, 0.06, len], 'plate', { solid: false });
    }
    if (o.solid !== false) b.collider({ t: 'box', h: [w / 2 + 0.06, (h + 0.05) / 2, len / 2] }, [0, 0.05 - (h + 0.05) / 2, len / 2], 0, o.deck === 'planks' ? 'wood' : 'metal');
  });
}

/** Semaphore arm with its spectacle, built along +X from the pivot. Used inside a mover. The top of the arm can be stood on. */
export function semaphore(b: Builder, len: number): void {
  const w = 0.56, h = 0.34;
  b.box([len / 2 + 0.1, -h / 2 + 0.05, 0], [len, h, w], 'paint', { tint: C.cream });
  b.box([len / 2 + 0.1, 0.052, 0], [len - 0.1, 0.02, w - 0.1], 'planks', { tint: 0xf4ead0, solid: false, chamfer: 0 });
  for (const x of [len * 0.45, len * 0.78]) b.box([x, -h / 2 + 0.05, 0], [0.36, h + 0.014, w + 0.014], 'paint', { tint: C.darkgreen, solid: false, chamfer: 0 });
  b.box([0, 0, 0], [0.5, 0.3, 0.3], 'rust', { tint: C.iron, solid: false });
  b.rod([-0.55, 0.05, 0.12], [-0.55, 0.05, 0.2], 0.2, 'paint', { tint: C.black, solid: false, segs: 16 }); b.rod([-0.55, 0.05, 0.1], [-0.55, 0.05, 0.22], 0.15, 'glow', { tint: 0x46f59a, solid: false, segs: 16 });
  b.box([-0.35, 0, 0.1], [0.5, 0.1, 0.1], 'rust', { tint: C.iron, solid: false });
  b.light([-0.55, 0.05, 0.3], 0x46f59a, 0.55, 0.25);
}

/** Lamp on a post. `p` is the foot. */
export function lamp(b: Builder, p: V3, h = 3.2, rot: Rot = 0, power = 0.3): void {
  b.at(p, rot, () => {
    b.disc([0, 0.3, 0], 0.13, 0.3, 'paint', { tint: C.darkgreen, solid: false, rBottom: 0.2 });
    b.rod([0, 0, 0], [0, h - 0.35, 0], 0.06, 'paint', { tint: C.darkgreen, segs: 8, r2: 0.045 });
    b.rod([-0.3, h - 0.55, 0], [0.3, h - 0.55, 0], 0.025, 'paint', { tint: C.darkgreen, detail: true });
    b.disc([0, h - 0.05, 0], 0.2, 0.36, 'glow', { tint: 0xffdf9e, solid: false, rBottom: 0.13, segs: 6 });
    b.disc([0, h + 0.12, 0], 0.06, 0.18, 'paint', { tint: C.darkgreen, solid: false, rBottom: 0.27, segs: 6 }); b.ball([0, h + 0.16, 0], 0.05, 'paint', { tint: C.darkgreen, detail: true });
    b.light([0, h - 0.2, 0], C.glow, 0.8, power);
  });
}

/** Slatted bench with iron ends. `p` is the middle of the foot, sitters face +Z. */
export function bench(b: Builder, p: V3, rot: Rot = 0, len = 2): void {
  b.at(p, rot, () => {
    for (const s of [-1, 1]) {
      const x = s * (len / 2 - 0.15);
      b.box([x, 0.22, 0.2], [0.06, 0.44, 0.06], 'paint', { tint: C.black, solid: false }); b.box([x, 0.45, -0.18], [0.06, 0.9, 0.06], 'paint', { tint: C.black, solid: false, rot: [-8, 0, 0] });
      b.box([x, 0.42, 0.02], [0.06, 0.05, 0.5], 'paint', { tint: C.black, solid: false }); b.box([x, 0.64, 0.05], [0.07, 0.05, 0.42], 'paint', { tint: C.black, solid: false });
    }
    for (let i = 0; i < 4; i++) b.box([0, 0.46, -0.14 + i * 0.12], [len, 0.035, 0.1], 'finewood', { tint: 0xbfe0c4, solid: false });
    for (let i = 0; i < 3; i++) b.box([0, 0.6 + i * 0.13, -0.2 - i * 0.02], [len, 0.1, 0.035], 'finewood', { tint: 0xbfe0c4, solid: false, rot: [-8, 0, 0] });
    b.collider({ t: 'box', h: [len / 2, 0.24, 0.26] }, [0, 0.24, 0.04], 0, 'wood'); b.collider({ t: 'box', h: [len / 2, 0.45, 0.05] }, [0, 0.47, -0.22], 0, 'wood');
  });
}

/** Station clock, two faces, on a bracket. `t` is the time shown in hours. */
export function clock(b: Builder, p: V3, r: number, rot: Rot, t = 10.2): void {
  b.at(p, rot, () => {
    b.rod([0, 0, -0.13], [0, 0, 0.13], r + 0.07, 'paint', { tint: C.darkgreen, solid: false, segs: 30 });
    for (const s of [-1, 1]) b.at([0, 0, s * 0.14], s > 0 ? 0 : 180, () => {
      b.rod([0, 0, 0], [0, 0, 0.012], r, 'glow', { tint: 0x9c927a, solid: false, segs: 30 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.box([Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84, 0.016], [i % 3 ? 0.018 : 0.035, r * 0.16, 0.01], 'paint', { tint: C.black, detail: true, rot: [0, 0, -(i / 12) * 360], chamfer: 0 }); }
      const h = (t / 12) * 360, m = (t % 1) * 360;
      b.at([0, 0, 0.024], [0, 0, -h], () => b.box([0, r * 0.24, 0], [0.045, r * 0.56, 0.01], 'paint', { tint: C.black, solid: false, chamfer: 0 }));
      b.at([0, 0, 0.032], [0, 0, -m], () => b.box([0, r * 0.36, 0], [0.03, r * 0.84, 0.01], 'paint', { tint: C.black, solid: false, chamfer: 0 }));
    });
  });
}

/** Enamel sign with lettering on both sides. `p` is the middle of the board. */
export function sign(b: Builder, text: string, p: V3, rot: Rot, h = 0.34, o: { tint?: number; ink?: number; back?: boolean } = {}): void {
  const w = ((text.length * 6 - 1) * h) / 7 + h * 0.9;
  b.at(p, rot, () => {
    b.box([0, 0, 0], [w, h * 1.7, 0.06], 'paint', { tint: o.tint ?? C.darkgreen, solid: false });
    b.box([0, 0, 0], [w + 0.08, h * 1.7 + 0.08, 0.04], 'paint', { tint: o.ink ?? C.cream, solid: false });
    word(b, text, [0, 0, 0.034], 0, h, o.ink ?? C.cream); if (o.back !== false) word(b, text, [0, 0, -0.034], 180, h, o.ink ?? C.cream);
  });
}

/** Buffer stop. With `spring` its plate throws the player up. */
export function buffers(b: Builder, p: V3, rot: Rot): void {
  weldHere(b, (t) => t.at(p, rot, () => {
    for (const s of [-1, 1]) {
      t.plank([s * 0.75, 0, -1.6], [s * 0.75, 1.25, -0.1], 0.2, 0.2, 'rust', { tint: C.iron }); t.box([s * 0.75, 0.65, 0], [0.22, 1.3, 0.22], 'rust', { tint: C.iron });
      t.rod([s * 0.75, 1.05, 0.1], [s * 0.75, 1.05, 0.45], 0.1, 'steel', { tint: 0x8a8580, solid: false }); t.rod([s * 0.75, 1.05, 0.45], [s * 0.75, 1.05, 0.52], 0.26, 'rust', { tint: C.iron, solid: false });
    }
    t.box([0, 1.05, 0], [2.3, 0.42, 0.26], 'beam', { tint: C.cream }); for (const x of [-0.75, 0, 0.75]) t.box([x, 1.05, 0.005], [0.26, 0.425, 0.262], 'paint', { tint: C.black, solid: false, chamfer: 0 });
  }));
}
