// The climb through Tin Town, in order. Everything the player stands on is placed here.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import {
  type Bar, bars, brickBlock, bricks, C, deck, door, fence, flatDoor, flight, halfBus, island, laundry, ROOFS, roofTank, satDish, scaffold, shack, shackRoof,
  type ShackOpts, sign, stall, text, windowUnit, wire,
} from './parts.ts';
import { cord, D2R, facing, group, mix, prefab, put, surf, tinSheet } from './prefab.ts';

const K = 0.14;

export function route(b: Builder): void {
  street(b);
  rooftops(b);
  building(b);
  pylon(b);
  loose(b);
  secondTurn(b);
  finish(b);
  road(b);
  pitch(b);
  flatRoof(b);
}

// ---- places that catch a fall, each with a way back ----

/** A piece of road under the doors and the stairs. Its near end is a jump away from the high deck of the pylon. */
function road(b: Builder): void {
  const a: V3 = [-9.4, 24.1, -27.2], z: V3 = [14, 24.1, -33.2], c = mix(a, z, 0.5), L = Math.hypot(z[0] - a[0], z[2] - a[2]);
  b.at(c, facing(a, z), () => {
    b.slab([0, 0, 0], [8, 0.4, L], 'asphalt', { tint: 0xf6f0e6, chamfer: 0.05 });
    for (const s of [-1, 1]) { b.slab([s * 3.55, 0.13, 0], [0.9, 0.3, L - 0.5], 'concrete', { tint: 0xf0e8da }); }
    group(b, 'road', [0, 0, 0], 0, (g) => {
      for (let i = 0; i < 7; i++) if (i !== 4) g.box([0, 0.006, -L / 2 + 1.6 + i * 3.4], [0.14, 0.01, 1.7], 'paint', { tint: 0xe4dcc0, chamfer: 0, detail: true });
      for (let i = 0; i < 6; i++) g.box([-2.6 + i * 1.04, 0.006, 3.2], [0.56, 0.01, 2.5], 'paint', { tint: 0xe4dcc0, chamfer: 0, detail: true });
      g.box([0, -0.62, 0], [6.6, 0.9, L - 1.6], 'gravel', { solid: false, tint: 0xe8d2b4, chamfer: 0.2 }); g.box([0.4, -1.3, -1], [4.4, 0.8, L * 0.6], 'dirt', { solid: false, tint: 0xb89a7e, chamfer: 0.18 });
      g.rod([1.8, -0.9, -L / 2 - 1.1], [1.8, -0.9, L / 2 + 0.8], 0.24, 'concrete', { solid: false, segs: 10 });
      for (let i = 0; i < 10; i++) { const e = i % 2 ? 1 : -1; g.box([-3.6 + i * 0.8, -0.12, e * (L / 2 + 0.15)], [0.7, 0.26, 0.5 + (i % 3) * 0.25], 'asphalt', { solid: false, chamfer: 0, rot: [0, (i % 5) * 9, 0] }); }
      g.rod([3.5, 0.1, 5.4], [3.5, 3.0, 5.4], 0.05, 'paint', { tint: C.iron, solid: false }); sign(g, [3.42, 2.7, 5.4], -90, ['NO WAY UP'], { size: 0.3, board: C.sea, ink: C.cream });
    });
    b.model('roadbarrier', [-1.6, 0, -L / 2 + 5.2], { rot: 80, collide: 'box' }); b.model('tyre', [1.5, 0.09, -2], { rot: [90, 0, 0], collide: 'none' });
  });
}

/** A football pitch from behind the houses, under the hanging shack. The stall and then the garden are the way back. */
function pitch(b: Builder): void {
  b.at([29.6, 38.7, 8.4], 8, () => {
    const w = 11.5, d = 13;
    island(b, 'pitch', w, d, 3.0, { top: 'concrete', tint: 0xb9d6c8 });
    group(b, 'pitchbits', [0, 0.012, 0], 0, (g) => {
      const line = (x: number, z: number, lx: number, lz: number) => g.box([x, 0, z], [lx, 0.012, lz], 'paint', { tint: 0xf2ecd8, chamfer: 0, solid: false });
      line(0, 5.9, 10.4, 0.1); line(0, -5.9, 10.4, 0.1); line(5.15, 0, 0.1, 11.8); line(-5.15, 0, 0.1, 11.8); line(0, 0, 10.3, 0.1); line(0, 3.6, 5, 0.1); line(2.5, 4.7, 0.1, 2.3); line(-2.5, 4.7, 0.1, 2.3);
      for (let i = 0; i < 16; i++) { const q = (i / 16) * Math.PI * 2; g.box([Math.cos(q) * 1.5, 0, Math.sin(q) * 1.5], [0.6, 0.012, 0.1], 'paint', { tint: 0xf2ecd8, chamfer: 0, detail: true, rot: -(q / D2R) - 90 }); }
      for (const x of [-1.6, 1.6]) g.rod([x, 0, 5.8], [x, 2.1, 5.8], 0.05, 'paint', { tint: C.white, solid: false }); g.rod([-1.6, 2.1, 5.8], [1.6, 2.1, 5.8], 0.05, 'paint', { tint: C.white, solid: false });
      for (let i = 0; i <= 8; i++) g.box([-1.6 + i * 0.4, 1.05, 6.1], [0.02, 2.1, 0.02], 'cloth', { tint: C.bone, detail: true, rot: [14, 0, 0] }); for (let i = 1; i < 5; i++) g.box([0, i * 0.42, 6.3 - i * 0.1], [3.2, 0.02, 0.02], 'cloth', { tint: C.bone, detail: true });
      g.ball([-1.1, 0.12, 2.6], 0.12, 'plastic', { tint: C.cream, segs: 10, solid: false });
      for (const [x, z] of [[-2.6, -5.4], [-3.0, -5.3]] as const) g.box([x, 0.22, z], [0.3, 0.42, 0.3], 'cloth', { tint: x > -2.8 ? C.teal : C.marigold, solid: false, chamfer: 0.08 });
    });
    b.model('trashcan', [4.6, 0, 5.2], { rot: 100, collide: 'box', surface: 'metal' });
  });
}

/** A flat roof under the last stretch. A beam runs down to the shade cloth and on to the fire escape. */
function flatRoof(b: Builder): void {
  const c: V3 = [-6, 65.2, -16.6], w = 14, d = 10;
  b.at(c, 24, () => {
    b.slab([0, 0, 0], [w, 0.4, d], 'concrete', { tint: 0xf2dcc0, chamfer: 0.04 });
    for (const s of [-1, 1]) b.box([0, 0.14, s * (d / 2 - 0.12)], [w, 0.3, 0.24], 'brick', { chamfer: 0 });
    b.box([w / 2 - 0.12, 0.14, 0], [0.24, 0.3, d], 'brick', { chamfer: 0 });
    group(b, 'flatroof', [0, 0, 0], 0, (g) => {
      g.box([0.5, -0.75, 0.3], [w - 2.2, 1.1, d - 2], 'brick', { solid: false, chamfer: 0 }); g.box([1.4, -1.6, -0.6], [w - 6, 0.9, d - 5], 'brick', { solid: false, chamfer: 0, tint: 0xf0d8c8 });
      for (const x of [-6, -2, 2, 6]) g.box([x, -0.32, 0], [0.3, 0.3, d + 0.7], 'concrete', { solid: false, chamfer: 0 });
      for (let i = 0; i < 9; i++) g.rod([-7 + i * 1.7, -0.3, -d / 2], [-7 + i * 1.7 + 0.1, -0.45 - (i % 3) * 0.2, -d / 2 - 0.8], 0.016, 'rust', { detail: true, segs: 4 });
      // Skylight and pigeon loft.
      g.box([1.2, 0.18, 1.6], [2.0, 0.36, 1.5], 'concrete', { solid: true, chamfer: 0.02 }); g.box([1.2, 0.39, 1.6], [1.8, 0.05, 1.3], 'glow', { tint: 0x7a5a30, solid: false, chamfer: 0 });
      g.box([4.6, 0.85, -2.8], [2.2, 1.7, 1.6], 'bluewood', { solid: true, chamfer: 0 }); g.box([4.6, 1.78, -2.7], [2.6, 0.07, 2.1], 'rust', { solid: true, tint: 0xe6b48f, rot: [8, 0, 0], chamfer: 0 });
      for (let i = 0; i < 6; i++) { const x = 3.9 + (i % 3) * 0.68, y = 0.65 + Math.floor(i / 3) * 0.55; g.box([x, y, -1.99], [0.32, 0.3, 0.02], 'paint', { tint: C.dark, detail: true, chamfer: 0 }); if (i % 2) g.ball([x, y - 0.06, -1.94], 0.09, 'plastic', { tint: C.bone, detail: true, segs: 6 }); }
    });
    put(b, roofTank(C.sky), [-3.2, 0, -3.4], 20); put(b, satDish(0.6), [5.8, 1.0, 3.6], [-30, 200, 0], { solid: false });
    b.model('monobloc', [-2.2, 0, 2.2], { rot: 150, collide: 'none' });
    b.plank([-w / 2 + 0.2, 0.05, 2.2], [-w / 2 - 9.6, -2.3, 5.2], 0.6, 0.14, 'beam', { tint: 0xf0dcc0 });
  });
}

// ---- 0 to 4 m: run, jump, climb a ledge, sprint a gap ----
function street(b: Builder): void {
  b.way([0, 0, 33], { note: 'street' });
  // Pallets with a sack on top, half on the kerb.
  const y = 0.82;
  group(b, 'pallets', [-2.5, 0, 28.6], 4, (g) => {
    for (let i = 0; i < 5; i++) {
      const h = i * 0.155;
      for (let k = 0; k < 7; k++) g.box([-0.9 + k * 0.3, h + 0.135, 0], [0.24, 0.025, 1.7], 'planks', { chamfer: 0, solid: false, detail: i < 4 && k > 0 && k < 6 });
      for (const z of [-0.78, 0, 0.78]) g.box([0, h + 0.06, z], [2.05, 0.11, 0.12], 'beam', { chamfer: 0, solid: false });
    }
    g.box([0, y - 0.035, 0], [2.15, 0.07, 1.8], 'plywood', { chamfer: 0.01, solid: false });
  });
  b.collider({ t: 'box', h: [1.07, y / 2, 0.9] }, [-2.5, y / 2, 28.6], 4, 'wood');
  b.way([-2.5, y, 28.6], { note: 'pallets' });
  b.model('coveredcar', [-2.75, 0, 23.6], { rot: 180, surface: 'cloth', tint: 0xf0e2c8 });
  b.way([-2.75, 1.41, 23.3], { note: 'covered car', tol: 0.8 });
}

/** Roof point of a shack placed at `p` turned by `rot`. */
const roofAt = (p: V3, rot: number, o: ShackOpts, x: number, z: number): V3 => {
  const c = Math.cos(rot * D2R), s = Math.sin(rot * D2R);
  return [p[0] + x * c + z * s, p[1] + shackRoof(o, z), p[2] - x * s + z * c];
};

// ---- 3 to 7 m: over the roofs ----
function rooftops(b: Builder): void {
  // First shack: the shop that mends kites. Its front faces the street (+X).
  const A: ShackOpts = { w: 6.2, d: 5.2, h: 3.05, slope: 7, roof: ['rust', 0xdfe2df], wall: ['container', 0x86b5ad], wall2: ['corrugated', 0xffffff], awn: C.marigold };
  const pa: V3 = [-7.1, K, 22.6];
  group(b, 'kiteshop', pa, 90, (g) => {
    shack(g, A);
    sign(g, [0.2, 2.72, 2.75], 0, ['KITES MENDED'], { size: 0.34, board: C.cream, ink: 0x2c5f66 });
    // A paper kite as the shop sign, sun-bleached.
    g.at([2.55, 2.75, 3.1], [0, 90, 12], () => { for (const [x, yy, t] of [[-0.24, 0.24, C.marigold], [0.24, 0.24, C.teal], [-0.24, -0.24, C.teal], [0.24, -0.24, C.marigold]] as const) g.box([x, yy, 0], [0.46, 0.46, 0.02], 'cloth', { tint: t, chamfer: 0, solid: false }); });
  });
  b.way(roofAt(pa, 90, A, 0.2, 1.5), { note: 'kite shop roof' });

  // Second house across the alley: low part, then an upper room.
  const B: ShackOpts = { w: 8.2, d: 6, h: 3.0, slope: 4, roof: ['container', 0xc98d68], wall: ['planks', 0xffffff], wall2: ['bluewood', 0xffffff] };
  const pb: V3 = [-9.3, K, 13.4];
  group(b, 'household', pb, 0, (g) => {
    shack(g, B);
    g.at([-2.3, 3.2, 0.2], 0, () => {
      const up: ShackOpts = { w: 3.4, d: 4.4, h: 2.15, slope: 5, over: 0.22, roof: ['rust', 0x9cc3bd], wall: ['plywood', 0xf4e4cc], wall2: ['corrugated', 0xffffff], plain: true };
      shack(g, up);
    });
  });
  b.way(roofAt(pb, 0, B, 1.6, 2.0), { note: 'across the alley' });
  const upper: ShackOpts = { w: 3.4, d: 4.4, h: 2.15, slope: 5, over: 0.22 };
  const pu: V3 = [pb[0] - 2.3, pb[1] + 3.2, pb[2] + 0.2];
  b.way(roofAt(pu, 0, upper, 0.9, -0.3), { note: 'upper room roof' });
  put(b, satDish(0.55), [pu[0] - 0.6, pu[1] + 3.3, pu[2] - 1.6], [-30, 150, 0], { solid: false });
  // Junk on the low roof.
  b.model('tyre', [-6.1, roofAt(pb, 0, B, 3.2, -2.3)[1], 11.2], { rot: [90, 0, 0], collide: 'none' });
  laundry(b, [-5.0, 2.75, 19.5], [-12.6, 2.8, 17.0], { sag: 0.25, colors: [C.cream, C.sky, C.peach, C.white] });

  // Plank over the yard to the water tank.
  const p0: V3 = [-13.0, 5.62, 12.6], p1: V3 = [-19.9, 6.28, 8.7];
  const start = roofAt(pu, 0, upper, -1.3, 0.8);
  b.way(start, { note: 'plank start' });
  b.plank([start[0] + 0.5, start[1] + 0.03, start[2] + 0.3], [p1[0] - 0.25, p1[1] + 0.06, p1[2] - 0.15], 0.62, 0.1, 'planks', { tint: 0xf0dcc0 });
  for (const f of [0.33, 0.66]) { const q = mix(p0, p1, f); b.rod([q[0], K, q[2]], [q[0], q[1] - 0.14, q[2]], 0.07, 'beam', { solid: false }); }
  tankTower(b);
}

function tankTower(b: Builder): void {
  const c: V3 = [-22, 0, 7.5], y = 6.3, rot = 0;
  b.at([c[0], K, c[2]], rot, () => {
    const legs: Bar[] = [], hy = y - K - 0.25;
    for (const x of [-1, 1]) for (const z of [-1, 1]) legs.push([[x * 2.0, 0, z * 2.0], [x * 1.7, hy, z * 1.7], 0.2]);
    for (const [lo, hi] of [[0.4, 3.1], [3.1, hy - 0.1]] as const) for (const s of [-1, 1]) {
      const w0 = 2 - 0.3 * (lo / hy), w1 = 2 - 0.3 * (hi / hy);
      legs.push([[-w0, lo, s * w0], [w1, hi, s * w1], 0.09], [[w0, lo, s * w0], [-w1, hi, s * w1], 0.09], [[s * w0, lo, -w0], [s * w1, hi, w1], 0.09], [[s * w0, lo, w0], [s * w1, hi, -w1], 0.09]);
      legs.push([[-w1, hi, s * w1], [w1, hi, s * w1], 0.12], [[s * w1, hi, -w1], [s * w1, hi, w1], 0.12]);
    }
    bars(b, 'tanklegs', legs, 'beam', 0xffffff);
    deck(b, [0, y - K, 0], 4.7, 4.7);
    group(b, 'tank', [0, y - K, 0], 0, (g) => {
      g.disc([0, 2.7, 0], 1.32, 2.55, 'container', { tint: 0x93b9b4, segs: 22, surface: 'metal' });
      for (const h of [0.2, 0.95, 1.75, 2.55]) g.disc([0, h + 0.05, 0], 1.36, 0.09, 'rust', { segs: 22, solid: false });
      g.disc([0, 3.25, 0], 0.18, 0.62, 'rust', { segs: 22, rBottom: 1.5, solid: false, tint: 0xe8c0a0 });
      g.box([0, 0.1, 0], [2.9, 0.18, 0.2], 'beam', { solid: false }); g.box([0, 0.1, 0.8], [2.2, 0.18, 0.2], 'beam', { solid: false }); g.box([0, 0.1, -0.8], [2.2, 0.18, 0.2], 'beam', { solid: false });
      g.rod([1.38, 0.4, 0.2], [1.38, -4, 0.2], 0.05, 'steel', { tint: C.iron, solid: false });
      for (const s of [-1, 1]) g.rod([s * 0.22 - 0.4, 0, 1.44], [s * 0.22 - 0.4, 3.0, 1.44], 0.022, 'steel', { tint: C.iron, detail: true });
      for (let i = 0; i < 9; i++) g.rod([-0.62, 0.3 + i * 0.32, 1.44], [-0.18, 0.3 + i * 0.32, 1.44], 0.016, 'steel', { tint: C.iron, detail: true });
      g.at([0.72, 1.45, 1.16], [0, 32, 0], () => text(g, 'SOUP', [0, 0, 0], 0.62, C.cream, { depth: 0.03 }));
    });
  });
  b.way([-20.4, y, 8.6], { note: 'tank platform' });
  b.way([-20.6, y, 5.8], { note: 'round the tank' });
  b.way([-23.4, y, 5.9], { note: 'tank platform far corner' });
}

// ---- 6 to 15 m: scaffold, roof, billboard ----
function building(b: Builder): void {
  const c: V3 = [-31.5, K, -2.6], w = 10, d = 9, fh = 3.6, H = K + 3 * fh;
  group(b, 'brickblock', c, 0, (g) => brickBlock(g, w, d, 3, fh, { plaster: 0xffd8a4 }));
  const sz = c[2] + d / 2 + 0.95;
  b.at([c[0] + 0.4, K, sz], 0, () => group(b, 'scaffold', [0, 0, 0], 0, (g) => scaffold(g, 9.6, 1.35, [6.1 - K, 8.3 - K], [[6.1 - K, 0.8, 4.8], [6.1 - K, -1.6, 0.3], [8.3 - K, -4.8, -1.35]], 1.6)));
  const X = c[0] + 0.4;
  b.way([X + 4.0, 6.1, sz], { note: 'scaffold' });
  b.way([X - 0.4, 6.1, sz], { note: 'scaffold gap' });
  b.way([X - 2.2, 8.3, sz], { note: 'scaffold, second deck' });
  b.way([X - 3.6, H, sz - 1.9], { note: 'roof of the brick block' });
  // On the roof: aircon, dishes, chairs, washing.
  b.model('aircon', [c[0] - 3.3, H, c[2] - 1.5], { rot: 90, collide: 'box', surface: 'metal' });
  b.model('monobloc', [c[0] + 3.4, H, c[2] + 2.4], { rot: 215, collide: 'none' });
  b.model('monobloc', [c[0] + 4.1, H, c[2] + 0.9], { rot: 260, collide: 'none' });
  put(b, satDish(0.7), [c[0] - 4.2, H + 1.0, c[2] + 0.6], [-32, 40, 0], { solid: false });
  put(b, roofTank(0x33414f), [c[0] - 4.2, H, c[2] - 3.6], 0);
  laundry(b, [c[0] + 4.7, H + 1.9, c[2] + 4.0], [c[0] + 4.6, H + 1.9, c[2] - 2.6], { sag: 0.2 });
  for (const z of [4.0, -2.6]) b.box([c[0] + 4.65, H + 0.95, c[2] + z], [0.08, 1.9, 0.08], 'beam', { solid: false, chamfer: 0 });
  // Mattress on pallets: the first bounce.
  const m: V3 = [c[0] + 0.2, H + 0.5, c[2] + 0.6];
  group(b, 'mattress', [m[0], H, m[2]], 8, (g) => {
    for (let k = 0; k < 6; k++) g.box([-0.95 + k * 0.38, 0.13, 0], [0.3, 0.03, 2.5], 'planks', { chamfer: 0, solid: false });
    for (const z of [-1, 0, 1]) g.box([0, 0.06, z], [2.3, 0.11, 0.12], 'beam', { chamfer: 0, solid: false });
    g.box([0, 0.33, 0], [2.15, 0.34, 2.45], 'cloth', { tint: 0xdfe4e2, chamfer: 0.09, solid: false });
    for (let i = 0; i < 7; i++) g.box([-0.93 + i * 0.31, 0.335, 0], [0.07, 0.345, 2.4], 'cloth', { tint: C.sky, chamfer: 0.08, detail: true });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) g.ball([-0.75 + i * 0.5, 0.5, -0.95 + j * 0.48], 0.03, 'cloth', { tint: C.sea, detail: true, segs: 6 });
  });
  b.collider({ t: 'box', h: [1.08, 0.25, 1.22] }, [m[0], H + 0.25, m[2]], 8, 'cloth', { bounce: 11, noGrab: true });
  b.way(m, { via: 'bounce', note: 'mattress' });

  // Billboard: a lost-kite notice the size of a house. The catwalk runs along its foot.
  const by = 14.55, bz = c[2] - 3.4;
  b.at([c[0] + 1.6, 0, bz], 0, () => {
    group(b, 'billboard', [0, 0, 0], 0, (g) => {
      for (const x of [-4.4, -1.4, 1.6, 4.6]) { g.box([x, (H + by + 5.2) / 2, -0.75], [0.16, by + 5.2 - H, 0.16], 'steel', { tint: C.iron, solid: false, chamfer: 0 }); g.rod([x, H, -0.75 + 1.7], [x, by - 0.2, -0.72], 0.05, 'steel', { tint: C.iron, solid: false }); }
      g.box([0.1, by + 2.95, -0.6], [10.6, 4.5, 0.1], 'paint', { tint: 0xe9dcb8, chamfer: 0, solid: false });
      for (let i = 0; i < 6; i++) g.box([-4.3 + i * 1.77, by + 2.95, -0.545], [1.74, 4.46, 0.012], 'paper', { tint: [0xeadfbd, 0xe4d6b0, 0xefe5c8][i % 3]!, chamfer: 0, solid: false });
      for (const s of [-1, 1]) { g.box([0.1, by + 2.95 + s * 2.3, -0.55], [10.8, 0.14, 0.2], 'paint', { tint: C.sea, chamfer: 0, solid: false }); g.box([0.1 + s * 5.35, by + 2.95, -0.55], [0.14, 4.7, 0.2], 'paint', { tint: C.sea, chamfer: 0, solid: false }); }
      text(g, 'LOST KITE', [-1.0, by + 4.05, -0.52], 1.08, 0x2c4a55, { far: true, depth: 0.03 });
      text(g, 'REWARD: SOUP', [-1.2, by + 2.15, -0.52], 0.72, 0xc07a18, { far: true, depth: 0.03 });
      // The kite, drawn by someone in a hurry.
      g.at([4.1, by + 3.2, -0.52], [0, 0, 18], () => { for (const [x, y, t] of [[-0.5, 0.5, C.marigold], [0.5, 0.5, 0x2c6f78], [-0.5, -0.5, 0x2c6f78], [0.5, -0.5, C.marigold]] as const) g.box([x, y, 0], [0.96, 0.96, 0.02], 'paper', { tint: t, chamfer: 0, solid: false }); });
      for (const x of [-3.2, 0, 3.2]) { g.rod([x, by + 5.5, -0.6], [x, by + 5.8, 0.6], 0.03, 'steel', { tint: C.iron, detail: true }); g.box([x, by + 5.72, 0.7], [0.5, 0.14, 0.2], 'paint', { tint: C.dark, detail: true, chamfer: 0 }); }
    });
    deck(b, [0.2, by, 0.12], 11.2, 1.25, { joists: false });
    for (const x of [-4.4, -1.4, 1.6, 4.6]) b.box([x, by - 0.2, 0.05], [0.12, 0.14, 1.5], 'steel', { tint: C.iron, solid: false });
  });
  b.way([c[0] + 0.8, by, bz + 0.15], { note: 'billboard catwalk' });
  b.way([c[0] + 6.7, by, bz + 0.1], { note: 'end of the catwalk' });
  b.trigger('view', [c[0] + 6.2, by, bz], 4, 'tintown-view');

  // Hoist: a pallet on ropes that shuttles between the block and the pylon.
  const h0: V3 = [-23.35, by - 0.1, -9.0], h1: V3 = [2.0, 0.25, -4.6];
  const id = b.mover('hoist', h0, { k: 'path', pts: [[0, 0, 0], h1], period: 10, hold: 0.3 }, () => {
    put(b, prefab('hoist', (g) => {
      for (let k = 0; k < 7; k++) g.box([-0.96 + k * 0.32, -0.02, 0], [0.26, 0.04, 2.1], 'planks', { chamfer: 0, solid: false });
      for (const z of [-0.95, 0, 0.95]) g.box([0, -0.1, z], [2.2, 0.12, 0.14], 'beam', { chamfer: 0, solid: false });
      for (const x of [-1, 1]) for (const z of [-0.95, 0.95]) { g.rod([x, -0.05, z], [0, 3.6, 0], 0.018, 'cloth', { tint: 0xd9c6a0, solid: false }); }
      g.rod([0, 3.55, 0], [0, 4.1, 0], 0.05, 'steel', { tint: C.iron, solid: false }); g.ball([0, 4.1, 0], 0.16, 'steel', { tint: C.marigold, solid: false });
      g.collider({ t: 'box', h: [1.1, 0.08, 1.05] }, [0, -0.08, 0], 0, 'wood');
    }), [0, 0, 0], 0);
  }, 23);
  b.way([0, 0, 0], { on: id, note: 'hoist' });
  b.rod([-25.2, by + 4.3, -4.7], [-20.4, by + 4.55, -15.8], 0.02, 'steel', { tint: C.dark, solid: false });
}

// ---- 15 to 34 m: up the outside of the leaning pylon ----
const half = (y: number): number => (y < 15 ? 3.6 - (1.2 * y) / 15 : y < 27 ? 2.4 - (1.15 * (y - 15)) / 12 : 1.25 - (0.7 * (y - 27)) / 14.5);
const PYLON: V3 = [-19, 0, -22];
const PY_ROT: V3 = [0, -31.6, -8];

function pylon(b: Builder): void {
  b.at(PYLON, PY_ROT, () => {
    const L = [0, 4.6, 8.6, 12, 14.85, 18, 20.75, 23.2, 26.85, 29, 30.7, 33.2, 37.2, 41.5], list: Bar[] = [];
    for (let i = 0; i + 1 < L.length; i++) {
      const y0 = L[i]!, y1 = L[i + 1]!, h0 = half(y0), h1 = half(y1), t = y0 < 14 ? 0.22 : y0 < 26 ? 0.17 : 0.13, br = t * 0.52;
      for (const x of [-1, 1]) for (const z of [-1, 1]) list.push([[x * h0, y0, z * h0], [x * h1, y1, z * h1], t]);
      for (const s of [-1, 1]) {
        list.push([[-h1, y1, s * h1], [h1, y1, s * h1], br], [[s * h1, y1, -h1], [s * h1, y1, h1], br]);
        const f = i % 2 ? 1 : -1;
        list.push([[-h0 * f, y0, s * h0], [h1 * f, y1, s * h1], br], [[s * h0, y0, h0 * f], [s * h1, y1, -h1 * f], br]);
        if (y0 < 14 || y0 > 30) list.push([[h0 * f, y0, s * h0], [-h1 * f, y1, s * h1], br], [[s * h0, y0, -h0 * f], [s * h1, y1, h1 * f], br]);
      }
    }
    // Cross arms along local Z: lower, middle (the way out), upper.
    const arm = (y: number, len: number, w: number, up: number) => {
      const hw = half(y);
      for (const s of [-1, 1]) for (const x of [-1, 1]) {
        list.push([[x * w, y - 0.05, s * hw], [x * 0.18, y - 0.05, s * len], 0.1], [[x * hw, y + up, s * hw], [x * 0.12, y + 0.02, s * len], 0.08]);
        for (let k = 1; k < 5; k++) { const z = s * (hw + ((len - hw) * k) / 5), f = k / 5, wx = w + (0.18 - w) * f, uh = up * (1 - f); list.push([[x * wx, y - 0.05, z], [x * (hw + (0.12 - hw) * f), y + uh, z], 0.05]); if (x > 0) list.push([[-wx, y - 0.05, z], [wx, y - 0.05, z], 0.06]); }
      }
    };
    arm(29.0, 6.6, 0.75, -1.5); arm(33.2, 8.6, 0.7, -1.6); arm(37.2, 5.2, 0.5, 1.3);
    bars(b, 'pylon', list, 'container', 0xb9bfae);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at([x * 3.6, 0.35, z * 3.6], [0, 0, 8], () => b.box([0, 0, 0], [1.3, 1.1, 1.3], 'concrete', { chamfer: 0.06 }));

    // Insulator strings and slack, cut wires.
    group(b, 'insulators', [0, 0, 0], 0, (g) => {
      for (const [y, len] of [[29.0, 6.3], [33.2, 8.2], [37.2, 5.0]] as const) for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++) g.disc([0, y - 0.35 - k * 0.2, s * len], 0.13, 0.09, 'porcelain', { tint: 0x7a4a33, segs: 7, detail: true, rBottom: 0.17 });
        g.rod([0, y - 0.1, s * len], [0, y - 1.7, s * len], 0.025, 'steel', { tint: C.iron, detail: true });
      }
      cord(g, [0, 27.4, 6.3], [6, 0.5, 15], 3.5, 0.03, 'paint', C.dark, { segs: 14, detail: false });
      cord(g, [0, 35.6, 5], [0.9, 17.4, 6.9], 0.8, 0.03, 'paint', C.dark, { segs: 10, detail: false });
      g.box([0, 41.7, 0], [0.7, 0.3, 0.7], 'steel', { tint: C.iron, solid: false });
      g.ball([0, 42.05, 0], 0.26, 'glow', { tint: 0xffb347, segs: 12, solid: false });
      // Warning plate, much ignored.
      g.at([0, 4.2, 3.45], 0, () => sign(g, [0, 0, 0], 0, ['DO NOT', 'CLIMB'], { size: 0.42, board: C.marigold, ink: C.dark }));
    });
    b.light([0, 42.05, 0], 0xffa53a, 2.2, 0);

    // Maintenance decks bolted to the outside.
    const bracket = (x: number, y: number, z: number, dx: number, dz: number) => b.rod([x, y - 0.15, z], [x - dx, y - 1.1, z - dz], 0.045, 'steel', { tint: C.iron, solid: false });
    deck(b, [1.05, 15, 3.2], 4.9, 1.5); bracket(-1, 15, 3.8, 0, 1.3); bracket(2, 15, 3.8, 0, 1.3);
    b.way([-0.3, 15, 3.25], { note: 'pylon, first deck' });
    b.way([3.0, 15, 2.95], { note: 'ramp foot' });
    // Cleated ramp up the side.
    b.way([2.95, 16.4, 0.4], { note: 'ramp' });
    b.plank([3.0, 15.02, 2.5], [2.85, 18.02, -2.0], 0.8, 0.08, 'planks', { tint: 0xf0dcc0 });
    for (let i = 1; i < 11; i++) { const q = mix([3.0, 15.02, 2.5], [2.85, 18.02, -2.0], i / 11); b.box([q[0], q[1] + 0.015, q[2]], [0.78, 0.03, 0.06], 'beam', { detail: true, rot: [33.7, 0, 0], chamfer: 0 }); }
    deck(b, [2.5, 18, -2.9], 2.1, 1.9); bracket(2.2, 18, -3.4, 0, -1.2);
    b.way([2.6, 18, -2.75], { note: 'ramp top' });
    deck(b, [-1.95, 18.0, -2.95], 2.3, 1.5, { mat: 'plywood' }); bracket(-1.6, 18, -3.4, 0, -1.2);
    b.way([-1.75, 18.0, -2.95], { note: 'back deck' });
    deck(b, [-2.75, 20.2, -1.1], 1.4, 1.9, { mat: 'planks' }); bracket(-3.2, 20.2, -1, -1.2, 0);
    b.way([-2.75, 20.2, -1.35], { note: 'side deck' });
    b.plank([-2.45, 20.22, -0.2], [-2.3, 20.62, 2.2], 0.34, 0.14, 'plate', { tint: 0xd8d2c0 });
    deck(b, [-1.0, 20.6, 2.85], 3.0, 1.45); bracket(-1.9, 20.6, 3.4, 0, 1.2);
    b.way([-1.75, 20.6, 2.85], { note: 'front deck, lunch break' });
    group(b, 'lunch', [-0.9, 20.6, 3.25], 0, (g) => {
      g.box([-0.95, 0.2, 0.05], [0.5, 0.36, 0.32], 'plastic', { tint: C.sea, chamfer: 0.04, solid: false }); g.box([-0.95, 0.41, 0.05], [0.52, 0.07, 0.34], 'plastic', { tint: C.cream, chamfer: 0.02, solid: false });
      g.rod([-0.45, 0, 0.1], [-0.45, 0.28, 0.1], 0.05, 'steel', { tint: C.steel, detail: true });
      g.box([0.2, 0.06, 0.12], [0.4, 0.12, 0.2], 'cloth', { tint: C.ochre, detail: true });
    });
    deck(b, [1.8, 22.85, 2.55], 1.9, 1.45, { mat: 'plywood' }); bracket(1.6, 22.85, 3.0, 0, 1.2);
    b.way([1.7, 22.85, 2.55], { note: 'crow step' });
  });

  // Painter's cradle, up and down the leaning face.
  let id = '';
  b.at(PYLON, PY_ROT, () => {
    id = b.mover('cradle', [2.75, 24.85, 0.1], { k: 'bob', amp: [0, 1.85, 0], period: 9 }, () => {
      put(b, prefab('cradle', (g) => {
        g.box([0, -0.05, 0], [1.05, 0.1, 2.5], 'plate', { solid: true });
        for (const x of [-0.5, 0.5]) for (const z of [-1.2, 1.2]) g.rod([x, 0, z], [x, x > 0 ? 0.95 : 0.35, z], 0.025, 'paint', { tint: C.marigold, solid: false });
        g.rod([0.5, 0.95, -1.2], [0.5, 0.95, 1.2], 0.03, 'paint', { tint: C.marigold, solid: false }); g.rod([0.5, 0.5, -1.2], [0.5, 0.5, 1.2], 0.02, 'paint', { tint: C.marigold, detail: true });
        for (const z of [-1.2, 1.2]) g.rod([0.2, 0, z], [0.2, 9, z], 0.012, 'steel', { tint: C.dark, solid: false });
        g.rod([0.3, 0, 0.7], [0.3, 0.26, 0.7], 0.12, 'paint', { tint: C.cream, detail: true }); g.rod([0.3, 0.26, 0.7], [0.3, 0.27, 0.7], 0.1, 'paint', { tint: 0x2c8f98, detail: true });
      }), [0, 0, 0], 0);
    });
    b.way([-0.05, 0, -0.1], { on: id, note: 'painter cradle' });
    const bracket = (x: number, y: number, z: number, dx: number, dz: number) => b.rod([x, y - 0.15, z], [x - dx, y - 1.0, z - dz], 0.045, 'steel', { tint: C.iron, solid: false });
    deck(b, [1.7, 26.7, -2.4], 2.0, 1.9); bracket(1.6, 26.7, -2.8, 1, -1);
    b.way([1.6, 26.7, -2.4], { note: 'high deck' });
    b.collider({ t: 'box', h: [0.5, 0.05, 2.7] }, [0, 28.98, -3.9], 0, 'metal'); b.box([0, 28.99, -3.9], [0.9, 0.05, 5.4], 'plate', { solid: false, tint: 0xe2dcc8, chamfer: 0 });
    b.way([-0.1, 29.03, -2.3], { note: 'lower arm' });
    deck(b, [-0.95, 30.95, -5.9], 2.2, 1.9, { mat: 'plywood' });
    for (const [x, z] of [[-1.8, -5.2], [-1.8, -6.6]] as const) b.rod([x, 30.8, z], [-0.3, 33.1, z], 0.03, 'steel', { tint: C.iron, solid: false });
    b.way([-1.3, 30.95, -5.9], { note: 'upper deck' });
    b.box([0, 33.2, -5.0], [0.8, 0.05, 7.4], 'plate', { tint: 0xe2dcc8, chamfer: 0 });
    b.way([-0.05, 33.23, -5.7], { note: 'middle arm' });
    b.way([0, 33.23, -8.2], { note: 'tip of the arm' });
  });
}

// ---- 34 to 50 m: the town comes loose ----
function loose(b: Builder): void {
  // Doors, drifting off after the kite.
  flatDoor(b, [-6.6, 33.9, -29.9], [2, 112, -3], C.teal); b.way([-6.6, 33.95, -29.9], { note: 'first door' });
  flatDoor(b, [-2.3, 34.9, -32.6], [-4, 78, 3], C.peach); b.way([-2.3, 34.95, -32.6], { note: 'second door' });
  const d3 = b.mover('door', [2.3, 35.6, -33.6], { k: 'all', of: [{ k: 'bob', amp: [0.4, 0.3, 0.9], period: 7 }, { k: 'swing', axis: [0, 0, 1], amp: 0.05, period: 5 }] }, () => flatDoor(b, [0, 0, 0], 0, C.cream, { w: 1.5, l: 2.8 }), 88);
  b.way([0, 0, 0], { on: d3, note: 'drifting door' });

  // A doorway with nothing behind it.
  b.at([7.6, 36.2, -33.0], 82, () => {
    island(b, 'porch', 3.4, 3.6, 1.7, { top: 'concrete', tint: 0xf4ead8 });
    group(b, 'doorway', [0, 0, 0.2], 0, (g) => {
      for (const s of [-1, 1]) { bricks(g, [s * 1.15, 1.3, 0], [0.9, 2.6, 0.22], 0xffece0, { solid: true }); g.box([s * 0.66, 1.2, 0], [0.12, 2.4, 0.3], 'beam', { solid: false }); }
      g.box([0, 2.55, 0], [3.2, 0.32, 0.24], 'concrete', { tint: 0xffd8a4, chamfer: 0.02 }); g.box([0, 2.38, 0], [1.4, 0.12, 0.3], 'beam', { solid: false });
      g.at([0.62, 0, 0.1], [0, -108, 0], () => g.at([0.62, 0, 0], 0, () => door(g, 1.2, 2.32, C.sea)));
      g.box([0, 0.02, -0.75], [1.1, 0.03, 0.6], 'cloth', { tint: C.ochre, detail: true });
      text(g, '14', [-0.98, 1.85, -0.13], 0.24, C.cream, { rot: 180 });
      g.rod([0.95, 2.05, -0.16], [0.95, 2.05, -0.34], 0.02, 'steel', { tint: C.iron, detail: true }); g.ball([0.95, 1.98, -0.36], 0.09, 'glow', { tint: 0xffd090, detail: true });
      g.box([1.2, 2.86, 0], [0.9, 0.3, 0.22], 'brick', { chamfer: 0, solid: false, rot: [0, 0, 9] });
    });
  });
  b.way([6.75, 36.2, -33.0], { note: 'number 14' });
  b.way([8.75, 36.2, -32.75], { note: 'through the door' });

  // Stairs to nowhere.
  const s0: V3 = [12.1, 36.45, -31.6], s1: V3 = [17.6, 41.0, -28.3];
  flight(b, s0, s1, 1.9, 'concrete', { tint: 0xffecd4 });
  const yaw = facing(s0, s1);
  b.at(s0, yaw, () => { b.slab([0, 0, -0.75], [2.1, 0.3, 1.6], 'concrete', { tint: 0xffecd4 }); for (const x of [-0.7, 0, 0.6]) b.tube([[x, -0.2, -1.5], [x + 0.1, -0.35, -1.9], [x, -0.8, -2.05]], 0.018, 'rust', { detail: true }); });
  b.at(s1, yaw, () => {
    b.slab([0, 0, 0.85], [2.3, 0.3, 1.8], 'concrete', { tint: 0xf4ead8 });
    b.box([-1.08, 0.55, 0.9], [0.14, 1.1, 1.6], 'concrete', { tint: 0xffcfae, chamfer: 0.02 });
    b.box([0.6, -0.5, 0.4], [0.9, 0.8, 0.8], 'brick', { solid: false });
  });
  b.way([12.0, 36.45, -31.75], { note: 'stairs to nowhere' });
  b.way(mix(s0, s1, 0.5), { note: 'halfway up' });
  b.way([18.3, 41.0, -27.85], { note: 'top of the stairs' });

  // Half a bus.
  const bus: V3 = [26.86, 38.55, -19.85], br = 41;
  b.at(bus, [-9, br, 3], () => {
    put(b, halfBus(8.6), [0, 0, 0], 0);
    b.model('suitcase', [-0.5, 2.92, 1.6], { rot: [0, 90, 0], collide: 'box', surface: 'cloth', scale: 0.8 });
    b.way([0, 2.92, -3.2], { note: 'half a bus' });
    b.way([0.3, 2.92, 3.7], { note: 'front of the bus' });
  });

  yard(b);
}

/** A back garden that left with its fence. The place to breathe. */
function yard(b: Builder): void {
  const c: V3 = [33.2, 42.5, -9.4], rot = 6;
  b.at(c, rot, () => {
    island(b, 'garden', 9, 8.4, 4.2, { tint: 0xf0e8b0 });
    fence(b, [-4.3, 0, 3.9], [-4.3, 0, -3.9], C.cream); fence(b, [4.3, 0, -3.9], [4.3, 0, 3.9], C.cream); fence(b, [-0.2, 0, -4.0], [4.3, 0, -4.0], C.cream); fence(b, [0.6, 0, 4.0], [4.3, 0, 4.0], C.cream);
    group(b, 'gardenbits', [0, 0, 0], 0, (g) => {
      for (let i = 0; i < 7; i++) g.disc([-2.2 + Math.sin(i * 1.3) * 0.25, 0.03, -3.3 + i * 1.1], 0.34, 0.06, 'concrete', { segs: 9, detail: true, tint: 0xf0e2cc });
      // Kennel.
      g.at([2.6, 0, -2.4], -40, () => {
        g.box([0, 0.45, 0], [1.0, 0.9, 1.2], 'bluewood', { chamfer: 0.01 }); quad2(g, 0, 0.4, 0.61);
        for (const s of [-1, 1]) g.box([s * 0.32, 1.05, 0.05], [0.8, 0.05, 1.45], 'rust', { rot: [0, 0, -s * 36], solid: false, tint: 0xe6b48f });
        text(g, 'NO', [0, 0.83, 0.62], 0.12, C.cream);
      });
      // Vegetable bed.
      g.box([2.5, 0.1, 1.6], [2.4, 0.2, 1.3], 'gravel', { solid: false }); for (const s of [-1, 1]) g.box([2.5, 0.12, 1.6 + s * 0.68], [2.5, 0.26, 0.07], 'planks', { solid: false });
      for (let i = 0; i < 12; i++) g.ball([1.55 + (i % 6) * 0.38, 0.3, 1.3 + Math.floor(i / 6) * 0.55], 0.15, 'grass', { tint: i % 3 ? 0xa8cf78 : 0xd8e08a, detail: true, segs: 7 });
      for (const z of [-2.9, 3.3]) g.box([-4.0, 1.2, z], [0.1, 2.4, 0.1], 'beam', { solid: false });
    });
    laundry(b, [-4.0, 2.3, -2.9], [-4.0, 2.3, 3.3], { sag: 0.2, colors: [C.cream, C.marigold, C.sky, C.white] });
    b.model('gnome', [-1.3, 0, 1.7], { rot: 160, collide: 'box' });
    b.model('monobloc', [0.4, 0, -1.2], { rot: 200, collide: 'box', surface: 'plastic' });
    b.way([-2.6, 0, -3.3], { note: 'the garden' });
    b.trigger('odd', [-1.6, 0, -1], 3.5, 'tintown-odd');
    b.way([-0.6, 0, 3.7], { note: 'garden gate' });
  });
}
function quad2(g: Builder, x: number, y: number, z: number): void { g.box([x, y, z], [0.5, 0.62, 0.012], 'paint', { tint: C.dark, chamfer: 0, solid: false }); }

// ---- 43 to 66 m: second turn, high over the street ----
function secondTurn(b: Builder): void {
  // Market stall that floated off: its awning throws you up.
  const st: V3 = [33.6, 41.0, -0.8];
  b.at(st, 188, () => {
    island(b, 'stallbase', 3.8, 3.0, 1.4, { top: 'dirt', tint: 0xf0d6b4 });
    put(b, stall(1, 2.8), [0, 0, 0], 0, { solid: false });
  });
  b.collider({ t: 'box', h: [1.7, 0.12, 1.25] }, [33.6, 43.32, -0.9], [13, 188, 0], 'cloth', { bounce: 11, noGrab: true });
  b.way([33.6, 43.45, -0.9], { via: 'bounce', note: 'stall awning' });

  // Shack hanging at an angle. You climb its roof like a hill.
  const hs: V3 = [32.6, 43.2, 5.6], hr = 160, H: ShackOpts = { w: 5, d: 5.4, h: 2.9, slope: 9, roof: ['container', 0x89aeb2], wall: ['planks', 0xffffff], wall2: ['container', 0xd9c08d], awn: C.marigold };
  let top: V3 = [0, 0, 0], foot: V3 = [0, 0, 0];
  b.at(hs, [15, hr, 0], () => {
    group(b, 'hangshack', [0, 0, 0], 0, (g) => { shack(g, H); for (const x of [-2, 0.4, 2.1]) g.rod([x, 0, -1 + x * 0.4], [x * 1.05, -1.2 - Math.abs(x) * 0.3, -1 + x * 0.4], 0.08, 'beam', { solid: false }); g.tube([[1.6, 0, 1.4], [1.7, -0.9, 1.5], [1.4, -1.7, 1.2]], 0.05, 'plastic', { tint: C.iron, detail: true }); });
    foot = b.point([0.3, shackRoof(H, 2.0), 2.0]); top = b.point([-0.6, shackRoof(H, -2.3), -2.3]);
  });
  b.way(foot, { note: 'hanging shack' });
  b.way(top, { note: 'roof ridge' });
  // A corner of pavement that kept its lamp lit.
  const pv: V3 = [29.0, 48.4, 13.0];
  b.at(pv, -28, () => {
    island(b, 'corner', 3.2, 2.8, 1.5, { top: 'concrete', tint: 0xf4e8d4 });
    b.model('streetlamp', [1.15, 0, -0.9], { rot: 90, collide: 'none' }); b.collider({ t: 'cyl', r: 0.12, hh: 1.9 }, [1.15, 1.9, -0.9], 0, 'metal'); b.light([0.9, 3.55, -0.9], 0xffc98a, 0.9, 0.6);
    b.box([0, -0.02, 1.36], [3.2, 0.2, 0.18], 'concrete', { solid: false, tint: 0xf2eee4 });
    b.model('trashcan', [-1.0, 0, -0.95], { rot: 12, collide: 'box', surface: 'metal' });
  });
  b.way(pv, { note: 'lamp corner' });

  kitchen(b);
}

/** A kitchen corner: climb the counter, the fridge, the cupboard. */
function kitchen(b: Builder): void {
  const c: V3 = [24.9, 49.5, 18.2], rot = 132;
  let pts: V3[] = [];
  b.at(c, rot, () => {
    // Checked lino floor on joists.
    b.box([0, -0.16, 0], [4.2, 0.3, 3.8], 'planks', { solid: true });
    group(b, 'lino', [0, 0, 0], 0, (g) => {
      for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) g.box([-1.8 + i * 0.6, 0.0, -1.55 + j * 0.62], [0.6, 0.02, 0.62], 'plastic', { tint: (i + j) % 2 ? 0xe9dfc4 : 0x6fa39c, chamfer: 0, solid: false });
      g.box([0, 1.55, -1.95], [4.3, 3.1, 0.14], 'cloth', { tint: 0xf3cf86, chamfer: 0.01 }); for (let i = 0; i < 11; i++) for (const z of [-1.875, -2.025]) g.box([-2 + i * 0.4, 1.55, z], [0.07, 3.08, 0.006], 'paint', { tint: C.cream, chamfer: 0, detail: true });
      for (let i = 0; i < 7; i++) g.box([-1.8 + i * 0.6, 1.25, -1.86], [0.57, 0.57, 0.02], 'porcelain', { tint: i % 2 ? 0xf2ead2 : 0xe9b04a, detail: true, chamfer: 0.01 });
      // Counter with sink.
      g.box([-0.9, 0.45, -1.4], [2.3, 0.88, 0.85], 'bluewood', { chamfer: 0.01 }); g.box([-0.9, 0.93, -1.38], [2.4, 0.08, 0.95], 'finewood', { solid: true });
      for (const x of [-1.6, -0.9, -0.2]) g.box([x, 0.45, -0.96], [0.6, 0.7, 0.02], 'paint', { tint: C.cream, detail: true, chamfer: 0.005 });
      g.box([-1.45, 0.975, -1.4], [0.7, 0.02, 0.5], 'steel', { tint: C.steel, detail: true, chamfer: 0 }); g.tube([[-1.45, 0.97, -1.7], [-1.45, 1.3, -1.7], [-1.45, 1.36, -1.58], [-1.45, 1.25, -1.48]], 0.022, 'steel', { tint: C.steel, detail: true });
      // Fridge.
      g.box([0.95, 1.02, -1.35], [1.15, 2.0, 0.95], 'paint', { tint: 0xe9e2cc, chamfer: 0.08 });
      g.box([0.95, 1.36, -0.86], [1.1, 0.03, 0.03], 'paint', { tint: C.soot, detail: true, chamfer: 0 }); for (const y of [1.6, 0.95]) g.box([0.5, y, -0.84], [0.05, 0.4, 0.06], 'steel', { tint: C.steel, detail: true });
      for (const [x, y, t] of [[1.1, 1.7, C.marigold], [1.25, 1.1, C.teal], [0.8, 0.8, C.peach]] as const) g.box([x, y, -0.865], [0.22, 0.28, 0.01], 'paper', { tint: t, detail: true, chamfer: 0, rot: [0, 0, x * 9 - 9] });
      // Wall cupboard, higher than it should be.
      g.box([-0.8, 3.35, -1.55], [2.6, 1.5, 0.95], 'bluewood', { chamfer: 0.015 }); g.box([-0.8, 4.13, -1.5], [2.7, 0.07, 1.1], 'finewood', { solid: true });
      for (const x of [-1.45, -0.15]) { g.box([x, 3.35, -1.06], [1.1, 1.3, 0.03], 'paint', { tint: C.cream, detail: true, chamfer: 0.01 }); g.ball([x + 0.4, 3.0, -1.02], 0.04, 'brass', { tint: 0xe0b04a, detail: true }); }
      g.tube([[-1.7, -0.3, -1.4], [-1.7, -0.9, -1.3], [-1.3, -1.2, -1.2], [-1.3, -1.9, -1.3]], 0.06, 'steel', { tint: C.steel, detail: true });
    });
    b.model('tv', [1.3, 0, 1.1], { rot: 140, collide: 'box', surface: 'plastic' });
    pts = [b.point([0.3, 0.01, 0.7]), b.point([-0.4, 0.97, -1.3]), b.point([0.95, 2.02, -1.25]), b.point([-0.5, 4.17, -1.4])];
  });
  b.way(pts[0]!, { note: 'kitchen floor' });
  b.way(pts[1]!, { note: 'counter' });
  b.way(pts[2]!, { note: 'fridge' });
  b.way(pts[3]!, { note: 'cupboard' });
  poleWalk(b);
}

/** A power pole that forgot which way up it goes: 12 m of round timber over the main street. */
function poleWalk(b: Builder): void {
  const a: V3 = [19.6, 54.1, 23.0], z: V3 = [6.2, 55.6, 31.2];
  b.rod(a, z, 0.25, 'beam', { segs: 14, r2: 0.2 });
  const yaw = facing(a, z);
  b.at(z, yaw, () => {
    b.box([0, -0.3, -0.9], [2.4, 0.13, 0.13], 'beam', { solid: false }); b.box([0, -0.3, -1.8], [1.7, 0.11, 0.11], 'beam', { solid: false });
    for (const x of [-1.05, -0.5, 0.5, 1.05]) b.rod([x, -0.22, -0.9], [x, -0.02, -0.9], 0.045, 'porcelain', { tint: 0xe9e4d6, detail: true, segs: 6 });
    b.tube([[1.05, -0.05, -0.9], [1.4, -1.4, -0.6], [1.2, -3.2, -0.9], [1.7, -4.2, -0.4]], 0.018, 'plastic', { tint: C.dark, detail: true });
    b.tube([[-1.05, -0.05, -0.9], [-1.2, -1.8, -1.3], [-1.6, -2.6, -1.0]], 0.018, 'plastic', { tint: C.dark, detail: true });
    b.rod([0.0, -0.75, -3.2], [0.0, 0.0, -3.2], 0.24, 'paint', { tint: 0x8c9692, solid: false });
  });
  b.way([a[0] - 0.55, a[1] + 0.3, a[2] + 0.34], { note: 'fallen pole' });
  b.way([(a[0] + z[0]) / 2, (a[1] + z[1]) / 2 + 0.24, (a[2] + z[2]) / 2], { note: 'middle of the pole' });
  b.way([z[0] + 0.4, z[1] + 0.21, z[2] - 0.2], { note: 'end of the pole' });

  // Washing machine that still shakes.
  const w = b.mover('washer', [2.6, 56.9, 33.0], { k: 'bob', amp: [0, 1.0, 0], period: 6 }, () => {
    put(b, prefab('washer', (g) => {
      g.box([0, -0.8, 0], [1.7, 1.6, 1.7], 'paint', { tint: 0xeee7d4, chamfer: 0.07 });
      g.rod([0, -0.85, 0.84], [0, -0.85, 0.92], 0.52, 'steel', { tint: C.steel, solid: false, segs: 24 }); g.rod([0, -0.85, 0.9], [0, -0.85, 0.95], 0.4, 'paint', { tint: 0x2a3a44, solid: false, segs: 24 });
      g.box([0, -0.2, 0.86], [1.5, 0.22, 0.03], 'paint', { tint: C.teal, detail: true, chamfer: 0 }); g.rod([0.5, -0.2, 0.86], [0.5, -0.2, 0.93], 0.08, 'plastic', { tint: C.cream, detail: true });
      g.tube([[-0.6, -0.4, -0.85], [-0.7, -1.2, -1.2], [-0.5, -2.2, -1.0], [-0.8, -2.8, -1.3]], 0.05, 'plastic', { tint: C.iron, detail: true });
    }), [0, 0, 0], 0);
  }, 20);
  b.way([0, 0, 0], { on: w, note: 'washing machine' });

  // Laundry ferry: a tin tray of washing that slides along a line.
  const f = b.mover('ferry', [-1.6, 58.0, 33.4], { k: 'path', pts: [[0, 0, 0], [-6.4, 1.4, -1.6]], period: 11, hold: 0.28 }, () => {
    put(b, prefab('ferry', (g) => {
      g.box([0, -0.06, 0], [2.3, 0.12, 1.7], 'rust', { tint: 0xdfe2df }); g.box([0, -0.3, 0], [2.0, 0.4, 1.4], 'rust', { tint: 0xc9d6d4, solid: false });
      for (const s of [-1, 1]) { g.rod([s * 1.05, 0, 0], [s * 1.05, 2.9, 0], 0.03, 'steel', { tint: C.iron, solid: false }); g.rod([s * 1.05, 2.9, -0.1], [s * 1.05, 2.9, 0.1], 0.12, 'steel', { tint: C.marigold, solid: false }); }
      for (const [x, z, t] of [[-0.7, 0.82, C.sky], [0, 0.84, C.marigold], [0.7, 0.82, C.cream], [-0.35, -0.84, C.peach], [0.4, -0.82, C.teal]] as const) g.box([x, -0.32, z], [0.55, 0.55, 0.03], 'cloth', { tint: t, solid: false, chamfer: 0, rot: [z > 0 ? 6 : -6, 0, x * 5] });
    }), [0, 0, 0], 0);
  }, 0);
  b.way([0, 0, 0], { on: f, note: 'laundry ferry' });
  wire(b, [0.8, 61.0, 33.9], [-10.4, 63.0, 31.2], 0.1, 0.025);

  wardrobe(b);
}

function wardrobe(b: Builder): void {
  // Bedroom corner with a wardrobe to climb.
  b.at([-12.6, 59.5, 28.9], 52, () => {
    b.box([0, -0.16, 0], [3.8, 0.3, 3.6], 'planks', { tint: 0xffe8cc }); group(b, 'bedroom', [0, 0, 0], 0, (g) => {
      g.disc([0.2, 0.02, 0.5], 1.2, 0.03, 'velvet', { tint: C.sea, detail: true }); g.disc([0.2, 0.026, 0.5], 0.85, 0.03, 'velvet', { tint: C.cream, detail: true });
      g.box([-0.7, 1.05, -1.2], [1.9, 2.1, 1.0], 'finewood', { tint: 0xffe8cc }); g.box([-0.7, 2.14, -1.18], [2.05, 0.1, 1.15], 'finewood', { solid: true, tint: 0xffe8cc });
      for (const x of [-1.17, -0.23]) { g.box([x, 1.1, -0.69], [0.84, 1.75, 0.03], 'plywood', { tint: 0xffe8cc, detail: true, chamfer: 0.01 }); g.ball([x + (x < -0.7 ? 0.34 : -0.34), 1.1, -0.65], 0.045, 'brass', { tint: 0xe0b04a, detail: true }); }
      for (const [x, z] of [[-1.55, -1.6], [0.15, -1.6], [-1.55, -0.8], [0.15, -0.8]] as const) g.ball([x, 0.02, z], 0.1, 'finewood', { solid: false, segs: 6 });
      g.box([1.65, 1.4, 0.2], [0.12, 2.8, 2.2], 'cloth', { tint: 0x9cc7c0, chamfer: 0.01 }); for (let i = 0; i < 6; i++) for (const x of [1.585, 1.715]) g.box([x, 1.4, -0.72 + i * 0.37], [0.006, 2.78, 0.06], 'paint', { tint: C.cream, chamfer: 0, detail: true }); g.at([1.58, 1.55, 0.2], -90, () => windowUnit(g, [0, 0, 0], 1.0, 1.1, { lit: true, frame: C.cream }));
    });
    b.way([0.5, 0, 0.6], { note: 'bedroom' });
    b.way([-0.6, 2.19, -1.15], { note: 'wardrobe' });
  });
  fireEscape(b);
}

/** Two flights of a fire escape with no wall behind it. */
function fireEscape(b: Builder): void {
  b.at([-19.6, 62.6, 23.4], -58, () => {
    const g0: V3 = [0, 0, 0];
    b.slab(g0, [2.2, 0.12, 2.2], 'plate', { tint: 0xe0dccc });
    flight(b, [0.55, 0, 1.0], [0.55, 2.6, 4.4], 0.95, 'plate', { open: true, tint: 0xd8d2bc });
    b.slab([0, 2.6, 5.4], [2.2, 0.12, 2.0], 'plate', { tint: 0xe0dccc });
    flight(b, [-0.55, 2.6, 4.5], [-0.55, 5.3, 1.1], 0.95, 'plate', { open: true, tint: 0xd8d2bc });
    b.slab([0, 5.3, 0.1], [2.2, 0.12, 2.0], 'plate', { tint: 0xe0dccc });
    group(b, 'fe', [0, 0, 0], 0, (g) => {
      for (const x of [-1.08, 1.08]) for (const z of [-1.05, 1.15, 4.4, 6.35]) g.rod([x, -0.5, z], [x, 6.3, z], 0.035, 'paint', { tint: C.iron, solid: false });
      for (const [y, z0, z1] of [[1.0, 4.4, 6.35], [3.6, 4.4, 6.35], [6.2, -0.9, 1.1]] as const) for (const x of [-1.08, 1.08]) g.rod([x, y, z0], [x, y, z1], 0.025, 'paint', { tint: C.iron, solid: false });
      g.rod([-1.08, 3.6, 6.35], [1.08, 3.6, 6.35], 0.025, 'paint', { tint: C.iron, solid: false });
      g.rod([1.06, 0.95, 1.0], [1.06, 3.55, 4.4], 0.025, 'paint', { tint: C.iron, detail: true }); g.rod([-1.06, 3.55, 4.5], [-1.06, 6.25, 1.1], 0.025, 'paint', { tint: C.iron, detail: true });
      for (let i = 0; i < 4; i++) g.disc([-0.7 + i * 0.42, 2.86, 6.1], 0.14, 0.24, 'rooftile', { detail: true, rBottom: 0.1, segs: 9 });
      for (let i = 0; i < 4; i++) g.ball([-0.7 + i * 0.42, 3.0, 6.1], 0.16, 'grass', { detail: true, tint: 0xb8d080, segs: 7 });
    });
    b.way([0.2, 0, -0.2], { note: 'fire escape' });
    b.way([0.55, 1.2, 2.6], { note: 'first flight' });
    b.way([0.5, 2.6, 5.2], { note: 'fire escape landing' });
    b.way([-0.55, 3.9, 2.8], { note: 'second flight' });
    b.way([-0.4, 5.3, 0.2], { note: 'fire escape top' });
  });
  dish(b);
}

// ---- 68 to 80 m ----
function dish(b: Builder): void {
  // The big dish, face up, turning.
  const p: V3 = [-26.8, 67.6, 17.4], R = 2.5;
  const id = b.mover('dish', p, { k: 'spin', axis: [0, 1, 0], period: 26 }, () => {
    const g = surf('bigdish', 28, 6, (u, v) => { const a = u * Math.PI * 2, q = 0.02 + v * 0.98; return [Math.cos(a) * R * q, q * q * 0.62, Math.sin(a) * R * q]; }, 0.05);
    b.shape(g, [0, 0, 0], 'paint', { tint: 0xe4dfd0, collide: 'mesh', surface: 'metal' });
    put(b, prefab('dishtrim', (k) => {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.tube([[Math.cos(a) * 0.3, -0.06, Math.sin(a) * 0.3], [Math.cos(a) * R * 0.6, 0.62 * 0.36 - 0.1, Math.sin(a) * R * 0.6], [Math.cos(a) * R, 0.55, Math.sin(a) * R]], 0.03, 'paint', { tint: C.iron, detail: true }); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.rod([Math.cos(a) * R * 0.98, 0.6, Math.sin(a) * R * 0.98], [0, 2.5, 0], 0.03, 'steel', { tint: C.iron, solid: false }); }
      k.disc([0, 2.6, 0], 0.16, 0.35, 'plastic', { tint: C.marigold, solid: false }); k.disc([0, -0.02, 0], 0.4, 0.7, 'paint', { tint: C.iron, solid: false, rBottom: 0.25 });
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, c = (i + 1) / 20 * Math.PI * 2; k.rod([Math.cos(a) * R, 0.62, Math.sin(a) * R], [Math.cos(c) * R, 0.62, Math.sin(c) * R], 0.045, 'paint', { tint: 0xc9b48a, solid: false }); }
    }), [0, 0, 0], 0);
  });
  b.way([0, 0.0, 0], { on: id, note: 'the big dish', tol: 1.6 });

  // Shop sign, edge up: walk along the top of the letters' board.
  const s0: V3 = [-30.6, 69.0, 12.2], s1: V3 = [-31.6, 69.9, 2.4], yaw = facing(s0, s1);
  b.plank(s0, s1, 0.42, 0.16, 'beam', { tint: 0xf0dcc0 });
  b.at(mix(s0, s1, 0.5), [-Math.atan2(s1[1] - s0[1], Math.hypot(s1[0] - s0[0], s1[2] - s0[2])) / D2R, yaw, 0], () => group(b, 'edgesign', [0, 0, 0], 0, (g) => {
    g.box([0, -1.55, 0], [0.16, 2.8, 9.7], 'container', { tint: 0x4f8f97, chamfer: 0.01 });
    for (const s of [-1, 1]) { g.at([s * 0.1, -1.5, 0], s * 90, () => text(g, 'HALF PRICE DOORS', [0, 0.35, 0], 0.62, C.cream, { far: true })); g.at([s * 0.1, -1.5, 0], s * 90, () => text(g, 'ALL MUST GO UP', [0, -0.72, 0], 0.42, C.marigold)); }
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.ball([s * 0.12, -0.28, -4.4 + i * 0.8], 0.06, 'glow', { tint: 0xffd48a, detail: true, segs: 6 });
  }));
  b.way([s0[0] - 0.04, s0[1] + 0.03, s0[2] - 0.5], { note: 'edge of the sign' });
  b.way([s1[0] + 0.05, s1[1] - 0.05, s1[2] + 0.6], { note: 'far end of the sign' });

  // Loose roof sheets; one rocks.
  const sheet = (p2: V3, rot: V3, skin: number, w = 2.6, l = 2.8) => b.at(p2, rot, () => roofPanel(b, w, l, skin));
  sheet([-29.6, 70.9, -2.6], [8, -150, 5], 0); b.way([-29.6, 70.95, -2.6], { note: 'loose roof' });
  const rock = b.mover('rocker', [-25.8, 72.0, -6.2], { k: 'swing', axis: [0, 0, 1], amp: 0.17, period: 6 }, () => roofPanel(b, 3.0, 2.7, 2), 40);
  b.way([0, 0, 0], { on: rock, note: 'rocking roof' });
  sheet([-21.2, 73.2, -9.2], [6, 60, -6], 1); b.way([-21.2, 73.25, -9.2], { note: 'last loose roof' });
  net(b);
  facade(b);
}

/** Corrugated sheets on battens. Top at the origin. */
function roofPanel(b: Builder, w: number, l: number, skin: number): void {
  const n = Math.round(w / 0.9), sw = w / n;
  put(b, prefab(`panel${w},${l},${skin}`, (g) => {
    for (let i = 0; i < n; i++) { const [m, t] = ROOFS[(skin + (i % 2) * 3) % ROOFS.length]!; g.mesh(tinSheet(sw + 0.08, l + (i % 2) * 0.16), m, new Matrix4().makeTranslation(-w / 2 + (i + 0.5) * sw, 0.03 + (i % 2) * 0.014, 0), { tint: t }); }
    for (const z of [-l * 0.38, 0, l * 0.38]) g.box([0, -0.07, z], [w + 0.1, 0.09, 0.09], 'beam', { chamfer: 0, solid: false });
    for (const s of [-1, 1]) g.box([s * w * 0.36, -0.16, 0], [0.1, 0.12, l * 0.92], 'beam', { chamfer: 0, solid: false });
    g.collider({ t: 'box', h: [w / 2, 0.06, l / 2] }, [0, -0.05, 0], 0, 'metal');
  }), [0, 0, 0], 0);
}

/** Merciful: a shade cloth strung under the roof sheets. A plank leads back to the fire escape. */
function net(b: Builder): void {
  const c: V3 = [-26, 62.6, -1], w = 13, l = 15;
  const f = (u: number, v: number): V3 => [(u - 0.5) * w, -1.5 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + 0.5 * (Math.abs(u - 0.5) * 2) ** 3, (v - 0.5) * l];
  b.at(c, 12, () => {
    b.shape(surf('shade', 12, 14, f, 0.03), [0, 0, 0], 'cloth', { tint: 0x8fb4a8, collide: 'mesh', surface: 'cloth' });
    group(b, 'shadetrim', [0, 0, 0], 0, (g) => {
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { const p = f(u, v); g.rod([p[0], p[1] - 1.2, p[2]], [p[0] * 1.02, p[1] + 1.5, p[2] * 1.02], 0.07, 'beam', { solid: false }); }
      for (let i = 0; i < 5; i++) { const p = f(0.1 + i * 0.2, 0.3 + ((i * 7) % 5) * 0.1); g.box([p[0], p[1] + 0.03, p[2]], [0.9, 0.02, 0.8], 'cloth', { tint: [C.marigold, C.peach, C.cream][i % 3], chamfer: 0, detail: true, rot: i * 31 }); }
    });
  });
  // Way back to the fire escape: a line of crates and a plank.
  b.plank([-24.2, 63.05, 6.6], [-20.6, 62.75, 19.6], 0.7, 0.1, 'planks', { tint: 0xf0dcc0 });
}

/** A strip of housefront: shuffle along the window ledge. */
function facade(b: Builder): void {
  b.at([-12.4, 74.2, -12.6], 24, () => {
    group(b, 'facade', [0, 0, 0], 0, (g) => {
      g.box([0, 1.2, -0.42], [8.2, 5.2, 0.3], 'concrete', { tint: 0xffc3a0, chamfer: 0.02 }); g.box([0, -0.75, -0.26], [8.1, 1.2, 0.03], 'concrete', { tint: 0x9cc7c0, chamfer: 0, solid: false }); g.box([0, 3.9, -0.4], [8.6, 0.26, 0.5], 'concrete', {}); g.box([0, -1.45, -0.4], [8.4, 0.24, 0.42], 'concrete', { solid: false });
      g.box([0, -0.09, 0.02], [8.2, 0.18, 0.62], 'concrete', { tint: 0xfff0d8 });
      for (const x of [-2.6, 0, 2.6]) { g.at([x, 1.35, -0.27], 0, () => windowUnit(g, [0, 0, 0], 1.2, 1.5, { lit: x === 0, frame: C.cream, shutters: C.sea })); g.box([x, -0.3, -0.05], [0.16, 0.3, 0.36], 'concrete', { solid: false }); }
      for (let i = 0; i < 8; i++) g.box([-4.1 + ((i * 5) % 8) * 0.12, -1.6 - ((i * 3) % 4) * 0.12, -0.42], [0.3 + ((i * 3) % 3) * 0.12, 0.2, 0.24], 'brick', { detail: true, rot: [0, 0, i * 13] });
      g.rod([3.9, -1.5, -0.2], [3.9, 3.8, -0.2], 0.05, 'rust', { solid: false });
    });
    b.way([-3.3, 0, 0.05], { note: 'window ledge' });
    b.way([3.5, 0, 0.05], { note: 'end of the ledge' });
  });
}

// ---- 75 to 95 m: the last stretch, over the bus and the stairs ----
function finish(b: Builder): void {
  // Two roof tanks to climb.
  const t1: V3 = [-3.8, 76.0, -18.2], t2: V3 = [-0.8, 78.1, -20.2];
  bigTank(b, t1, 1.35, 2.2, 0x7ea6b4); b.way(t1, { note: 'water tank' });
  bigTank(b, t2, 1.35, 3.0, 0xe0b070); b.way(t2, { note: 'second tank' });

  // An iron bed, still made, still springy.
  const bed: V3 = [4.0, 78.6, -22.4];
  b.at(bed, 66, () => {
    group(b, 'bed', [0, 0, 0], 0, (g) => {
      g.box([0, -0.18, 0], [1.9, 0.34, 2.6], 'cloth', { tint: 0xe9e2d0, chamfer: 0.09, solid: false }); g.box([0, -0.13, 0.35], [2.0, 0.3, 1.8], 'velvet', { tint: C.sea, chamfer: 0.09, solid: false }); g.box([0, 0.02, -0.95], [1.3, 0.18, 0.5], 'cloth', { tint: C.white, chamfer: 0.08, solid: false });
      for (const z of [-1.38, 1.38]) { const h = z < 0 ? 0.95 : 0.55; for (let i = 0; i < 6; i++) g.rod([-0.95 + i * 0.38, -0.8, z], [-0.95 + i * 0.38, h - 0.05, z], 0.022, 'paint', { tint: C.cream, solid: false }); g.rod([-1, h - 0.05, z], [1, h - 0.05, z], 0.035, 'paint', { tint: C.cream, solid: false }); for (const x of [-1, 1]) g.ball([x, h, z], 0.07, 'brass', { tint: 0xe0b04a, solid: false }); }
      g.box([0, -0.4, 0], [2.0, 0.08, 2.75], 'steel', { tint: C.iron, solid: false });
    });
    b.collider({ t: 'box', h: [0.98, 0.2, 1.32] }, [0, -0.2, 0], 0, 'cloth', { bounce: 11, noGrab: true });
  });
  b.way(bed, { via: 'bounce', note: 'the bed' });
  // Balcony.
  b.at([8.6, 81.9, -24.2], 70, () => {
    b.slab([0, 0, 0], [3.0, 0.24, 2.6], 'concrete', { tint: 0xf4ead8 });
    group(b, 'balcony', [0, 0, 0], 0, (g) => { for (let i = 0; i <= 9; i++) g.rod([1.42, 0, -1.2 + i * 0.265], [1.42, 0.95, -1.2 + i * 0.265], 0.018, 'paint', { tint: C.sea, solid: false }); g.rod([1.42, 0.95, -1.25], [1.42, 0.95, 1.25], 0.03, 'paint', { tint: C.sea, solid: false }); for (const z of [-1, 1]) g.box([0, -0.35, z], [2.6, 0.2, 0.2], 'concrete', { solid: false }); });
    b.model('propane', [1.05, 0, -0.9], { collide: 'none' });
    b.way([0, 0, 0], { note: 'balcony' });
  });
  b.trigger('hard', [8.6, 81.9, -24.2], 3.5, 'tintown-hard');

  // Ladder laid flat between nothing and nothing.
  const l0: V3 = [11.3, 82.2, -25.4], l1: V3 = [18.4, 83.4, -26.4];
  group(b, 'ladder', l0, facing(l0, l1), (g) => {
    const L = Math.hypot(l1[0] - l0[0], l1[2] - l0[2]), up = l1[1] - l0[1], ang = -Math.atan2(up, L) / D2R, len = Math.hypot(L, up);
    g.at([0, 0, 0], [ang, 0, 0], () => { for (const s of [-1, 1]) g.box([s * 0.36, -0.05, len / 2], [0.08, 0.1, len], 'beam', { solid: false, tint: 0xf4d8a0 }); const n = Math.round(len / 0.34); for (let i = 0; i <= n; i++) g.box([0, -0.05, (len * i) / n], [0.7, 0.05, 0.09], 'planks', { solid: false, chamfer: 0, tint: 0xf4d8a0 }); g.collider({ t: 'box', h: [0.38, 0.05, len / 2] }, [0, -0.05, len / 2], 0, 'wood'); });
  });
  b.way(mix(l0, l1, 0.06), { note: 'ladder' });
  b.way(mix(l0, l1, 0.94), { note: 'end of the ladder' });

  // Sprint gap to a table, then chimney, then the jetty.
  const tb: V3 = [23.3, 84.4, -27.6];
  b.at(tb, 20, () => group(b, 'table', [0, 0, 0], 0, (g) => {
    g.slab([0, 0, 0], [2.6, 0.12, 2.0], 'finewood', { tint: 0xffe2bc }); for (const x of [-1.1, 1.1]) for (const z of [-0.8, 0.8]) g.box([x, -0.6, z], [0.14, 1.0, 0.14], 'finewood', { solid: false }); g.box([0, -0.2, 0], [2.3, 0.18, 1.7], 'finewood', { solid: false }); g.box([0, 0.012, 0], [1.5, 0.02, 2.06], 'cloth', { tint: C.cream, solid: false, chamfer: 0 }); for (const s of [-1, 1]) { g.box([0, -0.22, s * 1.03], [1.5, 0.46, 0.02], 'cloth', { tint: C.cream, solid: false, chamfer: 0 }); g.box([0, -0.36, s * 1.04], [1.5, 0.06, 0.02], 'cloth', { tint: C.marigold, detail: true, chamfer: 0 }); }
    for (const [x, z] of [[-0.8, 0.6], [0.9, -0.6]] as const) { g.disc([x, 0.03, z], 0.2, 0.03, 'porcelain', { tint: C.cream, detail: true }); g.disc([x, 0.1, z], 0.13, 0.09, 'porcelain', { tint: C.teal, rBottom: 0.07, detail: true }); }
  }));
  b.way(tb, { note: 'table for two' });
  chimney(b, [27.4, 86.6, -28.6], 3.6); b.way([27.4, 86.6, -28.6], { note: 'chimney' });
  chimney(b, [30.2, 88.8, -27.0], 3.0); b.way([30.2, 88.8, -27.0], { note: 'second chimney' });
  // Swinging sign as a last step.
  const sw = b.mover('swingstep', [31.4, 90.6, -23.4], { k: 'bob', amp: [1.1, 0, 0.6], period: 7 }, () => { flatDoor(b, [0, 0, 0], 0, C.marigold, { w: 1.7, l: 2.6 }); }, 20);
  b.way([0, 0, 0], { on: sw, note: 'last door' });
  b.at([28.6, 92.8, -24.6], 0, () => { b.slab([0, 0, 0], [2.2, 0.3, 1.8], 'concrete', { tint: 0xf4ead8 }); b.box([0, -0.7, -0.3], [1.4, 0.9, 0.9], 'brick', { solid: false }); });
  b.way([28.6, 92.8, -24.6], { note: 'last step' });
  jetty(b);
}

function bigTank(b: Builder, top: V3, r: number, h: number, tint: number): void {
  b.disc(top, r, h, 'container', { tint, segs: 22 });
  group(b, `bigtank${tint}`, [top[0], top[1] - h, top[2]], 0, (g) => {
    for (const y of [0.1, h * 0.36, h * 0.68, h - 0.02]) g.disc([0, y + 0.04, 0], r + 0.05, 0.08, 'rust', { segs: 22, solid: false });
    g.disc([0.45, h + 0.05, -0.4], 0.32, 0.05, 'rust', { detail: true, segs: 14 }); g.box([0, -0.12, 0], [r * 1.9, 0.22, 0.2], 'beam', { solid: false }); g.box([0, -0.12, 0.7], [r * 1.6, 0.22, 0.2], 'beam', { solid: false }); g.box([0, -0.12, -0.7], [r * 1.6, 0.22, 0.2], 'beam', { solid: false });
    g.tube([[r * 0.9, 0.2, 0], [r + 0.3, 0, 0], [r + 0.35, -0.9, 0.1], [r + 0.2, -1.7, 0]], 0.06, 'steel', { tint: C.iron, detail: true });
  });
}
function chimney(b: Builder, top: V3, h: number): void {
  bricks(b, [top[0], top[1] - h / 2 - 0.1, top[2]], [1.7, h, 1.7], 0xfff0e6, { solid: true });
  b.slab(top, [2.0, 0.22, 2.0], 'concrete', { tint: 0xffecd4 });
  group(b, `chim${h}`, [top[0], top[1] - h, top[2]], 0, (g) => {
    for (let i = 0; i < 6; i++) g.box([-0.6 + (i % 3) * 0.55, -0.2 - ((i * 3) % 4) * 0.12, -0.4 + Math.floor(i / 3) * 0.7], [0.5, 0.4, 0.5], 'brick', { solid: false, chamfer: 0.02 });
    g.box([0, h * 0.45, 0], [1.8, 0.12, 1.8], 'brick', { solid: false, chamfer: 0.01 });
  });
}

/** Where Tin Town ends and the plumbing begins. */
function jetty(b: Builder): void {
  const e: V3 = [28, 95, -20];
  b.slab(e, [5, 0.16, 5], 'planks', { tint: 0xf4e2c4 });
  group(b, 'jetty', e, 0, (g) => {
    for (const x of [-2, 0, 2]) g.box([x, -0.28, 0], [0.22, 0.24, 5.2], 'beam', { solid: false });
    g.rod([-3.2, -0.72, -1.5], [3.4, -0.72, -1.5], 0.32, 'container', { tint: 0x7fae9c, solid: false, segs: 18 }); g.rod([-3.2, -0.72, 1.5], [3.4, -0.72, 1.5], 0.32, 'container', { tint: 0x7fae9c, solid: false, segs: 18 });
    for (const x of [-2.6, 2.6]) for (const z of [-1.5, 1.5]) g.rod([x - 0.08, -0.72, z], [x + 0.08, -0.72, z], 0.46, 'brass', { tint: 0xc79a4a, solid: false, segs: 18 });
  });
  b.way(e, { note: 'jetty' });
}
