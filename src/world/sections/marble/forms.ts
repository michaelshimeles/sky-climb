// Geometry makers shared by Marble Garden and Night Fair: carved shapes, turned shapes, rock, foliage. No collision here.
import { BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';

const D = Math.PI / 180;
const TAU = Math.PI * 2;

// ---- noise ----

const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const fade = (t: number) => t * t * (3 - 2 * t);
/** Smooth value noise, -1..1. */
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (i: number, j: number, k: number) => hash(X + i, Y + j, Z + k);
  return 2 * mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}
/** Three layers of noise. */
export const rough = (x: number, y: number, z: number) => noise(x, y, z) * 0.6 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.12;

// ---- finishing ----

/**
 * Smooth normals plus texture coordinates chosen per triangle, so that round shapes do not smear their texture.
 * `tex` is the texture size in metres (the material's `scale`). Draw the result with `keepUv: true`.
 */
export function finish(pos: number[], all: number[], tex: number, o: { flat?: boolean; normals?: number[] } = {}): BufferGeometry {
  // Turned shapes close at a tiny ring; the slivers there cost triangles and show nothing.
  const same = (a: number, b: number) => Math.abs(pos[a * 3]! - pos[b * 3]!) + Math.abs(pos[a * 3 + 1]! - pos[b * 3 + 1]!) + Math.abs(pos[a * 3 + 2]! - pos[b * 3 + 2]!) < 0.004;
  const idx: number[] = [];
  for (let t = 0; t < all.length; t += 3) { const [a, b, c] = [all[t]!, all[t + 1]!, all[t + 2]!]; if (!same(a, b) && !same(b, c) && !same(a, c)) idx.push(a, b, c); }
  const nor = new Float32Array(pos.length);
  const face = (t: number): V3 => {
    const a = idx[t]! * 3, b = idx[t + 1]! * 3, c = idx[t + 2]! * 3;
    const ux = pos[b]! - pos[a]!, uy = pos[b + 1]! - pos[a + 1]!, uz = pos[b + 2]! - pos[a + 2]!;
    const vx = pos[c]! - pos[a]!, vy = pos[c + 1]! - pos[a + 1]!, vz = pos[c + 2]! - pos[a + 2]!;
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  if (o.normals) nor.set(o.normals);
  else if (!o.flat) for (let t = 0; t < idx.length; t += 3) { const n = face(t); for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) nor[idx[t + k]! * 3 + a]! += n[a]!; }
  const n3 = idx.length * 3, P = new Float32Array(n3), N = new Float32Array(n3), U = new Float32Array(idx.length * 2);
  for (let t = 0; t < idx.length; t += 3) {
    const f = face(t), ax = Math.abs(f[0]), ay = Math.abs(f[1]), az = Math.abs(f[2]);
    const [u, v] = ax >= ay && ax >= az ? [2, 1] : ay >= az ? [0, 2] : [0, 1];
    const fl = Math.hypot(...f) || 1;
    for (let k = 0; k < 3; k++) {
      const i = idx[t + k]! * 3, q = (t + k) * 3;
      P[q] = pos[i]!; P[q + 1] = pos[i + 1]!; P[q + 2] = pos[i + 2]!;
      if (o.flat) { N[q] = f[0] / fl; N[q + 1] = f[1] / fl; N[q + 2] = f[2] / fl; }
      else { const l = Math.hypot(nor[i]!, nor[i + 1]!, nor[i + 2]!) || 1; N[q] = nor[i]! / l; N[q + 1] = nor[i + 1]! / l; N[q + 2] = nor[i + 2]! / l; }
      U[(t + k) * 2] = pos[i + u]! / tex; U[(t + k) * 2 + 1] = pos[i + v]! / tex;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('uv', new BufferAttribute(U, 2));
  return g;
}

const memo = new Map<string, unknown>();
/** Builds a shape once per key. */
export function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}

/** Many small pieces glued into one geometry, so that they count and draw as one. */
export class Batch {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly u: number[] = [];
  get empty(): boolean { return this.p.length === 0; }
  add(g: BufferGeometry, p: V3, rot: V3 | Quaternion = [0, 0, 0], scale: number | V3 = 1): this {
    const q = rot instanceof Quaternion ? rot : new Quaternion().setFromEuler(new Euler(rot[0] * D, rot[1] * D, rot[2] * D, 'YXZ'));
    const s = typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale);
    const m = new Matrix4().compose(new Vector3(...p), q, s), nq = q, v = new Vector3();
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv');
    const put = (i: number) => {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).divide(s).applyQuaternion(nq).normalize(); this.n.push(v.x, v.y, v.z);
      if (U) this.u.push(U.getX(i), U.getY(i)); else this.u.push(0, 0);
    };
    if (g.index) for (let i = 0; i < g.index.count; i++) put(g.index.getX(i)); else for (let i = 0; i < P.count; i++) put(i);
    return this;
  }
  /** Adds one triangle with a flat normal. */
  tri(a: V3, b: V3, c: V3): this {
    const n = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    for (const q of [a, b, c]) { this.p.push(...q); this.n.push(n.x, n.y, n.z); this.u.push(q[0], q[2]); }
    return this;
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.u), 2));
    return g;
  }
}

// ---- carving ----

export type Field = (x: number, y: number, z: number) => number;
/** Soft union of two distances. `k` is the width of the blend. */
export const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Distance to a tapered capsule from `a` (radius ra) to `b` (radius rb). */
export function capsule(a: V3, b: V3, ra: number, rb: number): Field {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = dx * dx + dy * dy + dz * dz || 1e-9;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l));
    return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h);
  };
}
/** Distance to an axis-aligned ellipsoid (close enough for carving). */
export const egg = (c: V3, r: V3): Field => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const join = (k: number, ...f: Field[]): Field => (x, y, z) => { let d = f[0]!(x, y, z); for (let i = 1; i < f.length; i++) d = blend(d, f[i]!(x, y, z), k); return d; };

/** Turns a distance field into a smooth mesh (surface nets). `cell` is the detail size in metres. */
export function sculpt(f: Field, min: V3, max: V3, cell: number, tex = 1): BufferGeometry {
  const n = [0, 1, 2].map((a) => Math.ceil((max[a]! - min[a]!) / cell) + 1) as V3;
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const val = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const vert = new Int32Array(val.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const v = corner.map((c) => val[at(i + c[0], j + c[1], k + c[2])]!);
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      const va = v[a]!, vb = v[b]!;
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb), A = corner[a]!, B = corner[b]!;
      x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; m++;
    }
    if (!m) continue;
    const px = min[0] + (i + x / m) * cell, py = min[1] + (j + y / m) * cell, pz = min[2] + (k + z / m) * cell, e = cell * 0.3;
    vert[at(i, j, k)] = pos.length / 3;
    pos.push(px, py, pz);
    nor.push(f(px + e, py, pz) - f(px - e, py, pz), f(px, py + e, pz) - f(px, py - e, pz), f(px, py, pz + e) - f(px, py, pz - e));
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const v = val[at(i, j, k)]! < 0;
    if (v !== val[at(i + 1, j, k)]! < 0) quad(vert[at(i, j - 1, k - 1)]!, vert[at(i, j, k - 1)]!, vert[at(i, j, k)]!, vert[at(i, j - 1, k)]!, !v);
    if (v !== val[at(i, j + 1, k)]! < 0) quad(vert[at(i - 1, j, k - 1)]!, vert[at(i - 1, j, k)]!, vert[at(i, j, k)]!, vert[at(i, j, k - 1)]!, !v);
    if (v !== val[at(i, j, k + 1)]! < 0) quad(vert[at(i - 1, j - 1, k)]!, vert[at(i, j - 1, k)]!, vert[at(i, j, k)]!, vert[at(i - 1, j, k)]!, !v);
  }
  return finish(pos, idx, tex, { normals: nor });
}

// ---- turning ----

/** Turned shape from a list of [radius, height] points, bottom to top. */
export function lathe(profile: [number, number][], segs: number, tex = 1, o: { flat?: boolean; lobes?: number; lobe?: number } = {}): BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (const [r, y] of profile) for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU, k = o.lobes ? 1 + (o.lobe ?? 0.06) * Math.abs(Math.sin(a * o.lobes * 0.5)) : 1;
    pos.push(Math.cos(a) * r * k, y, Math.sin(a) * r * k);
  }
  for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < segs; i++) {
    const a = j * segs + i, b = j * segs + ((i + 1) % segs), c = a + segs, d = b + segs;
    idx.push(a, c, b, b, c, d);
  }
  return finish(pos, idx, tex, o);
}

/** Rounds off a turned profile: three points for every one, on a smooth curve through them. */
export function turned(p: [number, number][], per = 3): [number, number][] {
  const out: [number, number][] = [], at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))]!;
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < per; k++) {
    const t = k / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
    out.push([Math.max(0.001, f(0)), f(1)]);
  }
  out.push(p[p.length - 1]!);
  return out;
}

/** Splits every triangle in four and bows the new points outward along the normals, so a coarse mesh reads as a smooth carving. */
export function refine(pos: number[], idx: number[], bow = 0.75): { pos: number[]; idx: number[] } {
  // Join corners that share a place first: scans arrive with seams.
  const key = new Map<string, number>(), map: number[] = [], P: number[] = [], I: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) { const k = `${pos[i * 3]!.toFixed(3)},${pos[i * 3 + 1]!.toFixed(3)},${pos[i * 3 + 2]!.toFixed(3)}`; let v = key.get(k); if (v === undefined) { key.set(k, (v = P.length / 3)); P.push(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!); } map.push(v); }
  const N = new Float32Array(P.length), tri = idx.map((i) => map[i]!), v = (i: number) => new Vector3(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!);
  for (let t = 0; t < tri.length; t += 3) { const a = v(tri[t]!), n = v(tri[t + 1]!).sub(a).cross(v(tri[t + 2]!).sub(a)); for (let k = 0; k < 3; k++) { N[tri[t + k]! * 3]! += n.x; N[tri[t + k]! * 3 + 1]! += n.y; N[tri[t + k]! * 3 + 2]! += n.z; } }
  const n = (i: number) => new Vector3(N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!).normalize(), mids = new Map<string, number>();
  const mid = (a: number, b: number) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`, have = mids.get(k); if (have !== undefined) return have;
    const A = v(a), B = v(b), m = A.clone().add(B).multiplyScalar(0.5), na = n(a), nb = n(b);
    const pa = m.clone().addScaledVector(na, -m.clone().sub(A).dot(na)), pb = m.clone().addScaledVector(nb, -m.clone().sub(B).dot(nb));
    m.lerp(pa.add(pb).multiplyScalar(0.5), bow); mids.set(k, P.length / 3); P.push(m.x, m.y, m.z); return P.length / 3 - 1;
  };
  for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t]!, tri[t + 1]!, tri[t + 2]!]; if (a === b || b === c || a === c) continue; const x = mid(a, b), y = mid(b, c), z = mid(c, a); I.push(a, x, z, x, b, y, z, y, c, x, y, z); }
  return { pos: P, idx: I };
}

/** Fluted column shaft standing on y = 0. `snapped` gives it a broken crown above `h`. */
export function fluted(r: number, h: number, rTop: number, o: { flutes?: number; rows?: number; snapped?: number; tex?: number } = {}): BufferGeometry {
  const fl = o.flutes ?? 16, segs = fl * 3, rows = o.rows ?? (h > 5 ? 2 : 1);
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, R = r + (rTop - r) * t + Math.sin(t * Math.PI) * r * 0.025;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU, k = i % 3 === 0 ? 1 : 0.935;
      const lift = j === rows && o.snapped ? o.snapped * (0.5 + 0.5 * noise(Math.cos(a) * 1.7 + r * 9, h, Math.sin(a) * 1.7)) : 0;
      pos.push(Math.cos(a) * R * k, h * t + lift, Math.sin(a) * R * k);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) {
    const a = j * segs + i, b = j * segs + ((i + 1) % segs), c = a + segs, d = b + segs;
    idx.push(a, c, b, b, c, d);
  }
  const top = pos.length / 3; pos.push(0, h, 0); const bot = top + 1; pos.push(0, 0, 0);
  for (let i = 0; i < segs; i++) { const n = (i + 1) % segs; idx.push(top, rows * segs + n, rows * segs + i, bot, i, n); }
  return finish(pos, idx, o.tex ?? 0.8, { flat: true });
}

// ---- ground and plants ----

/** Outline of a floating islet: radius factor for an angle in radians. Kept nearly convex so that it matches its hull collider. */
export const coast = (seed: number, a: number) => 1 + 0.075 * noise(Math.cos(a) * 1.3 + seed * 5.1, seed, Math.sin(a) * 1.3);

/** Rock under an islet, hanging from y = 0. `depth` down to the tip. */
export function islandRock(rx: number, rz: number, depth: number, seed: number): BufferGeometry {
  const segs = Math.round(15 + Math.max(rx, rz) * 1.3), rows = 8, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, shrink = Math.pow(1 - t, 0.62) * 0.98 + 0.02;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU, c = coast(seed, a);
      const n = rough(Math.cos(a) * 1.8 + seed * 3.7, t * 3.2 + seed, Math.sin(a) * 1.8), k = j === 0 ? 1 : 1 + n * (0.28 + t * 0.35);
      const drop = depth * t * (1 + (j ? noise(Math.cos(a) * 2.4, seed * 2.3, Math.sin(a) * 2.4) * 0.45 : 0));
      pos.push(Math.cos(a) * rx * c * shrink * k, -drop, Math.sin(a) * rz * c * shrink * k);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const a = j * segs + i, b = j * segs + ((i + 1) % segs); idx.push(a, b, a + segs, b, b + segs, a + segs); }
  const tip = pos.length / 3; pos.push(0, -depth * 1.02, 0);
  for (let i = 0; i < segs; i++) idx.push(rows * segs + i, rows * segs + ((i + 1) % segs), tip);
  return finish(pos, idx, 4);
}
/** Turf of an islet: flat top at y = 0 with a soft lip hanging over the rock. */
export function islandTurf(rx: number, rz: number, seed: number): BufferGeometry {
  const segs = Math.round(20 + Math.max(rx, rz) * 2.6), pos: number[] = [0, 0, 0], idx: number[] = [];
  const rings: [number, number][] = [[0.5, 0], [0.965, 0], [1, -0.05], [1.012, -0.22], [0.97, -0.5]];
  rings.forEach(([k, y], j) => {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU, c = coast(seed, a) * k;
      pos.push(Math.cos(a) * rx * c, y + (j === 4 ? noise(i * 0.9, seed, 1) * 0.22 : 0), Math.sin(a) * rz * c);
    }
  });
  for (let i = 0; i < segs; i++) idx.push(0, 1 + ((i + 1) % segs), 1 + i);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < segs; i++) { const a = 1 + j * segs + i, b = 1 + j * segs + ((i + 1) % segs); idx.push(a, b, a + segs, b, b + segs, a + segs); }
  return finish(pos, idx, 3);
}

/** Tufts of grass blades scattered by `spot`, which returns a place or null. */
export function tufts(count: number, rand: () => number, spot: () => V3 | null, h = 0.3): BufferGeometry {
  const b = new Batch();
  for (let i = 0; i < count; i++) {
    const p = spot(); if (!p) continue;
    const blades = 5;
    for (let k = 0; k < blades; k++) {
      const a = rand() * TAU, w = 0.025 + rand() * 0.02, l = h * (0.5 + rand() * 0.8), lean = 0.1 + rand() * 0.16, dx = Math.cos(a), dz = Math.sin(a);
      const ox = p[0] + (rand() - 0.5) * 0.16, oz = p[2] + (rand() - 0.5) * 0.16;
      const L: V3 = [ox - dz * w, p[1] - 0.02, oz + dx * w], R: V3 = [ox + dz * w, p[1] - 0.02, oz - dx * w], T: V3 = [ox + dx * lean, p[1] + l, oz + dz * lean];
      b.tri(L, R, T).tri(R, L, T);
    }
  }
  return b.build();
}

/** Clipped foliage: a box or drum with a leafy, uneven skin. */
export function foliage(kind: 'box' | 'drum' | 'ball' | 'cone', w: number, h: number, d: number, seed: number, bump = 0.07): BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  const skin = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    const n = (rough(x * 2.6 + seed, y * 2.6, z * 2.6) * 0.7 + noise(x * 9, y * 9 + seed, z * 9) * 0.5) * bump;
    pos.push(x + nx * n, y + ny * n, z + nz * n);
  };
  if (kind === 'box') {
    const step = 0.4;
    for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
      const size = [w, h, d], u = (axis + 1) % 3, v = (axis + 2) % 3, nu = Math.max(1, Math.round(size[u]! / step)), nv = Math.max(1, Math.round(size[v]! / step)), base = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const p = [0, 0, 0], n = [0, 0, 0]; p[axis] = (s * size[axis]!) / 2; p[u] = (i / nu - 0.5) * size[u]!; p[v] = (j / nv - 0.5) * size[v]!; n[axis] = s;
        // Round the corners a little by pulling edge points in.
        const eu = i === 0 || i === nu, ev = j === 0 || j === nv; if (eu) p[axis] = p[axis]! * 0.985; if (ev) p[axis] = p[axis]! * 0.985;
        skin(p[0]!, p[1]! + h / 2, p[2]!, n[0]!, n[1]!, n[2]!);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; if (s > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e); }
    }
  } else {
    const prof: [number, number, number, number][] = []; // r, y, nr, ny
    if (kind === 'drum') { const R = w / 2; prof.push([0, 0, 0, -1], [R * 0.9, 0, 0.3, -1], [R, h * 0.12, 1, 0], [R, h * 0.5, 1, 0], [R, h * 0.88, 1, 0], [R * 0.93, h, 0, 0.3], [R * 0.5, h, 0, 0.2], [0, h, 0, 0]); }
    else for (let j = 0; j <= 12; j++) {
      const t = j / 12, a = t * Math.PI;
      if (kind === 'ball') prof.push([Math.sin(a) * w / 2, h / 2 - Math.cos(a) * h / 2, Math.sin(a), -Math.cos(a)]);
      else prof.push([w / 2 * Math.pow(Math.sin(Math.min(1, t * 3.2 + 0.02) * Math.PI / 2), 0.7) * Math.pow(1 - t, 0.62) + 0.001, h * t, 1, 0.2]);
    }
    const segs = Math.max(12, Math.round(w * 9));
    for (const [r, y, nr, ny] of prof) for (let i = 0; i < segs; i++) { const a = (i / segs) * TAU, c = Math.cos(a), s = Math.sin(a); skin(c * r, y, s * r, c * nr, ny, s * nr); }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < segs; i++) { const a = j * segs + i, b = j * segs + ((i + 1) % segs), c = a + segs, e = b + segs; idx.push(a, c, b, b, c, e); }
  }
  return finish(pos, idx, 1.4);
}

/** Loose leaves lying over a surface: small folded cards. `spot` returns a point and the way it faces. */
export function leaves(count: number, rand: () => number, size: number, spot: () => { p: V3; n: V3 } | null): BufferGeometry {
  const b = new Batch(), n = new Vector3(), t = new Vector3(), s = new Vector3();
  for (let i = 0; i < count; i++) {
    const q = spot(); if (!q) continue;
    n.set(...q.n).add(t.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.1)).normalize();
    t.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(n).normalize(); s.crossVectors(n, t);
    const l = size * (0.7 + rand() * 0.6), w = l * 0.34;
    const at = (a: number, c: number, e: number): V3 => [q.p[0] + t.x * a + s.x * c + n.x * e, q.p[1] + t.y * a + s.y * c + n.y * e, q.p[2] + t.z * a + s.z * c + n.z * e];
    const A = at(0, 0, 0.01), T = at(l, 0, l * 0.25), L = at(l * 0.45, w, l * 0.3), R = at(l * 0.45, -w, l * 0.3);
    b.tri(A, L, T).tri(A, T, R).tri(A, T, L).tri(A, R, T);
  }
  return b.build();
}

/** Bare tree: trunk and forking branches as one geometry standing on y = 0. Also returns the branch tips. */
export function bareTree(h: number, rand: () => number, spread = 0.55): { geom: BufferGeometry; tips: V3[] } {
  const b = new Batch(), tips: V3[] = [], up = new Vector3(0, 1, 0);
  const limb = (from: Vector3, dir: Vector3, len: number, r: number, depth: number) => {
    // Each limb bends a little on the way.
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(new Vector3(rand() - 0.5, (rand() - 0.5) * 0.4, rand() - 0.5).multiplyScalar(len * 0.16));
    const end = from.clone().addScaledVector(dir, len);
    for (const [p, q, r0, r1] of [[from, mid, r, r * 0.82], [mid, end, r * 0.82, r * 0.64]] as const) {
      const d = q.clone().sub(p), l = d.length(), rot = new Quaternion().setFromUnitVectors(up, d.normalize());
      b.add(taper(r0, r1, l, depth > 2 ? 7 : 5), [p.x, p.y, p.z], rot);
    }
    if (depth <= 0) { tips.push([end.x, end.y, end.z]); return; }
    const kids = depth > 2 ? 3 : 2, turn = rand() * TAU;
    for (let i = 0; i < kids; i++) {
      const a = turn + (i / kids) * TAU + (rand() - 0.5) * 0.7, side = new Vector3(Math.cos(a), 0, Math.sin(a));
      const nd = dir.clone().multiplyScalar(1 - spread * 0.4).addScaledVector(side, spread * (0.8 + rand() * 0.5)).add(new Vector3(0, 0.12, 0)).normalize();
      limb(end, nd, len * (0.6 + rand() * 0.2), r * 0.6, depth - 1);
    }
  };
  limb(new Vector3(0, -0.1, 0), new Vector3((rand() - 0.5) * 0.25, 1, (rand() - 0.5) * 0.25).normalize(), h * 0.38, h * 0.045, 3);
  return { geom: b.build(), tips };
}
/** Tapered open cylinder from y = 0 up to `h`. */
export const taper = (r0: number, r1: number, h: number, segs: number): BufferGeometry => once(`taper${r0.toFixed(3)},${r1.toFixed(3)},${h.toFixed(3)},${segs}`, () => lathe([[r0, 0], [r1, h]], segs));

/** Flat outline pushed `depth` along z, centred on z = 0, with chamfered front and back edges. Points run counterclockwise. */
export function extrude(outline: [number, number][], depth: number, tex: number, bevel = 0.04): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], n = outline.length;
  const ring = (z: number, inset: number) => {
    for (let i = 0; i < n; i++) {
      const [x, y] = outline[i]!, p = outline[(i + n - 1) % n]!, q = outline[(i + 1) % n]!;
      let nx = 0, ny = 0;
      for (const [a, b] of [[p, outline[i]!], [outline[i]!, q]] as const) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; nx += dy / l; ny -= dx / l; }
      const l = Math.hypot(nx, ny) || 1; pos.push(x - (nx / l) * inset, y - (ny / l) * inset, z);
    }
  };
  ring(-depth / 2, bevel); ring(-depth / 2 + bevel, 0); ring(depth / 2 - bevel, 0); ring(depth / 2, bevel);
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const tris = triangulate(outline);
  for (const [a, b, c] of tris) { idx.push(a, c, b); idx.push(3 * n + a, 3 * n + b, 3 * n + c); }
  return finish(pos, idx, tex, { flat: true });
}
/** Ear clipping for a simple counterclockwise outline. */
function triangulate(p: [number, number][]): V3[] {
  const left = p.map((_, i) => i), out: V3[] = [];
  const area = (a: number, b: number, c: number) => (p[b]![0] - p[a]![0]) * (p[c]![1] - p[a]![1]) - (p[b]![1] - p[a]![1]) * (p[c]![0] - p[a]![0]);
  let guard = p.length * p.length;
  while (left.length > 3 && guard-- > 0) {
    for (let i = 0; i < left.length; i++) {
      const a = left[(i + left.length - 1) % left.length]!, b = left[i]!, c = left[(i + 1) % left.length]!;
      if (area(a, b, c) <= 1e-9) continue;
      if (left.some((q) => q !== a && q !== b && q !== c && area(a, b, q) >= 0 && area(b, c, q) >= 0 && area(c, a, q) >= 0)) continue;
      out.push([a, b, c]); left.splice(i, 1); break;
    }
  }
  if (left.length === 3) out.push([left[0]!, left[1]!, left[2]!]);
  return out;
}
