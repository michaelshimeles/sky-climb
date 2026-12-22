// Small geometry helpers shared by the street and the attic: they join many little shapes into one piece, so rich objects stay cheap.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry, Matrix4, Path, Quaternion, Shape,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { basis, chamferBox } from '../../builder.ts';
import type { MatName } from '../../materials.ts';

const D = Math.PI / 180;
export type Part = [BufferGeometry, Matrix4];
export type P2 = [number, number];

/** Point at an angle (degrees), a radius and a height around the tower axis. */
export const polar = (a: number, r: number, y: number): V3 => [Math.cos(a * D) * r, y, Math.sin(a * D) * r];
/** Local frame on the ring: +Z runs along the climb (rising angle), +X points outward. */
export const ring = (b: Builder, a: number, r: number, y: number, fn: () => void, turn = 0): void => b.at(polar(a, r, y), -a + turn, fn);

export const mat4 = (p: V3, rot: V3 = [0, 0, 0], s: V3 = [1, 1, 1]): Matrix4 =>
  new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(rot[0] * D, rot[1] * D, rot[2] * D, 'YXZ')), new Vector3(...s));

const unit = new BoxGeometry(1, 1, 1);
/** Sharp box part, centred. */
export const bx = (x: number, y: number, z: number, w: number, h: number, d: number, rot?: V3): Part => [unit, mat4([x, y, z], rot, [w, h, d])];
/** Box part with bevelled edges. */
export const cb = (x: number, y: number, z: number, w: number, h: number, d: number, c = 0.03, rot?: V3): Part => [chamferBox(w, h, d, c), mat4([x, y, z], rot)];
const cyls = new Map<string, BufferGeometry>();
const cylinder = (segs: number, k: number, open = false) => { const key = `${segs},${k},${open}`; let g = cyls.get(key); if (!g) cyls.set(key, (g = new CylinderGeometry(k, 1, 1, segs, 1, open))); return g; };
/** Cylinder part, centred, standing along `axis`. `taper` is top radius over bottom radius. */
export const cy = (x: number, y: number, z: number, r: number, h: number, axis: 'x' | 'y' | 'z' = 'y', segs = 12, taper = 1): Part =>
  [cylinder(segs, taper), mat4([x, y, z], axis === 'x' ? [0, 0, -90] : axis === 'z' ? [90, 0, 0] : [0, 0, 0], [r, h, r])];
/** Bar part between two points. Thin ones have no end caps. */
export const bar = (a: V3, c: V3, r: number, segs = 6, taper = 1): Part => {
  const A = new Vector3(...a), B = new Vector3(...c), d = B.clone().sub(A), l = d.length();
  return [cylinder(segs, taper, r < 0.06), new Matrix4().compose(A.add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(r, l, r))];
};
const spheres = new Map<number, BufferGeometry>();
export const sp = (x: number, y: number, z: number, r: number | V3, segs = 12): Part => {
  let g = spheres.get(segs); if (!g) spheres.set(segs, (g = new SphereGeometry(1, segs, Math.ceil(segs * 0.7))));
  return [g, mat4([x, y, z], undefined, typeof r === 'number' ? [r, r, r] : r)];
};
export const torus = (x: number, y: number, z: number, r: number, t: number, rot?: V3, segs = 24, tube = 8, arc = 360): Part => [new TorusGeometry(r, t, t < 0.045 ? Math.min(tube, 4) : tube, r < 0.3 ? Math.min(segs, 14) : segs, arc * D), mat4([x, y, z], rot)];
export const put = (g: BufferGeometry, p: V3, rot?: V3, s?: V3): Part => [g, mat4(p, rot, s)];

/** Joins parts into one geometry. */
export function fuse(parts: Part[]): BufferGeometry {
  let n = 0;
  for (const [g] of parts) n += g.index ? g.index.count : g.getAttribute('position').count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = new Vector3(), nm = new Matrix4();
  let o = 0;
  for (const [g, m] of parts) {
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), c = g.index ? g.index.count : P.count;
    nm.copy(m).invert().transpose();
    for (let i = 0; i < c; i++, o++) {
      const k = g.index ? g.index.getX(i) : i;
      v.fromBufferAttribute(P, k).applyMatrix4(m); pos[o * 3] = v.x; pos[o * 3 + 1] = v.y; pos[o * 3 + 2] = v.z;
      v.fromBufferAttribute(N, k).transformDirection(nm); nor[o * 3] = v.x; nor[o * 3 + 1] = v.y; nor[o * 3 + 2] = v.z;
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  return out;
}

const made = new Map<string, BufferGeometry>();
/** Builds a geometry once and reuses it for every copy of the object. */
export const once = (key: string, make: () => BufferGeometry): BufferGeometry => { let g = made.get(key); if (!g) made.set(key, (g = make())); return g; };

/** Draws joined parts in the current frame. */
export const draw = (b: Builder, mat: MatName, parts: Part[] | BufferGeometry, tint = 0xffffff, detail = false): void => {
  if (Array.isArray(parts)) { if (parts.length) b.mesh(fuse(parts), mat, new Matrix4(), { tint, detail }); } else b.mesh(parts, mat, new Matrix4(), { tint, detail });
};
/** Invisible box collider, for shapes whose drawing is more detailed than their collision. */
export const block = (b: Builder, p: V3, size: V3, surface: Parameters<Builder['collider']>[3], rot: number | V3 = 0, o: Parameters<Builder['collider']>[4] = {}): void =>
  b.collider({ t: 'box', h: [size[0] / 2, size[1] / 2, size[2] / 2] }, p, rot, surface, o);

/** Flat-topped collider between two points on the middle of its upper side, for round things that people walk along. */
export const beam = (b: Builder, a: V3, c: V3, w: number, d: number, surface: Parameters<Builder['collider']>[3], o: Parameters<Builder['collider']>[4] = {}): void => {
  const A = new Vector3(...a), B = new Vector3(...c), dir = B.clone().sub(A), q = basis(dir), mid = A.add(B).multiplyScalar(0.5).add(new Vector3(0, -d / 2, 0).applyQuaternion(q));
  b.collider({ t: 'box', h: [w / 2, d / 2, dir.length() / 2] }, [mid.x, mid.y, mid.z], q, surface, o);
};

/** Side profile (z forward, y up) pulled out across x, centred, with a rounded edge. Holes cut through. */
export function profile(pts: P2[], width: number, bevel = 0.04, holes: { c: P2; r: number }[] = [], smooth = false): BufferGeometry {
  const s = new Shape();
  if (smooth) { s.moveTo(...pts[0]!); s.splineThru(pts.slice(1).map((p) => ({ x: p[0], y: p[1] })) as never); } else { s.moveTo(...pts[0]!); for (const p of pts.slice(1)) s.lineTo(...p); }
  s.closePath();
  for (const h of holes) { const p = new Path(); p.absarc(h.c[0], h.c[1], h.r, 0, Math.PI * 2, true); s.holes.push(p); }
  const g = new ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 7 });
  g.translate(0, 0, -(width / 2 - bevel));
  // Profile x becomes forward z, extrusion becomes x.
  g.applyMatrix4(new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0)));
  g.computeVertexNormals();
  return g;
}

/** Lumpy ball for leaves, soil and cushions. */
export function lump(seed: number, amount = 0.18, detail = 1): BufferGeometry {
  return once(`lump${seed},${amount},${detail}`, () => {
    const g = new IcosahedronGeometry(1, detail), p = g.getAttribute('position');
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + amount * (Math.sin(v.x * 5.1 + seed) * Math.cos(v.y * 4.3 + seed * 1.7) + 0.6 * Math.sin(v.z * 7.7 + seed * 2.3 + v.x * 3));
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** Clod of earth with a flat top at y = 0, hanging down about one unit. Scale it under a slab. */
export function clod(seed: number, detail = 1): BufferGeometry {
  return once(`clod${seed},${detail}`, () => {
    const g = lump(seed, 0.26, detail).clone(), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, Math.min(0, p.getY(i) - 0.25) * (1 - 0.35 * Math.hypot(p.getX(i), p.getZ(i))));
    g.computeVertexNormals();
    return g;
  });
}

// Stroke letters on a 1 wide, 1.5 high grid.
const GLYPHS: Record<string, P2[][]> = {
  A: [[[0, 0], [0, 1], [0.5, 1.5], [1, 1], [1, 0]], [[0, 0.6], [1, 0.6]]], B: [[[0, 0], [0, 1.5], [0.8, 1.5], [0.95, 1.15], [0.8, 0.8], [0, 0.8]], [[0.8, 0.8], [1, 0.4], [0.8, 0], [0, 0]]],
  C: [[[1, 1.3], [0.8, 1.5], [0.2, 1.5], [0, 1.3], [0, 0.2], [0.2, 0], [0.8, 0], [1, 0.2]]], D: [[[0, 0], [0, 1.5], [0.7, 1.5], [1, 1.2], [1, 0.3], [0.7, 0], [0, 0]]],
  E: [[[1, 1.5], [0, 1.5], [0, 0], [1, 0]], [[0, 0.78], [0.8, 0.78]]], F: [[[1, 1.5], [0, 1.5], [0, 0]], [[0, 0.78], [0.8, 0.78]]], G: [[[1, 1.3], [0.8, 1.5], [0.2, 1.5], [0, 1.3], [0, 0.2], [0.2, 0], [0.8, 0], [1, 0.2], [1, 0.7], [0.6, 0.7]]],
  H: [[[0, 0], [0, 1.5]], [[1, 0], [1, 1.5]], [[0, 0.75], [1, 0.75]]], I: [[[0.5, 0], [0.5, 1.5]]], K: [[[0, 0], [0, 1.5]], [[1, 1.5], [0, 0.7], [1, 0]]], L: [[[0, 1.5], [0, 0], [1, 0]]],
  M: [[[0, 0], [0, 1.5], [0.5, 0.8], [1, 1.5], [1, 0]]], N: [[[0, 0], [0, 1.5], [1, 0], [1, 1.5]]], O: [[[0.2, 0], [0, 0.2], [0, 1.3], [0.2, 1.5], [0.8, 1.5], [1, 1.3], [1, 0.2], [0.8, 0], [0.2, 0]]],
  P: [[[0, 0], [0, 1.5], [0.8, 1.5], [1, 1.2], [0.8, 0.75], [0, 0.75]]], R: [[[0, 0], [0, 1.5], [0.8, 1.5], [1, 1.2], [0.8, 0.75], [0, 0.75]], [[0.5, 0.75], [1, 0]]],
  S: [[[1, 1.3], [0.8, 1.5], [0.2, 1.5], [0, 1.25], [0.2, 0.8], [0.8, 0.7], [1, 0.3], [0.8, 0], [0.2, 0], [0, 0.2]]], T: [[[0.5, 0], [0.5, 1.5]], [[0, 1.5], [1, 1.5]]], U: [[[0, 1.5], [0, 0.2], [0.2, 0], [0.8, 0], [1, 0.2], [1, 1.5]]],
  V: [[[0, 1.5], [0.5, 0], [1, 1.5]]], W: [[[0, 1.5], [0.2, 0], [0.5, 0.8], [0.8, 0], [1, 1.5]]], X: [[[0, 0], [1, 1.5]], [[0, 1.5], [1, 0]]], Y: [[[0, 1.5], [0.5, 0.8], [1, 1.5]], [[0.5, 0.8], [0.5, 0]]], '9': [[[1, 0.8], [0.2, 0.8], [0, 1.1], [0.2, 1.5], [0.8, 1.5], [1, 1.2], [1, 0.3], [0.8, 0], [0.2, 0]]],
  '7': [[[0, 1.5], [1, 1.5], [0.4, 0]]], '1': [[[0.2, 1.2], [0.5, 1.5], [0.5, 0]]], '2': [[[0, 1.2], [0.3, 1.5], [0.7, 1.5], [1, 1.2], [0, 0], [1, 0]]], ' ': [],
};
/** Writing in the xy plane, centred on x, standing on y = 0, `size` metres per letter width. Tubes when `r` is given, flat strokes otherwise. */
export function letters(text: string, size: number, stroke: number, tube = false, gap = 0.45): Part[] {
  const out: Part[] = [];
  const step = size * (1 + gap), x0 = -((text.length - 1) * step + size) / 2;
  [...text].forEach((ch, i) => {
    for (const line of GLYPHS[ch] ?? []) for (let k = 0; k + 1 < line.length; k++) {
      const p = line[k]!, q = line[k + 1]!;
      const a: V3 = [x0 + i * step + p[0] * size, p[1] * size, 0], c: V3 = [x0 + i * step + q[0] * size, q[1] * size, 0];
      if (tube) out.push(bar(a, c, stroke, 5));
      else { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); out.push(bx((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0, l + stroke, stroke, stroke * 0.5, [0, 0, Math.atan2(c[1] - a[1], c[0] - a[0]) / D])); }
    }
  });
  return out;
}
