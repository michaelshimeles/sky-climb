// Clock parts: gears, pillars, plates, bells, dials, springs, chains. Everything takes the centre of its top as `p` unless it says otherwise.
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, Path, Quaternion, RingGeometry, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import type { Motion, V3 } from '../../../shared/types.ts';
import { basis, type Builder, type Rot } from '../../builder.ts';
import type { MatName } from '../../materials.ts';

export const TAU = Math.PI * 2;
/** Satin lacquered metal for the big surfaces. Bare brass only mirrors the night and goes black, so it is kept for edges and turned parts. */
export const BODY: MatName = 'paint';
export const RAD = Math.PI / 180;

export const C = {
  brass: 0xc88e34, brassDark: 0x8a5a28, brassLight: 0xf4d07c, bronze: 0x7d5a38,
  steel: 0xc3cde0, blue: 0x3a62bd, blueLight: 0x6f97e6, enamel: 0x18224a, night: 0x0e1430, ivory: 0xf5ecd6, ink: 0x1a2140, lamp: 0xffd890,
} as const;

/** Point at an angle (degrees, from +X toward +Z), a radius and a height. */
export const P = (deg: number, r: number, y: number): V3 => [Math.cos(deg * RAD) * r, y, Math.sin(deg * RAD) * r];
/** Turn that makes local +Z point away from the tower's axis at this angle. */
export const out = (deg: number): number => 90 - deg;
export const mid = (a: V3, b: V3, f = 0.5): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
/** Yaw that points local +Z from a to b. */
export const toward = (a: V3, b: V3): number => Math.atan2(b[0] - a[0], b[2] - a[2]) / RAD;

const store = new Map<string, BufferGeometry>();
export const once = (key: string, make: () => BufferGeometry): BufferGeometry => {
  let g = store.get(key);
  if (!g) store.set(key, (g = make()));
  return g;
};
const ONE = new Vector3(1, 1, 1);
export const mat4 = (p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1): Matrix4 =>
  new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(r[0] * RAD, r[1] * RAD, r[2] * RAD, 'YXZ')), typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s));

/** Joins geometries into one, so that a run of small parts costs one visual. */
export function fuse(list: [BufferGeometry, Matrix4][]): BufferGeometry {
  let n = 0, m = 0;
  for (const [g] of list) { const c = g.getAttribute('position').count; n += c; m += g.index ? g.index.count : c; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(m);
  const v = new Vector3(), q = new Quaternion(), t = new Vector3(), s = new Vector3();
  let vo = 0, io = 0;
  for (const [g, mx] of list) {
    const a = g.getAttribute('position'), b = g.getAttribute('normal');
    mx.decompose(t, q, s);
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(mx); pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
      v.fromBufferAttribute(b, i); v.set(v.x / s.x, v.y / s.y, v.z / s.z).applyQuaternion(q).normalize(); nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = vo + g.index.getX(i);
    else for (let i = 0; i < a.count; i++) idx[io++] = vo + i;
    vo += a.count;
  }
  const o = new BufferGeometry();
  o.setAttribute('position', new BufferAttribute(pos, 3));
  o.setAttribute('normal', new BufferAttribute(nor, 3));
  o.setIndex(new BufferAttribute(idx, 1));
  return o;
}
const I4 = new Matrix4();

// ---- gears ----

export interface GearSpec {
  /** Number of teeth and pitch radius. Two gears mesh when r / n is the same for both. */
  n: number; r: number;
  /** Thickness along the axle. */
  t: number;
  /** Tooth height above and depth below the pitch circle. */
  add?: number; ded?: number;
  tooth?: 'spur' | 'escape';
  /** Openings through the web: from radius, to radius, how many, bar between them. */
  win?: [number, number, number, number][];
  /** Which way the axle points. 'y' lies flat, 'z' stands up. */
  axis: 'y' | 'z';
}
/** Undercut of escape wheel teeth: their leading face leans this far forward, which makes a seat to stand in. */
export const LEAN = 12;

function outline(s: GearSpec, coarse = false): Vector2[] {
  const ra = s.r + (s.add ?? s.r / s.n * 1.8), rr = s.r - (s.ded ?? s.r / s.n * 2.1), T = TAU / s.n, pts: Vector2[] = [];
  const at = (a: number, r: number) => pts.push(new Vector2(Math.cos(a) * r, Math.sin(a) * r));
  for (let i = 0; i < s.n; i++) {
    const a = i * T;
    if (s.tooth === 'escape') {
      const h = ra - rr, lead = (h * Math.tan(LEAN * RAD)) / rr;
      at(a - 0.62 * T, rr); at(a - 0.5 * T, rr); at(a - 0.36 * T, rr + h * 0.1); at(a - 0.23 * T, rr + h * 0.36); at(a - 0.13 * T, rr + h * 0.72); at(a - 0.075 * T, ra - 0.1); at(a, ra); at(a - lead, rr);
    } else if (coarse || s.n >= 26) {
      at(a - 0.275 * T, rr); at(a - 0.135 * T, ra); at(a + 0.135 * T, ra); at(a + 0.275 * T, rr);
    } else {
      if (s.n < 30) at(a - 0.5 * T, rr);
      at(a - 0.29 * T, rr); at(a - 0.225 * T, s.r); at(a - 0.12 * T, ra); at(a + 0.12 * T, ra); at(a + 0.225 * T, s.r); at(a + 0.29 * T, rr);
    }
  }
  return pts;
}
function windows(s: GearSpec, fine: boolean): Path[] {
  const list: Path[] = [];
  for (const [r0, r1, k, bar] of s.win ?? []) for (let i = 0; i < k; i++) {
    const c = ((i + 0.5) * TAU) / k, half = (r: number) => Math.PI / k - bar / (2 * r), n = fine ? Math.max(4, Math.ceil((half(r1) * r1) / 1.1)) : 4, pts: Vector2[] = [];
    const cut = Math.min(0.35, (r1 - r0) * 0.2);
    const at = (a: number, r: number) => pts.push(new Vector2(Math.cos(a) * r, Math.sin(a) * r));
    for (let j = 0; j <= n; j++) at(c - half(r1) + cut / r1 + (2 * (half(r1) - cut / r1) * j) / n, r1);
    at(c + half(r1 - cut), r1 - cut); at(c + half(r0 + cut), r0 + cut);
    for (let j = 0; j <= n; j++) at(c + half(r0) - cut / r0 - (2 * (half(r0) - cut / r0) * j) / n, r0);
    at(c - half(r0 + cut), r0 + cut); at(c - half(r1 - cut), r1 - cut);
    list.push(new Path(pts));
  }
  return list;
}
const extrude = (shape: Shape, t: number, bev: number, axis: 'y' | 'z'): BufferGeometry => {
  const g = new ExtrudeGeometry(shape, bev ? { depth: t - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, steps: 1, curveSegments: 10 } : { depth: t, bevelEnabled: false, steps: 1, curveSegments: 6 });
  g.translate(0, 0, bev ? -t / 2 + bev : -t / 2);
  if (axis === 'y') g.rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  return g;
};
const key = (s: GearSpec) => JSON.stringify(s);
export function gearGeometry(s: GearSpec, solid = false, plain = false): BufferGeometry {
  return once(`gear${solid}${plain}${key(s)}`, () => {
    const shape = new Shape(outline(s, solid));
    shape.holes.push(...windows(s, !solid));
    return extrude(shape, s.t, solid || plain ? 0 : Math.min(0.07, s.t * 0.12), s.axis);
  });
}
const meshShape = (g: BufferGeometry) => {
  const a = g.getAttribute('position');
  return { t: 'mesh' as const, pos: new Float32Array(a.array), idx: g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: a.count }, (_, i) => i) };
};
/** The toothed plate itself, centred on the frame's origin. */
export function gear(b: Builder, s: GearSpec, mat: MatName, tint: number, o: { solid?: boolean; plain?: boolean; p?: V3; rot?: Rot } = {}): void {
  b.at(o.p ?? [0, 0, 0], o.rot ?? 0, () => {
    b.mesh(gearGeometry(s, false, o.solid === false || o.plain), mat === 'crystal' ? mat : BODY, I4, { tint });
    if (o.solid !== false) b.collider(meshShape(gearGeometry(s, true)), [0, 0, 0], 0, 'metal');
  });
}
/** Flat ring, facing +Z. */
export const annulus = (r: number, w: number) => once(`an${r},${w}`, () => { const g = new RingGeometry(r - w / 2, r + w / 2, Math.min(80, Math.max(28, Math.round(r * 7)))); g.deleteAttribute('uv'); return g; });
/** Polished ring lines, inlaid on both faces of a wheel. */
export function rings(b: Builder, axis: 'y' | 'z', radii: number[], t: number, tint: number, w = 0.05, mat: MatName = 'brass'): void {
  const list: [BufferGeometry, Matrix4][] = [], h = t / 2 + 0.012;
  for (const r of radii) for (const s of [-1, 1]) list.push([annulus(r, w * 2.4), axis === 'y' ? mat4([0, s * h, 0], [s * -90, 0, 0]) : mat4([0, 0, s * h], [0, s > 0 ? 0 : 180, 0])]);
  b.mesh(fuse(list), mat, I4, { tint, detail: true });
}
/** Ring of blued screws on both faces of a wheel. */
export function screwRing(b: Builder, axis: 'y' | 'z', r: number, n: number, t: number, size: number, tint: number = C.blue): void {
  const head = once(`sh${size}`, () => new CylinderGeometry(size, size * 1.08, 0.05, 8)), slot = once(`ss${size}`, () => new BoxGeometry(size * 1.7, 0.012, size * 0.26));
  const heads: [BufferGeometry, Matrix4][] = [], slots: [BufferGeometry, Matrix4][] = [];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = (i / n) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r, up = (s * t) / 2;
    const p: V3 = axis === 'y' ? [x, up, y] : [x, y, up], q: V3 = axis === 'y' ? [0, i * 47, 0] : [90, 0, 0];
    heads.push([head, mat4(p, q)]);
    slots.push([slot, mat4(axis === 'y' ? [x, up + s * 0.026, y] : [x, y, up + s * 0.026], axis === 'y' ? [0, i * 47, 0] : [90, 0, 0])]);
  }
  b.mesh(fuse(heads), 'steel', I4, { tint, detail: true });
  b.mesh(fuse(slots), 'paint', I4, { tint: C.night, detail: true });
}
/** Turning rate so that gear B follows gear A, and the starting angle that lets their teeth interleave. Angles in the plane of the gears. */
export function mesh(nA: number, periodA: number, phaseA: number, dir: number, nB: number): { period: number; phase: number } {
  const a0 = Math.sign(periodA) * phaseA * TAU, period = (-periodA * nB) / nA;
  const b0 = dir + Math.PI - (TAU / nB) * (0.5 - (nA * (dir - a0)) / TAU);
  const f = (Math.sign(period) * b0) / TAU;
  return { period, phase: f - Math.floor(f) };
}
export const spinY = (period: number, phase = 0): Motion => ({ k: 'spin', axis: [0, 1, 0], period, phase });
export const spinZ = (period: number, phase = 0): Motion => ({ k: 'spin', axis: [0, 0, 1], period, phase });

// ---- turned parts ----

export function lathe(profile: [number, number][], segs = 28): BufferGeometry {
  return once(`l${segs}${JSON.stringify(profile)}`, () => { const g = new LatheGeometry(profile.map(([x, y]) => new Vector2(Math.max(0.0001, x), y)), segs); g.deleteAttribute('uv'); return g; });
}
/** Turned brass pillar standing on `p`, plain cylinder for collision. */
export function pillar(b: Builder, p: V3, h: number, r: number, tint: number = C.brass, solid = true): void {
  const prof: [number, number][] = [[0, 0], [r * 1.7, 0], [r * 1.7, r * 0.5], [r * 1.3, r * 1.2], [r * 0.85, r * 1.7], [r * 0.95, h * 0.5], [r * 0.85, h - r * 1.7], [r * 1.3, h - r * 1.2], [r * 1.7, h - r * 0.5], [r * 1.7, h], [0, h]];
  b.shape(lathe(prof, 14), p, BODY, { tint, collide: 'none' });
  if (solid) b.collider({ t: 'cyl', r: r * 1.1, hh: h / 2 }, [p[0], p[1] + h / 2, p[2]], 0, 'metal');
}
/** Collider for a lying cylinder: a many-sided bar with one flat face up. Feet slide along it better than on a true cylinder. */
export function prism(b: Builder, a: V3, z: V3, r: number, n = 8): void {
  const d = new Vector3(z[0] - a[0], z[1] - a[1], z[2] - a[2]), len = d.length(), k = r / Math.cos(Math.PI / n), pts: number[] = [];
  for (const e of [-len / 2, len / 2]) for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n) * TAU; pts.push(Math.sin(q) * k, Math.cos(q) * k, e); }
  b.collider({ t: 'hull', pts: new Float32Array(pts) }, mid(a, z), basis(d), 'metal');
}
/** Long arbor or shaft with polished collars. */
export function shaft(b: Builder, a: V3, z: V3, r: number, tint: number = C.steel, collars = 2, solid = true): void {
  b.rod(a, z, r, r < 0.3 && solid ? BODY : 'steel', { tint, solid: false });
  if (solid) prism(b, a, z, r);
  for (let i = 0; i < collars; i++) {
    const f = collars === 1 ? 0.5 : i / (collars - 1), g = 0.02;
    b.rod(mid(a, z, Math.max(0, f - g)), mid(a, z, Math.min(1, f + g)), r * 1.5, 'brass', { tint: C.brassLight, solid: false });
  }
}
/** Balance walk: a bare arbor on the straight line between two platforms, from fraction `f0` to `f1`. Heights are the walking line. */
export function arbor(b: Builder, a: V3, z: V3, f0: number, f1: number, r: number, tint: number = C.steel, dy = 0): void {
  const p = mid(a, z, f0), q = mid(a, z, f1), len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  p[1] += dy - r; q[1] += dy - r;
  shaft(b, p, q, r, tint, 0);
  for (const f of [0, 0.5, 1]) { const w = 0.22 / len, c = Math.min(1 - w, Math.max(w, f)); b.rod(mid(p, q, c - w), mid(p, q, c + w), r * 1.3, 'brass', { tint: C.brassLight, solid: false }); }
}
/** Giant slotted screw. The head is a place to stand. */
export function screw(b: Builder, p: V3, r: number, len: number, yaw = 0, tint: number = C.blue): void {
  const h = r * 0.42;
  b.shape(lathe([[0, -h], [r, -h], [r, -r * 0.16], [r * 0.9, -0.02], [r * 0.62, 0], [0, 0]], 32), p, 'steel', { tint, collide: 'none' });
  b.collider({ t: 'cyl', r: r * 0.97, hh: h / 2 }, [p[0], p[1] - h / 2, p[2]], 0, 'metal');
  b.box([p[0], p[1] - 0.05, p[2]], [r * 1.78, 0.115, r * 0.24], 'paint', { rot: yaw, tint: C.night, solid: false, chamfer: 0 });
  b.disc([p[0], p[1] - h, p[2]], r * 0.55, len, 'steel', { tint: C.steel, solid: false });
  const turns: [BufferGeometry, Matrix4][] = [];
  for (let y = 0.3; y < len; y += 0.24) turns.push([once(`th${r}`, () => new TorusGeometry(r * 0.55, 0.07, 4, 16)), mat4([p[0], p[1] - h - y, p[2]], [96, 0, 0])]);
  if (turns.length) b.mesh(fuse(turns), 'steel', I4, { tint: C.steel, detail: true });
}
/** Hanging driving weight: a turned cylinder. `p` is the centre of the flat top, chains rise from two eyes at the sides. */
export function weight(b: Builder, p: V3, r: number, h: number, yaw: number, chainUp: number, tint: number = C.brass): void {
  b.shape(lathe([[0, -h - r * 0.55], [r * 0.16, -h - r * 0.5], [r * 0.2, -h - r * 0.25], [r * 0.7, -h - r * 0.08], [r, -h + 0.1], [r, -h * 0.72], [r * 0.95, -h * 0.7], [r * 0.95, -h * 0.3], [r, -h * 0.28], [r, -0.12], [r * 0.93, 0], [0, 0]], 28), p, BODY, { tint, collide: 'none' });
  b.collider({ t: 'cyl', r: r * 0.97, hh: h / 2 }, [p[0], p[1] - h / 2, p[2]], 0, 'metal');
  b.at(p, yaw, () => {
    b.mesh(fuse([0.8, 0.6].map((k) => [annulus(r * k, 0.08), mat4([0, 0.012, 0], [-90, 0, 0])])), 'brass', I4, { tint: C.brassLight });
    for (const s of [-1, 1]) {
      b.box([s * r * 0.98, -h * 0.16, 0], [0.2, h * 0.24, 0.34], 'steel', { tint: C.blue, solid: false });
      if (chainUp > 0) chain(b, [s * r * 1.0, -0.05, 0], [s * r * 1.0, chainUp, 0], 0.2);
    }
  });
}
/** Chain of oval links between two points. Scenery, one visual. */
export function chain(b: Builder, a: V3, z: V3, r = 0.2, tint: number = C.steel, sag = 0): void {
  const link = once(`lk${r}`, () => { const g = new TorusGeometry(r, r * 0.28, 4, 9); g.scale(1, 1.6, 1); return g; });
  const len = Math.hypot(z[0] - a[0], z[1] - a[1], z[2] - a[2]), n = Math.max(2, Math.round(len / (r * 2.65))), list: [BufferGeometry, Matrix4][] = [];
  const at = (f: number) => { const m = mid(a, z, f); m[1] -= sag * 4 * f * (1 - f); return new Vector3(...m); };
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n), d = q.clone().sub(p).normalize();
    const rot = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), i % 2 ? Math.PI / 2 : 0));
    list.push([link, new Matrix4().compose(p.add(q).multiplyScalar(0.5), rot, ONE)]);
  }
  b.mesh(fuse(list), 'steel', I4, { tint, detail: true });
}

// ---- plates ----

/** Clock plate with round ends, screws and a jewel: the standard brass ledge. `len` runs along local Z. */
export function cock(b: Builder, p: V3, len: number, w: number, yaw: number, o: { t?: number; tint?: number; jewel?: boolean; mat?: MatName; screws?: boolean } = {}): void {
  const t = o.t ?? 0.34, r = w / 2, half = Math.max(0.01, len / 2 - r), tint = o.tint ?? C.brass;
  const ring: Vector2[] = [];
  for (let i = 0; i <= 12; i++) ring.push(new Vector2(Math.cos((i / 12) * Math.PI) * r, half + Math.sin((i / 12) * Math.PI) * r));
  for (let i = 0; i <= 12; i++) ring.push(new Vector2(-Math.cos((i / 12) * Math.PI) * r, -half - Math.sin((i / 12) * Math.PI) * r));
  const g = once(`cock${len},${w},${t}`, () => extrude(new Shape(ring), t, 0.05, 'y'));
  b.at(p, yaw, () => {
    b.shape(g, [0, -t / 2, 0], o.mat ?? BODY, { tint, collide: 'hull', surface: 'metal' });
    b.shape(once(`cockb${len},${w},${t}`, () => { const c = g.clone(); c.scale(0.8, 1, 0.86); return c; }), [0, -t * 1.35, 0], 'brass', { tint: C.brassDark, detail: true });
    // Polished panel let into the top.
    b.shape(once(`cocki${len},${w}`, () => { const c = new ShapeGeometry(new Shape(ring.map((v) => new Vector2(v.x * (1 - 0.32 / w), v.y * (1 - 0.32 / len)))), 1); c.rotateX(-Math.PI / 2); c.deleteAttribute('uv'); return c; }), [0, 0.012, 0], 'brass', { tint: C.brassLight, detail: true });
    if (o.screws !== false) for (const s of [-1, 1]) miniScrew(b, [0, 0, s * half], Math.min(0.22, r * 0.3), 30 * s + 10);
    if (o.jewel) {
      b.disc([0, 0.012, 0], Math.min(0.42, r * 0.5), 0.03, 'brass', { tint: C.brassLight, solid: false });
      b.disc([0, 0.02, 0], Math.min(0.3, r * 0.36), 0.03, 'porcelain', { tint: 0x7fb4e6, solid: false });
    }
  });
}
export function miniScrew(b: Builder, p: V3, r: number, yaw = 0): void {
  b.disc([p[0], p[1] + 0.03, p[2]], r, 0.08, 'steel', { tint: C.blue, detail: true, segs: 14 });
  b.box([p[0], p[1] + 0.028, p[2]], [r * 1.7, 0.016, r * 0.28], 'paint', { rot: yaw, tint: C.night, detail: true, chamfer: 0 });
}

// ---- bells ----

export function bell(b: Builder, p: V3, r: number, tint: number = C.brass, post = 2): void {
  // `p` is the flat crown on top. The mouth hangs open below.
  const h = r * 1.55, k = 0.52;
  const prof: [number, number][] = [[r * 0.94, -h], [r, -h], [r * 0.99, -h + 0.08 * r], [r * 0.82, -h * 0.72], [r * 0.7, -h * 0.42], [r * 0.655, -h * 0.2], [r * 0.6, -h * 0.07], [r * k, 0], [0, 0]];
  const inner: [number, number][] = [[0, -h * 0.1], [r * 0.52, -h * 0.13], [r * 0.6, -h * 0.4], [r * 0.72, -h * 0.72], [r * 0.94, -h]];
  b.shape(lathe(prof, 32), p, 'brass', { tint, collide: 'hull', surface: 'metal' });
  b.shape(lathe(inner, 24), p, 'brass', { tint: C.brassDark, solid: false });
  const bands: [BufferGeometry, Matrix4][] = [[0.9, 0.93], [0.84, 0.885], [0.44, 0.71], [0.4, 0.7]].map(([f, w]) => [once(`bb${r}${f}`, () => new TorusGeometry(r * w!, 0.035 * r, 3, 28)), mat4([p[0], p[1] - h * f!, p[2]], [90, 0, 0])]);
  b.mesh(fuse(bands), 'brass', I4, { tint: C.brassLight });
  // Clock bells are bolted to a post that comes up through the mouth.
  b.disc([p[0], p[1] + 0.05, p[2]], r * 0.17, 0.1, 'steel', { tint: C.blue, solid: false, segs: 6 });
  if (post) { b.rod([p[0], p[1] - 0.2, p[2]], [p[0], p[1] - h - post, p[2]], 0.09 * r, 'steel', { tint: C.steel, solid: false }); b.shape(lathe([[0, -0.5], [r * 0.5, -0.5], [r * 0.5, -0.2], [r * 0.2, 0], [0, 0]], 20), [p[0], p[1] - h - post, p[2]], 'brass', { tint: C.brassDark, collide: 'none' }); }
}

// ---- dials ----

/** One metre cube to scale into bars. */
export const unit = () => once('unit', () => new BoxGeometry(1, 1, 1));
const bar = (x: number, y: number, w: number, h: number, a = 0): [BufferGeometry, Matrix4] => [unit(), mat4([x, 0, -y], [0, a, 0], [w, 0.03, h])];
/** Flat Roman numeral, reading with its foot toward the centre. Drawn from bars, about one unit tall. */
export function roman(n: number): [BufferGeometry, Matrix4][] {
  const s = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n]!, w: Record<string, number> = { I: 0.22, V: 0.6, X: 0.62 }, list: [BufferGeometry, Matrix4][] = [];
  let x = -[...s].reduce((a, c) => a + w[c]!, 0) / 2;
  for (const c of s) {
    const m = x + w[c]! / 2;
    if (c === 'I') list.push(bar(m, 0, 0.13, 0.86));
    if (c === 'V') list.push(bar(m - 0.12, 0, 0.15, 0.9, 15), bar(m + 0.12, 0, 0.06, 0.9, -15));
    if (c === 'X') list.push(bar(m, 0, 0.15, 0.94, 27), bar(m, 0, 0.06, 0.94, -27));
    x += w[c]!;
  }
  list.push(bar(0, 0.46, -x * -2 + 0.02, 0.05), bar(0, -0.46, x * 2 + 0.02, 0.05));
  return list;
}
/** All the ink of a dial lying flat at y = 0: chapter ring, numerals, minute track. `skip` leaves out hours. */
export function dialInk(R: number, skip: number[] = []): BufferGeometry {
  return once(`ink${R}${skip}`, () => {
    const list: [BufferGeometry, Matrix4][] = [];
    const nr = R * 0.74, size = R * 0.23;
    for (let h = 1; h <= 12; h++) if (!skip.includes(h)) {
      const a = 90 - h * 30, base = mat4([Math.cos(a * RAD) * nr, 0, -Math.sin(a * RAD) * nr], [0, a - 90, 0], [size, 1, size]);
      for (const [g, m] of roman(h)) list.push([g, base.clone().multiply(m)]);
    }
    for (let k = 0; k < 60; k++) {
      const h = k / 5 === Math.floor(k / 5) ? (k / 5 === 0 ? 12 : k / 5) : 0;
      if (skip.some((s) => Math.abs((((k / 5 - s) % 12) + 18) % 12 - 6) < 0.55)) continue;
      const a = 90 - k * 6, big = h > 0;
      list.push([unit(), mat4([Math.cos(a * RAD) * R * 0.92, 0, -Math.sin(a * RAD) * R * 0.92], [0, a - 90, 0], [big ? 0.12 : 0.05, 0.03, R * (big ? 0.075 : 0.05)])]);
    }
    if (!skip.length) for (const r of [0.885, 0.955, 0.6]) list.push([new TorusGeometry(R * r, 0.022, 3, 72), mat4([0, 0, 0], [90, 0, 0], [1, 1, 0.6])]);
    return fuse(list);
  });
}
/** Opal glass lit from behind. */
export const LIT = 0x6e6350;
/** Enamel dial lying flat, brass rim and back. */
export function dial(b: Builder, p: V3, R: number, yaw: number, o: { face?: number; ink?: number; t?: number; lit?: boolean } = {}): void {
  const t = o.t ?? 0.4;
  b.at(p, yaw, () => {
    b.disc([0, 0, 0], R * 0.97, t * 0.6, o.lit ? 'glow' : 'porcelain', { tint: o.face ?? (o.lit ? LIT : C.ivory), segs: 56, solid: false });
    b.shape(lathe([[0, -t], [R * 0.9, -t], [R * 1.02, -t * 0.62], [R * 1.03, -0.02], [R * 1.0, 0.03], [R * 0.965, 0.0]], 56), [0, 0, 0], 'brass', { tint: C.brass, solid: false });
    b.collider({ t: 'cyl', r: R * 1.02, hh: t / 2 }, [0, -t / 2, 0], 0, 'glass');
    b.mesh(dialInk(R), 'paint', mat4([0, 0.008, 0]), { tint: o.ink ?? C.ink, detail: true });
    // The back is what people see from below: turned rings and a boss.
    b.mesh(fuse([0.3, 0.55, 0.8].map((k) => [annulus(R * k, 0.26), mat4([0, -t - 0.012, 0], [90, 0, 0])])), 'brass', I4, { tint: C.brassLight });
    b.shape(lathe([[0, -t - 0.7], [0.25, -t - 0.65], [0.45, -t - 0.3], [1.1, -t - 0.12], [1.4, -t]], 24), [0, 0, 0], 'brass', { tint: C.brassDark, solid: false });
  });
}
/** Clock hand lying flat along +X from the centre, with a round eye and a spear tip. `tail` is the length behind the centre. */
export function hand(b: Builder, y: number, len: number, w: number, h: number, tail: number, tint: number, o: { solid?: boolean; yaw?: number } = {}): void {
  const eye = len * 0.7, er = w * 1.5, s = new Shape();
  s.moveTo(-tail, -w * 0.5); s.lineTo(eye - er * 0.8, -w * 0.36); s.absarc(eye, 0, er, -2.4, -0.7, false); s.lineTo(len - w * 1.6, -w * 0.3); s.lineTo(len - w * 1.3, -w * 0.62); s.lineTo(len, 0);
  s.lineTo(len - w * 1.3, w * 0.62); s.lineTo(len - w * 1.6, w * 0.3); s.absarc(eye, 0, er, 0.7, 2.4, false); s.lineTo(-tail, w * 0.5); s.absarc(-tail, 0, w * 0.5, Math.PI / 2, Math.PI * 1.5, false);
  const eyeHole = new Path(); eyeHole.absarc(eye, 0, er * 0.55, 0, TAU, true); s.holes.push(eyeHole);
  const g = once(`hand${len},${w},${h},${tail}`, () => { const x = extrude(s, h, Math.min(0.04, h * 0.2), 'y'); x.translate(0, h / 2, 0); return x; });
  b.at([0, y, 0], o.yaw ?? 0, () => {
    b.mesh(g, 'steel', I4, { tint });
    if (o.solid !== false) {
      b.collider({ t: 'box', h: [(len + tail) / 2, h / 2, w * 0.42] }, [(len - tail) / 2, h / 2, 0], 0, 'metal');
      b.collider({ t: 'cyl', r: er, hh: h / 2 }, [eye, h / 2, 0], 0, 'metal');
    }
  });
}

// ---- springs ----

/** Upright coil spring from `p` (the middle of its top) down. Scenery; put a cap on it. */
export function coil(b: Builder, p: V3, R: number, h: number, turns: number, wire: number, tint: number = C.blueLight): void {
  const pts: V3[] = [], n = Math.round(turns * 9);
  for (let i = 0; i <= n; i++) { const a = (i / n) * turns * TAU; pts.push([p[0] + Math.cos(a) * R, p[1] - h * (1 - i / n), p[2] + Math.sin(a) * R]); }
  b.tube(pts, wire, 'steel', { tint, solid: false, segs: 5 });
}
/** Spring buffer with an ivory cap that throws the player up. `p` is the top of the cap. */
export function buffer(b: Builder, p: V3, r: number, h: number, bounce: number): void {
  b.shape(lathe([[0, -0.34], [r * 0.9, -0.34], [r, -0.24], [r, -0.1], [r * 0.93, 0], [0, 0]], 36), p, 'porcelain', { tint: C.ivory, collide: 'none' });
  b.collider({ t: 'cyl', r, hh: 0.17 }, [p[0], p[1] - 0.17, p[2]], 0, 'cloth', { bounce });
  b.mesh(fuse([0.85, 0.6, 0.35].map((k) => [once(`bf${r}${k}`, () => new TorusGeometry(r * k, 0.05, 3, 32)), mat4([p[0], p[1] + 0.005, p[2]], [90, 0, 0], [1, 1, 0.4])])), 'paint', I4, { tint: C.blue, detail: true });
  coil(b, [p[0], p[1] - 0.36, p[2]], r * 0.72, h, Math.max(3, Math.round(h / 0.55)), 0.1);
  b.disc([p[0], p[1] - 0.36 - h, p[2]], r * 1.05, 0.3, 'brass', { tint: C.brass });
  b.rod([p[0], p[1] - 0.4, p[2]], [p[0], p[1] - 0.6 - h, p[2]], r * 0.22, 'brass', { tint: C.brassDark, solid: false });
}
/** Flat ribbon standing on its edge along a curve, thick enough to walk on. Solid mesh. */
export function ribbon(b: Builder, path: (f: number) => { p: V3; depth: number }, n: number, w: number, mat: MatName, tint: number, collide = true): void {
  const pos: number[] = [], idx: number[] = [];
  const L: V3[] = [], T = new Vector3(), U = new Vector3(0, 1, 0), S = new Vector3();
  for (let i = 0; i <= n; i++) {
    const a = path(Math.max(0, i - 0.5) / n).p, c = path(Math.min(n, i + 0.5) / n).p, { p, depth } = path(i / n);
    T.set(c[0] - a[0], 0, c[2] - a[2]).normalize(); S.crossVectors(U, T).multiplyScalar(w / 2);
    L.push([p[0] + S.x, p[1], p[2] + S.z], [p[0] - S.x, p[1], p[2] - S.z], [p[0] - S.x, p[1] - depth, p[2] - S.z], [p[0] + S.x, p[1] - depth, p[2] + S.z]);
  }
  // Each of the four faces has its own corners: smooth along the ribbon, crisp across it.
  for (let k = 0; k < 4; k++) {
    const o = pos.length / 3, k2 = (k + 1) % 4;
    for (let i = 0; i <= n; i++) pos.push(...L[i * 4 + k]!, ...L[i * 4 + k2]!);
    for (let i = 0; i < n; i++) { const q = o + i * 2; idx.push(q, q + 3, q + 2, q, q + 1, q + 3); }
  }
  const cap = (v: V3[]) => { const o = pos.length / 3; for (const p of v) pos.push(...p); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); };
  const e = n * 4; cap([L[0]!, L[1]!, L[2]!, L[3]!]); cap([L[e + 3]!, L[e + 2]!, L[e + 1]!, L[e]!]);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  b.mesh(g, mat, I4, { tint });
  if (collide) b.collider({ t: 'mesh', pos: new Float32Array(pos), idx: new Uint32Array(idx) }, [0, 0, 0], 0, 'metal');
}

/** Figure-of-eight chain plate, long axis along local Z. */
export function chainPlate(b: Builder, p: V3, len: number, w: number, rot: Rot, tint: number): void {
  const r = w / 2, half = len / 2 - r, s = new Shape(), waist = w * 0.36;
  const pts: Vector2[] = [];
  for (let i = 0; i <= 10; i++) { const a = -0.5 + (i / 10) * (Math.PI + 1); pts.push(new Vector2(Math.cos(a) * r, half + Math.sin(a) * r)); }
  pts.push(new Vector2(-waist, 0));
  for (let i = 0; i <= 10; i++) { const a = -0.5 + Math.PI + (i / 10) * (Math.PI + 1); pts.push(new Vector2(Math.cos(a) * r, -half + Math.sin(a) * r)); }
  pts.push(new Vector2(waist, 0));
  s.setFromPoints(pts);
  b.at(p, rot, () => {
    b.shape(once(`cp${len},${w}`, () => extrude(s, 0.22, 0.04, 'y')), [0, -0.11, 0], BODY, { tint, collide: 'hull', surface: 'metal' });
    for (const e of [-1, 1]) { b.disc([0, 0.05, e * half], r * 0.34, 0.5, 'brass', { tint: C.brass, solid: false }); b.disc([0, 0.07, e * half], r * 0.16, 0.05, 'steel', { tint: C.blue, detail: true }); }
  });
}
/** Pilot light: a glass globe in a brass cup. With `stem` it stands on a thin post of that height, and `p` is the foot. */
export function lamp(b: Builder, p: V3, r = 0.2, power = 0.6, stem = 0): void {
  const y = p[1] + stem;
  b.ball([p[0], y, p[2]], r, 'glow', { tint: C.lamp, solid: false, segs: 8 });
  b.shape(lathe([[0, -1.5], [0.35, -1.45], [0.3, -1.1], [0.95, -0.5]], 8), [p[0], y, p[2]], 'brass', { tint: C.brassLight, collide: 'none', scale: r, detail: true });
  if (stem) { b.rod(p, [p[0], y - r, p[2]], 0.035, 'brass', { tint: C.brass, solid: false, segs: 5 }); b.disc([p[0], p[1] + 0.06, p[2]], 0.14, 0.08, 'brass', { tint: C.brassDark, detail: true, segs: 10 }); }
  b.light([p[0], y, p[2]], 0xffc470, r * 4.2, power * 0.6);
}
export const sphere = (r: number, n: number) => once(`sp${r},${n}`, () => new SphereGeometry(r, n, Math.ceil(n * 0.7)));
