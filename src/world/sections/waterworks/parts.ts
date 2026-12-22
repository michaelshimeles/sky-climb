// Giant plumbing. Everything here is built along local axes; `along` turns a frame so that +Z runs from one point to another.
import { BufferAttribute, BufferGeometry, LatheGeometry, Matrix4, PlaneGeometry, TorusGeometry, Vector2 } from 'three';
import type { Surface, V3 } from '../../../shared/types.ts';
import type { Builder, PieceOpts, Rot } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { text } from '../tintown/parts.ts';
import { D2R, flatPoly, type Prefab, prefab, put, shared, surf } from '../tintown/prefab.ts';

/** Section colours: verdigris, cream enamel and brass, with one yellow. */
export const P = {
  verdigris: 0x8fd3bf, moss: 0x6db09c, deep: 0x2f6a62, cream: 0xf4ebd3, bone: 0xe2d6b8, brass: 0xd8a64a, copper: 0xb97a4c, yellow: 0xf5c42c, dark: 0x22302f, iron: 0x55625f, steel: 0xb9c2be, water: 0x9fdcdc,
} as const;
type Skin = readonly [MatName, number];
/** Fresh paint over patina, bare patina, and the rest. */
export const VERDI: Skin = ['paint', 0x86b9a6], OLD: Skin = ['rust', P.verdigris], MOSS: Skin = ['rust', P.moss], CREAM: Skin = ['porcelain', P.cream], BRASS: Skin = ['brass', P.brass], COPPER: Skin = ['brass', P.copper], DEEP: Skin = ['paint', P.deep];

const thin: PieceOpts = { chamfer: 0, solid: false };

/** Runs `fn` in a frame at `a` whose +Z points at `c`. `fn` gets the distance. */
export function along(b: Builder, a: V3, c: V3, fn: (len: number) => void): void {
  const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], len = Math.hypot(dx, dy, dz);
  b.at(a, [-Math.asin(dy / len) / D2R, Math.atan2(dx, dz) / D2R, 0], () => fn(len));
}

/** Round solid from a profile of [radius, height] pairs, standing on the origin. Looks only; add colliders beside it. */
export function lathe(b: Builder, key: string, pts: [number, number][], skin: Skin, o: { segs?: number; at?: V3; rot?: Rot; detail?: boolean } = {}): void {
  const g = flatPoly(`lathe${key}`, () => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), o.segs ?? 28));
  b.at(o.at ?? [0, 0, 0], o.rot ?? 0, () => b.mesh(g, skin[0], new Matrix4(), { tint: skin[1], detail: o.detail }));
}

/** Ring of bolts in the local XY plane, heads toward +Z. */
function bolts(b: Builder, r: number, n: number, z: number, size: number, tint: number = P.steel): void {
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; b.rod([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * r, Math.sin(a) * r, z + size * 0.7], size * 0.5, 'steel', { tint, segs: 6, detail: true }); }
}

/** Two bolted collars, centred on the origin, pipe axis along Z. */
export const flange = (r: number, skin: Skin = BRASS): Prefab => shared(`flange${r.toFixed(2)},${skin.join()}`, (b) => {
  const R = r + Math.min(0.17, 0.07 + r * 0.16), t = Math.min(0.12, 0.05 + r * 0.07), n = r > 1 ? 14 : r > 0.4 ? 10 : 6, segs = r > 1 ? 28 : r > 0.3 ? 18 : 10;
  for (const s of [-1, 1]) { b.rod([0, 0, s * 0.012], [0, 0, s * (0.012 + t)], R, skin[0], { tint: skin[1], segs, solid: false }); }
  if (r > 0.18) { bolts(b, (r + R) / 2 + 0.01, n, 0.012 + t, 0.07); b.at([0, 0, 0], 180, () => bolts(b, (r + R) / 2 + 0.01, n, 0.012 + t, 0.07)); }
});

/** Straight pipe between two centre points with bolted joints. Solid to walk on. */
export function pipe(b: Builder, a: V3, c: V3, r: number, o: { skin?: Skin; joint?: Skin; every?: number; ends?: boolean; solid?: boolean; segs?: number; bands?: number } = {}): void {
  const skin = o.skin ?? VERDI;
  along(b, a, c, (L) => {
    b.rod([0, 0, 0], [0, 0, L], r, skin[0], { tint: skin[1], solid: o.solid, segs: o.segs ?? (r > 0.8 ? 26 : r > 0.3 ? 18 : 12), surface: 'metal' });
    const f = flange(r, o.joint), n = Math.max(1, Math.round(L / (o.every ?? 4.5)));
    for (let i = 0; i <= n; i++) if ((i > 0 && i < n) || o.ends !== false) put(b, f, [0, 0, (L * i) / n], 0);
    if (o.bands) for (let i = 0; i < o.bands; i++) b.rod([0, 0, (L * (i + 0.5)) / o.bands - 0.12], [0, 0, (L * (i + 0.5)) / o.bands + 0.12], r + 0.012, 'paint', { tint: P.yellow, solid: false, segs: 18 });
  });
}

/** Bent pipe through points, with a joint at both ends. */
export function bend(b: Builder, pts: V3[], r: number, o: { skin?: Skin; joint?: Skin; solid?: boolean; tension?: number; ends?: boolean } = {}): void {
  const skin = o.skin ?? VERDI;
  b.tube(pts, r, skin[0], { tint: skin[1], solid: o.solid, segs: r > 0.5 ? 16 : 10, tension: o.tension ?? 0.5, surface: 'metal' });
  if (o.ends === false) return;
  const f = flange(r, o.joint);
  along(b, pts[0]!, pts[1]!, () => put(b, f, [0, 0, 0], 0));
  along(b, pts[pts.length - 1]!, pts[pts.length - 2]!, () => put(b, f, [0, 0, 0], 0));
}

export const torus = (R: number, r: number, seg = 36, tub = 8): BufferGeometry => flatPoly(`torus${R},${r},${seg},${tub}`, () => new TorusGeometry(R, r, tub, seg).rotateX(-Math.PI / 2));

/** Valve hand wheel lying flat, rim top at y = 0. With `solid`, the rim, the spokes and the hub can be walked on. */
export function handWheel(b: Builder, R: number, tint: number, o: { solid?: boolean; spokes?: number; thick?: number; detail?: boolean } = {}): void {
  const t = o.thick ?? R * 0.1, n = o.spokes ?? 5;
  b.mesh(torus(R, t, R > 1 ? 40 : 20, R > 1 ? 10 : 6), 'paint', new Matrix4().makeTranslation(0, -t, 0), { tint, detail: o.detail });
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.rod([Math.cos(a) * R * 0.12, -t * 0.9, Math.sin(a) * R * 0.12], [Math.cos(a) * (R - t * 0.4), -t, Math.sin(a) * (R - t * 0.4)], t * 0.75, 'paint', { tint, solid: false, detail: o.detail, segs: R > 1 ? 10 : 6 }); }
  b.disc([0, t * 0.3, 0], R * 0.2, t * 2.4, 'paint', { tint, solid: false, detail: o.detail, segs: 16 });
  b.disc([0, t * 0.9, 0], R * 0.09, t * 0.8, 'brass', { tint: P.brass, solid: false, detail: o.detail, segs: 6 });
  if (!o.solid) return;
  const seg = 18, half = R * Math.tan(Math.PI / seg) + 0.06;
  for (let i = 0; i < seg; i++) { const a = ((i + 0.5) / seg) * Math.PI * 2; b.collider({ t: 'box', h: [t * 0.95, t, half] }, [Math.cos(a) * R, -t, Math.sin(a) * R], -a / D2R, 'metal'); }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.collider({ t: 'box', h: [R / 2, t * 0.7, t * 0.72] }, [(Math.cos(a) * R) / 2, -t * 0.95, (Math.sin(a) * R) / 2], -a / D2R, 'metal'); }
  b.collider({ t: 'cyl', r: R * 0.2, hh: t * 1.2 }, [0, -t * 0.9, 0], 0, 'metal');
}

/** Valve: a bulge on a pipe with a stem and a small wheel. Pipe along Z, wheel toward +Y. */
export const valve = (r: number): Prefab => shared(`valve${r}`, (b) => {
  b.ball([0, 0, 0], r * 1.5, 'brass', { tint: P.brass, segs: 14, solid: false });
  b.rod([0, r, 0], [0, r * 2.9, 0], r * 0.42, 'brass', { tint: P.brass, segs: 10, solid: false });
  b.rod([0, r * 2.0, 0], [0, r * 2.25, 0], r * 0.72, 'brass', { tint: P.brass, segs: 6, solid: false });
  b.at([0, r * 3.2, 0], 12, () => handWheel(b, Math.max(0.3, r * 1.5), P.yellow));
});

/** Round pressure gauge, face up at y = 0, `needle` in degrees. */
export function gauge(b: Builder, r: number, needle: number, o: { word?: string } = {}): void {
  lathe(b, `gauge${r}`, [[0, -r * 0.42], [r * 0.7, -r * 0.42], [r * 1.0, -r * 0.24], [r * 1.06, -0.02], [r * 1.06, 0.05], [r * 0.93, 0.05], [r * 0.93, 0]], BRASS, { segs: 30 });
  b.disc([0, 0.012, 0], r * 0.94, 0.03, 'porcelain', { tint: P.cream, segs: 30, solid: false });
  b.at([0, 0.016, 0], [-90, 0, 0], () => {
    for (let i = 0; i <= 12; i++) { const a = (-40 + (i / 12) * 260) * D2R, big = i % 3 === 0; b.at([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0], [0, 0, a / D2R], () => b.mesh(PLANE, 'paint', new Matrix4().makeScale(r * (big ? 0.16 : 0.09), r * (big ? 0.04 : 0.02), 1), { tint: i > 9 ? P.yellow : P.dark, detail: true })); }
    if (o.word) text(b, o.word, [0, -r * 0.42, 0], r * 0.17, P.dark);
  });
  b.at([0, 0.05, 0], needle, () => { b.box([r * 0.3, 0, 0], [r * 0.78, 0.03, r * 0.05], 'paint', { tint: P.dark, ...thin }); b.disc([0, 0.03, 0], r * 0.09, 0.06, 'brass', { tint: P.brass, solid: false, segs: 12 }); });
  b.rod([0, -r * 0.4, 0], [0, -r * 0.95, 0], r * 0.14, 'brass', { tint: P.brass, solid: false, segs: 8 });
}
const PLANE = new PlaneGeometry(1, 1);

/** Shallow enamel tray with a rolled lip. Floor centre at the origin. */
export function tray(b: Builder, w: number, d: number, o: { skin?: Skin; puddle?: boolean; lip?: number; feet?: boolean } = {}): void {
  const skin = o.skin ?? CREAM, lip = o.lip ?? 0.2;
  b.slab([0, 0, 0], [w, 0.16, d], skin[0], { tint: skin[1], surface: 'metal', chamfer: 0.03 });
  for (const s of [-1, 1]) {
    b.box([(s * (w - 0.12)) / 2, lip / 2, 0], [0.12, lip, d], skin[0], { tint: skin[1], solid: false, chamfer: 0 }); b.box([0, lip / 2, (s * (d - 0.12)) / 2], [w, lip, 0.12], skin[0], { tint: skin[1], solid: false, chamfer: 0 });
    b.rod([(s * w) / 2, lip, -d / 2], [(s * w) / 2, lip, d / 2], 0.07, 'paint', { tint: P.deep, solid: false, segs: 8 }); b.rod([-w / 2, lip, (s * d) / 2], [w / 2, lip, (s * d) / 2], 0.07, 'paint', { tint: P.deep, solid: false, segs: 8 });
    b.collider({ t: 'box', h: [0.09, lip / 2 + 0.03, d / 2] }, [(s * w) / 2, lip / 2, 0], 0, 'metal'); b.collider({ t: 'box', h: [w / 2, lip / 2 + 0.03, 0.09] }, [0, lip / 2, (s * d) / 2], 0, 'metal');
  }
  if (o.puddle) { const k = w * 0.3; b.mesh(surf(`puddle${w}`, 14, 1, (u, v) => { const a = -u * Math.PI * 2, r = k * v * (1 + 0.18 * Math.sin(a * 3)); return [Math.cos(a) * r, 0, Math.sin(a) * r * 0.7]; }, 0.004, true), 'glass', new Matrix4().makeTranslation(w * 0.1, 0.012, 0), { tint: P.water, detail: true }); }
  if (o.feet !== false) for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod([x * w * 0.38, -0.1, z * d * 0.36], [x * w * 0.38, -0.55, z * d * 0.36], 0.09, 'brass', { tint: P.brass, solid: false, segs: 8 });
}

/** Part of a ring walkway round the Y axis: radii r0..r1, angles in degrees (0 along +X, 90 along +Z), top at y = 0. */
export function arcPlate(b: Builder, r0: number, r1: number, a0: number, a1: number, o: { skin?: Skin; surface?: Surface; rail?: boolean } = {}): void {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 14)), t = 0.12, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R, c = Math.cos(a), s = Math.sin(a); pos.push(c * r0, 0, s * r0, c * r1, 0, s * r1, c * r0, -t, s * r0, c * r1, -t, s * r1); }
  const quadOf = (a: number, c: number, d: number, e: number) => idx.push(a, c, d, a, d, e);
  for (let i = 0; i < n; i++) { const k = i * 4, m = k + 4; quadOf(k, m, m + 1, k + 1); quadOf(k + 2, k + 3, m + 3, m + 2); quadOf(k + 1, m + 1, m + 3, k + 3); quadOf(k, k + 2, m + 2, m); }
  quadOf(0, 1, 3, 2); const e = n * 4; quadOf(e, e + 2, e + 3, e + 1);
  const g = flatPoly(`arc${r0},${r1},${a0},${a1}`, () => {
    const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(idx.flatMap((i) => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!])), 3)); q.computeVertexNormals(); return q;
  });
  const skin = o.skin ?? (['plate', 0xe4efe6] as const);
  b.mesh(g, skin[0], new Matrix4(), { tint: skin[1] });
  b.collider({ t: 'mesh', pos: new Float32Array(pos), idx: new Uint32Array(idx) }, [0, 0, 0], 0, o.surface ?? 'metal');
  for (let i = 0; i <= n; i += 2) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; b.rod([Math.cos(a) * r1 * 0.98, -0.1, Math.sin(a) * r1 * 0.98], [Math.cos(a) * (r0 - 0.1), -0.9, Math.sin(a) * (r0 - 0.1)], 0.04, 'paint', { tint: P.deep, solid: false, segs: 5 }); }
}

/** Open pipe big enough to walk in, axis along Z from 0 to `L`, floor at y = -r. `open` cuts a slot in the crown, in degrees. */
export function tunnel(b: Builder, r: number, L: number, o: { open?: number; skin?: Skin; nv?: number; nu?: number } = {}): void {
  const half = ((o.open ?? 0) / 2) * D2R, nu = o.nu ?? 26, nv = o.nv ?? Math.ceil(L / 3), skin = o.skin ?? VERDI;
  const f = (u: number, v: number): V3 => { const a = Math.PI / 2 + half + u * (Math.PI * 2 - half * 2); return [Math.cos(a) * r, Math.sin(a) * r, v * L]; };
  const g = surf(`tun${r},${L},${o.open ?? 0}`, nu, nv, f, 0.16);
  b.mesh(g, skin[0], new Matrix4(), { tint: skin[1] });
  const src = surf(`tunc${r},${L},${o.open ?? 0}`, nu, 1, f, 0.16).getAttribute('position'), index = surf(`tunc${r},${L},${o.open ?? 0}`, nu, 1, f, 0.16).index!;
  b.collider({ t: 'mesh', pos: new Float32Array(src.array), idx: Uint32Array.from(index.array) }, [0, 0, 0], 0, 'metal');
}

/** Ring you could walk through, axis along Z, for the ends and joints of a tunnel. */
export function hoop(b: Builder, r: number, z: number, skin: Skin = BRASS, depth = 0.3, over = 0.22): void {
  b.at([0, 0, z], [90, 0, 0], () => {
    lathe(b, `hoop${r},${depth},${over}`, [[r - 0.02, -depth / 2], [r + over, -depth / 2], [r + over, depth / 2], [r - 0.02, depth / 2], [r - 0.02, -depth / 2]], skin, { segs: 30 });
  });
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * Math.PI * 2, q = r + over * 0.55; for (const s of [-1, 1]) b.rod([Math.cos(a) * q, Math.sin(a) * q, z + (s * depth) / 2], [Math.cos(a) * q, Math.sin(a) * q, z + s * (depth / 2 + 0.06)], 0.055, 'steel', { tint: P.steel, segs: 6, detail: true }); }
}

/** Bath or basin: an oval shell with a rolled rim. `a` and `c` are the half axes of the rim, `h` the height, floor at the origin. */
export function vessel(b: Builder, key: string, a: number, c: number, h: number, o: { skin?: Skin; inner?: Skin; lip?: number; foot?: number } = {}): void {
  const lip = o.lip ?? 0.42, foot = o.foot ?? 0.55, skin = o.skin ?? CREAM;
  // Fractions of the rim radius and height, then the lip in metres outside it.
  const prof: [number, number, number][] = [[0.02, 0.02, 0], [foot, 0.02, 0], [foot + 0.2, 0.1, 0], [0.9, 0.42, 0], [0.98, 0.85, 0], [1, 0.97, 0], [1, 1, 0.08], [1, 1, lip], [1, 0.95, lip + 0.06]];
  const nv = prof.length - 1;
  const f = (u: number, v: number): V3 => {
    const k = Math.round(v * nv), [s, y, e] = prof[k]!, t = -u * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
    return [cs * (a * s + e), y * h, sn * (c * s + e)];
  };
  const g = surf(`ves${key}`, 36, nv, f, 0.1);
  b.mesh(g, skin[0], new Matrix4(), { tint: skin[1] });
  b.collider({ t: 'mesh', pos: new Float32Array(g.getAttribute('position').array), idx: Uint32Array.from(g.index!.array) }, [0, 0, 0], 0, 'glass');
}

/** Oval sheet of water at y = 0 that can be stood on. */
export function water(b: Builder, a: number, c: number): void {
  b.mesh(surf(`water${a},${c}`, 30, 2, (u, v) => [Math.cos(-u * Math.PI * 2) * a * v, 0, Math.sin(-u * Math.PI * 2) * c * v], 0.004, true), 'glass', new Matrix4(), { tint: P.water });
  b.mesh(surf(`waterb${a},${c}`, 30, 2, (u, v) => [Math.cos(-u * Math.PI * 2) * a * v, 0, Math.sin(-u * Math.PI * 2) * c * v], 0.004, true), 'paint', new Matrix4().makeTranslation(0, -0.06, 0), { tint: 0x5fb3b0 });
  const pts: number[] = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2; pts.push(Math.cos(t) * a, 0, Math.sin(t) * c, Math.cos(t) * a, -0.3, Math.sin(t) * c); }
  b.collider({ t: 'hull', pts: new Float32Array(pts) }, [0, 0, 0], 0, 'plastic');
}

/** Small tap for baths and basins, spout toward +Z. Origin at its foot. */
export const smallTap = (word: string): Prefab => shared(`tap${word}`, (b) => {
  lathe(b, 'smalltap', [[0, 0], [0.42, 0], [0.42, 0.1], [0.2, 0.22], [0.2, 0.9], [0.27, 1.0], [0.27, 1.12], [0.14, 1.2], [0.14, 1.45], [0, 1.45]], BRASS, { segs: 16 });
  b.tube([[0, 0.72, 0], [0, 0.95, 0.5], [0, 0.95, 1.0], [0, 0.6, 1.3]], 0.13, 'brass', { tint: P.brass, segs: 10, solid: false });
  for (const a of [0, 90]) b.at([0, 1.55, 0], a + 20, () => { b.rod([-0.5, 0, 0], [0.5, 0, 0], 0.07, 'brass', { tint: P.brass, solid: false, segs: 8 }); for (const s of [-1, 1]) b.ball([s * 0.52, 0, 0], 0.12, 'porcelain', { tint: P.cream, solid: false, segs: 10 }); });
  b.disc([0, 1.68, 0], 0.17, 0.12, 'porcelain', { tint: P.cream, segs: 14, solid: false });
  b.at([0, 1.69, 0], [-90, 0, 0], () => text(b, word, [0, 0, 0], 0.13, P.dark));
  b.collider({ t: 'cyl', r: 0.3, hh: 0.8 }, [0, 0.8, 0], 0, 'metal');
});

/** Loose bits floating beside the route: nuts, washers, short offcuts. No colliders on the smallest ones. */
export function bits(b: Builder, seed: string, c: V3, spread: number, n: number): void {
  const pf = prefab(`bits${seed}`, (g) => {
    for (let i = 0; i < n; i++) {
      const p: V3 = [g.range(-1, 1) * spread, g.range(-0.6, 0.6) * spread, g.range(-1, 1) * spread], rot: V3 = [g.range(0, 180), g.range(0, 360), 0], k = g.rand(), s = g.range(0.7, 1.4);
      g.at(p, rot, () => {
        if (k < 0.35) g.rod([0, -0.06 * s, 0], [0, 0.06 * s, 0], 0.16 * s, 'brass', { tint: P.brass, segs: 6, solid: false });
        else if (k < 0.65) g.mesh(torus(0.2, 0.05, 12, 5), 'paint', new Matrix4().makeScale(s, s, s), { tint: i % 2 ? P.yellow : P.deep });
        else { g.rod([0, -0.35 * s, 0], [0, 0.35 * s, 0], 0.09 * s, 'rust', { tint: P.verdigris, segs: 8, solid: false }); g.rod([0, 0.3 * s, 0], [0, 0.4 * s, 0], 0.13 * s, 'brass', { tint: P.brass, segs: 8, solid: false }); }
      });
    }
  });
  put(b, pf, c, 0);
}
