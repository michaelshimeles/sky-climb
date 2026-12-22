// The runaway kite: cross spars, stitched panels, a tail of bows. Plain geometry data, so the world builder and the ending can both draw it.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { MatName } from '../../materials.ts';

export interface KitePart {
  kind: 'panel' | 'patch' | 'seam' | 'spar' | 'knot' | 'eye';
  geom: BufferGeometry;
  mat: MatName;
  tint: number;
}
const RED = 0xe2362c, DEEP = 0xb8231f, WARM = 0xf0553c, CREAM = 0xf6e6c4, WOOD = 0xd8b67c, THREAD = 0xffe9c8;

/** Triangles seen from both sides, with their own normals. */
function sheet(tris: V3[][]): BufferGeometry {
  const pos: number[] = [];
  for (const [a, b, c] of tris) { pos.push(...a!, ...b!, ...c!); const back = (p: V3): V3 => [p[0], p[1], p[2] - 0.012]; pos.push(...back(a!), ...back(c!), ...back(b!)); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}
function bar(a: V3, b: V3, r: number, segs = 6): BufferGeometry {
  const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), g = new CylinderGeometry(r, r, d.length(), segs);
  g.applyMatrix4(new Matrix4().compose(A.add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1)));
  g.deleteAttribute('uv');
  return g;
}
const join = (list: BufferGeometry[]): BufferGeometry => {
  const pos: number[] = [], nor: number[] = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...(g.getAttribute('position').array as Float32Array)); nor.push(...(g.getAttribute('normal').array as Float32Array)); }
  const o = new BufferGeometry();
  o.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); o.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return o;
};
const mix = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Where the tail is tied on and where the string leaves, in kite space. */
export const kiteAnchors = (height = 3.5): { tail: V3; bridle: V3; cross: V3 } => {
  const h = height;
  return { tail: [0, -h * 0.58, 0], bridle: [0, h * 0.06, h * 0.2], cross: [0, h * 0.16, h * 0.055] };
};

/**
 * Kite standing nose up, face toward +Z, origin a little below the crossing of the spars. `height` is nose to tail end.
 * Panels bow back from the crossing. All parts share one space: draw them with one matrix.
 */
export function kiteParts(height = 3.5): KitePart[] {
  const h = height, nose: V3 = [0, h * 0.42, 0], tail: V3 = [0, -h * 0.58, 0], left: V3 = [-h * 0.39, h * 0.16, -h * 0.03], right: V3 = [h * 0.39, h * 0.16, -h * 0.03], mid: V3 = [0, h * 0.16, h * 0.055];
  const parts: KitePart[] = [];
  // Each quarter is two cloth strips, sewn together, so the light breaks on the seam.
  const quarter = (a: V3, b: V3, one: number, two: number) => {
    const m = mix(a, b, 0.5); m[2] += h * 0.012;
    parts.push({ kind: 'panel', geom: sheet([[mid, a, m]]), mat: 'cloth', tint: one }, { kind: 'panel', geom: sheet([[mid, m, b]]), mat: 'cloth', tint: two });
  };
  quarter(nose, left, RED, WARM); quarter(left, tail, DEEP, RED); quarter(tail, right, WARM, DEEP); quarter(right, nose, RED, DEEP);
  // Mended corner: a cream patch with big stitches.
  const pc: V3 = [h * 0.12, -h * 0.1, h * 0.052], s = h * 0.075;
  parts.push({ kind: 'patch', tint: CREAM, mat: 'cloth', geom: sheet([[[pc[0] - s, pc[1] - s * 0.8, pc[2] - 0.004], [pc[0] + s, pc[1] - s, pc[2] - 0.02], [pc[0] + s * 0.9, pc[1] + s, pc[2] - 0.02]], [[pc[0] - s, pc[1] - s * 0.8, pc[2] - 0.004], [pc[0] + s * 0.9, pc[1] + s, pc[2] - 0.02], [pc[0] - s * 0.8, pc[1] + s * 0.8, pc[2] - 0.004]]]) });
  // Dashed stitching along the seams and the hem.
  const dash: BufferGeometry[] = [];
  const stitch = (a: V3, b: V3, lift: number) => { const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (h * 0.045))); for (let i = 0; i < n; i++) { const p = mix(a, b, (i + 0.2) / n), q = mix(a, b, (i + 0.72) / n); p[2] += lift; q[2] += lift; dash.push(bar(p, q, h * 0.0032, 4)); } };
  for (const [a, b] of [[nose, left], [left, tail], [tail, right], [right, nose]] as const) { const inA = mix(a, mid, 0.06), inB = mix(b, mid, 0.06); const m = mix(a, b, 0.5); m[2] += h * 0.012; const im = mix(m, mid, 0.06); stitch(inA, im, 0.008); stitch(im, inB, 0.008); stitch(mix(mid, m, 0.08), m, 0.008); }
  const q = s * 1.05; stitch([pc[0] - q, pc[1] - q * 0.8, pc[2]], [pc[0] + q, pc[1] - q, pc[2] - 0.01], 0.012); stitch([pc[0] + q, pc[1] - q, pc[2] - 0.01], [pc[0] + q * 0.9, pc[1] + q, pc[2] - 0.01], 0.012); stitch([pc[0] + q * 0.9, pc[1] + q, pc[2] - 0.01], [pc[0] - q * 0.8, pc[1] + q * 0.8, pc[2]], 0.012); stitch([pc[0] - q * 0.8, pc[1] + q * 0.8, pc[2]], [pc[0] - q, pc[1] - q * 0.8, pc[2]], 0.012);
  parts.push({ kind: 'seam', geom: join(dash), mat: 'paper', tint: THREAD });
  // Spars behind the cloth: the spine, and the cross spar in two halves that bend back.
  const z = -h * 0.012, back = (p: V3): V3 => [p[0], p[1], p[2] + z];
  parts.push({ kind: 'spar', mat: 'finewood', tint: WOOD, geom: join([bar(back(nose), back(mid), h * 0.0085), bar(back(mid), back(tail), h * 0.0085), bar(back(left), back(mid), h * 0.0085), bar(back(mid), back(right), h * 0.0085), bar(mix(back(nose), back(nose), 0), [0, h * 0.45, z], h * 0.007)]) });
  // Twine lashings, front and back, and the little pocket knots at the corners.
  const ball = (p: V3, r: number) => { const g = new SphereGeometry(r, 7, 5); g.translate(p[0], p[1], p[2]); g.deleteAttribute('uv'); return g; };
  const w = h * 0.03;
  parts.push({ kind: 'knot', mat: 'cloth', tint: CREAM, geom: join([bar([-w, mid[1] - w, mid[2] + 0.01], [w, mid[1] + w, mid[2] + 0.01], h * 0.006, 5), bar([-w, mid[1] + w, mid[2] + 0.01], [w, mid[1] - w, mid[2] + 0.01], h * 0.006, 5), ...[nose, left, right, tail].map((p) => ball(back(p), h * 0.013)), ball([0, mid[1], mid[2] + z * 1.5], h * 0.016)]) });
  // Two sleepy eyes and a smile, chalked on by whoever owned it.
  const face: BufferGeometry[] = [];
  for (const e of [-1, 1]) { const c: V3 = [e * h * 0.1, h * 0.245, h * 0.036]; for (let i = 0; i < 4; i++) { const a = Math.PI * (1 + i / 4), a2 = Math.PI * (1 + (i + 1) / 4), r = h * 0.03; face.push(bar([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]], [c[0] + Math.cos(a2) * r, c[1] + Math.sin(a2) * r, c[2]], h * 0.006, 5)); } }
  for (let i = 0; i < 6; i++) { const f = (k: number): V3 => { const a = Math.PI * (1.18 + (0.64 * k) / 6), r = h * 0.085; return [Math.cos(a) * r, h * 0.14 + Math.sin(a) * r, h * 0.05]; }; face.push(bar(f(i), f(i + 1), h * 0.006, 5)); }
  parts.push({ kind: 'eye', mat: 'paper', tint: 0x4a1210, geom: join(face) });
  return parts;
}

/** One bow of the tail, wings along X, face toward +Z. Colours alternate along the tail. */
export function kiteBow(size = 0.42): KitePart[] {
  const w = size, k = size * 0.42, wing = (s: number): V3[][] => [[[0, 0, 0.02], [s * w, k, 0.05], [s * w * 0.92, 0, -0.02]], [[0, 0, 0.02], [s * w * 0.92, 0, -0.02], [s * w, -k, 0.05]]].map((t) => (s < 0 ? [t[0]!, t[2]!, t[1]!] : t)) as V3[][];
  const g = new SphereGeometry(size * 0.16, 8, 6); g.deleteAttribute('uv');
  return [{ kind: 'panel', geom: sheet([...wing(1), ...wing(-1)]), mat: 'cloth', tint: RED }, { kind: 'knot', geom: g, mat: 'cloth', tint: CREAM }];
}
export const KITE_BOW_TINTS = [RED, CREAM, WARM] as const;
