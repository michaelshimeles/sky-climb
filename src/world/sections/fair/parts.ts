// The things Night Fair is made of. Every part is built around its own origin in the builder's current frame.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder, Rot } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { chamferBox } from '../../builder.ts';
import { Batch, capsule, egg, extrude, finish, join, lathe, once, rough, sculpt, turned } from '../marble/forms.ts';

export const Y0 = 705;
export const CREAM = 0xf7e8c6, TEAL = 0x2f9490, PLUM = 0x74426f, AMBER = 0xffa53a, GOLD = 0xe9a63a, DARK = 0x3b2a33, PINK = 0xf2a3bd, WOOD = 0xffe6cc;
const I = new Matrix4(), D = Math.PI / 180, TAU = Math.PI * 2;

export const P = (deg: number, r: number, y: number): V3 => [Math.cos(deg * D) * r, Y0 + y, Math.sin(deg * D) * r];
/** Frame at a spiral place: +z runs along the climb, +x points away from the axis. */
export const at = (b: Builder, deg: number, r: number, y: number, fn: () => void, turn = 0): void => b.at(P(deg, r, y), -deg + turn, fn);
const put = (b: Builder, g: BufferGeometry, mat: MatName, tint: number, p: V3 = [0, 0, 0], rot: Rot = 0, detail = false) => b.shape(g, p, mat, { rot, tint, detail, collide: 'none', keepUv: true });

type RodOpts = Parameters<Builder['rod']>[4];
/** Round bar with only as many sides as anyone will notice. */
export const rod = (b: Builder, a: V3, c: V3, r: number, mat: MatName, o: RodOpts = {}): void => b.rod(a, c, r, mat, { segs: r < 0.05 ? 5 : r < 0.12 ? 7 : 10, ...o });
/** Glass globe with a light in it. */
export const globe = (b: Builder, p: V3, r: number, tint = 0xffc070): void => b.ball(p, r, 'glow', { tint, solid: false, segs: r > 0.18 ? 9 : 6 });

// ---- light ----

const bulb = (n: number) => once(`bulb${n}`, () => lathe([[0.0005, -1], [0.95, 0], [0.0005, 1]], n));
/** A set of bulbs at given points, drawn as one piece. */
export function bulbs(b: Builder, pts: V3[], r = 0.06, tint = AMBER): void {
  if (!pts.length) return;
  const g = new Batch(); for (const p of pts) g.add(bulb(r < 0.065 ? 4 : 5), p, [0, 0, 0], r);
  // Bulbs count as trim; the far view keeps everything that glows.
  b.mesh(g.build(), 'glow', I, { tint, detail: true });
}
export const ring = (n: number, r: number, y: number, off = 0): V3[] => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
export const line = (a: V3, c: V3, n: number, sag = 0): V3[] => Array.from({ length: n }, (_, i) => { const f = n === 1 ? 0.5 : i / (n - 1); return [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (c[2] - a[2]) * f]; });
/** Hanging wire with bulbs. */
export function lampString(b: Builder, a: V3, c: V3, sag = 1, gap = 0.9, tint = AMBER, r = 0.075): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = Math.max(3, Math.round(len / gap));
  b.cable(a, c, sag, 0.014, 0x241a22);
  bulbs(b, line(a, c, n, sag).slice(1, -1).map((p) => [p[0], p[1] - 0.09, p[2]] as V3), r, tint);
}
/** Hanging line of pennants in the fair's colours. */
export function bunting(b: Builder, a: V3, c: V3, sag = 0.8, size = 0.42): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = Math.max(3, Math.round(len / (size * 1.25))), pts = line(a, c, n + 1, sag), set = [new Batch(), new Batch(), new Batch()];
  for (let i = 0; i < n; i++) {
    const p = pts[i]!, q = pts[i + 1]!, m: V3 = [(p[0] + q[0]) / 2 + (b.rand() - 0.5) * 0.12, (p[1] + q[1]) / 2 - size, (p[2] + q[2]) / 2 + (b.rand() - 0.5) * 0.12], k = 0.1;
    const A: V3 = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k], B: V3 = [q[0] - (q[0] - p[0]) * k, q[1] - (q[1] - p[1]) * k, q[2] - (q[2] - p[2]) * k];
    set[i % 3]!.tri(A, m, B).tri(B, m, A);
  }
  b.cable(a, c, sag, 0.012, 0x241a22);
  set.forEach((g, i) => { if (!g.empty) b.mesh(g.build(), 'cloth', I, { tint: [CREAM, TEAL, PLUM][i]!, detail: true }); });
}

const FONT: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000', G: '01111100001000010011100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  K: '10001100101010011000101001001010001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', ' ': '0'.repeat(35),
};
/** Words in light bulbs, centred on the origin, facing +z. `h` is the letter height. */
export function sign(b: Builder, text: string, h: number, tint = AMBER): number {
  const s = h / 6, w = (text.length * 6 - 1) * s, pts: V3[] = [];
  [...text].forEach((c, k) => { const f = FONT[c]; if (!f) throw new Error(`no letter ${c}`); for (let i = 0; i < 35; i++) if (f[i] === '1') pts.push([k * 6 * s + (i % 5) * s - w / 2 + s / 2, h / 2 - Math.floor(i / 5) * s, 0]); });
  bulbs(b, pts, s * 0.46, tint);
  return w;
}

// ---- cloth ----

/** Striped roof: alternating panels along a profile of [radius, height] points from the rim up. Returns the two colours. */
export function gores(profile: [number, number][], n: number, o: { valance?: number; double?: boolean } = {}): [BufferGeometry, BufferGeometry] {
  const make = (odd: number) => {
    const pos: number[] = [], idx: number[] = [], sub = 2;
    const both = (a: number, c: number, e: number) => { idx.push(a, c, e); if (o.double) idx.push(a, e, c); };
    for (let i = 0; i < n; i++) {
      const roof = i % 2 === odd, a0 = (i / n) * TAU, da = TAU / n, base = pos.length / 3;
      if (roof) {
        profile.forEach(([r, y]) => { for (let k = 0; k <= sub; k++) { const a = a0 + (da * k) / sub; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); } });
        for (let j = 0; j < profile.length - 1; j++) for (let k = 0; k < sub; k++) { const a = base + j * (sub + 1) + k, c = a + 1, e = a + sub + 1, f = e + 1; both(a, e, c); both(c, e, f); }
      } else if (o.valance) {
        // The hanging edge takes the other colour.
        const [r, y] = profile[0]!, m = 6, s = pos.length / 3;
        for (let k = 0; k <= m; k++) { const f = k / m, a = a0 + da * f, dy = o.valance * (0.45 + 0.55 * Math.sin(f * Math.PI)); pos.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r * 1.015, y - dy, Math.sin(a) * r * 1.015); }
        for (let k = 0; k < m; k++) { const a = s + k * 2; idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1, a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      }
    }
    return finish(pos, idx, 0.8);
  };
  return [make(0), make(1)];
}
/** Roof line that hangs a little, like canvas on a pole. */
export const slack = (R: number, h: number, top = 0.1, k = 1.25): [number, number][] => Array.from({ length: R < 2 ? 3 : 5 }, (_, i) => { const t = i / (R < 2 ? 2 : 4); return [R + (top - R) * t, h * Math.pow(t, k)]; });
export function canopy(b: Builder, R: number, h: number, n: number, o: { colors?: [number, number]; valance?: number; y?: number; bounce?: number; solid?: boolean; k?: number; open?: boolean } = {}): void {
  const [a, c] = once(`gores${R},${h},${n},${o.valance ?? 0},${o.k ?? 1.25},${o.open}`, () => gores(slack(R, h, 0.1, o.k), n, { valance: o.valance, double: o.open !== false })), [t0, t1] = o.colors ?? [CREAM, TEAL], p: V3 = [0, o.y ?? 0, 0];
  put(b, a, 'cloth', t0, p); put(b, c, 'cloth', t1, p);
  if (o.solid === false) return;
  const g = once(`gorecol${R},${h},${o.k ?? 1.25}`, () => lathe([...slack(R, h, 0.02, o.k), [0.01, h - 0.02], [R * 0.98, -0.08], [R, 0]], 18)).getAttribute('position');
  b.collider({ t: 'mesh', pos: new Float32Array(g.array), idx: Uint32Array.from({ length: g.count }, (_, i) => i) }, p, 0, 'cloth', { bounce: o.bounce });
}

/** Round tent. Its floor is at the origin and the roof starts at `wall`. The roof throws people who land on it. */
export function tent(b: Builder, R: number, wall: number, h: number, o: { bounce?: number; colors?: [number, number]; n?: number; far?: boolean } = {}): void {
  const n = o.n ?? 16, cols = o.colors ?? [CREAM, TEAL];
  b.disc([0, 0, 0], R * 1.12, 0.3, 'planks', { tint: 0xd9b9a0, segs: 28 }); b.disc([0, -0.3, 0], R * 0.9, 0.4, 'darkwood', { segs: 24, rBottom: R * 0.6 });
  // Walls, open at the front where a warm light shows.
  const [a, c] = once(`wall${R},${wall},${n}`, () => gores([[R * 0.96, 0], [R * 0.96, wall]], n));
  put(b, a, 'glow', 0x9c5f2a); put(b, c, 'cloth', cols[1]);
  b.collider({ t: 'cyl', r: R * 0.95, hh: wall / 2 }, [0, wall / 2, 0], 0, 'cloth', { noGrab: true });
  b.box([0, wall * 0.42, -R * 0.965], [1.1, wall * 0.84, 0.05], 'glow', { tint: 0x9a4a18, solid: false });
  // Fills the space under the canvas, so that nobody can end up between roof and room.
  b.collider({ t: 'hull', pts: new Float32Array([...ring(10, R * 0.9, wall - 0.05), [0, wall + h * 0.8, 0]].flat()) }, [0, 0, 0], 0, 'cloth', { noGrab: true });
  canopy(b, R * 1.08, h, n, { colors: cols, valance: 0.5, y: wall, bounce: o.bounce, open: false });
  rod(b, [0, wall + h - 0.1, 0], [0, wall + h + 1.3, 0], 0.045, 'paint', { tint: GOLD, solid: false }); globe(b, [0, wall + h + 1.32, 0], 0.1, AMBER);
  b.at([0, wall + h + 1.05, 0], 0, () => { const g = new Batch(); g.tri([0, 0.2, 0], [0, -0.2, 0], [0.85, 0.05, 0.12]).tri([0, 0.2, 0], [0.85, 0.05, 0.12], [0, -0.2, 0]); b.mesh(g.build(), 'cloth', I, { tint: PLUM, detail: true }); });
  bulbs(b, ring(o.far ? n : n * 2, R * 1.1, wall + 0.03), o.far ? 0.1 : 0.07);
  // Guy ropes that no longer reach any ground.
  if (!o.far) for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU + 0.3, x = Math.cos(q), z = Math.sin(q); b.cable([x * R * 1.06, wall, z * R * 1.06], [x * R * 1.5, -1.7 - (i % 3) * 0.4, z * R * 1.5], 0.1, 0.02, 0xc9b48c); rod(b, [x * R * 1.5, -1.6 - (i % 3) * 0.4, z * R * 1.5], [x * R * 1.53, -2.2 - (i % 3) * 0.4, z * R * 1.53], 0.05, 'beam', { solid: false, detail: true }); }
}

// ---- wood and decks ----

/** Boardwalk platform with painted edge blocks and bulbs. Origin is the middle of the boards. */
export function deck(b: Builder, w: number, d: number, o: { lit?: boolean; trim?: [number, number] } = {}): void {
  b.slab([0, 0, 0], [w, 0.16, d], 'planks', { tint: 0xe9cdb4 });
  b.slab([0, -0.16, 0], [w - 0.12, 0.24, d - 0.12], 'paint', { tint: DARK });
  for (const s of [-1, 1]) b.slab([s * w * 0.3, -0.4, 0], [0.22, 0.3, d * 0.96], 'beam', { solid: false });
  for (const z of [-0.36, 0, 0.36]) b.slab([0, -0.62, z * d], [w * 0.9, 0.2, 0.2], 'beam', { solid: false, detail: true });
  const [t0, t1] = o.trim ?? [CREAM, TEAL], g = [new Batch(), new Batch()], cell = 0.5, box = chamferBox(0.47, 0.24, 0.06, 0);
  const run = (len: number, place: (u: number) => V3, yaw: number) => { const n = Math.round(len / cell); for (let i = 0; i < n; i++) g[i % 2]!.add(box, place((i + 0.5) / n - 0.5), [0, yaw, 0], [len / n / cell, 1, 1]); };
  for (const s of [-1, 1]) { run(w, (u) => [u * w, -0.25, s * (d / 2 - 0.02)], s > 0 ? 0 : 180); run(d, (u) => [s * (w / 2 - 0.02), -0.25, u * d], s * 90); }
  b.mesh(g[0]!.build(), 'paint', I, { tint: t0 }); b.mesh(g[1]!.build(), 'paint', I, { tint: t1 });
  if (o.lit !== false) { const pts: V3[] = []; for (const s of [-1, 1]) pts.push(...line([-w / 2, -0.43, s * d / 2], [w / 2, -0.43, s * d / 2], Math.round(w / 0.55)), ...line([s * w / 2, -0.43, -d / 2], [s * w / 2, -0.43, d / 2], Math.round(d / 0.55))); bulbs(b, pts, 0.05); }
}

/** Lamp post with a globe. `power` > 0 makes it light the place for real. */
export function lampPost(b: Builder, p: V3, h = 3, power = 0.8): void {
  b.at(p, 0, () => {
    rod(b, [0, 0, 0], [0, h, 0], 0.05, 'paint', { tint: DARK }); b.disc([0, 0.14, 0], 0.15, 0.14, 'paint', { tint: GOLD, solid: false });
    put(b, once('lampcup', () => lathe([[0.04, 0], [0.13, 0.05], [0.15, 0.12]], 12)), 'paint', GOLD, [0, h, 0], 0, true);
    globe(b, [0, h + 0.27, 0], 0.2, 0xffc070); b.light([0, h + 0.27, 0], 0xffb258, 0.9, power);
  });
}

/** Balloons on strings, tied together at the origin. */
export function balloons(b: Builder, n: number, rise: number, spread: number, size = 0.5): void {
  const g = once('balloon', () => lathe([[0.08, -1.1], [0.05, -1.02], [0.62, -0.66], [0.93, 0.0], [0.68, 0.72], [0.001, 1]], 7));
  const all = [TEAL, CREAM, PLUM, AMBER, PINK], first = Math.floor(b.rand() * 5), cols = [0, 1, 2].map((i) => all[(first + i * 2) % 5]!), bunch = cols.map(() => new Batch()), strings = new Batch();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, k = Math.sqrt((i + 0.5) / n) * spread, p: V3 = [Math.cos(a) * k, rise + (1 - (k / spread) ** 2) * spread * 0.7 + (i % 3) * 0.12, Math.sin(a) * k], s = size * (0.9 + (i % 4) * 0.07);
    bunch[i % 3]!.add(g, p, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(p[0] * 0.25, rise, p[2] * 0.25).normalize()), s);
    const e: V3 = [p[0], p[1] - s * 1.1, p[2]], w = 0.012; strings.tri([-w, 0, 0], [w, 0, 0], e).tri([w, 0, 0], [-w, 0, 0], e).tri([0, 0, -w], [0, 0, w], e).tri([0, 0, w], [0, 0, -w], e);
  }
  bunch.forEach((q, i) => { if (!q.empty) b.mesh(q.build(), 'plastic', I, { tint: cols[i]!, keepUv: true }); });
  b.mesh(strings.build(), 'paper', I, { tint: 0xd8cbb8, detail: true });
}

// ---- stalls ----

/** Ticket booth, 2.4 m square, counter facing -z. The roof is flat on top. Returns the height of that flat. */
export function booth(b: Builder, word: string): number {
  const w = 2.3, H = 2.75;
  const boards = [new Batch(), new Batch()], bx = chamferBox(w / 8, 1.05, 0.06, 0), bz = chamferBox(0.06, 1.05, w / 8, 0);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const u = ((i + 0.5) / 8 - 0.5) * w; boards[i % 2]!.add(bx, [u, 0.525, s * (w / 2 - 0.03)]).add(bz, [s * (w / 2 - 0.03), 0.525, u]); }
  b.mesh(boards[0]!.build(), 'paint', I, { tint: CREAM }); b.mesh(boards[1]!.build(), 'paint', I, { tint: TEAL });
  b.collider({ t: 'box', h: [w / 2, 0.525, w / 2] }, [0, 0.525, 0], 0, 'wood');
  b.slab([0, 1.13, -w / 2 - 0.05], [w + 0.1, 0.08, 0.5], 'finewood', { tint: 0xffd9b0 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(b, [x * (w / 2 - 0.08), 1.05, z * (w / 2 - 0.08)], [x * (w / 2 - 0.08), H, z * (w / 2 - 0.08)], 0.06, 'paint', { tint: GOLD, solid: false });
  b.box([0, 1.9, w / 2 - 0.08], [w - 0.2, 1.7, 0.06], 'velvet', { tint: PLUM, solid: false }); b.collider({ t: 'box', h: [w / 2, 0.85, 0.06] }, [0, 1.9, w / 2 - 0.08], 0, 'wood');
  b.box([0.55, 1.42, -0.5], [0.5, 0.5, 0.4], 'brass', { tint: 0xd79a4a, solid: false, detail: true }); b.disc([-0.6, 1.22, -w / 2 - 0.08], 0.12, 0.1, 'paint', { tint: PLUM, detail: true });
  // Pyramid roof in stripes, cut flat.
  const e = w / 2 + 0.36, f = 0.55, rise = 0.72, g = [new Batch(), new Batch()];
  for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) {
    const q = (u: number, k: number): V3 => { const r = e + (f - e) * k, x = (u * 2 - 1) * r, z = -r; const a = (s * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a); return [x * c - z * n, H + rise * k, x * n + z * c]; };
    const A = q(i / 6, 0), B = q((i + 1) / 6, 0), C = q((i + 1) / 6, 1), E = q(i / 6, 1); g[(i + s) % 2]!.tri(A, C, B).tri(A, E, C);
  }
  b.mesh(g[0]!.build(), 'cloth', I, { tint: CREAM }); b.mesh(g[1]!.build(), 'cloth', I, { tint: TEAL });
  b.collider({ t: 'hull', pts: new Float32Array([-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [x * e, H - 0.1, z * e, x * e, H, z * e, x * f, H + rise, z * f]))) }, [0, 0, 0], 0, 'cloth');
  b.slab([0, H - 0.02, 0], [e * 2, 0.12, e * 2], 'paint', { tint: GOLD, solid: false }); b.slab([0, H + rise + 0.05, 0], [f * 2 + 0.1, 0.09, f * 2 + 0.1], 'paint', { tint: GOLD });
  const pts: V3[] = []; for (const s of [-1, 1]) pts.push(...line([-e, H - 0.08, s * e], [e, H - 0.08, s * e], 9), ...line([s * e, H - 0.08, -e], [s * e, H - 0.08, e], 9)); bulbs(b, pts, 0.06);
  b.box([0, H + 0.32, -e - 0.05], [w * 0.95, 0.52, 0.08], 'paint', { tint: DARK, solid: false }); b.at([0, H + 0.32, -e - 0.13], 180, () => { sign(b, word, 0.3, 0xffc36a); });
  b.light([0, 1.95, -0.2], 0xffb258, 1.1, 0.9);
  return H + rise + 0.05;
}

const wheelGeom = (r: number, spokes: number) => once(`spoked${r},${spokes}`, () => {
  const g = new Batch().add(lathe([[r * 0.9, -0.05], [r, -0.05], [r, 0.05], [r * 0.9, 0.05], [r * 0.9, -0.05]], 18), [0, 0, 0], [0, 0, 90]).add(lathe([[0.001, -0.09], [r * 0.16, -0.09], [r * 0.16, 0.09], [0.001, 0.09]], 12), [0, 0, 0], [0, 0, 90]);
  const bar = lathe([[0.03, 0], [0.024, r * 0.92]], 3); for (let i = 0; i < spokes; i++) g.add(bar, [0, 0, 0], [(i / spokes) * 360, 0, 0]);
  return g.build();
});
export const spoked = (b: Builder, p: V3, r: number, tint = GOLD, spokes = 10) => put(b, wheelGeom(r, spokes), 'paint', tint, p);

/** Popcorn cart. Origin is the middle of its flat awning, 2.35 m above the wheels' bottom. */
export function popcornCart(b: Builder): void {
  const y = -2.5;
  b.box([0, y + 0.85, 0], [1.5, 0.7, 1.1], 'paint', { tint: TEAL }); b.box([0, y + 0.85, 0], [1.54, 0.12, 1.14], 'paint', { tint: CREAM, solid: false });
  for (const s of [-1, 1]) spoked(b, [s * 0.86, y + 0.5, 0.05], 0.5);
  rod(b, [-0.4, y + 0.95, -0.55], [-0.45, y + 1.05, -1.25], 0.03, 'paint', { tint: GOLD, solid: false }); rod(b, [0.4, y + 0.95, -0.55], [0.45, y + 1.05, -1.25], 0.03, 'paint', { tint: GOLD, solid: false }); rod(b, [-0.47, y + 1.05, -1.25], [0.47, y + 1.05, -1.25], 0.035, 'finewood', { solid: false });
  b.box([0, y + 1.65, 0], [1.3, 0.9, 0.92], 'glass', { tint: 0xbfe6e0, solid: false });
  b.mesh(once('popcorn', () => sculpt((x, yy, z) => egg([0, 0, 0], [0.6, 0.42, 0.42])(x, yy, z) + rough(x * 5, yy * 5, z * 5) * 0.1, [-0.75, -0.1, -0.6], [0.75, 0.6, 0.6], 0.085)), 'paper', new Matrix4().makeTranslation(0, y + 1.24, 0), { tint: 0xfff0c4, keepUv: true });
  globe(b, [0, y + 1.98, 0], 0.09, 0xffc36a); b.light([0, y + 1.8, 0], 0xffb258, 0.9, 0.8);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(b, [x * 0.68, y + 1.2, z * 0.48], [x * 0.68, y + 2.36, z * 0.48], 0.035, 'paint', { tint: GOLD, solid: false });
  // Flat striped awning: the landing.
  for (let i = 0; i < 8; i++) b.slab([(i + 0.5) * 0.3 - 1.2, 0, 0], [0.3, 0.12, 2.2], 'cloth', { tint: i % 2 ? TEAL : CREAM, solid: false, chamfer: 0.01 });
  b.collider({ t: 'box', h: [1.2, 0.07, 1.1] }, [0, -0.07, 0], 0, 'cloth');
  const g = [new Batch(), new Batch()]; for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const x = i * 0.3 - 1.2; g[i % 2]!.tri([x, -0.1, s * 1.1], [x + 0.15, -0.42, s * 1.13], [x + 0.3, -0.1, s * 1.1]).tri([x, -0.1, s * 1.1], [x + 0.3, -0.1, s * 1.1], [x + 0.15, -0.42, s * 1.13]); }
  b.mesh(g[0]!.build(), 'cloth', I, { tint: TEAL, detail: true }); b.mesh(g[1]!.build(), 'cloth', I, { tint: CREAM, detail: true });
  bulbs(b, [...line([-1.2, -0.08, -1.14], [1.2, -0.08, -1.14], 9), ...line([-1.2, -0.08, 1.14], [1.2, -0.08, 1.14], 9)], 0.05);
}

// ---- carousel ----

/** Galloping horse, nose along +z, saddle at the origin's height, about 1.9 m long. */
const pony = () => once('pony', () => {
  const f = join(0.14,
    egg([0, -0.32, -0.02], [0.25, 0.27, 0.56]), egg([0, -0.28, -0.42], [0.25, 0.28, 0.3]), capsule([0, -0.2, 0.42], [0, 0.24, 0.72], 0.2, 0.13), capsule([0, 0.26, 0.7], [0, 0.06, 1.02], 0.13, 0.075),
    capsule([0.13, -0.42, 0.42], [0.14, -0.62, 0.8], 0.1, 0.065), capsule([0.14, -0.62, 0.8], [0.14, -0.94, 0.68], 0.06, 0.05), capsule([-0.13, -0.42, 0.42], [-0.14, -0.72, 0.6], 0.1, 0.065), capsule([-0.14, -0.72, 0.6], [-0.14, -0.98, 0.4], 0.06, 0.05),
    capsule([0.14, -0.4, -0.5], [0.15, -0.72, -0.72], 0.13, 0.07), capsule([0.15, -0.72, -0.72], [0.15, -0.96, -1.02], 0.06, 0.05), capsule([-0.14, -0.4, -0.5], [-0.15, -0.76, -0.5], 0.13, 0.07), capsule([-0.15, -0.76, -0.5], [-0.15, -1.0, -0.76], 0.06, 0.05));
  const soft = join(0.05, f, capsule([0.06, 0.34, 0.64], [0.07, 0.48, 0.66], 0.045, 0.012), capsule([-0.06, 0.34, 0.64], [-0.07, 0.48, 0.66], 0.045, 0.012));
  return sculpt(soft, [-0.42, -1.12, -1.2], [0.42, 0.62, 1.2], 0.115);
});
const ponyHair = () => once('ponyhair', () => {
  const g = new Batch();
  for (let i = 0; i < 6; i++) { const t = i / 5; g.add(lathe([[0.001, 0], [0.06, 0.08], [0.045, 0.22], [0.001, 0.4]], 6), [0.02, 0.42 - t * 0.44, 0.58 - t * 0.28], [-62 - t * 22, 0, i % 2 ? 16 : -16]); }
  for (let i = 0; i < 3; i++) g.add(lathe([[0.001, 0], [0.07, 0.12], [0.06, 0.4], [0.001, 0.75]], 6), [(i - 1) * 0.05, -0.12, -0.66], [-112 - i * 9, (i - 1) * 9, 0]);
  return g.build();
});
export function carouselHorse(b: Builder, coat: number, tack: number): void {
  put(b, pony(), 'plastic', coat); put(b, ponyHair(), 'plastic', tack === CREAM ? GOLD : 0xf3dfb4, [0, 0, 0], 0, true);
  b.box([0, -0.05, -0.02], [0.44, 0.1, 0.5], 'velvet', { tint: tack, solid: false }); b.box([0, 0.03, -0.24], [0.36, 0.16, 0.08], 'velvet', { tint: tack, solid: false, rot: [-16, 0, 0] });
  for (const s of [-1, 1]) b.box([s * 0.26, -0.24, -0.02], [0.03, 0.34, 0.42], 'velvet', { tint: tack, solid: false, detail: true });
}
/** Built inside its own mover: deck, eight horses, mirrored drum and a striped top. Origin is the middle of the deck. */
export function carousel(b: Builder, R: number): void {
  b.disc([0, 0, 0], R, 0.22, 'planks', { tint: 0xe9cdb4, segs: 48 });
  b.mesh(once(`carrim${R}`, () => lathe([[R * 0.62, -0.7], [R * 0.98, -0.5], [R * 1.02, -0.34], [R * 1.02, -0.06], [R, 0.0]], 36)), 'paint', I, { tint: TEAL, keepUv: true });
  put(b, once('carbase', () => lathe(turned([[0.05, -3.6], [0.5, -3.3], [0.7, -2.4], [1.6, -1.5], [R * 0.62, -0.7]], 2), 24)), 'paint', PLUM);
  for (const [r, t] of [[R - 0.12, GOLD], [2.35, GOLD]] as const) put(b, once(`carline${r}`, () => lathe([[r - 0.09, 0.004], [r + 0.09, 0.012]], 48)), 'paint', t, [0, 0, 0], 0, true);
  bulbs(b, ring(44, R * 1.03, -0.2), 0.065);
  // Middle drum: mirrors in gold frames.
  b.disc([0, 4.4, 0], 1.55, 4.4, 'paint', { tint: CREAM, segs: 12 });
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU, x = Math.cos(a) * 1.52, z = Math.sin(a) * 1.52; b.box([x, 1.5, z], [0.05, 2.0, 0.56], 'steel', { rot: -(a / D), tint: i % 2 ? 0xcfe6e4 : 0xe8d9ea, solid: false }); b.box([x, 3.35, z], [0.07, 1.1, 0.6], 'velvet', { rot: -(a / D), tint: i % 2 ? PLUM : TEAL, solid: false }); }
  bulbs(b, [...ring(24, 1.62, 0.42), ...ring(24, 1.62, 2.65), ...ring(24, 1.62, 4.05)], 0.055);
  const coats = [0xfff6e6, 0xf3dfb4, 0xd9e6e2, 0xeed3dc];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, r = i % 2 ? 3.35 : 4.5, y = 1.42 + (i % 3) * 0.2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    rod(b, [x, 0, z], [x, 4.5, z], 0.045, 'brass', { tint: 0xffce7a, solid: false });
    b.at([x, y, z], 180 - a / D, () => carouselHorse(b, coats[i % 4]!, [TEAL, PLUM, AMBER][i % 3]!));
    b.collider({ t: 'box', h: [0.24, 0.62, 0.75] }, [x, y - 0.5, z], 180 - a / D, 'wood', { noGrab: true });
  }
  // Top: deep valance, bulbs, scalloped shields.
  put(b, once(`carband${R}`, () => lathe([[R * 1.02, 4.25], [R * 1.05, 4.3], [R * 1.05, 4.8], [R * 1.02, 4.86], [R * 0.99, 4.8], [R * 0.99, 4.3], [R * 1.02, 4.25]], 40)), 'paint', CREAM);
  bulbs(b, [...ring(52, R * 1.065, 4.36), ...ring(52, R * 1.065, 4.72, 0.5)], 0.06);
  canopy(b, R * 1.04, 1.9, 24, { y: 4.84, k: 1.1 });
  put(b, once(`carunder${R}`, () => lathe([[R, 4.42], [1.5, 4.5]], 32)), 'velvet', PLUM); put(b, once('finial', () => lathe(turned([[0.3, 0], [0.16, 0.15], [0.3, 0.4], [0.1, 0.62], [0.05, 0.9], [0.001, 1.1]]), 14)), 'paint', GOLD, [0, 6.6, 0]);
  b.light([0, 3.9, 3.2], 0xffb860, 2.2, 0.9); b.light([0, 3.9, -3.2], 0xffb860, 2.2, 0.9);
}

// ---- coaster ----

/** Round bar swept through points, one geometry. */
export function pipe(pts: V3[], r: number, segs: number, ref: V3 = [0, 1, 0]): BufferGeometry {
  // `ref` must never lie along the bar, or the bar twists there.
  const pos: number[] = [], idx: number[] = [], up = new Vector3(...ref);
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)]!, c = pts[Math.min(pts.length - 1, i + 1)]!, t = new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
    const s = new Vector3().crossVectors(up, t).normalize(), u = new Vector3().crossVectors(t, s);
    for (let k = 0; k < segs; k++) { const q = (k / segs) * TAU, x = Math.cos(q) * r, y = Math.sin(q) * r; pos.push(p[0] + s.x * x + u.x * y, p[1] + s.y * x + u.y * y, p[2] + s.z * x + u.z * y); }
  });
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < segs; k++) { const a = i * segs + k, c = i * segs + ((k + 1) % segs), e = a + segs, f = c + segs; idx.push(a, c, e, c, f, e); }
  return finish(pos, idx, 1);
}
export interface Rail { at(f: number): { p: V3; dir: V3 }; length: number }
/** Coaster track along points in world space. `gaps` are missing stretches as fractions. The boards between the rails are the way. */
export function track(b: Builder, pts: V3[], gaps: [number, number][], o: { drop?: (f: number) => number } = {}): Rail {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'catmullrom', 0.5), len = curve.getLength(), step = 0.95, n = Math.round(len / step);
  curve.arcLengthDivisions = 400; curve.updateArcLengths();
  const spots = Array.from({ length: n + 1 }, (_, i) => { const f = i / n, p = curve.getPointAt(f), t = curve.getTangentAt(f), side = new Vector3(t.z, 0, -t.x).normalize(); return { f, p, t, side, up: new Vector3().crossVectors(t, side).normalize() }; });
  const runs: (typeof spots)[] = []; let cur: typeof spots = [];
  for (const s of spots) { if (gaps.some(([a, c]) => s.f > a && s.f < c)) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(s); }
  if (cur.length > 1) runs.push(cur);
  const off = (s: (typeof spots)[0], x: number, y: number): V3 => [s.p.x + s.side.x * x + s.up.x * y, s.p.y + s.side.y * x + s.up.y * y, s.p.z + s.side.z * x + s.up.z * y];
  const q = (s: (typeof spots)[0]) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(s.side, s.up, s.t));
  for (const run of runs) {
    for (const x of [-0.62, 0.62]) b.mesh(pipe(run.map((s) => off(s, x, 0.02)), 0.075, 6), 'paint', I, { tint: CREAM, keepUv: true });
    b.mesh(pipe(run.map((s) => off(s, 0, -0.62)), 0.17, 8), 'paint', I, { tint: TEAL, keepUv: true });
    const ties = new Batch(), webs = new Batch(), tie = chamferBox(1.44, 0.09, 0.16, 0), web = once('web', () => lathe([[0.035, 0], [0.035, 0.82]], 5));
    const lamps: V3[] = [];
    run.forEach((s, i) => {
      ties.add(tie, off(s, 0, -0.135), q(s));
      if (i % 2 === 0) for (const x of [-1, 1]) webs.add(web, off(s, 0, -0.62), q(s).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -x * 0.83)));
      if (i % 2 === 1) lamps.push(off(s, 0.8, -0.05), off(s, -0.8, -0.05));
      if (i === run.length - 1) return;
      const a = off(s, 0, 0), c = off(run[i + 1]!, 0, 0);
      b.plank(a, c, 0.74, 0.1, 'planks', { tint: 0xe9cdb4, chamfer: 0 });
    });
    b.mesh(ties.build(), 'paint', I, { tint: PLUM, detail: true }); b.mesh(webs.build(), 'paint', I, { tint: TEAL, detail: true }); bulbs(b, lamps, 0.055);
    // Torn ends.
    for (const [s, k] of [[run[0]!, -1], [run[run.length - 1]!, 1]] as const) if (s.f > 0.01 && s.f < 0.99) for (const x of [-0.62, 0.62]) { const a = new Vector3(...off(s, x, 0.02)), e = a.clone().addScaledVector(s.t, 0.55 * k).addScaledVector(s.up, x * 0.35 - 0.12); rod(b, [a.x, a.y, a.z], [e.x, e.y, e.z], 0.075, 'paint', { tint: CREAM, solid: false }); }
  }
  // Trestles: they reach down until they forget why.
  for (let i = 4; i < spots.length - 2; i += 7) {
    const s = spots[i]!; if (gaps.some(([a, c]) => s.f > a - 0.01 && s.f < c + 0.01)) continue;
    const h = o.drop?.(s.f) ?? 5 + (i % 3) * 1.6, top = off(s, 0, -0.75), w = 0.6 + h * 0.13;
    for (const x of [-1, 1]) rod(b, top, [s.p.x + s.side.x * w * x, top[1] - h, s.p.z + s.side.z * w * x], 0.09, 'paint', { tint: CREAM, solid: false });
    for (const f of [0.4, 0.75]) { const ww = w * f; rod(b, [s.p.x - s.side.x * ww, top[1] - h * f, s.p.z - s.side.z * ww], [s.p.x + s.side.x * ww, top[1] - h * f, s.p.z + s.side.z * ww], 0.06, 'paint', { tint: TEAL, solid: false, detail: true }); }
  }
  return { length: len, at: (f) => { const p = curve.getPointAt(f), t = curve.getTangentAt(f); return { p: [p.x, p.y, p.z], dir: [t.x, t.y, t.z] }; } };
}

/** Coaster car, nose along +z, standing on the rails at the origin. */
export function coasterCar(b: Builder, tint = PLUM): void {
  const side: [number, number][] = [[-1.1, 0.18], [0.95, 0.18], [1.25, 0.42], [1.1, 0.72], [0.6, 0.86], [0.45, 0.62], [-0.05, 0.62], [-0.15, 1.12], [-0.32, 1.14], [-0.4, 0.62], [-0.85, 0.62], [-0.95, 1.12], [-1.12, 1.14], [-1.2, 0.5]];
  for (const s of [-1, 1]) b.mesh(once('carside', () => extrude(side, 0.08, 1, 0.02)), 'paint', new Matrix4().makeRotationY(-Math.PI / 2).setPosition(s * 0.58, 0, 0), { tint, keepUv: true });
  b.slab([0, 0.3, 0], [1.1, 0.12, 2.1], 'paint', { tint: DARK }); b.box([0, 0.62, 0.95], [1.1, 0.4, 0.4], 'paint', { tint: CREAM, rot: [-24, 0, 0] });
  for (const z of [-0.26, -1.03]) b.box([0, 0.72, z], [1.06, 0.8, 0.13], 'velvet', { tint: TEAL, rot: [-8, 0, 0] });
  for (const s of [-1, 1]) for (const z of [-0.75, 0.75]) rod(b, [s * 0.52, 0.12, z], [s * 0.72, 0.12, z], 0.13, 'steel', { tint: 0x8f8a90, solid: false });
  b.collider({ t: 'box', h: [0.62, 0.2, 1.15] }, [0, 0.42, 0], 0, 'metal');
  globe(b, [0, 0.5, 1.28], 0.12, 0xffd59a); b.light([0, 0.5, 1.35], 0xffd59a, 0.7, 0);
}

// ---- pirate ship ----

/** Swinging ship built around the middle of its deck, bow along +z. The hull is about 9 m long. Hung from `pivot` metres above. */
export function ship(b: Builder, pivot: number): void {
  const L = 4.7, rows = 14, pos: number[] = [], idx: number[] = [], prof: [number, number][] = [[1, 0.5], [1.02, 0.15], [0.96, -0.35], [0.74, -0.85], [0.3, -1.15], [0, -1.22]], ps: [number, number][] = [...prof, ...prof.slice(0, -1).reverse().map(([x, y]) => [-x, y] as [number, number])], m = ps.length;
  for (let i = 0; i <= rows; i++) { const t = (i / rows) * 2 - 1, w = 1.32 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.55) + 0.03, sheer = 0.95 * Math.pow(Math.abs(t), 2.4) * (t > 0 ? 1.15 : 1); for (const [x, y] of ps) pos.push(x * w, y * (y < 0 ? 1 - 0.3 * Math.abs(t) ** 2 : 1) + sheer, t * L); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, c = a + 1, e = a + m, f = e + 1; idx.push(a, e, c, c, e, f, a, c, e, c, f, e); }
  b.mesh(once('hull', () => finish(pos, idx, 1.2)), 'darkwood', I, { keepUv: true, tint: 0xffd6b0 });
  // Gold wale and a teal stripe along the side.
  for (const s of [-1, 1]) for (const [k, r, t] of [[0, 0.07, GOLD], [2, 0.05, TEAL]] as const) { const pts: V3[] = []; for (let i = 0; i <= rows; i++) { const j = (i * m + (s > 0 ? k : m - 1 - k)) * 3; pts.push([pos[j]! * 1.01, pos[j + 1]!, pos[j + 2]!]); } b.mesh(pipe(pts, r, 6), 'paint', I, { tint: t, keepUv: true }); }
  b.slab([0, 0, 0], [2.3, 0.16, 5.6], 'planks', { tint: 0xe9cdb4 });
  for (const s of [-1, 1]) { b.slab([0, 0.24, s * 3.05], [1.9, 0.3, 0.9], 'planks', { tint: 0xe9cdb4 }); b.slab([0, 0.5, s * 3.7], [1.4, 0.34, 0.9], 'planks', { tint: 0xe0c0a4 }); }
  for (const s of [-1, 1]) for (const z of [-1.6, 0, 1.6]) { b.box([s * 0.0, 0.2, z], [1.9, 0.08, 0.3], 'finewood', { tint: WOOD, solid: false, detail: true }); }
  // Bow: a proud seagull on a stick. Stern: lantern.
  put(b, once('gull', () => sculpt(join(0.12, egg([0, 0, 0], [0.24, 0.22, 0.46]), capsule([0, 0.1, 0.35], [0, 0.42, 0.5], 0.14, 0.13), capsule([0, 0.42, 0.55], [0, 0.38, 0.82], 0.06, 0.02), capsule([0.15, 0.1, 0], [0.85, 0.34, -0.3], 0.1, 0.03), capsule([-0.15, 0.1, 0], [-0.85, 0.34, -0.3], 0.1, 0.03), capsule([0, 0, -0.35], [0, 0.04, -0.75], 0.12, 0.05)), [-1.1, -0.4, -0.95], [1.1, 0.75, 1], 0.1)), 'plastic', CREAM, [0, 2.0, L + 0.25]);
  rod(b, [0, 1.2, L - 0.25], [0, 1.95, L + 0.2], 0.07, 'paint', { tint: GOLD, solid: false });
  rod(b, [0, 1.2, -L + 0.25], [0, 2.1, -L - 0.05], 0.05, 'paint', { tint: GOLD, solid: false }); globe(b, [0, 2.2, -L - 0.05], 0.17, 0xffc070); b.light([0, 2.2, -L - 0.05], 0xffb258, 0.9, 0.7);
  // Arms up to the axle.
  for (const s of [-1, 1]) for (const z of [-2.7, 2.7]) { rod(b, [s * 1.38, 0.55, z], [s * 1.5, pivot, 0], 0.085, 'paint', { tint: CREAM, solid: false }); bulbs(b, line([s * 1.38 + s * 0.12, 0.8, z], [s * 1.62, pivot, 0], 13), 0.055); }
  for (const s of [-1, 1]) rod(b, [s * 1.44, pivot * 0.45, -1.5], [s * 1.44, pivot * 0.45, 1.5], 0.06, 'paint', { tint: TEAL, solid: false });
}
/** Fixed frame the ship swings from. Origin is the ship's deck at rest. */
export function shipFrame(b: Builder, pivot: number): void {
  rod(b, [-2.35, pivot, 0], [2.35, pivot, 0], 0.16, 'paint', { tint: GOLD, solid: false });
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) { rod(b, [s * 2.2, pivot + 0.35, 0], [s * 3.1, -3.6, z * 4.6], 0.15, 'paint', { tint: TEAL, solid: false }); bulbs(b, line([s * 2.38, pivot, z * 0.1], [s * 3.28, -3.4, z * 4.55], 20), 0.06); }
    rod(b, [s * 2.95, -2.2, -4.1], [s * 2.95, -2.2, 4.1], 0.1, 'paint', { tint: CREAM, solid: false });
    b.at([s * 2.42, pivot, 0], s * 90, () => { put(b, once('star', () => { const p: [number, number][] = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 0.42 : 0.95; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return extrude(p, 0.14, 1, 0.03); }), 'paint', GOLD); bulbs(b, Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 0.36 : 0.8; return [Math.cos(a) * r, Math.sin(a) * r, 0.12] as V3; }), 0.07, 0xffd59a); });
  }
}

// ---- big wheel ----

export const WHEEL = { R: 14, cars: 10, period: 40, hang: 2.95, out: 1.95 };
/** Turning part of the big wheel, axle along x, origin at the hub. Cars hang on the +x side. */
export function wheelRim(b: Builder): void {
  const { R, cars } = WHEEL, circ = (r: number, x: number, n = 50): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [x, Math.cos(a) * r, Math.sin(a) * r]; });
  for (const x of [0, -1.7]) { b.mesh(pipe(circ(R, x), 0.13, 6, [1, 0, 0]), 'paint', I, { tint: CREAM, keepUv: true }); b.mesh(pipe(circ(R - 1.35, x), 0.085, 5, [1, 0, 0]), 'paint', I, { tint: TEAL, keepUv: true }); b.mesh(pipe(circ(R * 0.5, x, 40), 0.075, 5, [1, 0, 0]), 'paint', I, { tint: PLUM, keepUv: true }); }
  const spokes = new Batch(), lattice = new Batch(), up = new Vector3(0, 1, 0);
  const bar = (g: Batch, a: V3, c: V3, r: number) => { const d = new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), l = d.length(); g.add(once(`bar${r},${l.toFixed(2)}`, () => lathe([[r, 0], [r, l]], 6)), a, new Quaternion().setFromUnitVectors(up, d.normalize())); };
  const pt = (r: number, a: number, x: number): V3 => [x, Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < cars * 2; i++) {
    const a = (i / (cars * 2)) * TAU, n = ((i + 1) / (cars * 2)) * TAU;
    for (const x of [0, -1.7]) { bar(spokes, pt(0.9, a, x), pt(R, a, x), 0.06); bar(lattice, pt(R - 1.35, a, x), pt(R, n, x), 0.045); bar(lattice, pt(R, a, x), pt(R - 1.35, n, x), 0.045); }
    bar(lattice, pt(R, a, 0), pt(R, a, -1.7), 0.05); bar(lattice, pt(R * 0.5, a, 0), pt(R * 0.5, n, -1.7), 0.04);
  }
  b.mesh(spokes.build(), 'paint', I, { tint: CREAM }); b.mesh(lattice.build(), 'paint', I, { tint: TEAL, detail: true });
  put(b, once('hub', () => lathe(turned([[0.001, 0.5], [0.5, 0.42], [1.25, 0.2], [1.35, 0], [1.35, -1.75], [0.001, -1.95]], 2), 28)), 'paint', GOLD, [0, 0, 0], [0, 0, -90]);
  const pts: V3[] = [];
  for (let i = 0; i < 80; i++) pts.push(pt(R, (i / 80) * TAU, 0.17)); for (let i = 0; i < cars * 2; i++) for (let k = 0; k < 9; k++) pts.push(pt(2 + k * 1.25, (i / (cars * 2)) * TAU, 0.1));
  bulbs(b, pts, 0.12); bulbs(b, Array.from({ length: 60 }, (_, i) => pt(R - 1.35, ((i + 0.5) / 60) * TAU, 0.13)), 0.1, 0x6fe0cf); bulbs(b, Array.from({ length: 30 }, (_, i) => pt(R * 0.5, (i / 30) * TAU, 0.12)), 0.08, 0xffd59a);
  for (let i = 0; i < cars; i++) { const a = (i / cars) * TAU; const p = pt(R, a, 0); rod(b, p, [WHEEL.out, p[1], p[2]], 0.09, 'paint', { tint: GOLD, solid: false }); }
}
/** One car. Origin is where it hangs; the floor is `hang` below. */
export function wheelCar(b: Builder, i: number): void {
  const y = -WHEEL.hang, main = [TEAL, PLUM, 0xe0913a][i % 3]!, r = 1.28;
  b.disc([0, y, 0], r + 0.12, 0.16, 'planks', { tint: 0xe9cdb4, segs: 18 });
  put(b, once('cartub', () => lathe([[0.12, -1.0], [0.5, -0.92], [0.85, -0.76], [1.1, -0.52], [1.3, -0.2], [1.38, 0.08], [1.42, 0.2], [1.3, 0.2], [1.28, 0]], 18)), 'paint', main, [0, y, 0]);
  put(b, once('carband2', () => lathe([[1.33, -0.16], [1.38, -0.12], [1.4, -0.02], [1.38, 0.0]], 18)), 'paint', CREAM, [0, y, 0], 0, true);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4, x = Math.cos(a) * 1.26, z = Math.sin(a) * 1.26; rod(b, [x, y + 0.1, z], [x * 0.98, -0.2, z * 0.98], 0.035, 'paint', { tint: GOLD, solid: false }); }
  canopy(b, 1.5, 0.62, 12, { colors: [CREAM, main], valance: 0.24, y: -0.22, solid: false, k: 1 });
  bulbs(b, ring(14, 1.52, -0.2), 0.06); globe(b, [0, -0.55, 0], 0.13, 0xffc070); b.light([0, -0.6, 0], 0xffb258, 0.9, i % 2 ? 0 : 0.6);
}
/** Legs and axle of the big wheel, origin at the hub. */
export function wheelFrame(b: Builder): void {
  const h = 19;
  rod(b, [1.0, 0, 0], [-3.4, 0, 0], 0.32, 'steel', { tint: 0x9a8f9c, solid: false });
  for (const s of [-1, 1]) { rod(b, [-3.1, 0.6, 0], [-4.6, -h, s * 7.2], 0.32, 'paint', { tint: TEAL, solid: false, r2: 0.42 }); bulbs(b, line([-2.75, 0, s * 0.3], [-4.2, -h + 0.5, s * 7.0], 34), 0.075); }
  for (const f of [0.35, 0.62, 0.88]) rod(b, [-3.1 - 1.5 * f, 0.6 - (h + 0.6) * f, -7.2 * f], [-3.1 - 1.5 * f, 0.6 - (h + 0.6) * f, 7.2 * f], 0.12, 'paint', { tint: CREAM, solid: false });
  b.at([-4.6, -h, 0], 0, () => { b.slab([0, 0, 0], [3.4, 0.5, 17], 'planks', { tint: 0xd9b9a0 }); b.slab([0, -0.5, 0], [2.4, 0.7, 14], 'darkwood', { solid: false }); });
  b.at([0.62, 0, 0], 90, () => { b.disc([0, 0, 0], 1.0, 0.12, 'paint', { rot: [90, 0, 0], tint: PLUM, solid: false }); });
}

/** Mast with rungs, hanging down from the origin. */
export function mast(b: Builder, h: number, r: number): void {
  rod(b, [0, 0, 0], [0, -h, 0], r, 'paint', { tint: CREAM });
  const g = new Batch(), rung = once('rung', () => lathe([[0.035, 0], [0.035, 0.62]], 5)); for (let y = 0.7; y < h - 0.3; y += 0.9) g.add(rung, [0.31, -y, 0], [0, 0, 90]); b.mesh(g.build(), 'paint', I, { tint: GOLD, detail: true });
}

// ---- odds and ends ----

/** Giant paper lantern. Origin is the middle of its wooden cap: that is where feet go. */
export function lantern(b: Builder, r: number, tint: number): void {
  const h = r * 1.5;
  b.disc([0, 0, 0], r * 0.72, 0.16, 'darkwood', { tint: 0xffe0c8 }); put(b, once(`lcap${r}`, () => lathe([[r * 0.74, -0.14], [r * 0.78, -0.08], [r * 0.74, 0]], 24)), 'paint', GOLD);
  put(b, once(`paper${r}`, () => { const p: [number, number][] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, w = Math.sin((0.16 + t * 0.68) * Math.PI); p.push([r * w * (i % 2 ? 1.0 : 0.95), -0.16 - h + h * t]); } return lathe(p, 14); }), 'glow', tint);
  // Bamboo hoops, so that the light has a shape.
  put(b, once(`hoops${r}`, () => { const g = new Batch(); for (let i = 1; i < 14; i += 2) { const t = i / 14, w = Math.sin((0.16 + t * 0.68) * Math.PI) * r * 1.012, y = -0.16 - h + h * t; g.add(lathe([[w * 0.99, y - 0.022], [w * 1.012, y], [w * 0.99, y + 0.022]], 18), [0, 0, 0]); } return g.build(); }), 'paint', 0x7a4a2a, [0, 0, 0], 0, true);
  b.collider({ t: 'cyl', r: r * 0.9, hh: h * 0.4 }, [0, -0.16 - h / 2, 0], 0, 'cloth', { noGrab: true });
  b.disc([0, -0.16 - h, 0], r * 0.5, 0.12, 'darkwood', { solid: false }); rod(b, [0, -0.28 - h, 0], [0, -0.75 - h, 0], 0.03, 'paint', { tint: GOLD, solid: false }); put(b, once('tassel', () => lathe([[0.02, 0], [0.1, -0.08], [0.13, -0.6], [0.02, -0.6]].reverse() as [number, number][], 10)), 'velvet', PLUM, [0, -0.7 - h, 0], 0, true);
}

/** Circus wagon. Origin is the middle of its roof ridge; it runs along +z. */
export function wagon(b: Builder, len: number, main: number): void {
  const w = 2.3, arc: [number, number][] = [], n = 9;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; arc.push([Math.cos(a) * (w / 2 + 0.16), -0.46 + Math.sin(a) * 0.46]); }
  const out: [number, number][] = [...arc, [-(w / 2 + 0.16), -0.58], [w / 2 + 0.16, -0.58]];
  b.mesh(once(`wroof${len}`, () => extrude(out, len + 0.4, 1.2, 0.04)), 'bluewood', I, { keepUv: true, tint: 0xf3f0ea });
  b.collider({ t: 'hull', pts: new Float32Array([-1, 1].flatMap((s) => [...arc.filter((_, i) => i % 1 === 0).flatMap(([x, y]) => [x, y, s * (len / 2 + 0.2)]), -(w / 2 + 0.16), -0.58, s * (len / 2 + 0.2), w / 2 + 0.16, -0.58, s * (len / 2 + 0.2)])) }, [0, 0, 0], 0, 'wood');
  b.slab([0, 0.03, 0], [0.8, 0.07, len + 0.3], 'planks', { tint: 0xe9cdb4 });
  b.box([0, -1.55, 0], [w, 1.95, len], 'paint', { tint: main }); b.slab([0, -2.5, 0], [w + 0.2, 0.18, len + 0.5], 'paint', { tint: GOLD, solid: false });
  for (const s of [-1, 1]) {
    const bars = new Batch(), up = chamferBox(0.05, 1.12, 0.06, 0), over = chamferBox(0.05, 0.06, len * 0.22, 0);
    for (let i = 0; i < 3; i++) { const z = (i - 1) * len * 0.3; b.box([s * (w / 2 + 0.02), -1.45, z], [0.06, 1.0, len * 0.2], 'glow', { tint: 0x9a5a20, solid: false }); for (const q of [-1, 0, 1]) bars.add(up, [s * (w / 2 + 0.06), -1.45, z + q * len * 0.1]).add(over, [s * (w / 2 + 0.06), -1.45 + q * 0.53, z]); }
    b.mesh(bars.build(), 'paint', I, { tint: GOLD, detail: true });
    for (const z of [-1, 1]) spoked(b, [s * (w / 2 + 0.16), -2.85, z * len * 0.32], 0.68, CREAM, 12);
    bulbs(b, line([s * (w / 2 + 0.2), -0.52, -len / 2], [s * (w / 2 + 0.2), -0.52, len / 2], Math.round(len / 0.5)), 0.055);
  }
}

/** Candy floss on a paper stick, as big as a tree. The top is flat enough to land on and throws the player. Origin is the top. */
export function candyFloss(b: Builder, r: number, bounce: number, tint = PINK): void {
  put(b, once(`floss${r}`, () => sculpt((x, y, z) => egg([0, -r * 0.72, 0], [r, r * 0.82, r])(x, y, z) + (y > -r * 0.35 ? 0.35 : 1) * rough(x * 1.5, y * 1.5, z * 1.5) * r * 0.24, [-r * 1.4, -r * 1.9, -r * 1.4], [r * 1.4, r * 0.35, r * 1.4], r * 0.165)), 'paper', tint);
  put(b, once('flossstick', () => lathe([[0.02, -4.6], [0.34, -1.3]], 14)), 'paper', CREAM);
  b.collider({ t: 'cyl', r: r * 0.86, hh: r * 0.4 }, [0, -r * 0.4 + 0.02, 0], 0, 'cloth', { bounce });
}

/** Strongman's bar with two round weights along z. Origin is the middle of the bar's top. Returns the height of the weights above it. */
export function barbell(b: Builder, len: number, R: number): number {
  const r = 0.2;
  rod(b, [0, -r, -len / 2], [0, -r, len / 2], r, 'steel', { tint: 0xb9b4bd, segs: 14 });
  for (const s of [-1, 1]) { b.ball([0, -r, s * (len / 2 + R * 0.8)], R, 'paint', { tint: DARK }); b.at([0, -r, s * (len / 2 + R * 0.8)], 0, () => { put(b, once(`wring${R}`, () => lathe([[R * 0.98, -0.12], [R * 1.04, -0.08], [R * 1.04, 0.08], [R * 0.98, 0.12]], 30)), 'paint', GOLD); }); b.disc([0, R - r + 0.02, s * (len / 2 + R * 0.8)], 0.42, 0.12, 'paint', { tint: GOLD }); }
  for (let i = 0; i < 9; i++) b.at([0, -r, (i / 8 - 0.5) * (len - 1.4)], [90, 0, 0], () => put(b, once('grip', () => lathe([[0.2, -0.05], [0.225, 0], [0.2, 0.05]], 14)), 'velvet', TEAL, [0, 0, 0], 0, true));
  return R - r + 0.02;
}

/** Teacup from the cup ride. Origin is the middle of its saucer; the way crosses the saucer. */
export function teacup(b: Builder, r: number): void {
  put(b, once(`saucer${r}`, () => lathe(turned([[0.2, -0.42], [r * 0.7, -0.36], [r * 1.02, -0.06], [r * 1.05, 0.02], [r, 0.03], [r * 0.6, -0.04], [0.02, -0.04]], 2), 36)), 'plastic', CREAM);
  b.collider({ t: 'cyl', r: r * 1.02, hh: 0.18 }, [0, -0.17, 0], 0, 'plastic');
  const R = r * 0.5; put(b, once(`cup${r}`, () => lathe(turned([[R * 0.5, 0], [R * 0.56, 0.08], [R * 0.72, 0.3], [R * 0.98, 0.85], [R * 1.1, 1.3], [R * 1.14, 1.34], [R * 1.04, 1.3], [R * 0.9, 0.85], [R * 0.6, 0.35], [0.02, 0.3]], 2), 30)), 'plastic', TEAL);
  b.collider({ t: 'cyl', r: R * 1.05, hh: 0.66 }, [0, 0.66, 0], 0, 'plastic');
  put(b, once(`tea${r}`, () => lathe([[R * 1.0, 1.12], [0.01, 1.14]], 24)), 'porcelain', 0x8a4a22);
  b.tube([[R * 0.95, 1.12, 0], [R * 1.3, 1.24, 0], [R * 1.58, 1.08, 0], [R * 1.62, 0.8, 0], [R * 1.4, 0.55, 0], [R * 1.05, 0.46, 0], [R * 0.75, 0.42, 0]], 0.09, 'plastic', { tint: TEAL, solid: false });
  const g: V3[] = ring(18, r * 0.98, 0.07); bulbs(b, g, 0.05); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.ball([Math.cos(a) * R * 1.0, 0.85, Math.sin(a) * R * 1.0], 0.13, 'plastic', { tint: i % 2 ? CREAM : AMBER, solid: false, detail: true }); }
}

/** Loop of coaster track that joins nothing. Scenery. Origin is the middle of the loop, axis along x. */
export function loop(b: Builder, R: number, from: number, to: number): void {
  const n = 64, at2 = (i: number, rr: number, x: number): V3 => { const f = i / n, a = (from + (to - from) * f) * D; return [x + (f - 0.5) * 2.6, -Math.cos(a) * rr, Math.sin(a) * rr]; }, run = (rr: number, x: number) => Array.from({ length: n + 1 }, (_, i) => at2(i, rr, x));
  for (const x of [-0.62, 0.62]) b.mesh(pipe(run(R, x), 0.09, 6, [1, 0, 0]), 'paint', I, { tint: CREAM, keepUv: true });
  b.mesh(pipe(run(R + 0.62, 0), 0.19, 7, [1, 0, 0]), 'paint', I, { tint: TEAL, keepUv: true });
  const ties = new Batch(), tie = chamferBox(1.5, 0.12, 0.18, 0), pts: V3[] = [];
  for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; ties.add(tie, at2(i, R + 0.08, 0), [a, 0, 0]); pts.push(at2(i, R - 0.05, 0.8), at2(i, R - 0.05, -0.8)); }
  b.mesh(ties.build(), 'paint', I, { tint: PLUM, detail: true }); bulbs(b, pts, 0.11);
  // Legs in an A on each side.
  for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) { rod(b, [s * 0.9, R * 0.2, z * R * 1.9], [s * 3.1, -R - 3.2, z * R * 2.3], 0.14, 'paint', { tint: CREAM, solid: false }); }
}

/** Chair ride: a turning crown with seats flung out on chains. Origin is the top of the mast. Goes inside a mover. */
export function chairs(b: Builder, R: number, n: number): void {
  canopy(b, R, 1.5, 16, { colors: [CREAM, PLUM], valance: 0.6, solid: false, k: 1 }); bulbs(b, [...ring(36, R * 1.03, 0.02), ...ring(20, R * 0.6, 0.62), ...ring(1, 0, 1.75)], 0.1);
  put(b, once(`crown${R}`, () => lathe([[R * 0.97, 0], [R * 0.5, -0.5], [0.45, -1.5]], 24)), 'velvet', TEAL);
  const seats = new Batch(), chains = new Batch(), seat = once('seat', () => extrude([[-0.3, 0], [0.3, 0], [0.3, 0.08], [-0.22, 0.08], [-0.28, 0.75], [-0.36, 0.75]], 0.62, 1, 0.01)), chain = once('chain', () => lathe([[0.014, 0], [0.014, 1]], 3));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), r0 = R * 0.9, lean = 0.42, L = 4.2 + (i % 2) * 1.1, r1 = r0 + Math.sin(lean) * L, y = -0.25 - Math.cos(lean) * L;
    for (const w of [-0.28, 0.28]) chains.add(chain, [c * r1 - s * w, y, s * r1 + c * w], new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(c * (r0 - r1), -0.25 - y, s * (r0 - r1)).normalize()), [1, L, 1]);
    seats.add(seat, [c * r1, y - 0.1, s * r1], [0, -(a / D), lean / D]);
  }
  b.mesh(chains.build(), 'steel', I, { tint: 0xcfc6cf }); b.mesh(seats.build(), 'paint', I, { tint: AMBER });
}

/** Straw boater. Origin is the middle of the brim's top, `r` its radius. Returns the height of the crown. */
export function boater(b: Builder, r: number): number {
  const c = r * 0.56, h = 0.42;
  put(b, once(`brim${r}`, () => lathe([[0.02, -0.12], [r * 0.97, -0.12], [r, -0.08], [r, -0.03], [r * 0.97, 0], [c, 0], [c, h - 0.05], [c - 0.05, h], [0.0005, h]], 32)), 'paper', 0xf2d9a0);
  put(b, once(`hatband${r}`, () => lathe([[c + 0.02, 0.02], [c + 0.03, 0.05], [c + 0.03, 0.27], [c + 0.02, 0.3]], 32)), 'velvet', TEAL);
  b.collider({ t: 'cyl', r: r * 0.985, hh: 0.06 }, [0, -0.06, 0], 0, 'cloth'); b.collider({ t: 'cyl', r: c, hh: h / 2 }, [0, h / 2, 0], 0, 'cloth');
  return h;
}
