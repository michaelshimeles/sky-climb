// First half: the midway, popcorn cart, carousel, two tents, the coaster, the swinging ship, the duck, and the high striker.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { Batch, lathe, once } from '../marble/forms.ts';
import {
  at, balloons, boater, booth, bulbs, bunting, carousel, coasterCar, CREAM, DARK, deck, GOLD, lampPost, lampString, line, mast, P, PINK, PLUM, popcornCart, ring, ship, shipFrame, sign, TEAL, tent, track, WOOD, rod, globe,
} from './parts.ts';

export function low(b: Builder): void {
  midway(b);
  // ---- popcorn cart, held up by its own balloons ----
  const cart = b.mover('cart', P(84.8, 39.6, 5.05), { k: 'bob', amp: [0, 0.3, 0], period: 5 }, () => {
    popcornCart(b);
    b.at([0, 0, 0], 0, () => { for (const x of [-1, 1]) rod(b, [x * 1.16, -0.05, 1.0], [x * 1.16, 1.2, 1.35], 0.02, 'paint', { tint: 0xd8cbb8, solid: false }); });
    b.at([1.16, 1.2, 1.35], 0, () => balloons(b, 9, 4.2, 1.7, 0.72)); b.at([-1.16, 1.2, 1.35], 0, () => balloons(b, 8, 4.6, 1.6, 0.7));
  }, -84.8);
  b.way([0, 0, 0], { on: cart, note: 'popcorn cart', tol: 0.8 });

  // ---- carousel ----
  at(b, 99.6, 37, 5.0, () => {
    b.mover('carousel', [0, 0, 0], { k: 'spin', axis: [0, 1, 0], period: 26 }, () => carousel(b, 6.2));
    // Walk with the horses or against them: the nodes stay put, the floor does not.
    for (const [a, note] of [[-172, 'carousel'], [-128, ''], [-84, ''], [-40, ''], [2, 'carousel, far side']] as const) b.way([Math.sin(a * Math.PI / 180) * -5.45, 0, Math.cos(a * Math.PI / 180) * 5.45], { note, tol: 0.7 });
  });

  // ---- two tents ----
  at(b, 119.6, 36, 2.4, () => { tent(b, 3.6, 2.5, 2.4, { bounce: 11 }); b.way([-1.3, 2.5 + 0.72, -1.9], { via: 'bounce', note: 'tent roof', tol: 1.1 }); });
  at(b, 128.3, 34, 9.3, () => {
    b.slab([0, 0, 0], [1.9, 0.16, 1.9], 'planks', { tint: 0xe9cdb4 }); b.slab([0, -0.16, 0], [2.0, 0.14, 2.0], 'paint', { tint: TEAL }); b.at([0, -0.3, 0], 0, () => mast(b, 9.2, 0.13));
    bulbs(b, [...line([-1, -0.22, -1.02], [1, -0.22, -1.02], 6), ...line([-1, -0.22, 1.02], [1, -0.22, 1.02], 6)], 0.055);
    b.way([0, 0, 0], { note: 'pole platform' });
  });
  at(b, 138.6, 31.6, 5.5, () => { tent(b, 3.6, 2.5, 2.4, { bounce: 11, colors: [CREAM, PLUM] }); b.way([-1.2, 2.5 + 0.72, -1.95], { via: 'bounce', note: 'second tent', tol: 1.1 }); });

  coaster(b);

  // ---- swinging ship ----
  at(b, 374, 29.7, 28, () => {
    const pivot = 8.6;
    shipFrame(b, pivot);
    const id = b.mover('ship', [0, 0, 0], { k: 'swing', axis: [1, 0, 0], amp: 0.5, period: 7, pivot: [0, pivot, 0] }, () => ship(b, pivot));
    b.way([0, 0.24, -2.9], { on: id, note: 'swinging ship', tol: 0.9 }); b.way([0, 0.24, 2.9], { on: id, note: 'ship, bow', tol: 0.9 });
  }, 51);

  duckPond(b);
  striker(b);
}

function midway(b: Builder): void {
  at(b, 75.6, 40, 0.55, () => {
    deck(b, 6.4, 7.6);
    // Entrance arch.
    for (const s of [-1, 1]) { rod(b, [s * 2.75, 0, -3.3], [s * 2.75, 4.4, -3.3], 0.16, 'paint', { tint: TEAL }); globe(b, [s * 2.75, 4.62, -3.3], 0.24, 0xffc070); for (let i = 0; i < 6; i++) b.disc([s * 2.75, 0.5 + i * 0.7, -3.3], 0.175, 0.32, 'paint', { tint: CREAM, solid: false }); }
    b.box([0, 4.0, -3.3], [5.4, 1.15, 0.16], 'paint', { tint: PLUM, solid: false }); b.box([0, 4.0, -3.3], [5.6, 1.35, 0.08], 'paint', { tint: GOLD, solid: false });
    b.at([0, 4.0, -3.42], 180, () => { sign(b, 'NIGHT FAIR', 0.47, 0xffc36a); }); b.at([0, 4.0, -3.18], 0, () => { sign(b, 'NIGHT FAIR', 0.47, 0xffc36a); });
    b.light([-2.75, 4.62, -3.3], 0xffb258, 0.9, 0.9); b.light([2.75, 4.62, -3.3], 0xffb258, 0.9, 0);
    b.way([-0.4, 0, -2.9], { note: 'midway' });
    // Prize crates beside the booth.
    b.box([-1.0, 0.6, 2.1], [1.2, 1.2, 1.2], 'planks', { tint: 0xd9a877 }); for (const y of [0.1, 1.1]) b.box([-1.0, y, 2.1], [1.26, 0.12, 1.26], 'paint', { tint: TEAL, solid: false }); b.box([-2.35, 0.4, 2.3], [0.8, 0.8, 0.8], 'planks', { rot: 17, tint: 0xd9a877 });
    b.model('duck', [-2.35, 0.8, 2.3], { scale: 2.2, rot: 200, collide: 'none' });
    b.way([-1.0, 1.2, 2.1], { note: 'prize crate', tol: 0.5 });
    b.at([1.35, 0, 1.9], 0, () => { const top = booth(b, 'TICKETS'); b.way([0, top, 0], { note: 'ticket booth' }); });
    lampPost(b, [2.8, 0, -1.4], 3, 0.8); lampPost(b, [-2.85, 0, 0.4], 3, 0);
    lampString(b, [-2.75, 4.4, -3.3], [-2.85, 3.3, 0.4], 0.5); lampString(b, [2.75, 4.4, -3.3], [2.8, 3.3, -1.4], 0.3);
    bunting(b, [-2.75, 4.3, -3.2], [0.2, 3.6, 0.8], 0.7); bunting(b, [2.75, 4.3, -3.2], [2.4, 3.6, 0.8], 0.5);
    b.trigger('odd', [0, 0, 0], 5, 'fair-odd');
  });
}

function coaster(b: Builder): void {
  at(b, 149.2, 28.9, 12.5, () => {
    deck(b, 4.2, 4.6); lampPost(b, [1.9, 0, -2.0], 2.9, 0.8); lampPost(b, [-1.9, 0, 2.0], 2.9, 0);
    b.way([0, 0, -1.1], { note: 'coaster station' });
    b.at([-2.0, 0, -0.4], 0, () => { b.slab([0, 0.5, 0], [0.4, 0.08, 1.9], 'finewood', { tint: WOOD }); for (const z of [-0.7, 0.7]) b.slab([0, 0.42, z], [0.34, 0.42, 0.08], 'paint', { tint: TEAL }); });
  });
  const pts: V3[] = [[153.4, 28.5, 12.55], [163, 26.6, 12.8], [180, 23, 14.6], [200, 20.5, 18], [222, 19, 22], [244, 18.5, 24.6], [262, 19, 24.4], [280, 20, 21.6], [298, 21, 21.2], [316, 21.5, 23.8], [334, 22, 27.3], [350, 22.5, 29.2], [358, 22.8, 29.4]].map(([d, r, y]) => P(d!, r!, y!));
  const t = track(b, pts, [[0.245, 0.285], [0.5, 0.545], [0.8, 0.84]]);
  const nodes = [0.03, 0.1, 0.17, 0.233, 0.3, 0.37, 0.43, 0.487, 0.56, 0.63, 0.7, 0.787, 0.855, 0.92, 0.985];
  nodes.forEach((f, i) => b.way(t.at(f).p, { note: i ? 'coaster track' : 'coaster, foot of the hill', tol: 0.6 }));
  // One car never finished its run.
  const e = t.at(0.965), side: V3 = [e.dir[2], 0, -e.dir[0]];
  b.at([e.p[0] + side[0] * 2.2, e.p[1] - 0.4, e.p[2] + side[2] * 2.2], [8, Math.atan2(e.dir[0], e.dir[2]) * 180 / Math.PI + 14, 12], () => { coasterCar(b); });
  b.at(P(168, 31.5, 9), [0, 40, 0], () => { coasterCar(b, TEAL); b.at([0, 0.9, 0], 0, () => balloons(b, 11, 3.4, 1.5, 0.62)); });
}

/** Hook-a-duck, at the wrong scale. */
function duckPond(b: Builder): void {
  at(b, 387, 42, 30.3, () => {
    const R = 5;
    b.mesh(once('pond', () => lathe([[R * 0.55, -1.5], [R * 0.95, -0.7], [R + 0.18, -0.1], [R + 0.18, 0.78], [R + 0.3, 0.8], [R + 0.3, 0.9], [R - 0.3, 0.9], [R - 0.3, 0.4]], 36)), 'paint', new Matrix4(), { tint: TEAL, keepUv: true });
    const g = new Batch(); for (let i = 0; i < 24; i += 2) { const a = ((i + 0.5) / 24) * 6.283; g.add(once('pondpanel', () => lathe([[0.001, -0.02], [0.34, -0.02], [0.34, 0.02], [0.001, 0.02]], 18)), [Math.cos(a) * (R + 0.19), 0.34, Math.sin(a) * (R + 0.19)], [0, -(a * 180) / Math.PI, 90]); } b.mesh(g.build(), 'paint', new Matrix4(), { tint: CREAM });
    const n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; b.collider({ t: 'box', h: [0.3, 0.75, Math.tan(Math.PI / n) * (R + 0.3)] }, [Math.cos(a) * R, 0.15, Math.sin(a) * R], -(i / n) * 360, 'wood'); }
    b.disc([0, 0.5, 0], R - 0.2, 0.5, 'porcelain', { tint: 0x3aa9b0, segs: 40, surface: 'glass' });
    for (const r of [4.4, 3.9]) b.mesh(once(`ripple${r}`, () => lathe([[r - 0.05, 0.503], [r, 0.52], [r + 0.05, 0.503]], 40)), 'porcelain', new Matrix4(), { tint: 0xc9f0ec, detail: true, keepUv: true });
    bulbs(b, ring(40, R + 0.33, 0.72), 0.065);
    b.way([0, 0.9, -R], { note: 'duck pond' });
    b.model('duck', [0, 0.32, 0], { scale: 24, surface: 'plastic' });
    // Two mooring posts, the swimming ring, then the hat.
    for (const [x, y, z, r] of [[0.7, 2.0, -4.05, 0.46], [2.35, 3.75, -3.4, 0.5]] as const) { b.disc([x, y, z], r, y - 0.35, 'beam', { tint: 0xe8d2b4 }); b.disc([x, y - 0.15, z], r + 0.04, 0.12, 'paint', { tint: GOLD, solid: false }); b.way([x, y, z], { note: 'mooring post', tol: 0.45 }); }
    swimRing(b);
    b.way([1.6, 5.53, -1.35], { note: 'duck, swimming ring', tol: 0.6 }); b.way([0.1, 5.53, -2.1], { tol: 0.6 });
    b.at([0, 7.1, 0.4], [-3, 0, 2], () => { const h = boater(b, 1.9); b.way([0.05, 0, -1.35], { note: 'duck, straw hat', tol: 0.6 }); b.way([0, h, 0.1], { tol: 0.8 }); });
    for (const [x, z, s, r] of [[3.4, 2.4, 3.6, 40], [-3.6, 1.8, 3.2, -70], [-3.2, -2.6, 3.6, 150]] as const) b.model('duck', [x, 0.44, z], { scale: s, rot: r, collide: 'none' });
    b.light([4.6, 1.6, -2.6], 0xffb258, 0.9, 0.7);
    b.at([4.7, 0.9, -2.6], 0, () => { rod(b, [0, 0, 0], [0, 0.6, 0], 0.04, 'paint', { tint: GOLD, solid: false }); globe(b, [0, 0.72, 0], 0.17, 0xffc070); });
    // A fishing hook the size of an anchor, for anyone who feels lucky.
    rod(b, [-4.9, 0.6, -1.5], [-2.2, 8.4, 1.6], 0.08, 'finewood', { tint: WOOD, solid: false, r2: 0.05 }); b.cable([-2.2, 8.4, 1.6], [-1.6, 7.3, 2.6], 0.3, 0.02, 0xe8dcc0); b.tube([[-1.6, 7.3, 2.6], [-1.6, 6.8, 2.6], [-1.5, 6.5, 2.75], [-1.4, 6.6, 2.95]], 0.05, 'paint', { tint: GOLD, solid: false });
  }, 8);
}
function swimRing(b: Builder): void {
  const y = 5.35, cx = 0, cz = 0.75, r = 2.55, t = 0.52, n = 12;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 6.283, pts: V3[] = []; for (let k = 0; k <= 4; k++) { const a = a0 + (k / 4) * (6.283 / n) * 1.01; pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); }
    b.tube(pts, t, 'plastic', { tint: i % 2 ? CREAM : PINK, solid: false, segs: 10 });
    const am = a0 + 3.1416 / n; b.collider({ t: 'box', h: [0.5, 0.2, 0.76] }, [cx + Math.cos(am) * r, y - 0.02, cz + Math.sin(am) * r], (-am * 180) / Math.PI, 'plastic');
  }
}

/** High striker: a pad that throws you, a mast with score shelves, a bell. */
function striker(b: Builder): void {
  at(b, 397.8, 41.2, 36.1, () => {
    deck(b, 4.6, 4.6);
    b.disc([0, 0.26, -1.05], 0.86, 0.12, 'velvet', { tint: PLUM, bounce: 14, surface: 'cloth' }); b.disc([0, 0.14, -1.05], 0.98, 0.14, 'paint', { tint: GOLD, solid: false }); b.disc([0, 0.265, -1.05], 0.3, 0.02, 'paint', { tint: CREAM, solid: false });
    bulbs(b, ring(14, 1.02, 0.14).map(([x, y, z]) => [x, y, z - 1.05] as V3), 0.055);
    b.way([0, 0.26, -1.05], { via: 'bounce', note: 'striker pad', tol: 0.75 });
    const H = 14, z = 1.15;
    b.slab([0, H, z], [1.35, H, 0.42], 'paint', { tint: CREAM }); for (const s of [-1, 1]) rod(b, [s * 0.72, 0, z], [s * 0.72, H, z], 0.1, 'paint', { tint: TEAL, solid: false });
    for (let i = 0; i < 20; i++) b.box([(i % 5 ? 0.3 : 0), 0.9 + i * 0.6, z - 0.22], [i % 5 ? 0.45 : 1.1, 0.06, 0.03], 'paint', { tint: i % 5 ? DARK : PLUM, detail: true, chamfer: 0 });
    b.slab([0, H - 1.2, z - 0.24], [0.16, H - 1.8, 0.05], 'paint', { tint: DARK, solid: false }); b.box([0, 5.4, z - 0.3], [0.3, 0.42, 0.16], 'paint', { tint: GOLD, solid: false });
    for (const s of [-1, 1]) bulbs(b, line([s * 0.72, 0.6, z - 0.14], [s * 0.72, H - 0.4, z - 0.14], 26), 0.06);
    // Score shelves climb round the mast.
    const shelf = (p: V3, size: V3, tint: number, note: string) => { b.slab(p, size, 'planks', { tint: 0xe9cdb4 }); b.slab([p[0], p[1] - size[1], p[2]], [size[0] + 0.08, 0.1, size[2] + 0.08], 'paint', { tint, solid: false }); b.way(p, { note, tol: 0.6 }); };
    shelf([0, 6.25, z - 0.75], [1.7, 0.12, 1.05], TEAL, 'first shelf'); shelf([1.6, 8.2, z - 0.25], [1.6, 0.12, 2.1], PLUM, 'second shelf'); shelf([0, 10.15, z + 0.85], [1.6, 0.12, 1.15], TEAL, 'third shelf'); shelf([-1.75, 12.1, z + 0.1], [1.9, 0.12, 1.5], PLUM, 'fourth shelf');
    b.slab([0, H + 0.1, z], [1.9, 0.14, 1.9], 'planks', { tint: 0xe9cdb4 }); b.slab([0, H - 0.04, z], [2.0, 0.14, 2.0], 'paint', { tint: GOLD, solid: false });
    bulbs(b, [-1, 1].flatMap((s) => [...line([-1, H - 0.1, z + s * 1.02], [1, H - 0.1, z + s * 1.02], 7), ...line([s * 1.02, H - 0.1, z - 1], [s * 1.02, H - 0.1, z + 1], 7)]), 0.06);
    b.way([0, H + 0.1, z], { note: 'striker, top', tol: 0.8 });
    // Bell under the top, still waiting to be rung.
    b.at([0, H - 0.75, z - 0.72], 0, () => { b.mesh(once('bell', () => lathe([[0.52, -0.5], [0.46, -0.36], [0.36, -0.1], [0.26, 0.16], [0.1, 0.28], [0.001, 0.3]], 24)), 'paint', new Matrix4(), { tint: GOLD, keepUv: true }); b.ball([0, -0.52, 0], 0.11, 'paint', { tint: DARK, solid: false }); rod(b, [0, 0.28, 0], [0, 0.7, 0], 0.04, 'paint', { tint: DARK, solid: false }); b.light([0, -0.6, -0.2], 0xffb258, 0.9, 0.8); });
    // The hammer, left where somebody lost interest.
    b.at([1.7, 0.3, -1.5], [0, 30, 0], () => { rod(b, [0, 0.1, 0], [-0.35, 2.4, 0.5], 0.06, 'finewood', { tint: WOOD, solid: false }); b.at([0, 0.1, 0], [90, 20, 0], () => { b.disc([0, 0.45, 0], 0.3, 0.9, 'finewood', { tint: 0xffcf9e, solid: false }); for (const y of [0.42, -0.2]) b.disc([0, y, 0], 0.32, 0.12, 'paint', { tint: TEAL, solid: false }); }); });
    lampPost(b, [-2.0, 0, 2.0], 2.8, 0);
  });
}
