// Pieces of the Far Quiet: pale stones with gold seams, frozen ribbons, crystals, pearls and small moons.
import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import { rng, type Builder } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { fuse, mat4, once, P, RAD, TAU, unit } from '../escapement/parts.ts';

export const Q = { stone: 0xe9dcff, stoneDark: 0xa79fd0, deep: 0x2b3a86, night: 0x101738, pearl: 0xf6efff, gold: 0xf0bf58, seam: 0xa8772a, lilac: 0xc9b2ff, ice: 0xa9c8ff } as const;
const I4 = new Matrix4();

/** Flat-shaded solid lofted through rings of equal length, closed at both ends. */
export function loft(rings: V3[][]): BufferGeometry {
  const pos: number[] = [], n = rings[0]!.length, tri = (a: V3, b: V3, c: V3) => pos.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const a = rings[i]![k]!, b = rings[i]![(k + 1) % n]!, c = rings[i + 1]![(k + 1) % n]!, d = rings[i + 1]![k]!; tri(a, b, c); tri(a, c, d); }
  const cap = (r: V3[], flip: boolean) => { const c: V3 = [0, 0, 0]; for (const p of r) for (let i = 0; i < 3; i++) c[i]! += p[i]! / n; for (let k = 0; k < n; k++) { const a = r[k]!, b = r[(k + 1) % n]!; if (flip) tri(c, b, a); else tri(c, a, b); } };
  cap(rings[0]!, true); cap(rings.at(-1)!, false);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

/** Glowing seams of gold across a flat top, as if a broken stone had been mended. */
export function seams(b: Builder, w: number, d: number, seed: string, n = 3): void {
  const r = rng(seed), list: [BufferGeometry, Matrix4][] = [];
  const run = (x: number, z: number, a: number, len: number, wide: number) => {
    for (let k = 0; k < len; k++) {
      const l = 0.28 + r() * 0.4, x2 = x + Math.cos(a) * l, z2 = z + Math.sin(a) * l;
      if (Math.abs(x2) > w / 2 - 0.04 || Math.abs(z2) > d / 2 - 0.04) return;
      list.push([unit(), mat4([(x + x2) / 2, 0.004, (z + z2) / 2], [0, -a / RAD, 0], [l + wide * 0.5, 0.012, wide])]);
      if (r() < 0.25 && wide > 0.03) run(x2, z2, a + (r() < 0.5 ? 0.9 : -0.9), 3, wide * 0.6);
      x = x2; z = z2; a += (r() - 0.5) * 1.3;
    }
  };
  for (let i = 0; i < n; i++) { const side = r() * TAU; run(-Math.cos(side) * w * 0.42, -Math.sin(side) * d * 0.42, side + (r() - 0.5) * 0.6, 12, 0.05); }
  if (list.length) b.mesh(fuse(list), 'glow', I4, { tint: Q.seam, detail: true });
}

/** Tall standing stone broken off below. `p` is the centre of its flat top. */
export function monolith(b: Builder, p: V3, w: number, d: number, h: number, yaw: number, o: { seed?: string; tint?: number; seam?: number; mat?: MatName } = {}): void {
  const seed = o.seed ?? `m${p.map((v) => v.toFixed(1))}`, r = rng(seed), c = Math.min(0.22, w * 0.12);
  const ring = (y: number, s: number, dx = 0, dz = 0, rough = 0): V3[] => ([[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]] as [number, number][]).reverse().map(([x, z]) => [x * s + dx + (r() - 0.5) * rough, y + (r() - 0.5) * rough * 1.6, z * s + dz + (r() - 0.5) * rough]);
  const bx = (r() - 0.5) * w * 0.4, bz = (r() - 0.5) * d * 0.4;
  const g = loft([ring(-h, 0.12, bx, bz, w * 0.12), ring(-h * 0.86, 0.5, bx * 0.6, bz * 0.6, w * 0.16), ring(-h * 0.66, 0.84, bx * 0.2, bz * 0.2, w * 0.1), ring(-h * 0.5, 0.96), ring(-0.07, 1), ring(0, 0.965)]);
  b.at(p, yaw, () => {
    b.shape(g, [0, 0, 0], o.mat ?? 'moon', { tint: o.tint ?? Q.stone, collide: 'hull', surface: 'stone' });
    seams(b, w, d, seed, o.seam ?? 2);
    // One thin gold band, cut in just under the top.
    for (const s of [-1, 1]) { b.box([0, -0.34, s * d / 2], [w - c * 2, 0.05, 0.03], 'brass', { tint: Q.gold, solid: false, chamfer: 0 }); b.box([s * w / 2, -0.34, 0], [0.03, 0.05, d - c * 2], 'brass', { tint: Q.gold, solid: false, chamfer: 0 }); }
  });
}

/** Stone ribbon along a curve. `bank` tilts it in degrees, `w` is its width. Walkable, with a gold line along both edges. */
export function frozen(b: Builder, path: (f: number) => { p: V3; w: number; bank: number }, n: number, t: number, tint: number, o: { edge?: boolean; collide?: boolean; mat?: MatName } = {}): void {
  const T = new Vector3(), S = new Vector3(), N = new Vector3(), UP = new Vector3(0, 1, 0), rows: V3[][] = [], normals: Vector3[] = [], sides: Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const { p, w, bank } = path(i / n), a = path(Math.max(0, i - 0.5) / n).p, c = path(Math.min(n, i + 0.5) / n).p;
    T.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); S.crossVectors(UP, T).normalize(); N.crossVectors(T, S).normalize();
    const q = new Quaternion().setFromAxisAngle(T, bank * RAD); S.applyQuaternion(q); N.applyQuaternion(q);
    const at = (s: number, k: number): V3 => [p[0] + S.x * s + N.x * k, p[1] + S.y * s + N.y * k, p[2] + S.z * s + N.z * k];
    rows.push([at(w / 2, 0), at(-w / 2, 0), at(-w / 2 + 0.05, -t), at(w / 2 - 0.05, -t)]); normals.push(N.clone()); sides.push(S.clone());
  }
  const build = (cols: ((i: number) => V3)[]) => {
    const pos: number[] = [], idx: number[] = [], m = cols.length;
    for (let k = 0; k < m; k++) { const o0 = pos.length / 3, c0 = cols[k]!, c1 = cols[(k + 1) % m]!; for (let i = 0; i <= n; i++) pos.push(...c0(i), ...c1(i)); for (let i = 0; i < n; i++) { const q = o0 + i * 2; idx.push(q, q + 3, q + 2, q, q + 1, q + 3); } }
    const cap = (i: number, flip: boolean) => { const o0 = pos.length / 3; for (const c of cols) pos.push(...c(i)); for (let k = 1; k + 1 < m; k++) idx.push(o0, o0 + (flip ? k + 1 : k), o0 + (flip ? k : k + 1)); };
    cap(0, true); cap(n, false);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const g = build([0, 1, 2, 3].map((k) => (i: number) => rows[i]![k]!));
  b.mesh(g, o.mat ?? 'moon', I4, { tint });
  if (o.collide !== false) b.collider({ t: 'mesh', pos: new Float32Array(g.getAttribute('position').array), idx: new Uint32Array(g.index!.array) }, [0, 0, 0], 0, 'stone');
  if (o.edge !== false) for (const s of [0, 1]) {
    const off = (i: number, a: number, k: number): V3 => { const r = rows[i]![s]!, S1 = sides[i]!, N1 = normals[i]!, dir = s ? 1 : -1; return [r[0] + S1.x * a * dir + N1.x * k, r[1] + S1.y * a * dir + N1.y * k, r[2] + S1.z * a * dir + N1.z * k]; };
    const cols = [(i: number) => off(i, 0.09, 0.012), (i: number) => off(i, 0.04, 0.012), (i: number) => off(i, 0.04, -0.01), (i: number) => off(i, 0.09, -0.01)];
    b.mesh(build(s ? cols : cols.reverse()), 'glow', I4, { tint: Q.seam });
  }
}

/** Six-sided crystal from `a` to its point `z`. `flat` cuts the tip off square. */
export function crystal(b: Builder, a: V3, z: V3, r: number, o: { tint?: number; mat?: MatName; solid?: boolean; core?: number; flat?: boolean; turn?: number } = {}): void {
  const A = new Vector3(...a), d = new Vector3(...z).sub(A), len = d.length(), tip = o.flat ? 0.04 : Math.min(len * 0.32, r * 2.2);
  const ring = (y: number, k: number): V3[] => Array.from({ length: 6 }, (_, i) => { const q = (i / 6) * TAU; return [Math.cos(q) * r * k, y, -Math.sin(q) * r * k]; });
  const g = once(`cry${r.toFixed(2)},${len.toFixed(2)},${tip.toFixed(2)}`, () => loft([ring(0, 0.78), ring(len * 0.12, 1), ring(len - tip, 0.96), ring(len, o.flat ? 0.88 : 0.06)]));
  const m = basisY(d.normalize(), (o.turn ?? 0) * RAD);
  b.mesh(g, o.mat ?? 'crystal', new Matrix4().compose(A, m, new Vector3(1, 1, 1)), { tint: o.tint ?? Q.lilac });
  if (o.solid !== false) { const src = g.getAttribute('position').array; b.collider({ t: 'hull', pts: new Float32Array(src) }, a, m, 'crystal'); }
  if (o.core) { const c = once(`crc${r.toFixed(2)},${len.toFixed(2)}`, () => loft([ring(len * 0.05, 0.3), ring(len * 0.3, 0.42), ring(len - tip, 0.34), ring(len - tip * 0.3, 0.04)])); b.mesh(c, 'glow', new Matrix4().compose(A, m, new Vector3(1, 1, 1)), { tint: o.core }); }
}
/** Rotation that points +Y along `d`, with one flat side of a hexagon facing as far up as it can. */
function basisY(d: Vector3, turn: number): Quaternion {
  const up = Math.abs(d.y) > 0.98 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), z = up.addScaledVector(d, -up.dot(d)).normalize(), x = new Vector3().crossVectors(d, z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, d, z)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn));
}

/** Small moon with craters. Radius `r`, centre `p`. The lie of the surface is baked, so visual and collider agree. */
export function moonGeometry(r: number, detail: number, seed: string, craters: number, big = 0.42, keepTop = false): BufferGeometry {
  return once(`moon${r},${detail},${seed},${craters}`, () => {
    const rand = rng(seed), list: { d: Vector3; a: number }[] = [];
    for (let i = 0, tries = 0; i < craters && tries < 900; tries++) {
      const u = rand() * 2 - 1, q = rand() * TAU, s = Math.sqrt(1 - u * u), d = new Vector3(Math.cos(q) * s, u, Math.sin(q) * s), a = 0.09 + big * rand() ** 2.4;
      if (keepTop && d.y > 0.72) continue;
      if (list.some((c) => c.d.angleTo(d) < (c.a + a) * 0.85)) continue;
      list.push({ d, a }); i++;
    }
    const g = new IcosahedronGeometry(1, detail), pos = g.getAttribute('position'), v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      let h = 0;
      for (const c of list) { const x = c.d.angleTo(v) / c.a; if (x < 1.5) h += c.a * (x < 0.8 ? -0.15 : x < 1 ? -0.15 + (x - 0.8) * 1.15 : 0.08 * (1 - (x - 1) / 0.5)); }
      v.multiplyScalar(r * (1 + h)); pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    // Join corners so that the shading is smooth.
    const map = new Map<string, number>(), out: number[] = [], idx: number[] = [];
    for (let i = 0; i < pos.count; i++) { const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`; let j = map.get(k); if (j === undefined) { map.set(k, (j = out.length / 3)); out.push(pos.getX(i), pos.getY(i), pos.getZ(i)); } idx.push(j); }
    const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); o.setIndex(idx); o.computeVertexNormals();
    return projected(o, 5);
  });
}
/** Projects the texture along one axis per triangle, so that a round surface shows no smears. Shading stays smooth. */
function projected(g: BufferGeometry, scale: number): BufferGeometry {
  const P0 = g.getAttribute('position'), N0 = g.getAttribute('normal'), I = g.index!, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], seen = new Map<number, number>();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let t = 0; t < I.count; t += 3) {
    const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)];
    a.fromBufferAttribute(P0, v[0]!); b.fromBufferAttribute(P0, v[1]!).sub(a); c.fromBufferAttribute(P0, v[2]!).sub(a); b.cross(c);
    const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), axis = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
    for (const i of v) {
      const k = i! * 3 + axis; let j = seen.get(k);
      if (j === undefined) {
        seen.set(k, (j = pos.length / 3)); const p = [P0.getX(i!), P0.getY(i!), P0.getZ(i!)];
        pos.push(...p); nor.push(N0.getX(i!), N0.getY(i!), N0.getZ(i!)); uv.push(p[axis === 0 ? 2 : 0]! / scale, p[axis === 1 ? 2 : 1]! / scale);
      }
      idx.push(j);
    }
  }
  const o = new BufferGeometry();
  o.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); o.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); o.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); o.setIndex(idx);
  return o;
}
export function moonlet(b: Builder, p: V3, r: number, seed: string, tint: number = Q.stone): void {
  b.mesh(moonGeometry(r, r > 3 ? 14 : 8, seed, 9, 0.38, true), 'moon', mat4(p), { tint, keepUv: true });
  b.collider({ t: 'ball', r: r * 0.995 }, p, 0, 'stone');
}
/** Moon worn flat, wide enough to land on. `p` is the middle of its top. */
export function drift(b: Builder, p: V3, r: number, flat: number, seed: string): void {
  b.shape(moonGeometry(r, 13, seed, 16, 0.3), [p[0], p[1] - r * flat, p[2]], 'moon', { scale: [1, flat, 1], tint: Q.stoneDark, collide: 'mesh', keepUv: true, surface: 'stone' });
}
/** Soft glowing pearl. */
export function pearl(b: Builder, p: V3, r: number, o: { tint?: number; light?: number; power?: number; solid?: boolean } = {}): void {
  b.ball(p, r, 'glow', { tint: o.tint ?? 0x8d84a8, solid: !!o.solid, segs: r > 1 ? 24 : 12, surface: 'glass' });
  b.light(p, o.light ?? 0xd9ccff, r * 3.2, o.power ?? 0.5);
}
export { P };
export const RADIANS = RAD;
