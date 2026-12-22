// Prefabs: build a thing once with the normal builder, merge it by material, and place it many times.
import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import type { ColliderDef, LightDef, Surface, V3, WorldDef } from '../../../shared/types.ts';
import { Builder, type Rot } from '../../builder.ts';
import { MATERIALS, type MatDef, type MatName } from '../../materials.ts';

export interface Prefab {
  parts: { geom: BufferGeometry; mat: MatName; tint: number; detail: boolean }[];
  colliders: ColliderDef[];
  lights: LightDef[];
}

const emptyDef = (): WorldDef => ({
  sections: [], colliders: [], visuals: [], models: [], movers: [], lights: [], triggers: [], route: [], routeStart: {},
  spawn: { p: [0, 0, 0], yaw: 0 }, finish: { p: [0, 0, 0], r: 1 },
});
const fract = (x: number) => x - Math.floor(x);

type Visuals = WorldDef['visuals'];
/** Joins pieces into one geometry with final texture coordinates, relative to `o`. */
function join(list: Visuals, o: Vector3): BufferGeometry {
  let nv = 0, ni = 0;
  for (const v of list) { const c = v.geom.getAttribute('position').count; nv += c; ni += v.geom.index ? v.geom.index.count : c; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const P = new Vector3(), N = new Vector3(), S = new Vector3(), nm = new Matrix3();
  let base = 0, io = 0;
  for (const v of list) {
    const g = v.geom, gp = g.getAttribute('position'), gn = g.getAttribute('normal'), gu = v.keepUv ? g.getAttribute('uv') : null;
    const d: MatDef = MATERIALS[v.mat as MatName];
    if (!g.boundingBox) g.computeBoundingBox();
    S.setFromMatrixScale(v.m);
    const size = g.boundingBox!.getSize(new Vector3()).multiply(S);
    const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
    const e = v.m.elements;
    const ox = fract(Math.sin(e[12]! * 12.9898 + e[13]! * 78.233 + e[14]! * 37.719) * 43758.5453), oy = fract(ox * 91.17);
    nm.getNormalMatrix(v.m);
    for (let i = 0; i < gp.count; i++) {
      const k = base + i;
      N.fromBufferAttribute(gn, i);
      if (gu) { uv[k * 2] = gu.getX(i); uv[k * 2 + 1] = gu.getY(i); }
      else {
        const c = [gp.getX(i) * S.x, gp.getY(i) * S.y, gp.getZ(i) * S.z];
        const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
        const main = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
        let a1 = main === 0 ? 2 : 0, a2 = main === 1 ? 2 : 1;
        if (d.grain) {
          const along = a1 === long ? a1 : a2 === long ? a2 : -1;
          if (along >= 0) { const other = along === a1 ? a2 : a1; if (d.grain === 'u') { a1 = along; a2 = other; } else { a1 = other; a2 = along; } }
        }
        uv[k * 2] = c[a1]! / d.scale + ox; uv[k * 2 + 1] = c[a2]! / d.scale + oy;
      }
      P.fromBufferAttribute(gp, i).applyMatrix4(v.m);
      N.applyMatrix3(nm).normalize();
      pos[k * 3] = P.x - o.x; pos[k * 3 + 1] = P.y - o.y; pos[k * 3 + 2] = P.z - o.z;
      nor[k * 3] = N.x; nor[k * 3 + 1] = N.y; nor[k * 3 + 2] = N.z;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = base + g.index.getX(i);
    else for (let i = 0; i < gp.count; i++) idx[io++] = base + i;
    base += gp.count;
  }
  const geom = new BufferGeometry();
  geom.setAttribute('position', new BufferAttribute(pos, 3));
  geom.setAttribute('normal', new BufferAttribute(nor, 3));
  geom.setAttribute('uv', new BufferAttribute(uv, 2));
  geom.setIndex(new BufferAttribute(idx, 1));
  return geom;
}
const bucket = (list: Visuals, key: (v: Visuals[number]) => string): Map<string, Visuals> => {
  const m = new Map<string, Visuals>();
  for (const v of list) { const k = key(v); let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(v); }
  return m;
};
/** Thin boxes lose their chamfer: 12 triangles instead of 44, and nobody can see the difference. */
const plain = new Map<string, BufferGeometry>();
function slim(list: Visuals): Visuals {
  for (const v of list) {
    if (v.geom.index || v.geom.getAttribute('position').count !== 132) continue;
    if (!v.geom.boundingBox) v.geom.computeBoundingBox();
    const s = v.geom.boundingBox!.getSize(new Vector3());
    if (v.geom.boundingBox!.getCenter(new Vector3()).length() > 1e-4) continue; // not a builder box
    if (Math.min(s.x, s.y, s.z) > 0.17) continue;
    const k = `${s.x.toFixed(3)},${s.y.toFixed(3)},${s.z.toFixed(3)}`;
    let g = plain.get(k); if (!g) plain.set(k, (g = new BoxGeometry(s.x, s.y, s.z)));
    v.geom = g;
  }
  return list;
}
const look = (v: Visuals[number]) => `${v.mat}|${v.tint.getHex()}|${v.detail ? 1 : 0}`;

/** Like `look`, but almost equal colours go together, trim more freely than the rest. */
const near = (v: Visuals[number]) => { const h = v.tint.getHex(), step = v.detail ? 40 : 25, q = (n: number) => Math.round((n & 255) / step); return `${v.mat}|${q(h >> 16)},${q(h >> 8)},${q(h)}|${v.detail ? 1 : 0}`; };

/** Runs `fn` on a private builder and merges what it made, one geometry per material and tint. Texture density stays in metres. */
export function prefab(seed: string, fn: (b: Builder) => void): Prefab {
  const def = emptyDef();
  fn(new Builder(def, { id: seed, title: '', y0: 0, y1: 0 }));
  if (def.models.length || def.movers.length) throw new Error(`prefab ${seed}: models and movers go in the scene, not in a prefab`);
  const zero = new Vector3();
  const parts = [...bucket(slim(def.visuals), near).values()].map((l) => ({ geom: join(l, zero), mat: l[0]!.mat as MatName, tint: l[0]!.tint.getHex(), detail: l[0]!.detail }));
  return { parts, colliders: def.colliders, lights: def.lights };
}

/**
 * Builds a whole section and merges its static pieces per 48 x 32 x 48 m cell, the same cells the renderer uses.
 * Keeps a busy section cheap to load. Route, colliders, movers and models go straight to the world. Call it in the section's own frame.
 */
export function merged(b: Builder, fn: (g: Builder) => void): void {
  const real = (b as unknown as { def: WorldDef }).def, visuals: Visuals = [];
  fn(new Builder({ ...real, visuals }, b.section));
  const cells = bucket(slim(visuals), (v) => { const e = v.m.elements; return `${Math.floor(e[12]! / 48 + 0.5)},${Math.floor(e[13]! / 32)},${Math.floor(e[14]! / 48 + 0.5)}`; });
  for (const [key, list] of cells) {
    const [x, y, z] = key.split(',').map(Number) as V3, o = new Vector3(x * 48, y * 32 + 16, z * 48);
    for (const l of bucket(list, near).values()) b.mesh(join(l, o), l[0]!.mat as MatName, new Matrix4().makeTranslation(o.x, o.y, o.z), { tint: l[0]!.tint.getHex(), detail: l[0]!.detail, keepUv: true });
  }
}

/** Runs `fn` and turns every box and hull collider it makes into one mesh collider. For scenery made of many blocks. */
export function fused(b: Builder, seed: string, surface: Surface, noGrab: boolean, fn: (g: Builder) => void): void {
  const def = emptyDef();
  fn(new Builder(def, { id: seed, title: '', y0: 0, y1: 0 }));
  for (const v of def.visuals) b.mesh(v.geom, v.mat as MatName, v.m, { tint: v.tint.getHex(), detail: v.detail, keepUv: v.keepUv });
  const pos: number[] = [], idx: number[] = [], P = new Vector3(), q = new Quaternion();
  for (const c of def.colliders) {
    if (c.shape.t !== 'box') { b.collider(c.shape, c.p, new Quaternion(...c.q), c.surface, c); continue; }
    const h = c.shape.h, at = pos.length / 3; q.set(...c.q);
    for (let i = 0; i < 8; i++) { P.set(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(q); pos.push(P.x + c.p[0], P.y + c.p[1], P.z + c.p[2]); }
    for (const f of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]) idx.push(at + f[0]!, at + f[1]!, at + f[2]!, at + f[0]!, at + f[2]!, at + f[3]!);
  }
  if (idx.length) b.collider({ t: 'mesh', pos: new Float32Array(pos), idx: new Uint32Array(idx) }, [0, 0, 0], 0, surface, { noGrab });
}

const ID = new Matrix4();
/** Places a prefab. `solid: false` leaves its colliders out. */
export function put(b: Builder, pf: Prefab, p: V3, rot: Rot = 0, o: { solid?: boolean } = {}): void {
  b.at(p, rot, () => {
    for (const v of pf.parts) b.mesh(v.geom, v.mat, ID, { tint: v.tint, detail: v.detail, keepUv: true });
    if (o.solid !== false) for (const c of pf.colliders) b.collider(c.shape, c.p, new Quaternion(...c.q), c.surface, c);
    for (const l of pf.lights) b.light(l.p, l.color, l.size, l.power);
  });
}

const made = new Map<string, Prefab>();
/** Like `prefab`, but the result is kept under its name. */
export function shared(name: string, fn: (b: Builder) => void): Prefab {
  let p = made.get(name);
  if (!p) made.set(name, (p = prefab(name, fn)));
  return p;
}

/** One-off object made of many small pieces, merged so that it counts as a few. The random numbers come from `seed`. */
export function group(b: Builder, seed: string, p: V3, rot: Rot, fn: (g: Builder) => void): void {
  put(b, prefab(seed, fn), p, rot);
}

// ---- surfaces ----

const surfaces = new Map<string, BufferGeometry>();
/** Thin two-sided surface from a function of u and v (0..1). Good for tin sheets, cloth, nets and dishes. */
export function surf(key: string, nu: number, nv: number, f: (u: number, v: number) => V3, thick = 0.014, oneSided = false): BufferGeometry {
  const have = surfaces.get(key);
  if (have) return have;
  const n = (nu + 1) * (nv + 1);
  const front = new Float32Array(n * 3);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) front.set(f(i / nu, j / nv), (j * (nu + 1) + i) * 3);
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(front, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (oneSided) { surfaces.set(key, g); return g; }
  const nf = g.getAttribute('normal').array as Float32Array;
  const pos = new Float32Array(n * 6), nor = new Float32Array(n * 6);
  for (let i = 0; i < n * 3; i++) {
    pos[i] = front[i]! + nf[i]! * thick * 0.5; nor[i] = nf[i]!;
    pos[n * 3 + i] = front[i]! - nf[i]! * thick * 0.5; nor[n * 3 + i] = -nf[i]!;
  }
  const all = [...idx];
  for (let i = 0; i < idx.length; i += 3) all.push(idx[i]! + n, idx[i + 2]! + n, idx[i + 1]! + n);
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3)); out.setAttribute('normal', new BufferAttribute(nor, 3)); out.setIndex(all);
  surfaces.set(key, out);
  return out;
}

/** Corrugated sheet lying flat: ridges run along z, `w` across, `l` long, top of the ridges at y = 0. */
export const tinSheet = (w: number, l: number, pitch = 0.2, oneSided = false): BufferGeometry => {
  const n = Math.max(2, Math.round((w / pitch) * 2)), amp = 0.028;
  return surf(`tin${w.toFixed(2)},${l.toFixed(2)},${pitch},${oneSided}`, n, 1, (u, v) => [(u - 0.5) * w, (Math.round(u * n) % 2 ? -amp : 0), (v - 0.5) * l], 0.014, oneSided);
};

/** Sagging line as a three-sided tube: cheap enough for a town full of cables. */
export function cord(b: Builder, a: V3, c: V3, sag: number, r: number, mat: MatName, tint: number, o: { detail?: boolean; segs?: number } = {}): void {
  const n = o.segs ?? 7, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const d = new Vector3(c[0] - a[0], 0, c[2] - a[2]).normalize(), side = new Vector3(d.z, 0, -d.x);
  for (let i = 0; i <= n; i++) {
    const f = i / n, x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f - sag * 4 * f * (1 - f), z = a[2] + (c[2] - a[2]) * f;
    for (let k = 0; k < 3; k++) { const t = (k / 3) * Math.PI * 2 + Math.PI / 2, u = Math.cos(t), v = Math.sin(t); pos.push(x + side.x * u * r, y + v * r, z + side.z * u * r); nor.push(side.x * u, v, side.z * u); }
    if (i < n) for (let k = 0; k < 3; k++) { const p = i * 3 + k, q = i * 3 + ((k + 1) % 3); idx.push(p, p + 3, q, q, p + 3, q + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx);
  b.mesh(g, mat, new Matrix4(), { tint, detail: o.detail ?? true });
}

/** Flat polygon (x, z pairs, any order) facing up at y = 0, with optional holes. */
export function flatPoly(key: string, make: () => BufferGeometry): BufferGeometry {
  let g = surfaces.get(key);
  if (!g) surfaces.set(key, (g = make()));
  return g;
}

export const D2R = Math.PI / 180;
/** Point from an angle in degrees (0 along +X, 90 along +Z), a radius and a height. */
export const polar = (deg: number, r: number, y: number): V3 => [Math.cos(deg * D2R) * r, y, Math.sin(deg * D2R) * r];
/** Builder rotation that turns local +Z to point from `a` to `b` on the ground plane. */
export const facing = (a: V3, b: V3): number => Math.atan2(b[0] - a[0], b[2] - a[2]) / D2R;
export const mix = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
export type { V3 };
