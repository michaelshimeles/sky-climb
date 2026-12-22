// The things Marble Garden is made of. Every part is built around its own origin in the builder's current frame.
import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder, PieceOpts, Rot } from '../../builder.ts';
import { modelCollision } from '../../models/index.ts';
import {
  bareTree, Batch, capsule, coast, egg, extrude, finish, fluted, foliage, islandRock, islandTurf, join, lathe, leaves, noise, once, refine, rough, sculpt, tufts, turned, type Field,
} from './forms.ts';

export const Y0 = 605;
export const IVORY = 0xf6eddc, SHADE = 0xd9ccb6, GOLD = 0xf0aa32, MOSS = 0xa7b46a, LEAF = 0xa9c765, DARKLEAF = 0xc4dc8c, SANDY = 0xffe9c9, CLAY = 0xe0a077;
const I = new Matrix4();
const D = Math.PI / 180;

/** Place on the garden's spiral: angle in degrees, distance from the axis, height above the section floor. */
export const P = (deg: number, r: number, y: number): V3 => [Math.cos(deg * D) * r, Y0 + y, Math.sin(deg * D) * r];
/** Frame at a spiral place: +z runs along the climb, +x points away from the axis. `turn` twists it left. */
export const at = (b: Builder, deg: number, r: number, y: number, fn: () => void, turn = 0): void => b.at(P(deg, r, y), -deg + turn, fn);

type Look = { tint?: number; detail?: boolean };
/** Carved marble: any geometry, no collision. */
export const carve = (b: Builder, g: BufferGeometry, p: V3 = [0, 0, 0], rot: Rot = 0, o: Look = {}): void => b.shape(g, p, 'velvet', { rot, tint: o.tint ?? IVORY, detail: o.detail, collide: 'none', keepUv: true });
/** Gold leaf. Plain paint rather than bare metal, so that it still reads as gold in the shade. */
export const GILT = 'paint' as const;
export const gild = (b: Builder, g: BufferGeometry, p: V3 = [0, 0, 0], rot: Rot = 0, o: Look = {}): void => b.shape(g, p, GILT, { rot, tint: o.tint ?? GOLD, detail: o.detail, collide: 'none', keepUv: true });
const STONE = { surface: 'stone', tint: IVORY } as const;

// ---- ground ----

/** Floating islet with turf on rock. Origin at the middle of the grass. */
export function islet(b: Builder, rx: number, rz: number, depth: number, seed: number, o: { grass?: number; keepClear?: (x: number, z: number) => boolean; tint?: number } = {}): void {
  b.mesh(islandTurf(rx, rz, seed), 'grass', I, { keepUv: true, tint: 0xf4ffc4 });
  b.mesh(islandRock(rx * 0.97, rz * 0.97, depth, seed), 'moon', new Matrix4().makeTranslation(0, -0.3, 0), { keepUv: true, tint: o.tint ?? 0xffe6c4 });
  const n = 20, top = new Float32Array(n * 6), low = new Float32Array((n + 1) * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = coast(seed, a), x = Math.cos(a) * rx * c, z = Math.sin(a) * rz * c;
    top.set([x, 0, z, x * 0.97, -0.6, z * 0.97], i * 6); low.set([x * 0.82, -depth * 0.3, z * 0.82], i * 3);
  }
  low.set([0, -depth * 0.95, 0], n * 3);
  b.collider({ t: 'hull', pts: top }, [0, 0, 0], 0, 'grass');
  b.collider({ t: 'hull', pts: low }, [0, 0, 0], 0, 'stone', { noGrab: true });
  const count = o.grass ?? Math.round(rx * rz);
  if (count) b.mesh(tufts(count, b.rand, () => {
    // Denser toward the rim, where feet do not go.
    const a = b.rand() * Math.PI * 2, k = Math.sqrt(0.25 + 0.72 * b.rand()), c = coast(seed, a) * k * 0.99, x = Math.cos(a) * rx * c, z = Math.sin(a) * rz * c;
    return o.keepClear?.(x, z) ? null : [x, 0, z];
  }), 'paper', I, { tint: 0xa8b258, detail: true });
}

/** Loose blocks of masonry drifting under or beside a ruin. Scenery. */
export function debris(b: Builder, n: number, box: V3, size = 0.6): void {
  for (let i = 0; i < n; i++) {
    const s = size * b.range(0.4, 1.4);
    b.box([b.range(-1, 1) * box[0], b.range(-1, 1) * box[1], b.range(-1, 1) * box[2]], [s * b.range(0.8, 1.6), s * b.range(0.5, 1), s], b.chance(0.6) ? 'sandstone' : 'marble', { rot: [b.range(-60, 60), b.range(0, 180), b.range(-60, 60)], solid: false, tint: b.pick([0xffffff, 0xf2e2c8, 0xdccfb4]), chamfer: 0.06 });
  }
}

/** Ivy running from `a` to `b2` in a slack line, with leaves. Scenery. */
export function ivy(b: Builder, a: V3, b2: V3, sag = 0.4, count = 46, wide = 0.22): void {
  const at2 = (f: number): V3 => [a[0] + (b2[0] - a[0]) * f, a[1] + (b2[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (b2[2] - a[2]) * f];
  b.mesh(leaves(count, b.rand, 0.2, () => { const p = at2(b.rand()); return { p: [p[0] + (b.rand() - 0.5) * wide, p[1] + (b.rand() - 0.5) * wide, p[2] + (b.rand() - 0.5) * wide], n: [b.rand() - 0.5, 0.6, b.rand() - 0.5] }; }), 'paper', I, { tint: b.pick([0x7f9a45, 0x6b8a3e, 0x93a552]), detail: true });
}

// ---- plants ----

const leafy = (b: Builder, count: number, size: number, tint: number, spot: () => { p: V3; n: V3 }) => b.mesh(leaves(count, b.rand, size, spot), 'paper', I, { tint, detail: true });

/** Box hedge standing on its origin. */
export function hedge(b: Builder, w: number, h: number, d: number): void {
  b.mesh(foliage('box', w, h, d, Math.floor(b.rand() * 90)), 'grass', I, { keepUv: true, tint: DARKLEAF });
  b.collider({ t: 'box', h: [w / 2, h / 2, d / 2] }, [0, h / 2, 0], 0, 'grass');
  leafy(b, Math.round((w * h + d * h + w * d) * 21), 0.13, LEAF, () => {
    const f = b.rand() * (w * h * 2 + d * h * 2 + w * d), u = b.rand() - 0.5, v = b.rand(), s = b.chance(0.5) ? 1 : -1;
    if (f < w * h * 2) return { p: [u * w, v * h, s * d / 2], n: [0, 0.3, s] };
    if (f < w * h * 2 + d * h * 2) return { p: [s * w / 2, v * h, u * d], n: [s, 0.3, 0] };
    return { p: [u * w, h, (v - 0.5) * d], n: [0, 1, 0] };
  });
}

/** Pencil cypress. */
export function cypress(b: Builder, p: V3, h: number): void {
  b.at(p, b.range(0, 360), () => {
    const w = h * 0.2;
    b.rod([0, -0.1, 0], [0, h * 0.14, 0], h * 0.022, 'beam', { solid: false });
    b.mesh(foliage('cone', w, h * 0.93, w, Math.floor(b.rand() * 90), 0.16), 'grass', new Matrix4().makeTranslation(0, h * 0.07, 0), { keepUv: true, tint: 0xa3c078 });
    b.collider({ t: 'cyl', r: w * 0.34, hh: h * 0.32 }, [0, h * 0.36, 0], 0, 'grass', { noGrab: true });
    leafy(b, Math.round(h * 18), 0.22, 0x86a65a, () => { const t = b.rand(), a = b.rand() * 6.283, r = w * 0.5 * Math.pow(1 - t, 0.62) * Math.min(1, t * 6 + 0.3); return { p: [Math.cos(a) * r, h * (0.08 + t * 0.92), Math.sin(a) * r], n: [Math.cos(a), 1.2, Math.sin(a)] }; });
  });
}

/** Dead tree with no leaves left. */
export function deadTree(b: Builder, p: V3, h: number): void {
  const t = bareTree(h, b.rand);
  b.at(p, b.range(0, 360), () => {
    b.mesh(t.geom, 'beam', I, { tint: 0xcfc3b2 });
    b.collider({ t: 'cyl', r: h * 0.045, hh: h * 0.2 }, [0, h * 0.2, 0], 0, 'wood', { noGrab: true });
  });
}

const POT: [number, number][] = [[0.3, 0], [0.36, 0.04], [0.36, 0.12], [0.24, 0.2], [0.22, 0.28], [0.42, 0.44], [0.52, 0.68], [0.54, 0.86], [0.64, 0.9], [0.64, 1], [0.54, 1], [0.5, 0.9]];
/** Stone garden urn of height `s`, base on its origin. */
export function urn(b: Builder, p: V3, s = 1, o: { solid?: boolean } = {}): void {
  b.at(p, 0, () => {
    b.mesh(once(`urn${s}`, () => lathe(POT.map(([r, y]) => [r * s, y * s] as [number, number]), 16, 0.8)), 'velvet', I, { keepUv: true, tint: SHADE, detail: s < 1.3 });
    b.disc([0, s * 0.93, 0], s * 0.5, 0.03, 'dirt', { solid: false, detail: true });
    if (o.solid !== false) b.collider({ t: 'cyl', r: s * 0.55, hh: s / 2 }, [0, s / 2, 0], 0, 'stone');
  });
}

/** Clipped tree in an urn. With `bounce` its flat crown throws the player: 11 gives about 4.6 m. Returns the height of the crown. */
export function topiary(b: Builder, p: V3, o: { bounce?: number; r?: number; h?: number; tiers?: boolean } = {}): number {
  const r = o.r ?? 1.25, h = o.h ?? 2.1, crown = r * 0.78;
  b.at(p, 0, () => {
    urn(b, [0, 0, 0], 0.95);
    b.rod([0, 0.8, 0], [0, h - crown + 0.1, 0], 0.09, 'beam', { solid: false });
    if (o.tiers) { b.mesh(foliage('ball', r * 1.15, r * 1.05, r, 5), 'grass', new Matrix4().makeTranslation(0, 0.95, 0), { keepUv: true, tint: DARKLEAF }); }
    b.mesh(foliage('drum', r * 2, crown, r * 2, Math.floor(b.rand() * 90), 0.06), 'grass', new Matrix4().makeTranslation(0, h - crown, 0), { keepUv: true, tint: 0xe6ffa0 });
    b.collider({ t: 'cyl', r: r * 0.98, hh: crown / 2 }, [0, h - crown / 2, 0], 0, 'grass', { bounce: o.bounce });
    leafy(b, Math.round(r * r * 115), 0.13, 0xb4d86c, () => { const a = b.rand() * 6.283; if (b.chance(0.55)) return { p: [Math.cos(a) * r, h - crown * b.rand(), Math.sin(a) * r], n: [Math.cos(a), 0.4, Math.sin(a)] }; const k = Math.sqrt(b.rand()) * r; return { p: [Math.cos(a) * k, h, Math.sin(a) * k], n: [0, 1, 0] }; });
    // Gold ribbon under the crown marks the ones that bounce.
    if (o.bounce) gild(b, once(`ribbon${r}`, () => lathe([[r * 1.0, 0], [r * 1.06, 0.02], [r * 1.06, 0.14], [r * 1.0, 0.16]], 28)), [0, h - crown * 0.62, 0]);
  });
  return p[1] + h;
}

// ---- masonry ----

/** Doric column standing on its origin. Returns the height of its top. */
export function column(b: Builder, p: V3, h: number, r: number, o: { cap?: boolean; base?: boolean; snapped?: number; tilt?: Rot; tint?: number; capW?: number; gold?: boolean } = {}): number {
  const base = o.base ? r * 0.55 : 0, cap = o.cap ? r * 0.75 : 0, sh = h - base - cap, rt = o.cap ? r * 0.84 : r * 0.9;
  b.at(p, o.tilt ?? 0, () => {
    if (o.base) { b.slab([0, r * 0.28, 0], [r * 2.7, r * 0.28, r * 2.7], 'marble', { tint: 0xfff3df }); carve(b, once(`torus${r}`, () => lathe([[r * 1.12, 0], [r * 1.26, r * 0.06], [r * 1.26, r * 0.16], [r * 1.08, r * 0.27]], 26)), [0, r * 0.28, 0], 0, { tint: SHADE, detail: true }); }
    b.mesh(once(`flute${r},${sh.toFixed(2)},${rt},${o.snapped ?? 0}`, () => fluted(r, sh, rt, { snapped: o.snapped })), 'velvet', new Matrix4().makeTranslation(0, base, 0), { keepUv: true, tint: o.tint ?? IVORY });
    b.collider({ t: 'cyl', r: rt, hh: sh / 2 }, [0, base + sh / 2, 0], 0, 'stone');
    if (o.cap) {
      const w = o.capW ?? r * 2.6, k = r * 0.4;
      carve(b, once(`ech${r},${w}`, () => lathe([[rt, 0], [rt * 1.04, 0.04], [rt * 1.02, 0.08], [w * 0.44, k * 0.75], [w * 0.47, k * 0.95], [w * 0.45, k]], 26)), [0, h - cap, 0], 0, { tint: SHADE, detail: true });
      b.slab([0, h, 0], [w, cap - k, w], 'marble', { tint: 0xfff3df, chamfer: 0.05 });
      if (o.gold) b.slab([0, h - cap + k + 0.02, 0], [w * 1.03, 0.07, w * 1.03], GILT, { tint: GOLD, solid: false });
    }
  });
  return p[1] + h;
}

/** One drum out of a column, lying flat. Origin is the middle of its top. */
export function drum(b: Builder, r: number, h: number, o: { tint?: number } = {}): void {
  b.mesh(once(`drum${r},${h}`, () => fluted(r, h, r, { flutes: 18, rows: 1 })), 'velvet', new Matrix4().makeTranslation(0, -h, 0), { keepUv: true, tint: o.tint ?? IVORY });
  b.collider({ t: 'cyl', r: r * 0.985, hh: h / 2 }, [0, -h / 2, 0], 0, 'stone');
  // The hole for the bronze pin that once held the column together.
  b.slab([0, 0.012, 0], [0.24, 0.03, 0.24], 'paint', { tint: 0x4b4238, solid: false, detail: true, rot: 30, chamfer: 0 });
  b.mesh(once(`drumring${r}`, () => lathe([[r * 0.86, 0], [r * 0.86, 0.02], [r * 0.8, 0.02]], 30)), 'velvet', I, { keepUv: true, tint: 0xc9b995, detail: true });
  b.disc([0, -h, 0], 0.16, 0.5, GILT, { tint: GOLD, solid: false, detail: true });
}

const BAL: [number, number][] = [[0.13, 0], [0.13, 0.07], [0.07, 0.11], [0.06, 0.16], [0.135, 0.3], [0.12, 0.42], [0.06, 0.6], [0.055, 0.66], [0.1, 0.72], [0.1, 0.78]];
const baluster = () => once('baluster', () => lathe(BAL, 9));
const railProfile = (w: number, h: number): [number, number][] => [[-w * 0.36, -h], [w * 0.36, -h], [w * 0.42, -h * 0.6], [w * 0.5, -h * 0.42], [w * 0.5, -0.02], [w * 0.46, 0], [-w * 0.46, 0], [-w * 0.5, -0.02], [-w * 0.5, -h * 0.42], [-w * 0.42, -h * 0.6]];
/** Balustrade along +z, `len` long. Origin is the middle of the handrail's top at its start. The rail is the way; the plinth hangs under it. */
export function balustrade(b: Builder, len: number, o: { w?: number; miss?: number[]; plinth?: boolean } = {}): void {
  const w = o.w ?? 0.44, h = 1.08, n = Math.floor((len - 0.3) / 0.46), g = new Batch();
  b.at([0, 0, len / 2], 0, () => {
    b.mesh(once(`rail${w},${len}`, () => extrude(railProfile(w, 0.18), len, 0.8, 0.02)), 'velvet', I, { keepUv: true, tint: IVORY });
    b.collider({ t: 'box', h: [w / 2, 0.09, len / 2] }, [0, -0.09, 0], 0, 'stone');
    if (o.plinth !== false) {
      b.mesh(once(`plinth${w},${len}`, () => extrude(railProfile(w * 1.15, 0.2), len, 0.8, 0.02)), 'velvet', new Matrix4().makeTranslation(0, -h + 0.12, 0), { keepUv: true, tint: SHADE });
      b.collider({ t: 'box', h: [w * 0.57, 0.1, len / 2] }, [0, -h + 0.02, 0], 0, 'stone');
    }
    for (let i = 0; i < n; i++) if (!o.miss?.includes(i)) g.add(baluster(), [0, -h + 0.12, -len / 2 + 0.38 + i * ((len - 0.76) / Math.max(1, n - 1))]);
    b.mesh(g.build(), 'velvet', I, { keepUv: true, tint: 0xfff6e6, detail: true });
  });
}
/** Square pier at the end of a balustrade. Origin is the middle of its flat cap. */
export function pier(b: Builder, o: { w?: number; h?: number; ball?: boolean } = {}): void {
  const w = o.w ?? 0.86, h = o.h ?? 1.2;
  b.slab([0, 0, 0], [w, 0.14, w], 'marble', { tint: 0xfff3df });
  b.slab([0, -0.14, 0], [w * 0.8, h - 0.34, w * 0.8], 'marble', { tint: 0xf4e6cd });
  b.slab([0, -h + 0.2, 0], [w, 0.2, w], 'marble', { tint: 0xfff3df });
  b.slab([0, -0.2, w * 0.405], [w * 0.42, h * 0.45, 0.02], GILT, { tint: GOLD, detail: true });
  if (o.ball) { b.ball([0, 0.36, 0], 0.3, 'velvet', { ...STONE }); b.disc([0, 0.08, 0], 0.16, 0.08, 'velvet', { ...STONE, solid: false }); }
}

/** Flight of steps along +z from its foot at the origin, `n` steps up. Returns [run, rise]. */
export function steps(b: Builder, n: number, width: number, o: { rise?: number; tread?: number; tint?: number } = {}): [number, number] {
  const rise = o.rise ?? 0.24, tread = o.tread ?? 0.36, L = n * tread, H = n * rise;
  const geom = once(`steps${n},${width},${rise},${tread}`, () => {
    const pts: [number, number][] = [[0.1, -0.45], [L * 0.3, H * 0.3 - 0.75], [L * 0.62, H * 0.62 - 0.6], [L - 0.05, H - 0.8], [L, H - 0.3], [L, H]];
    for (let i = n - 1; i >= 0; i--) { pts.push([i * tread, (i + 1) * rise]); if (i > 0) pts.push([i * tread, i * rise]); }
    return extrude(pts, width, 0.8, 0.025);
  });
  b.mesh(geom, 'velvet', new Matrix4().makeRotationY(-Math.PI / 2), { keepUv: true, tint: o.tint ?? IVORY });
  // One box per step: the feet step up them, which is steadier than a steep ramp.
  for (let i = 0; i < n; i++) b.collider({ t: 'box', h: [width / 2, 0.3, tread / 2 + 0.02] }, [0, (i + 1) * rise - 0.3, (i + 0.5) * tread], 0, 'stone');
  // Side strings with a gold line.
  for (const s of [-1, 1]) b.rod([s * (width / 2 + 0.01), 0.02, 0.2], [s * (width / 2 + 0.01), H - 0.25, L - 0.1], 0.025, GILT, { tint: GOLD, detail: true });
  return [L, H];
}

/** One bay of the aqueduct along +z. Origin is the middle of its deck; `len` long with an arch of `span`. `legs` are how far each pier still reaches down. */
export function bay(b: Builder, len: number, span: number, legs: [number, number], width = 1.9, seed = 1): void {
  const R = span / 2, spring = -(0.85 + R), pts: [number, number][] = [], cut = (x: number, y: number) => y + noise(x * 2.3, seed * 3.1, 0) * 0.55;
  const L = len / 2;
  pts.push([-L, cut(-L, -legs[0])], [-L + (L - R) * 0.45, cut(-L + 0.5, -legs[0] - 0.4)], [-R, cut(-R, -legs[0] + 0.3)], [-R, spring]);
  for (let i = 1; i < 11; i++) { const a = Math.PI - (i / 11) * Math.PI; pts.push([Math.cos(a) * R, spring + Math.sin(a) * R]); }
  pts.push([R, spring], [R, cut(R, -legs[1] + 0.3)], [L - (L - R) * 0.5, cut(L - 0.5, -legs[1] - 0.5)], [L, cut(L, -legs[1])], [L, -0.3], [-L, -0.3]);
  const side = new Matrix4().makeRotationY(-Math.PI / 2);
  b.mesh(extrude(pts, width * 0.86, 2.2, 0.05), 'sandstone', side, { keepUv: true, tint: 0xffecd0 });
  // Arch stones, a little proud of the wall.
  const ring = new Batch(), n = 13;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI, w = (Math.PI * (R + 0.3)) / n * 0.93, k = i === (n - 1) / 2 ? 1.3 : 1;
    ring.add(once(`vous${w.toFixed(3)},${width},${k}`, () => extrude([[-w / 2, 0], [w / 2, 0], [w * 0.62, 0.62 * k], [-w * 0.62, 0.62 * k]], width * 0.93, 0.8, 0.03)), [Math.cos(a) * R, spring + Math.sin(a) * R, 0], [0, 0, a / D - 90]);
  }
  b.mesh(ring.build(), 'velvet', side, { keepUv: true, tint: SHADE, detail: true });
  b.slab([0, 0, 0], [width, 0.32, len], 'marble', { tint: 0xfff3df, chamfer: 0.05 });
  b.slab([0, 0.012, 0], [0.5, 0.03, len - 0.1], 'dirt', { solid: false, detail: true, tint: 0xb9b089, chamfer: 0 });
  for (const s of [-1, 1]) {
    const leg = legs[s < 0 ? 0 : 1], pw = L - R;
    if (leg > 1.4) b.collider({ t: 'box', h: [width * 0.43, (leg - 0.3) / 2, pw / 2] }, [0, -0.3 - (leg - 0.3) / 2, s * (R + pw / 2)], 0, 'stone');
    b.slab([0, spring + 0.12, s * (R + pw / 2)], [width * 0.98, 0.18, pw + 0.12], 'marble', { solid: false, tint: 0xeadcc0 });
  }
}

/** Gold staple hammered into stone. Origin is the middle of the bar's top; it sticks out along +z and its legs go into the wall behind. */
export function staple(b: Builder, w = 2, out = 0.5): void {
  b.slab([0, 0, 0], [w, 0.2, out], GILT, { tint: GOLD, chamfer: 0.05, surface: 'metal' });
  for (const s of [-1, 1]) {
    b.box([s * (w / 2 - 0.12), -0.1, -0.5], [0.22, 0.18, 1.1], GILT, { tint: 0xd8912a, solid: false });
    b.disc([s * (w / 2 - 0.12), 0.02, 0.05], 0.07, 0.05, GILT, { tint: 0xffd875, detail: true });
  }
}

/** Bronze bowl of fire on three legs. Lights the stone around it. */
export function brazier(b: Builder, p: V3, s = 1, power = 1): void {
  b.at(p, b.range(0, 120), () => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; b.rod([Math.cos(a) * 0.5 * s, 0, Math.sin(a) * 0.5 * s], [Math.cos(a) * 0.24 * s, 0.95 * s, Math.sin(a) * 0.24 * s], 0.04 * s, GILT, { tint: 0xc98a2c, solid: false }); }
    gild(b, once(`fire${s}`, () => lathe(turned([[0.06 * s, 0], [0.34 * s, 0.08 * s], [0.52 * s, 0.32 * s], [0.56 * s, 0.36 * s], [0.44 * s, 0.34 * s], [0.02, 0.2 * s]]), 20)), [0, 0.86 * s, 0]);
    b.collider({ t: 'cyl', r: 0.48 * s, hh: 0.6 * s }, [0, 0.6 * s, 0], 0, 'metal');
    b.mesh(once(`flame${s}`, () => { const g = new Batch(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.2 * s * (i / 7); g.add(lathe([[0.01, 0], [0.1, 0.1], [0.12, 0.22], [0.07, 0.42], [0.01, 0.72]], 7), [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.sin(a) * 14, 0, Math.cos(a) * 14], s * (1.05 - i * 0.09)); } return g.build(); }), 'glow', new Matrix4().makeTranslation(0, 1.05 * s, 0), { tint: 0xff7a22 });
    b.light([0, 1.5 * s, 0], 0xffa24a, 1.5 * s, power);
  });
}

/** Little brass sign on a stake. Always blank: nobody in this garden explains anything. */
export function plaque(b: Builder, p: V3, rot: Rot = 0): void {
  b.at(p, rot, () => {
    b.rod([0, 0, 0], [0, 0.6, 0], 0.025, 'steel', { tint: 0x7c6a48, solid: false, detail: true });
    b.box([0, 0.7, 0.02], [0.5, 0.3, 0.03], 'brass', { rot: [-24, 0, 0], tint: GOLD, solid: false });
    for (let i = 0; i < 3; i++) b.box([0, 0.76 - i * 0.06, 0.055 - i * 0.026], [0.36 - (i % 2) * 0.1, 0.015, 0.01], 'paint', { rot: [-24, 0, 0], tint: 0x5b431c, detail: true });
  });
}

// ---- the hand ----

/** A scanned figure cut again in this garden's marble: same shape and same footing as the scan, without its paint. */
export function recarve(b: Builder, name: string, scale: number, rot: Rot, tint = IVORY): void {
  const c = modelCollision(name), pos = c.pos.map((v) => v * scale);
  const geom = once(`recarve${name}${scale}`, () => { const a = refine(pos, c.idx); return finish(a.pos, a.idx, 0.8); });
  carve(b, geom, [0, 0, 0], rot, { tint });
  b.collider({ t: 'mesh', pos: new Float32Array(pos), idx: Uint32Array.from(c.idx) }, [0, 0, 0], rot, 'stone');
}

/** Raised right hand, about 12.4 m tall, broken off at the wrist. Fingers point up, palm faces +z. */
const FINGERS: { root: V3; mid: V3; top: V3; tip: V3; r: number }[] = [
  { root: [1.75, 5.6, 0.1], mid: [2.35, 7.7, 0.0], top: [2.65, 9.3, 0.28], tip: [2.8, 10.35, 0.7], r: 0.72 }, // index
  { root: [0.55, 6.0, 0.05], mid: [0.7, 8.5, -0.1], top: [0.75, 10.3, 0.15], tip: [0.78, 11.6, 0.55], r: 0.76 }, // middle
  { root: [-0.65, 5.8, 0.1], mid: [-0.95, 8.0, 0.15], top: [-1.1, 9.5, 0.65], tip: [-1.15, 10.4, 1.35], r: 0.71 }, // ring
  { root: [-1.75, 5.1, 0.15], mid: [-2.45, 6.7, 0.35], top: [-2.8, 7.7, 0.95], tip: [-2.9, 8.2, 1.7], r: 0.6 }, // little
];
const THUMB: V3[] = [[1.3, 2.3, 0.5], [2.9, 3.7, 1.0], [4.0, 5.1, 1.2], [4.45, 6.25, 1.25]];
export const HAND = { thumb: [4.47, 6.95, 1.25] as V3, index: [2.82, 10.98, 0.74] as V3, middle: [0.78, 12.42, 0.57] as V3, ring: [2.4, 8.5, 0.05] as V3 };
export function hand(b: Builder): void {
  const f: Field[] = [];
  f.push(egg([0, 4.0, 0.05], [2.35, 2.6, 0.92]), egg([1.5, 2.9, 0.55], [1.2, 1.7, 0.85]), egg([-1.45, 3.1, 0.45], [0.95, 1.9, 0.75]));
  f.push(capsule([0, -0.6, -0.1], [0, 2.2, 0], 1.32, 1.5));
  const palm = join(0.7, ...f);
  const dent = egg([0.1, 4.2, 1.25], [1.3, 1.5, 0.62]);
  const parts: Field[] = FINGERS.map((g) => join(0.22, capsule(g.root, g.mid, g.r * 1.02, g.r * 0.96), capsule(g.mid, g.top, g.r * 0.9, g.r * 0.86), capsule(g.top, g.tip, g.r * 0.84, g.r * 0.76), egg(g.mid, [g.r * 1.0, g.r * 0.9, g.r * 1.04]), egg(g.top, [g.r * 0.9, g.r * 0.8, g.r * 0.94])));
  parts.push(join(0.3, capsule(THUMB[0]!, THUMB[1]!, 1.0, 0.82), capsule(THUMB[1]!, THUMB[2]!, 0.8, 0.74), capsule(THUMB[2]!, THUMB[3]!, 0.76, 0.68)));
  const body: Field = (x, y, z) => {
    let d = palm(x, y, z); d = -blendIn(-d, dent(x, y, z), 0.5);
    let e = 1e9; for (const g of parts) e = Math.min(e, g(x, y, z));
    d = softMin(d, e, 0.45);
    // Broken off below the wrist.
    return Math.max(d, -(y + 0.35 + 0.35 * noise(x * 1.3, 0, z * 1.3))) + rough(x * 0.8, y * 0.8, z * 0.8) * 0.02;
  };
  const min: V3 = [-3.9, -1.1, -2.3], max: V3 = [5.6, 12.9, 2.9];
  b.mesh(sculpt(body, min, max, 0.33, 0.8), 'velvet', I, { keepUv: true, tint: IVORY });
  const low = sculpt(body, min, max, 0.4, 1).getAttribute('position');
  b.collider({ t: 'mesh', pos: new Float32Array(low.array), idx: Uint32Array.from({ length: low.count }, (_, i) => i) }, [0, 0, 0], 0, 'stone');
  // Nails, on the back of the hand.
  for (const g of FINGERS) { const d = new Vector3(g.tip[0] - g.top[0], g.tip[1] - g.top[1], g.tip[2] - g.top[2]).normalize(); b.shape(once('nail', () => sculpt(egg([0, 0, 0], [0.42, 0.55, 0.12]), [-0.6, -0.8, -0.3], [0.6, 0.8, 0.3], 0.12)), [g.tip[0], g.tip[1] - 0.05, g.tip[2] - g.r * 0.74], 'velvet', { tint: 0xfffaf0, collide: 'none', keepUv: true, rot: [Math.atan2(d.z, d.y) / D, 0, -Math.atan2(d.x, d.y) / D] }); }
  // A crack that somebody filled with gold.
  const crack: V3[] = [[-1.6, 1.2, 0.9], [-1.0, 1.9, 1.36], [-0.7, 2.5, 1.12], [0.1, 2.9, 0.98], [0.4, 3.6, 0.74], [1.1, 4.2, 0.78], [1.5, 5.0, 0.86]];
  b.tube(crack, 0.06, GILT, { tint: GOLD, solid: false });
}
const softMin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const blendIn = softMin;

/** Ring of gold with a flat top, worn around something round. Origin at its middle. */
export function goldRing(b: Builder, inner: number, outer: number, h: number, o: PieceOpts & { solid?: boolean } = {}): void {
  gild(b, once(`gring${inner},${outer},${h}`, () => lathe([[inner, -h], [outer * 0.94, -h], [outer, -h * 0.8], [outer, -h * 0.12], [outer * 0.97, 0], [inner, 0]], 26)));
  if (o.solid === false) return;
  const n = 10;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, m = (inner + outer) / 2; b.collider({ t: 'box', h: [(outer - inner) / 2, h / 2, Math.tan(Math.PI / n) * outer] }, [Math.cos(a) * m, -h / 2, Math.sin(a) * m], -(i / n) * 360, 'metal'); }
}

/** Turn that makes local +z look along a direction. */
export const facing = (x: number, z: number): Rot => Math.atan2(x, z) / D;
export const upright = (axis: V3): Quaternion => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...axis).normalize());
