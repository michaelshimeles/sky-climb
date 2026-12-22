// The last third: a crib mobile, tapes and a television, a typewriter, pictures, a record player, a xylophone, a jigsaw and an umbrella.
import { FINISH, SECTIONS } from '../../index.ts';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { bar, block, bx, cb, cy, draw, letters, lump, mat4, put, sp, torus, type Part } from '../street/kit.ts';
import { BLUE, BRASS, cutout, floorboards, GREEN, INKY, jigsaw, landscape, MUSTARD, PAPER, picture, ROSE, TEAL, umbrella } from './parts.ts';
import type { Track } from './track.ts';

export function mobile(b: Builder, t: Track): void {
  t.go(3.6 + 2.1 + 1.35 + 5.4);
  const R = 5.4;
  const id = b.mover('mobile', t.p(570.0), { k: 'spin', axis: [0, 1, 0], period: 21 }, () => {
    const kinds = [['star', MUSTARD], ['cloud', 0xf2efe6], ['moon', 0xf0dfa8], ['sun', 0xe0a090]] as const, H = 7.4;
    draw(b, 'finewood', [cy(0, H, 0, 0.62, 0.5, 'y', 24), sp(0, H + 0.5, 0, 0.42, 16), ...[0, 90].map((a) => cb(0, H, 0, 2 * R + 0.6, 0.24, 0.42, 0.08, [0, a, 0]))], 0xffdcae);
    draw(b, 'cloth', [bar([0, H + 0.8, 0], [0, H + 14, 0], 0.05, 5)], PAPER, true); draw(b, 'paint', [0, 90, 180, 270].map((a) => sp(Math.cos(a * Math.PI / 180) * (R + 0.35), H, Math.sin(a * Math.PI / 180) * (R + 0.35), 0.24, 12)), TEAL);
    kinds.forEach(([k, c], i) => b.at([0, 0, 0], i * 90, () => b.at([R, 0, 0], 0, () => {
      cutout(b, k, 1.5, c);
      draw(b, 'cloth', [[0.95, 0], [-0.5, 0.85], [-0.5, -0.85]].map(([x, z]) => bar([x!, 0, z!], [0, H - 0.1, 0], 0.028, 4)), PAPER); draw(b, 'paint', [sp(0, H * 0.55, 0, 0.22, 10), sp(0, H * 0.7, 0, 0.17, 10)], [TEAL, ROSE, GREEN, BLUE][i], true);
    })));
  });
  b.way([0, 0.02, 0], { on: id, tol: R + 1.5, note: 'crib mobile' });
}

/** Cassette tape lying flat, top centre at the origin. */
function cassette(b: Builder, w: number, tint: number, label: string): void {
  const h = w * 0.15, d = w * 0.64;
  draw(b, 'plastic', [cb(0, -h / 2, 0, w, h, d, 0.05), cb(0, -h / 2, d * 0.36, w * 0.74, h * 1.16, d * 0.24, 0.03)], tint); draw(b, 'paper', [bx(0, 0.004, -d * 0.12, w * 0.88, 0.012, d * 0.5)], PAPER);
  draw(b, 'plastic', [bx(0, 0.012, -d * 0.06, w * 0.46, 0.012, d * 0.2)], INKY); draw(b, 'porcelain', [-1, 1].map((s) => torus(s * w * 0.15, 0.02, -d * 0.06, w * 0.045, 0.03, [90, 0, 0], 12, 5)), 0xf2f2ee, true);
  draw(b, 'paint', letters(label, w * 0.055, 0.03).map(([g, m]): Part => [g, mat4([0, 0.014, -d * 0.2], [-90, 180, 0]).multiply(m)]), INKY, true);
  block(b, [0, -h / 2, 0], [w, h, d], 'plastic');
}

export function shelfOfNoise(b: Builder, t: Track): void {
  t.go(5.4 + 1.4 + 2.0 + 1.6);
  t.at(571.3, () => {
    cassette(b, 4.6, 0x3a4a52, 'SIDE A'); b.at([0.3, -0.72, 0.1], 7, () => cassette(b, 4.6, 0x8a6a4a, '')); b.at([-0.2, -1.44, 0], -9, () => cassette(b, 4.6, 0x2f6b4c, ''));
    b.way([0, 0.02, 0], { tol: 0.9, note: 'tapes' });
  });
  t.go(3.2);
  t.at(570.9, () => {
    b.model('boombox', [0, 0, 0], { scale: 9, rot: 180, collide: 'none' }); block(b, [0, 1.18, 0], [6.4, 2.38, 1.6], 'plastic'); block(b, [0, 2.75, -0.15], [2.6, 0.18, 0.3], 'plastic'); for (const x of [-1.25, 1.25]) block(b, [x, 2.55, -0.15], [0.16, 0.4, 0.3], 'plastic', 0, { noGrab: true });
    b.way([-1.9, 2.4, 0], { tol: 0.6, note: 'boombox' });
  });
  t.go(3.9);
  t.at(571.2, () => {
    b.model('tv', [0, 0, 0], { scale: 9, rot: 180, collide: 'box', surface: 'plastic' });
    // Test card on the screen.
    b.at([0.29, 2.1, -2.03], 180, () => { const bars = [0xd8d4c4, 0xd8c040, 0x40b8b8, 0x50a850, 0xa860a0, 0x4060b0]; bars.forEach((c, i) => draw(b, 'glow', [bx(-1.35 + i * 0.54, 0.38, 0, 0.53, 1.66, 0.02)], (((c >> 16) * 0.42) << 16) | ((((c >> 8) & 255) * 0.42) << 8) | ((c & 255) * 0.42))); draw(b, 'glow', [bx(0, -0.8, 0, 3.23, 0.64, 0.02)], 0x2c3a40); });
    // Maker's plate over the lettering on the scan.
    b.at([-1.74, 3.66, -2.1], 180, () => { draw(b, 'brass', [cb(0, 0, 0, 0.96, 0.38, 0.1, 0.02)], BRASS); draw(b, 'paint', letters('NORTH', 0.1, 0.025).map(([g, m]): Part => [g, mat4([0, -0.075, 0.055]).multiply(m)]), INKY, true); });
    b.light([0.29, 2.1, -2.7], 0x8fd8e0, 2.4, 0.6);
    draw(b, 'steel', [bar([0.2, 4.1, 1.4], [2.0, 7.2, 1.2], 0.035, 5), bar([-0.2, 4.1, 1.4], [-2.2, 6.8, 1.5], 0.035, 5), cy(0, 4.2, 1.4, 0.5, 0.2, 'y', 16)], 0xc8ccd0);
    b.way([0.4, 4.16, -0.4], { tol: 0.9, note: 'television' });
  });
}

/** Typewriter: rows of keys as stairs, the page in it as a slope. Front edge at z = 0. */
export function typewriter(b: Builder, t: Track): void {
  t.go(2.1 + 2.0);
  t.at(574.6, () => {
    const W = 9.4, enamel = 0x2f6b56;
    b.way([0.2, 1.22, 0.75], { tol: 0.45, note: 'space bar' }); b.way([0.48, 2.2, 2.64], { tol: 0.5, note: 'keys' }); b.way([0.1, 3.12, 4.48], { tol: 0.5, note: 'keys' });
    b.way([0.2, 3.32, 6.0], { tol: 0.6 }); b.way([0.2, 4.48, 7.9], { tol: 0.4, note: 'roller' });
    // Body: base, sloping cheeks, deck.
    draw(b, 'paint', [cb(0, 0.35, 4.6, W + 0.6, 0.7, 9.4, 0.14), cb(0, 2.0, 6.1, W - 1.2, 2.6, 2.6, 0.2), cb(0, 2.6, 7.9, W - 0.6, 1.3, 2.2, 0.16), ...[-1, 1].flatMap((s) => [cb(s * (W / 2 - 0.1), 1.35, 3.0, 0.6, 1.0, 5.4, 0.12, [-15, 0, 0]), cb(s * (W / 2 - 0.1), 2.0, 6.6, 0.6, 2.7, 3.2, 0.14)])], enamel);
    draw(b, 'brass', [...letters('CORVID', 0.36, 0.07).map(([g, m]): Part => [g, mat4([0, 3.32, 5.4], [-90, 180, 0]).multiply(m)]), bx(0, 0.36, -0.12, W * 0.9, 0.06, 0.02)], BRASS, true);
    block(b, [0, 0.35, 4.6], [W + 0.6, 0.7, 9.4], 'metal'); block(b, [0, 2.0, 6.1], [W - 0.4, 2.6, 2.6], 'metal'); block(b, [0, 2.0, 7.9], [W - 0.6, 2.5, 2.2], 'metal'); for (const s of [-1, 1]) block(b, [s * (W / 2 - 0.1), 1.35, 3.0], [0.6, 1.0, 5.4], 'metal', [-15, 0, 0]);
    // Keys.
    const rows = ['XCVBNM9', 'ASDFGHKL', 'WERTYUIOP', '12798765'], caps: Part[] = [], rings: Part[] = [], stems: Part[] = [], marks: Part[] = [];
    b.slab([0, 1.2, 0.75], [5.2, 0.22, 0.6], 'porcelain', { tint: PAPER, chamfer: 0.08, surface: 'plastic' }); stems.push(cb(-1.8, 0.9, 0.8, 0.12, 0.5, 0.12), cb(1.8, 0.9, 0.8, 0.12, 0.5, 0.12));
    rows.forEach((row, r) => {
      const y = 1.72 + r * 0.46, z = 1.72 + r * 0.92, n = row.length, x0 = -((n - 1) * 0.96) / 2;
      [...row].forEach((ch, i) => { const x = -x0 - i * 0.96; caps.push(cy(x, y - 0.05, z, 0.36, 0.1, 'y', 18)); rings.push(torus(x, y - 0.04, z, 0.37, 0.05, [90, 0, 0], 20, 5)); stems.push(bx(x, y - 0.5, z + 0.1, 0.09, 0.9, 0.09)); if (!'5683'.includes(ch)) for (const [g, m] of letters(ch, 0.22, 0.045)) marks.push([g, mat4([x, y + 0.006, z - 0.16], [-90, 180, 0]).multiply(m)]); });
      for (let i = 0; i < n; i++) b.collider({ t: 'cyl', r: 0.41, hh: 0.07 }, [x0 + i * 0.96, y - 0.07, z], 0, 'plastic');
      block(b, [0, y - 0.55, z], [n * 0.96, 0.16, 0.5], 'metal', 0, { noGrab: true });
    });
    draw(b, 'porcelain', caps, 0xf6efdc); draw(b, 'steel', rings, 0xc9ccc8); draw(b, 'steel', stems, 0x6a7276, true); draw(b, 'paint', marks, INKY, true);
    b.model('teddyrat', [3.4, 3.3, 5.6], { scale: 11, rot: 150, collide: 'none' });
    // Type bars, fanned out in their basket.
    draw(b, 'steel', Array.from({ length: 21 }, (_, i) => { const a = (-60 + i * 6) * Math.PI / 180; return bar([Math.sin(a) * 2.6, 3.34, 6.9 - Math.cos(a) * 1.4], [Math.sin(a) * 0.5, 3.5, 7.0], 0.045, 4); }), 0xb8bec0, true);
    // Carriage: roller, knobs, return lever.
    const pz = 7.9, py = 3.85;
    draw(b, 'plastic', [cy(0, py, pz, 0.62, W + 1.4, 'x', 28)], 0x26282a); draw(b, 'steel', [cy(W / 2 + 0.9, py, pz, 0.5, 0.5, 'x', 20), cy(-W / 2 - 0.9, py, pz, 0.5, 0.5, 'x', 20), cb(0, py - 0.55, pz + 0.7, W + 1.8, 0.4, 0.5, 0.06), bar([-W / 2 - 0.4, py + 0.4, pz - 0.2], [-W / 2 - 1.5, py + 1.0, pz - 1.6], 0.1, 8), cy(0, py + 0.3, pz - 0.62, 0.05, W, 'x', 8)], 0xc4c9ca);
    block(b, [0, py, pz], [W + 1.3, 0.9, 0.95], 'plastic'); block(b, [0, py + 0.32, pz], [W + 1.3, 0.6, 0.55], 'plastic');
    // The page: a slope with somebody's letter on it.
    const PL = 7.4, ang = 41, Pw = 5.8;
    b.at([0, py + 0.5, pz + 0.25], [-ang, 0, 0], () => {
      b.slab([0, 0, PL / 2], [Pw, 0.08, PL], 'paper', { tint: 0xfdf6e4, chamfer: 0 }); draw(b, 'steel', [bar([-Pw / 2 - 0.2, -0.12, PL * 0.62], [Pw / 2 + 0.2, -0.12, PL * 0.62], 0.05, 6), bar([-1.6, -0.12, 0.2], [-1.6, -0.12, PL * 0.66], 0.05, 6), bar([1.6, -0.12, 0.2], [1.6, -0.12, PL * 0.66], 0.05, 6)], 0xc4c9ca);
      const lines = ['DEAR SKY', 'ON MY WAY UP', 'DO NOT WAIT', 'KEEP A LIGHT ON'], ink: Part[] = [];
      lines.forEach((l, i) => { for (const [g, m] of letters(l, i ? 0.21 : 0.3, 0.045)) ink.push([g, mat4([0, 0.006, PL - 1.25 - i * 1.15], [-90, 180, 0]).multiply(m)]); });
      draw(b, 'paint', ink, 0x2a2a30, true);
      b.way([0.3, 0.02, 1.6], { tol: 0.8, note: 'the page' }); b.way([0.3, 0.02, PL - 0.4], { tol: 0.6 });
    });
  });
}
export function gallery(b: Builder, t: Track): void {
  // Pictures that hang from nothing much.
  t.go(8.15 + 5.4 + 2.5);
  ([[0, 584.9, 0.5, 3.0, 2.3, 0xa8cfd8, 0x6f9f78, 0xf4d27a], [3.4, 586.9, -1.2, 2.6, 3.2, 0xe8c9a0, 0x9a7a5a, 0xe88a5a], [3.4, 588.8, 0.6, 3.2, 2.2, 0x5a6f98, 0x33506a, 0xf4efd8]] as const).forEach(([d, y, dx, w, h, sky, hill, sun]) => { t.go(d); t.at(y, () => { picture(b, w, h, () => landscape(b, w, h, sky, hill, sun), 0.66); b.way([0, 0.02, 0], { tol: 0.55, note: 'picture frame' }); }, 0, dx); });
}

export function record(b: Builder, t: Track): void {
  t.go(0.4 + 2.4 + 4.3);
  const y = 589.6;
  t.at(y, () => {
    b.slab([0, 0, 0], [9.8, 1.7, 8.6], 'finewood', { tint: 0xe8b888, chamfer: 0.1 }); draw(b, 'brass', [cb(0, -0.18, 0, 9.86, 0.08, 8.66, 0.02), ...[-3.8, 3.8].flatMap((x) => [-3.2, 3.2].map((z) => cy(x, -1.95, z, 0.42, 0.5, 'y', 16, 1.2)))], BRASS);
    draw(b, 'paint', [bx(0, 0.004, 0, 9.3, 0.012, 8.1)], 0x3a3632);
    // Arm, resting beside the way across.
    draw(b, 'steel', [cy(3.9, 0.3, 2.9, 0.5, 0.6, 'y', 20), cy(3.9, 0.75, 2.9, 0.3, 0.4, 'y', 16), bar([3.9, 0.85, 3.6], [3.9, 0.85, 2.4], 0.16, 12), bar([3.9, 0.85, 2.4], [3.3, 0.72, -0.4], 0.09, 8), bar([3.3, 0.72, -0.4], [2.5, 0.5, -1.5], 0.09, 8), cb(2.35, 0.42, -1.75, 0.36, 0.2, 0.62, 0.05, [0, 35, 0]), cy(3.9, 0.85, 3.8, 0.34, 0.5, 'z', 16)], 0xd8dcd8);
    b.collider({ t: 'cyl', r: 0.5, hh: 0.5 }, [3.9, 0.5, 2.9], 0, 'metal'); 
    draw(b, 'brass', [cy(-4.1, 0.14, -3.2, 0.42, 0.28, 'y', 22), cy(-4.1, 0.14, -1.9, 0.42, 0.28, 'y', 22)], BRASS); for (const z of [-3.2, -1.9]) b.collider({ t: 'cyl', r: 0.42, hh: 0.14 }, [-4.1, 0.14, z], 0, 'metal'); draw(b, 'glow', [sp(-4.1, 0.08, -0.6, 0.09, 8)], 0x35f0a0, true);
    b.way([0.2, 0.02, -3.75], { tol: 0.5, note: 'record player' });
  });
  const disc = b.mover('record', t.p(y + 0.3), { k: 'spin', axis: [0, 1, 0], period: -6.5 }, () => {
    draw(b, 'steel', [cy(0, -0.2, 0, 3.3, 0.18, 'y', 48)], 0xb8bcb8); draw(b, 'plastic', [cy(0, -0.06, 0, 3.15, 0.1, 'y', 56)], 0x17171a);
    draw(b, 'plastic', [1.45, 1.8, 2.15, 2.5, 2.85].map((r) => torus(0, -0.012, 0, r, 0.02, [90, 0, 0], 56, 4)), 0x3a3a40, true); draw(b, 'paper', [cy(0, 0.0, 0, 1.12, 0.02, 'y', 36)], TEAL);
    draw(b, 'paint', letters('SLOW SONGS', 0.13, 0.028).map(([g, m]): Part => [g, mat4([0, 0.014, -0.5], [-90, 180, 0]).multiply(m)]), PAPER, true); draw(b, 'paint', [bx(0, 0.013, 0.62, 0.9, 0.008, 0.05), bx(0, 0.013, 0.76, 0.6, 0.008, 0.05)], PAPER, true); draw(b, 'steel', [cy(0, 0.08, 0, 0.07, 0.24, 'y', 10, 0.7)], 0xe0e4e0);
    // Shine that turns with it, so the speed can be read.
    draw(b, 'plastic', [20, 200].map((a) => cb(Math.cos(a * Math.PI / 180) * 2.1, -0.008, Math.sin(a * Math.PI / 180) * 2.1, 1.7, 0.012, 0.16, 0.002, [0, -a, 0])), 0x50505a);
    b.collider({ t: 'cyl', r: 3.25, hh: 0.15 }, [0, -0.15, 0], 0, 'plastic');
  });
  b.way([0, 0.02, 0], { on: disc, tol: 2.9, note: 'record' });
  t.at(y, () => { b.way([-0.6, 0.02, 3.75], { tol: 0.5 }); });
}

export function toys(b: Builder, t: Track): void {
  // Xylophone, played by walking.
  t.go(4.3 + 1.9 + 4.0);
  t.at(590.4, () => {
    const cols = [0x6f9fc0, 0x63b0a0, 0x9cc07a, 0xe2c25e, 0xe0a066], n = 5, L = (i: number) => 4.9 - i * 0.5;
    cols.forEach((c, i) => { const z = -4.0 + i * 2.0, y = i * 0.62; b.slab([0, y, z], [L(i), 0.2, 0.86], 'paint', { tint: c, chamfer: 0.05, surface: 'metal' }); draw(b, 'steel', [-1, 1].map((s) => sp(s * L(i) * 0.36, y + 0.02, z, [0.13, 0.08, 0.13], 10)), 0xe0e4e4, true); });
    for (const s of [-1, 1]) b.plank([s * 1.75, -0.62, -5.0], [s * 1.02, 0.62 * (n - 1) + 0.12, 5.0], 0.4, 0.4, 'finewood', { tint: 0xffdcae });
    for (const [z, y] of [[-4.6, -1.0], [4.6, 2.0]] as const) b.box([0, y, z], [z < 0 ? 4.1 : 2.6, 0.34, 0.5], 'finewood', { tint: 0xffdcae });
    draw(b, 'finewood', [bar([2.9, 1.9, -1.0], [1.2, 3.4, 2.4], 0.08, 8)], 0xffe2b8, true); draw(b, 'paint', [sp(1.15, 3.45, 2.5, 0.34, 16)], TEAL, true);
    cols.forEach((_, i) => { if (i % 2 === 0) b.way([0, i * 0.62 + 0.01, -4.0 + i * 2.0], { tol: 0.45, note: 'xylophone' }); });
  });
  // Three pieces of a puzzle nobody finished.
  t.go(4.4 + 2.2 + 1.2);
  t.at(593.7, () => { b.at([0, 0, 0], [3, 12, -3], () => jigsaw(b, 2.4, [1, -1, 1, 0], 0xcbb48a, 0x9fc4cf)); b.way([0, 0.02, 0], { tol: 0.8, note: 'jigsaw' }); }, 0, 0.4);
  t.go(4.8);
  const jig = b.mover('jigsaw', t.p(594.6, -0.7), { k: 'bob', amp: [1.1, 0.2, 0], period: 5.4 }, () => jigsaw(b, 2.3, [-1, 1, -1, 1], 0xcbb48a, 0xb9cf9a), -t.a - 20);
  b.way([0, 0.02, 0], { on: jig, tol: 0.9, note: 'jigsaw' });
  t.go(4.7);
  t.at(595.5, () => { b.at([0, 0, 0], [-4, 38, 2], () => jigsaw(b, 2.3, [1, 0, -1, 1], 0xcbb48a, 0xe2c79a)); b.way([0, 0.02, 0], { tol: 0.8, note: 'jigsaw' }); }, 0, 0.6);
  // Umbrella: one more bounce.
  t.go(1.2 + 2.0 + 2.9);
  t.at(595.4, () => { b.at([0, 0, 0], [3, 10, -2], () => umbrella(b, 2.8, GREEN, 0xefe3c4, 14.6)); b.way([0, 0, -0.6], { via: 'bounce', tol: 1.5, note: 'umbrella' }); });
  // Toy chest under the hatch.
  t.go(2.8 + 1.9 + 2.0);
  t.at(599.6, () => {
    floorboards(b, 7.2, [[-1.9, 2.6], [-2.3, 3.0], [-1.7, 2.4], [-2.6, 2.9], [-2.0, 2.2]]);
    b.model('treasure', [0, 0, 0], { scale: 5.2, rot: 180, collide: 'box', surface: 'wood' });
    b.way([0, 3.24, 0], { tol: 0.9, note: 'chest' });
  });
}

/** Marble doorstep of the next section. Its top centre is that section's entry. */
export function doorstep(b: Builder): void {
  const i = SECTIONS.findIndex((s) => s.id === b.section.id), E: V3 = SECTIONS[i + 1]?.entry ?? FINISH;
  b.at(E, -Math.atan2(E[2], E[0]) * 180 / Math.PI, () => {
    b.slab([0, 0, 0], [5.2, 0.4, 4.4], 'marble', { tint: 0xfff6e8, chamfer: 0.08 }); b.slab([0, -0.4, 0], [4.6, 0.4, 3.8], 'marble', { tint: 0xf0e2cc, chamfer: 0.08 });
    draw(b, 'finewood', [cb(-2.75, -0.1, 0, 0.3, 0.7, 5.0, 0.05), cb(2.75, -0.1, 0, 0.3, 0.7, 5.0, 0.05), cb(0, -0.1, -2.4, 5.8, 0.7, 0.3, 0.05)], 0xe8c098); block(b, [0, -0.12, -2.4], [5.8, 0.62, 0.3], 'wood');
    draw(b, 'brass', [-1.6, 1.6].map((x) => cb(x, 0.0, -2.42, 0.7, 0.74, 0.34, 0.03)), BRASS, true);
    // Grass from the garden above has started to come in.
    draw(b, 'grass', [[-2.1, 1.6, 0.5], [2.2, 1.0, 0.6], [-2.3, -0.4, 0.4], [1.7, 1.9, 0.4]].map(([x, z, r], i): Part => put(lump(30 + i, 0.3), [x!, 0, z!], [0, i * 60, 0], [r!, r! * 0.34, r!])), 0xc4dc98);
    b.way([0, 0, -0.6], { tol: 1, note: 'hatch' }); b.way([0, 0, 0], { tol: 1, note: 'marble doorstep' });
  });
}
