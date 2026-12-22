// Freight, 290 to 395 m. A container port with the ground taken away: a quay, stacks, belts, boxes on cables, a galleon that nobody
// has come to collect hanging under a gantry crane, and the stack that leads up to the street.
import { BufferAttribute, BufferGeometry, Matrix4, TorusGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder, Rot } from '../../builder.ts';
import { SECTIONS } from '../../index.ts';
import { chain, clod, heading, mix, P, place, prefab, ring, weldHere, wire, word } from '../rails/kit.ts';
import { fixWinding } from '../rails/stock.ts';
import { ANCHOR, anchorIron, beam, BOX, buoy, container, conveyor, crate, drum, F, forklift, gull, net, pallet, palletPile, propeller, WORN, type ContainerOpts } from './parts.ts';

export function build(b: Builder): void {
  quay(b);
  stacks(b);
  belts(b);
  cables(b);
  buoys(b);
  ship(b);
  craneTower(b);
  boom(b);
  jenga(b);
  floodlight(b);
  lastStack(b);
  yard(b);
}

const H = BOX.h, FENDER = new TorusGeometry(0.36, 0.16, 8, 18);
/** Tyre lying flat, big enough to bounce on. `p` is the middle of the ground under it. */
function tyre(b: Builder, p: V3, speed: number, scale = 4): number {
  const h = 0.17 * scale, r = 0.3 * scale;
  b.model('tyre', [p[0], p[1] + h / 2, p[2] - r], { scale, rot: [90, 0, 0], collide: 'none' });
  b.collider({ t: 'cyl', r: r * 0.98, hh: h / 2 }, [p[0], p[1] + h / 2, p[2]], 0, 'plastic', { bounce: speed });
  b.disc([p[0], p[1] + h * 0.94, p[2]], r * 0.62, 0.05, 'cloth', { tint: F.lime, solid: false, segs: 22 }); b.disc([p[0], p[1] + h * 0.95, p[2]], r * 0.26, 0.05, 'cloth', { tint: F.white, solid: false, segs: 18 });
  return p[1] + h;
}
/** A broken piece of crane rail floating overhead, for things to hang from. */
function skyBeam(b: Builder, p: V3, yaw: number, len = 5): void {
  weldHere(b, (t) => t.at(p, yaw, () => {
    for (const s of [-1, 1]) { t.slab([s * 0.55, 0.9, 0], [0.34, 0.08, len], 'paint', { tint: F.teal, solid: false, chamfer: 0 }); t.box([s * 0.55, 0.5, 0], [0.08, 0.8, len - 0.3], 'paint', { tint: F.teal, solid: false, chamfer: 0 }); t.slab([s * 0.55, 0.12, 0], [0.34, 0.08, len + 0.4], 'paint', { tint: F.teal, solid: false, chamfer: 0 }); }
    for (let i = 0; i < 4; i++) t.box([0, 0.5, (i - 1.5) * len * 0.28], [1.1, 0.5, 0.1], 'paint', { tint: F.teal, solid: false, chamfer: 0 });
    t.box([0, 0.12, 0], [1.3, 0.5, 0.9], 'paint', { tint: F.ochre, solid: false }); for (const s of [-1, 1]) t.rod([s * 0.3, -0.1, 0.25], [s * 0.3, -0.1, -0.25], 0.24, 'steel', { tint: F.steel, solid: false, segs: 16 });
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) t.tube([[(i - 1) * 0.5, 0.5, (e * len) / 2 - e * 0.1], [(i - 1) * 0.6, 0.2, e * (len / 2 + 0.5)], [(i - 1) * 0.5, -0.8 - i * 0.4, e * (len / 2 + 0.6)]], 0.035, 'plastic', { tint: F.dark, solid: false, segs: 5 });
  }), false);
}
/** Four slings from the corners of a box to a hook, and a chain on up. Local to a mover. */
function slings(b: Builder, L: number, top: number, hook: number, up: number): void {
  weldHere(b, (t) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) t.rod([x * (BOX.w / 2 - 0.1), top, z * (L / 2 - 0.12)], [0, hook, 0], 0.035, 'steel', { tint: 0x82888c, solid: false, segs: 6 });
    t.box([0, hook + 0.25, 0], [0.5, 0.6, 0.36], 'paint', { tint: F.ochre, solid: false }); t.box([0, hook + 0.25, 0.185], [0.34, 0.3, 0.01], 'paint', { tint: F.dark, solid: false, chamfer: 0 });
  }, false);
  for (const x of [-0.15, 0.15]) wire(b, [x, hook + 0.5, 0], [x, up, 0], 0.03, 0x5a6064);
}
const box = (tint: number, name: string, o: Partial<ContainerOpts> = {}): ContainerOpts => ({ tint, name, code: o.code ?? 'SKYU 290395', ...o });

// ---- 290 to 297: the quay, the first box, Lifty ----
function quay(b: Builder): void {
  const e = SECTIONS[3]!.entry, y = 290.6, head = heading(P(108, 34, 0), e);
  b.at(e, head, () => b.way([-1.75, 0, 1.3], { note: 'round the buffer stop', via: 'walk', tol: 0.4 }));
  ring(b, 139.5, 39, 0, () => {
    b.slab([0, y, 0], [8, 0.8, 10], 'concrete', { tint: 0xece4d6, chamfer: 0.06 }); clod(b, [0, y - 0.75, 0], 4, 5, 3.4, { top: 'concrete', solid: false });
    for (const s of [-1, 1]) { b.slab([s * 3.8, y + 0.012, 0], [0.3, 0.05, 9.9], 'paint', { tint: F.ochre, solid: false, chamfer: 0.01 }); for (const z of [-3.4, 0, 3.4]) b.mesh(FENDER, 'plastic', new Matrix4().makeRotationY(Math.PI / 2).setPosition(s * 4.12, y - 0.5, z), { tint: F.rubber }); }
    weldHere(b, (t) => { for (const [x, z] of [[3.1, -3.6], [3.1, 2.6], [-3.1, 3.7]] as const) { t.disc([x, y + 0.5, z], 0.2, 0.5, 'rust', { tint: F.iron, rBottom: 0.28 }); t.disc([x, y + 0.62, z], 0.34, 0.16, 'rust', { tint: F.iron }); } });
    for (let i = 0; i < 4; i++) b.tube(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return [1.9 + Math.cos(a) * (0.62 - i * 0.02), y + 0.06 + i * 0.1, -2.9 + Math.sin(a) * (0.62 - i * 0.02)] as V3; }), 0.055, 'cloth', { tint: F.rope, solid: false, segs: 6 });
    b.tube([[3.1, y + 0.4, -3.3], [2.8, y + 0.12, -2.9], [2.4, y + 0.1, -3]], 0.05, 'cloth', { tint: F.rope, solid: false, segs: 6 });
    crate(b, [-2.7, y, -2.4], [1.3, 1, 1.1], 10); crate(b, [-2.65, y + 1.03, -2.5], [0.9, 0.7, 0.8], -14); drum(b, [-3.1, y, 0.9], F.teal); drum(b, [-2.45, y, 1.35], F.ochre); drum(b, [-3.2, y, 1.65], F.blue);
    weldHere(b, (t) => { // notice board
      for (const x of [-0.95, 0.95]) t.box([2.4 + x, y + 1.0, 4.4], [0.1, 2, 0.1], 'paint', { tint: F.iron }); t.box([2.4, y + 1.6, 4.4], [2.3, 0.95, 0.06], 'paint', { tint: F.white, solid: false });
      word(t, 'DAYS SINCE', [2.4, y + 1.86, 4.36], 180, 0.18, F.dark); word(t, 'LAST GROUND', [2.4, y + 1.58, 4.36], 180, 0.18, F.dark); word(t, '412', [2.4, y + 1.29, 4.36], 180, 0.2, 0x2f8f86);
    });
    gull(b, [3.1, y + 0.62, 2.6], 200);
    b.way([-0.9, y, -3.8], { note: 'the quay' });
  });
  b.at(P(157.4, 38.5, 290.9), [-4, -157.4, 2], () => {
    container(b, [0, 0, 0], 0, box(F.blue, 'SOMEDAY LINES', { len: BOX.long, front: 'open', back: 'open' }));
    crate(b, [0.76, BOX.floor, -2.2], [0.8, 0.9, 1.3]); crate(b, [0.78, BOX.floor + 0.92, -2.3], [0.7, 0.7, 0.9], 4); crate(b, [-0.78, BOX.floor, 1.9], [0.8, 0.8, 1.4]);
    drum(b, [-0.9, BOX.floor, 3.1], F.teal); b.rod([0, H - 0.12, 0], [0, H - 0.4, 0], 0.012, 'paint', { tint: F.dark, solid: false }); b.ball([0, H - 0.45, 0], 0.08, 'glow', { tint: F.glow, solid: false }); b.light([0, H - 0.5, 0], F.glow, 0.5, 0.35);
    b.way([0, BOX.floor, -5.2], { note: 'into the box' }); b.way([-0.45, BOX.floor, -2.2], { via: 'walk', tol: 0.4 }); b.way([0.5, BOX.floor, 1.9], { note: 'past the crates', via: 'walk', tol: 0.4 }); b.way([0, BOX.floor, 5.7], { note: 'out the far end', via: 'walk' });
  });
  // Lifty, on its own patch of quay
  ring(b, 172.4, 38.5, 0, () => {
    const g = 291.4; b.slab([0.4, g, -0.4], [6.2, 0.5, 4.6], 'concrete', { tint: 0xece4d6, chamfer: 0.06 }); clod(b, [0.4, g - 0.45, -0.4], 3.1, 2.4, 2.4, { top: 'concrete', solid: false });
    place(b, prefab(b.section, forklift), [2.5, g, 0], -90);
    weldHere(b, (t) => { for (const s of [-1, 1]) { t.box([1.5, g + 3.1, s * 0.42], [0.2, 6.1, 0.14], 'paint', { tint: F.dark, solid: false, chamfer: 0 }); t.rod([1.6, g + 0.3, s * 0.2], [1.6, g + 4, s * 0.2], 0.05, 'steel', { tint: F.steel, solid: false }); } for (const y of [0.4, 3, 6]) t.box([1.52, g + y, 0], [0.16, 0.16, 0.9], 'paint', { tint: F.dark, solid: false }); });
    const lift = b.mover('lifty', [-0.1, g + 0.22, 0], { k: 'path', pts: [[0, 0, 0], [0, 4.45, 0]], period: 8.4, hold: 0.26 }, () => {
      pallet(b, [0, 0, 0], 90, F.wood, 1.9); for (const s of [-1, 1]) b.box([0.35, -0.17, s * 0.4], [2, 0.06, 0.16], 'steel', { tint: F.iron, solid: false }); b.box([1.32, 0.3, 0], [0.08, 1, 1.1], 'paint', { tint: F.dark, solid: false }); for (const y of [0, 0.3, 0.6]) b.box([1.26, y, 0], [0.06, 0.08, 1.1], 'paint', { tint: F.iron, solid: false });
    });
    b.way([-0.6, g, -2.1], { note: 'beside Lifty', tol: 0.5 }); b.way([-0.1, 0, 0], { on: lift, note: 'on the forks', via: 'walk' });
  });
}

// ---- 296 to 304: the first stack ----
function stacks(b: Builder): void {
  const y2 = 296.1, y3 = y2 + H, y4 = 304.3;
  ring(b, 178.6, 36.5, 0, () => {
    container(b, [0, y2 - H, 0], 90, box(F.teal, 'TORTOISE EXPRESS', { len: BOX.long, front: 'ajar' }));
    palletPile(b, [-2.75, y2, -0.1], 8, 8); drum(b, [3.6, y2, 0.6], F.ochre); drum(b, [4.4, y2, -0.4], F.white); drum(b, [4.3, y2, 0.5], F.blue);
    clod(b, [2, y2 - H - 0.02, 0], 3.4, 1.7, 2.4, { top: 'concrete' });
    b.way([-0.5, y2, 0], { note: 'tortoise box' }); b.way([-2.75, y2 + 1.16, -0.1], { note: 'pallets' });
  });
  ring(b, 188.2, 31.6, 0, () => {
    container(b, [0, y2, 0], 0, box(F.ochre, 'HALF MOON', { len: BOX.long, back: 'open', front: 'shut' }));
    gull(b, [0.95, y3, 1.6], 120);
    const top = tyre(b, [0, y3, 4.75], 11);
    b.way([0.3, y3, -4.4], { note: 'half moon box' }); b.way([0, y3, 2.6], { note: 'run at the tyre', via: 'walk' }); b.way([0, top, 4.75], { note: 'big tyre', via: 'bounce' });
  });
  ring(b, 205.6, 33, 0, () => {
    container(b, [0, y4 - H, 0], 0, box(F.white, 'POLAR POST', { reefer: true })); clod(b, [0.2, y4 - H - 0.02, 0], 1.7, 3, 2.6, { top: 'concrete' });
    b.model('aircon', [-0.75, y4, 1.7], { rot: 86, collide: 'box', surface: 'metal' });
    b.way([0, y4, -1.4], { note: 'cold box', tol: 1 });
  });
}

// ---- 304 to 310: belts that do not agree with you ----
function belts(b: Builder): void {
  const a = P(212.6, 33.2, 304.35), c = P(226.5, 35.6, 309.2), d = P(229.6, 35.5, 309.2), e = P(240.2, 32.6, 309.7);
  conveyor(b, a, c, 2, -2.2, { legs: 2 });
  ring(b, 228, 35.6, 0, () => { b.slab([0, 309.2, 0], [2.6, 0.3, 1.7], 'container', { tint: F.white }); });
  conveyor(b, d, e, 3, 0, { cross: 1.9, legs: 2, tint: F.teal });
  // Parcels nobody signed for
  b.at(mix(a, c, 0.5), 0, () => { for (const [x, y, z, s] of [[2.6, -1.4, -0.4, 0.7], [2.9, -0.6, 0.5, 0.5]] as const) b.box([x, y, z], [s, s, s], 'plywood', { rot: 30 * s, solid: false }); });
  b.way(mix(a, c, 0.08), { note: 'up the down belt', tol: 0.8 }); b.way(mix(c, d, 0.5), { note: 'top of the belt', via: 'walk' }); b.way(mix(d, e, 0.94), { note: 'the sideways belt', via: 'walk', tol: 0.8 });
}

// ---- 310 to 322: boxes on cables, a net, the tally office ----
function cables(b: Builder): void {
  const y1 = 309.95;
  ring(b, 250.6, 31.4, 0, () => {
    const up = 12, s1 = b.mover('swing1', [0, y1 - BOX.floor, 0], { k: 'swing', axis: [0, 0, 1], amp: 0.1, period: 6.2, pivot: [0, up, 0] }, () => {
      container(b, [0, 0, 0], 0, box(F.teal, 'DRIFT AND SONS', { front: 'open', back: 'open' })); slings(b, BOX.short, H, 7.2, up);
      drum(b, [0.85, BOX.floor, 0.4], F.ochre); b.box([-0.85, BOX.floor + 0.35, -1.2], [0.7, 0.7, 0.8], 'plywood', { rot: 12 });
    });
    skyBeam(b, [0, y1 + up, 0], 20);
    b.way([0, BOX.floor, -2.4], { on: s1, note: 'swinging box', tol: 0.8 }); b.way([0, BOX.floor, 2.7], { on: s1, note: 'through it', via: 'walk', tol: 0.6 });
  });
  const lo = 311.0, hi = 315.6;
  ring(b, 264, 31.2, 0, () => {
    const s2 = b.mover('hoist', [0, lo - H, 0], { k: 'path', pts: [[0, 0, 0], [0, hi - lo, 0]], period: 9.4, hold: 0.28 }, () => {
      container(b, [0, 0, 0], 0, box(F.ochre, 'UP AND CO', {})); slings(b, BOX.short, H, 8, 12);
      b.slab([0, H + 0.04, 0], [1.6, 0.05, 4.6], 'container', { tint: F.white, solid: false });
    });
    skyBeam(b, [0, hi + 10.2, 0], -30);
    b.way([0, H, -0.8], { on: s2, note: 'box going up', tol: 1.3 });
  });
  const n0 = P(271.6, 31.4, 315.55), n1 = P(285.2, 32.6, 321.9);
  net(b, n0, n1, 3.2); b.way(mix(n0, n1, 0.1), { note: 'cargo net', tol: 0.8 });
  ring(b, 291.6, 33, 0, () => {
    const top = 321.95, L = 7;
    clod(b, [0, top - 3.0, 0], 2.6, 3.8, 3.4, { top: 'concrete' });
    weldHere(b, (t) => { // site office
      t.box([0, top - 1.5, 0], [3, 2.9, L], 'container', { tint: F.white, chamfer: 0.05 }); t.slab([0, top, 0], [3.5, 0.14, L + 0.6], 'planks', { tint: F.wood }); t.box([0, top - 0.14, 0], [3.56, 0.12, L + 0.66], 'paint', { tint: F.teal, solid: false });
      for (const s of [-1, 1]) for (const z of [-2.1, 0, 2.1]) { if (s > 0 && z === 0) continue; t.box([s * 1.5, top - 1.25, z], [0.04, 0.9, 1.3], 'glow', { tint: 0x9a6a30, solid: false, chamfer: 0 }); for (const k of [-0.65, 0, 0.65]) t.box([s * 1.53, top - 1.25, z + k], [0.06, 1, 0.06], 'paint', { tint: F.teal, solid: false, chamfer: 0 }); for (const k of [-0.47, 0.47]) t.box([s * 1.53, top - 1.25 + k, z], [0.06, 0.07, 1.36], 'paint', { tint: F.teal, solid: false, chamfer: 0 }); }
      t.box([1.52, top - 1.75, 0], [0.05, 2, 0.9], 'paint', { tint: F.teal, solid: false }); t.ball([1.57, top - 1.8, 0.33], 0.05, 'steel', { tint: F.steel, solid: false });
      word(t, 'LOST CARGO', [0, top - 0.75, -L / 2 - 0.012], 180, 0.3, F.teal); word(t, 'LOST CARGO', [1.512, top - 0.5, 0], 90, 0.32, F.teal); word(t, 'LOST CARGO', [-1.512, top - 0.5, 0], -90, 0.32, F.teal);
      t.rod([1.2, top, 3.2], [1.2, top + 3.4, 3.2], 0.035, 'steel', { tint: F.steel, solid: false }); for (let i = 0; i < 4; i++) t.rod([0.8 + i * 0.05, top + 2.5 + i * 0.25, 3.2], [1.6 - i * 0.05, top + 2.5 + i * 0.25, 3.2], 0.018, 'steel', { tint: F.steel, detail: true });
    });
    b.model('monobloc', [-0.9, top, 0.8], { rot: -60, surface: 'plastic', collide: 'box' }); b.model('monobloc', [-0.95, top, -0.7], { rot: -120, surface: 'plastic', collide: 'box' });
    b.disc([-1.1, top + 0.5, 0.05], 0.42, 0.04, 'plastic', { tint: F.white }); b.rod([-1.1, top, 0.05], [-1.1, top + 2.3, 0.05], 0.025, 'steel', { tint: F.steel, solid: false }); b.disc([-1.1, top + 2.6, 0.05], 0.04, 0.42, 'cloth', { tint: F.lime, rBottom: 1.25, solid: false, segs: 8 }); b.model('teaset', [-1.1, top + 0.5, 0.05], { scale: 0.55, collide: 'none' });
    b.model('aircon', [1.0, top, -2.6], { rot: 92, collide: 'box', surface: 'metal' });
    b.light([-1.7, top - 1.2, 0], F.glow, 1, 0.3);
    b.way([0.2, top, -2.9], { note: 'top of the net', via: 'walk', tol: 0.8 }); b.way([0.5, top, 3.2], { note: 'office roof', via: 'walk', tol: 0.7 });
  });
}

// ---- 322 to 326: buoys, the propeller and a bigger tyre ----
/** Ship space: +X toward the bow, Z across, y as in the world. The galleon and the crane share it. */
const SHIP: V3 = [-3, 0, -5.2], YS = 327.4, inShip = (b: Builder, fn: () => void) => b.at(SHIP, -330, fn);
function buoys(b: Builder): void {
  const pos: [number, number, number, number][] = [[300.8, 33.6, 322.9, F.ochre], [307.2, 33.8, 324.0, F.teal]];
  pos.forEach(([a, r, y, t], i) => {
    const id = b.mover(`buoy${i + 1}`, P(a, r, y), { k: 'bob', amp: [0, 0.22, 0], period: 4.4 + i * 0.7, phase: i * 0.3 }, () => weldHere(b, (q) => buoy(q, t)));
    b.way([0, 0, 0], { on: id, note: `buoy ${i + 1}`, tol: 0.8 });
  });
  inShip(b, () => {
    const y = 324.9, c: V3 = [31.4, y, 0.4];
    const prop = b.mover('propeller', c, { k: 'spin', axis: [0, 1, 0], period: 13 }, () => weldHere(b, (t) => propeller(t, 3.7)));
    clod(b, [c[0], y - 3.2, c[2]], 1.6, 1.6, 2, { top: 'concrete' }); b.disc([c[0], y - 3.05, c[2]], 0.8, 0.3, 'rust', { tint: F.iron });
    b.way([2.3, 0, 0.15], { on: prop, note: 'propeller', tol: 0.9, via: 'jump' });
    const pad: V3 = [25.0, 325.0, 0]; clod(b, [pad[0], pad[1] - 0.12, pad[2]], 1.9, 1.9, 2, { top: 'concrete', solid: false }); b.slab([pad[0], pad[1], pad[2]], [3, 0.2, 3], 'concrete', { tint: 0xece4d6 });
    const top = tyre(b, pad, 14, 4.2); b.way([pad[0], top, pad[2]], { note: 'bigger tyre', via: 'bounce', tol: 0.8 });
  });
}

// ---- 332 to 338: the galleon ----
function ship(b: Builder): void {
  inShip(b, () => {
    const at = (x: number, y: number, z = 0): V3 => [x, YS + y, z];
    b.model('galleon', [0, YS, 0], { collide: 'none' });
    const deck = (x0: number, y0: number, x1: number, y1: number, hw: number, depth: number) => {
      const len = Math.hypot(x1 - x0, y1 - y0), roll = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
      b.at(at((x0 + x1) / 2, (y0 + y1) / 2), [0, 0, roll], () => b.collider({ t: 'box', h: [len / 2, depth / 2, hw] }, [0, -depth / 2, 0], 0, 'wood'));
    };
    const wall = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => b.collider({ t: 'box', h: [Math.abs(x1 - x0) / 2, (y1 - y0) / 2, Math.abs(z1 - z0) / 2] }, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), 0, 'wood');
    deck(-3.9, 4.66, 3.9, 4.7, 3.4, 0.4); deck(3.8, 6.0, 7.0, 6.35, 2.6, 1.7); deck(7.0, 5.32, 10.2, 5.78, 1.1, 0.5); deck(10.2, 5.78, 13.2, 6.65, 0.5, 0.4);
    deck(-8.7, 6.5, -3.8, 6.12, 2.9, 1.8); deck(-12.4, 8.5, -8.7, 7.8, 1.95, 1.8); deck(-16.1, 10.8, -12.4, 9.9, 1.5, 1.9);
    wall(6.95, 7.2, 5.2, 7.1, -2.1, 2.1); for (const s of [-1, 1]) { wall(-3.8, 3.8, 4.6, 5.55, s * 3.35, s * 3.55); wall(-8.7, -3.8, 5.8, 7.0, s * 2.85, s * 3.05); wall(3.8, 7, 5.8, 6.9, s * 2.5, s * 2.7); wall(-15.8, -12.4, 7.6, 8.5, s * 1.5, s * 2.4); wall(-15.9, -12.6, 10, 11.0, s * 1.3, s * 1.5); }
    const hull = (pts: V3[]) => b.collider({ t: 'hull', pts: new Float32Array(pts.flatMap(([x, y, z]) => [x, y, z, x, y, -z])) }, at(0, 0), 0, 'wood');
    hull([[8, 4.6, 1.4], [4, 4.6, 3.2], [-4, 4.6, 3.6], [6, 0.4, 0.2], [-4, 0.4, 0.3], [3, 1.5, 2.5], [-4, 1.5, 2.8]]); hull([[-4, 4.6, 3.6], [-9, 5.6, 3.2], [-16, 6.3, 2.0], [-4, 0.4, 0.3], [-13, 0.4, 0.2], [-4, 1.5, 2.8], [-10, 2, 1.8]]);
    b.collider({ t: 'cyl', r: 0.34, hh: 6 }, at(-4.65, 10.5), 0, 'wood'); b.collider({ t: 'cyl', r: 0.3, hh: 4 }, at(6.45, 9.6), 0, 'wood'); b.collider({ t: 'cyl', r: 0.2, hh: 5 }, at(-12, 14), 0, 'wood');
    b.collider({ t: 'cyl', r: 1.1, hh: 0.12 }, at(-4.25, 16.88, 0.05), 0, 'wood'); b.collider({ t: 'cyl', r: 0.92, hh: 0.12 }, at(6.65, 13.53, 0.05), 0, 'wood');
    // The bowsprit is given a plank to walk on
    b.plank(at(17.35, 10.2), at(9.2, 6.16), 0.42, 0.1, 'planks', { tint: F.wood }); for (let i = 0; i < 6; i++) { const q = mix(at(17.35, 10.1), at(9.2, 6.06), (i + 0.5) / 6); b.box(q, [0.12, 0.34, 0.5], 'cloth', { tint: F.rope, solid: false, rot: [0, 0, 26] }); }
    // Delivery label
    weldHere(b, (t) => t.at(at(9.6, 3.2, 2.35), [0, 14, 0], () => { t.box([0, 0, 0], [2.6, 1.5, 0.04], 'paint', { tint: F.white, solid: false }); word(t, 'DELIVER TO', [0, 0.45, 0.026], 0, 0.22, F.dark); word(t, 'THE SEA', [0, 0.1, 0.026], 0, 0.3, F.dark); word(t, 'SIGN HERE ....', [0, -0.45, 0.026], 0, 0.14, 0x2f8f86); t.rod([-0.6, 0.75, 0], [-0.9, 2.2, -0.8], 0.02, 'cloth', { tint: F.rope, solid: false }); t.rod([0.6, 0.75, 0], [0.3, 2.2, -0.9], 0.02, 'cloth', { tint: F.rope, solid: false }); }), false);
    // Two slings under the keel, up past the masts to the crane
    for (const [x, w] of [[-9.2, 3.4], [9.0, 1.9]] as const) weldHere(b, (t) => {
      const yk = x < 0 ? 0.6 : 2.2, pts: V3[] = [at(x, yk + 1.6, -w * 0.72), at(x, yk + 0.1, 0), at(x, yk + 1.6, w * 0.72)];
      const flat = (p: V3, q: V3) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), a = (Math.atan2(q[1] - p[1], q[2] - p[2]) * 180) / Math.PI; t.box(mix(p, q, 0.5), [0.75, 0.06, len + 0.05], 'cloth', { tint: 0xf0dfae, solid: false, chamfer: 0, rot: [-a, 0, 0] }); };
      flat(pts[0]!, pts[1]!); flat(pts[1]!, pts[2]!); for (const s of [-1, 1]) { const side = at(x, 6.2, s * (w + 0.35)); flat(s > 0 ? pts[2]! : pts[0]!, side); flat(side, [x, BOOM - 1.7, s * 2.3]); t.box([x, BOOM - 1.6, s * 2.3], [1.1, 0.5, 0.4], 'paint', { tint: F.ochre, solid: false }); }
    }, false);
    // Anchor hanging off the bow
    const ax = 20.7, az = 0.9, ay = 332.45;
    place(b, prefab(b.section, anchorIron), [ax, ay, az]); chain(b, [ax, ay + 4.4, az], [ax, ay + 12, az], 0.34); skyBeam(b, [ax, ay + 12, az], 90, 4);
    b.trigger('odd', at(12, 8), 7, 'freight-odd');
    b.way([ax, ay + ANCHOR.arm - 0.12, az + 0.9], { note: 'anchor arm', tol: 0.7 }); b.way([ax - 0.9, ay + ANCHOR.stock, az], { note: 'anchor stock', tol: 0.6 }); b.way(at(16.9, 9.98), { note: 'bowsprit', tol: 0.4 }); b.way(at(10.2, 6.65), { note: 'down the bowsprit', via: 'walk', tol: 0.4 });
    b.way(at(5.2, 6.15, 1.3), { note: 'forecastle' }); b.way(at(-2.8, 4.66, 1.5), { note: 'main deck', tol: 0.7 }); b.way(at(-6.6, 6.33, 1.4), { note: 'quarterdeck' }); b.way(at(-10.4, 8.12, 0.7), { note: 'after deck' }); b.way(at(-14.9, 10.5, 0.2), { note: 'poop' });
  });
}

// ---- 338 to 362: up through the crane ----
const BOOM = 361.9;
function craneTower(b: Builder): void {
  const T = F.teal, base = 338.3;
  inShip(b, () => {
    weldHere(b, (t) => {
      for (const x of [-20.6, -28.8]) for (const z of [-5.4, 5.4]) { t.box([x, (331.5 + BOOM - 1.4) / 2, z], [1, BOOM - 1.4 - 331.5, 1], WORN, { tint: T, chamfer: 0.06 }); for (let y = 334; y < 360; y += 3.2) t.box([x, y, z], [1.08, 0.16, 1.08], 'rust', { tint: 0xbfe8e2, detail: true }); t.box([x, 340.5, z], [1.05, 1.2, 1.05], 'paint', { tint: F.lime, solid: false, chamfer: 0 }); for (let i = 0; i < 3; i++) t.box([x, 340.1 + i * 0.4, z], [1.06, 0.18, 1.06], 'paint', { tint: F.dark, solid: false, chamfer: 0 }); }
      const tie = (p: V3, q: V3, w: number, h: number, solid = true) => beam(t, p, q, w, h, T, { solid });
      tie([-20.6, base - 0.1, -5.4], [-20.6, base - 0.1, 5.4], 0.8, 0.9); tie([-28.8, base - 0.1, -5.4], [-28.8, base - 0.1, 5.4], 0.8, 0.9); for (const z of [-5.4, 5.4]) { tie([-20.6, 357, z], [-28.8, 357, z], 0.8, 0.9); tie([-20.6, base - 0.1, z], [-28.8, base - 0.1, z], 0.8, 0.9); t.plank([-20.6, base + 0.6, z], [-28.8, 348.6, z], 0.4, 0.4, WORN, { tint: T, solid: false }); t.plank([-28.8, 349.4, z], [-20.6, 356, z], 0.4, 0.4, WORN, { tint: T, solid: false }); }
      tie([-20.6, 349.2, -5.4], [-20.6, 349.2, 5.4], 0.56, 0.7); tie([-20.6, BOOM - 1.4, -5.4], [-20.6, BOOM - 1.4, 5.4], 1, 1); tie([-28.8, 357, -5.4], [-28.8, 357, 5.4], 0.9, 0.9);
      for (const s of [-1, 1]) word(t, 'HEAVEN HOIST CO', [-24.7, 357 - 0.45, s * 5.81], s > 0 ? 0 : 180, 0.5, F.white);
    });
    for (const x of [-20.6, -28.8]) for (const z of [-5.4, 5.4]) clod(b, [x, 331.9, z], 1.5, 1.5, 2.2, { top: 'concrete', sides: 9 });
    // Landing platform
    b.slab([-20.9, base, 0], [3.6, 0.2, 4.6], 'container', { tint: F.white }); clod(b, [-21, base - 0.18, 0], 2, 2.5, 1.8, { top: 'concrete', solid: false });
    weldHere(b, (t) => { t.box([-21.6, base + 0.7, -1.75], [1.1, 1.4, 0.7], 'paint', { tint: F.ochre }); t.box([-21.6, base + 1.1, -1.38], [0.7, 0.4, 0.04], 'paint', { tint: F.dark, solid: false }); t.disc([-21.4, base + 1.2, -1.36], 0.05, 0.05, 'glow', { tint: 0x9dff8a, solid: false, rot: [90, 0, 0] }); word(t, 'LIFT >', [-21.6, base + 0.65, -1.38], 0, 0.18, F.dark); });
    // Lift cage
    const cage = b.mover('cage', [-24.4, base, 0], { k: 'path', pts: [[0, 0, 0], [0, 7.3, 0]], period: 10.4, hold: 0.24 }, () => {
      weldHere(b, (t) => {
        t.slab([0, 0, 0], [2.4, 0.16, 2.6], 'container', { tint: F.ochre }); for (const x of [-1.1, 1.1]) for (const z of [-1.2, 1.2]) t.rod([x, 0, z], [x, 3, z], 0.05, 'paint', { tint: F.ochre, solid: false, segs: 6 }); for (const z of [-1.2, 1.2]) for (const y of [0.55, 1.05]) t.rod([-1.1, y, z], [1.1, y, z], 0.03, 'paint', { tint: F.ochre, solid: false, segs: 5 });
        for (const z of [-1.2, 1.2]) t.rod([-1.1, 3, z], [1.1, 3, z], 0.05, 'paint', { tint: F.ochre, solid: false, segs: 6 }); for (const x of [-1.1, 1.1]) t.rod([x, 3, -1.2], [x, 3, 1.2], 0.05, 'paint', { tint: F.ochre, solid: false, segs: 6 });
        for (const z of [-0.3, 0.3]) t.rod([0, 3, z], [0, 11, z], 0.025, 'steel', { tint: F.iron, solid: false, segs: 5 }); t.rod([-1.1, 3, 0], [1.1, 3, 0], 0.07, 'paint', { tint: F.ochre, solid: false, segs: 6 });
      });
    });
    const y1 = base + 7.3, y2 = 349.2;
    b.slab([-27.0, y1, 1.0], [2.3, 0.2, 5.4], 'container', { tint: F.white }); for (const z of [-1, 2.6]) b.plank([-28.4, y1 - 0.2, z], [-26, y1 - 0.2, z], 0.2, 0.3, WORN, { tint: T, solid: false });
    // Gangway
    const g0: V3 = [-26.2, y1, 3.1], g1: V3 = [-20.9, y2, 3.1]; b.plank(g0, g1, 1, 0.1, 'planks', { tint: F.wood }); for (let i = 1; i < 11; i++) { const q = mix(g0, g1, i / 11); b.box([q[0], q[1] + 0.02, q[2]], [0.07, 0.06, 1], 'beam', { tint: 0xe8d2b8, detail: true, rot: [0, 0, 34] }); } for (const s of [-1, 1]) { b.rod([g0[0], g0[1] + 0.95, 3.1 + s * 0.52], [g1[0], g1[1] + 0.95, 3.1 + s * 0.52], 0.03, 'paint', { tint: F.ochre, solid: false, segs: 6 }); for (let i = 0; i <= 4; i++) { const q = mix(g0, g1, i / 4); b.rod([q[0], q[1] - 0.05, 3.1 + s * 0.52], [q[0], q[1] + 0.95, 3.1 + s * 0.52], 0.025, 'paint', { tint: F.ochre, solid: false, segs: 6 }); } }
    b.slab([-20.4, y2, 3.1], [1.4, 0.16, 1.7], 'container', { tint: F.white });
    // Reel and cabinets on the near leg pair, zigzag up
    b.slab([-20.8, y2, -3.9], [1.9, 0.16, 1.9], 'container', { tint: F.white });
    weldHere(b, (t) => {
      t.rod([-23.0, y2 + 1.0, -5.2], [-23.0, y2 + 1.0, -3.8], 1.0, 'paint', { tint: F.ochre, segs: 24, solid: false }); for (const z of [-5.25, -3.75]) t.rod([-23.0, y2 + 1.0, z - 0.05], [-23.0, y2 + 1.0, z + 0.05], 1.15, 'paint', { tint: F.white, segs: 24, solid: false });
      t.slab([-23.0, y2 + 2.12, -4.5], [1.7, 0.14, 1.7], 'container', { tint: F.white }); t.collider({ t: 'box', h: [0.8, 0.95, 0.75] }, [-23.0, y2 + 1.0, -4.5], 0, 'metal');
      t.box([-25.3, y2 + 3.4, -4.5], [1.5, 1.7, 1.5], 'paint', { tint: F.teal }); t.slab([-25.3, y2 + 4.3, -4.5], [1.7, 0.1, 1.7], 'container', { tint: F.white }); word(t, 'BUZZ', [-25.3, y2 + 3.5, -3.74], 0, 0.3, F.white);
      t.box([-27.5, y2 + 5.4, -4.55], [1.3, 1.5, 1.2], 'paint', { tint: F.ochre }); t.slab([-27.5, y2 + 6.2, -4.55], [1.5, 0.1, 1.3], 'container', { tint: F.white });
      for (const [x, y] of [[-23.0, y2 + 2.05], [-25.3, y2 + 2.6], [-27.5, y2 + 4.7]] as const) for (const d of [-0.5, 0.5]) t.rod([x + d, y, -5.3], [x + d, 356.6, -5.3], 0.05, 'steel', { tint: F.steel, solid: false, segs: 6 }); for (const y of [y2 + 3, y2 + 5]) t.rod([-22.4, y, -5.32], [-28.2, y, -5.32], 0.04, 'plastic', { tint: F.dark, solid: false, segs: 6 });
    });
    // Machinery house with a ledge round it
    const hy = 357.5;
    weldHere(b, (t) => {
      t.slab([-25.4, hy, 0.4], [8.2, 0.24, 8.4], 'container', { tint: F.white, solid: false }); t.collider({ t: 'box', h: [4.1, 0.12, 4.2] }, [-25.4, hy - 0.12, 0.4], 0, 'metal');
      t.box([-25.2, hy + 1.2, 1.2], [6, 2.4, 5], 'container', { tint: F.teal }); t.slab([-25.2, hy + 2.5, 1.2], [6.3, 0.12, 5.3], 'container', { tint: F.white }); for (const x of [-27, -25.2, -23.4]) { t.box([x, hy + 1.4, -1.33], [1, 0.8, 0.05], 'paint', { tint: F.dark, solid: false }); for (let i = 0; i < 5; i++) t.box([x, hy + 1.1 + i * 0.15, -1.38], [0.96, 0.05, 0.06], 'paint', { tint: F.steel, detail: true }); }
      t.box([-22.4, hy + 0.55, -2.4], [1.3, 1.1, 1.3], 'paint', { tint: F.ochre }); t.slab([-22.4, hy + 1.18, -2.4], [1.45, 0.1, 1.45], 'container', { tint: F.white });
    });
    b.way([-20.2, base, 0.3], { note: 'crane platform' }); b.way([0.1, 0, 0], { on: cage, note: 'lift cage' }); b.way([-27.0, y1, 0.6], { note: 'first gallery' }); b.way([-26.6, y1, 3.0], { via: 'walk', tol: 0.4 }); b.way([-20.5, y2, 3.1], { note: 'top of the gangway', via: 'walk' });
    b.way([-20.6, y2, -3.6], { note: 'across the tie beam', via: 'walk', tol: 0.5 }); b.way([-23.0, y2 + 2.12, -4.45], { note: 'cable reel' }); b.way([-25.3, y2 + 4.3, -4.45], { note: 'buzzing box' }); b.way([-27.5, y2 + 6.2, -4.55], { note: 'next box' }); b.way([-27.3, hy, -2.8], { note: 'machine deck' });
    b.way([-23.8, hy, -2.4], { note: 'past the vents', via: 'walk' }); b.way([-22.4, hy + 1.18, -2.4], { note: 'step up' }); b.way([-23.4, hy + 2.5, 0.8], { note: 'machine house roof' });
  });
}

// ---- 362: along the boom ----
function boom(b: Builder): void {
  const T = F.teal, y = BOOM, x0 = -22.3, xa = -5.4, xb = 6, x1 = 27;
  inShip(b, () => {
    weldHere(b, (t) => {
      for (const s of [-1, 1]) for (const [p, q] of [[x0, xa], [xb, x1]] as const) { beam(t, [p, y, s * 1.75], [q, y, s * 1.75], 1.15, 1.35, T); t.slab([(p + q) / 2, y + 0.014, s * 1.75], [q - p, 0.03, 0.7], 'container', { tint: F.white, solid: false, chamfer: 0 }); for (let x = p + 0.5; x < q; x += 1) t.box([x, y + 0.02, s * 2.2], [0.5, 0.03, 0.12], 'paint', { tint: F.lime, solid: false, chamfer: 0 }); }
      for (const x of [-22, -16, -10.5, -6, 6.6, 12, 18, 24, 26.6]) t.box([x, y - 0.75, 0], [0.5, 0.9, 2.6], WORN, { tint: T, chamfer: 0.04 });
      for (const s of [-1, 1]) { // torn ends and the two ropes the trolley rides on
        for (const [x, d] of [[xa, 1], [xb, -1]] as const) for (let i = 0; i < 4; i++) t.box([x + d * 0.2, y - 0.2 - i * 0.32, s * 1.75 + t.range(-0.35, 0.35)], [t.range(0.4, 1.1), 0.05, 0.22], WORN, { tint: T, detail: true, rot: [t.range(-30, 30), t.range(-20, 20), t.range(-25, 25)] });
        t.rod([xa - 0.5, y - 0.35, s * 1.3], [xb + 0.5, y - 0.35, s * 1.3], 0.05, 'steel', { tint: F.steel, solid: false, segs: 8 });
      }
      // Tall frame and stays
      for (const s of [-1, 1]) { t.plank([-20.6, y - 1.5, s * 3.8], [-21.6, y + 13, s * 0.6], 0.5, 0.5, WORN, { tint: T }); t.plank([-28.2, y - 2.0, s * 4.6], [-21.8, y + 13, s * 0.6], 0.4, 0.4, WORN, { tint: T, solid: false }); for (const [x, r] of [[-11, 0.09], [11, 0.1], [25, 0.1]] as const) t.rod([-21.6, y + 13, s * 0.6], [x, y, s * 2.3], r, 'steel', { tint: 0xa6b0b4, solid: false, segs: 6 }); }
      t.box([-21.7, y + 13, 0], [0.9, 0.8, 2], WORN, { tint: T, solid: false }); t.disc([-21.7, y + 13.9, 0], 0.12, 0.4, 'glow', { tint: 0xffb43c, solid: false });
      t.plank([-20.9, y + 4.6, -2.7], [-20.9, y + 4.6, 2.7], 0.3, 0.3, WORN, { tint: T, solid: false });
      // Driver's cabin under the tip
      t.box([22.5, y - 2.6, 0], [2.6, 2.2, 2], 'paint', { tint: F.white, chamfer: 0.12 }); t.box([22.5, y - 2.4, 0], [2.64, 1, 1.7], 'glow', { tint: 0x8fb8c8, solid: false, chamfer: 0 }); t.box([22.5, y - 2.4, 0], [2.3, 1, 2.04], 'glow', { tint: 0x8fb8c8, solid: false, chamfer: 0 });
    });
    b.light([-21.7, y + 14, 0], 0xffb43c, 1.4); b.light([22.5, y - 2.3, 1.2], F.glow, 0.8);
    const car = b.mover('trolley', [xa + 1.45, y, 0], { k: 'path', pts: [[0, 0, 0], [xb - xa - 2.9, 0, 0]], period: 9, hold: 0.22 }, () => weldHere(b, (t) => {
      t.slab([0, 0, 0], [2.6, 0.22, 4.5], 'container', { tint: F.ochre }); for (const s of [-1, 1]) for (const x of [-0.9, 0.9]) t.rod([x, -0.32, s * 1.18], [x, -0.32, s * 1.42], 0.24, 'steel', { tint: 0x9aa0a4, solid: false, segs: 14 });
      t.box([0, 0.4, 0], [1.1, 0.8, 1.6], 'paint', { tint: F.dark }); t.rod([-0.3, 0.55, -1], [-0.3, 0.55, 1], 0.32, 'steel', { tint: F.iron, solid: false }); for (const s of [-1, 1]) { t.box([1.24, 0.02, s * 1.7], [0.12, 0.03, 1], 'paint', { tint: F.lime, solid: false, chamfer: 0 }); t.box([-1.24, 0.02, s * 1.7], [0.12, 0.03, 1], 'paint', { tint: F.lime, solid: false, chamfer: 0 }); }
      for (const z of [-0.3, 0.3]) t.rod([0, -0.2, z], [0, -2.6, z], 0.03, 'steel', { tint: F.iron, solid: false }); t.box([0, -2.8, 0], [0.5, 0.6, 0.9], 'paint', { tint: F.ochre, solid: false }); t.tube([[0, -3.1, 0], [0.05, -3.4, 0.1], [0, -3.7, 0.3], [0, -3.9, 0], [0, -3.7, -0.25]], 0.07, 'steel', { tint: F.steel, solid: false });
    }));
    gull(b, [17, y + 0.04, -1.8], 250); gull(b, [17.7, y + 0.04, -1.6], 280);
    b.trigger('view', [-14, y, 1.7], 4, 'freight-view');
    b.way([x0 + 0.8, y, 1.75], { note: 'onto the boom' }); b.way([xa - 0.6, y, 1.75], { note: 'where the boom stops', via: 'walk' }); b.way([0, 0, 1.75], { on: car, note: 'trolley', tol: 0.7 }); b.way([xb + 1.1, y, 1.75], { note: 'other half', tol: 0.8 }); b.way([x1 - 0.6, y, 1.75], { note: 'tip of the boom', via: 'walk' });
    b.trigger('hard', [x1 - 3, y, 1.75], 4, 'freight-hard');
  });
}

// ---- 362 to 374: a box that turns, a stack that should not stand ----
function jenga(b: Builder): void {
  const c: V3 = [27.0, 0, -13.4], top = 362.3, to = P(347.5, 34.4, 0);
  const box1 = b.mover('turning', [c[0], top - H, c[2]], { k: 'swing', axis: [0, 1, 0], amp: Math.PI / 2, period: 15 }, () => { container(b, [0, 0, 0], 0, box(F.blue, 'ROUNDABOUT', { len: BOX.long })); slings(b, BOX.long, H, 9, 13); b.slab([0, H + 0.03, 0], [1.6, 0.04, 11], 'container', { tint: F.white, solid: false }); }, heading(c, to) + 90);
  skyBeam(b, [c[0], top - H + 13, c[2]], 50);
  b.way([0, H, 0], { on: box1, note: 'turning box', tol: 5.7 });
  const y1 = 363.2, y2 = y1 + H, y3 = y2 + H;
  ring(b, 349, 34.6, 0, () => {
    clod(b, [0, y1 - H - 0.02, 0], 2, 5, 3.6, { top: 'concrete' });
    container(b, [0, y1 - H, 0], 0, box(F.white, 'PAPER BOAT', { len: BOX.long, back: 'ajar', front: 'open' })); container(b, [0.3, y1, 1.6], 74, box(F.teal, 'MAYBE', {})); container(b, [-0.5, y2, 4.7], 4, box(F.ochre, 'GOOD LUCK', { front: 'ajar' }));
    palletPile(b, [0.35, y1, -0.75], 8, -10); crate(b, [2.0, y2, 0.95], [1.5, 0.95, 1.2], 12); 
    drum(b, [-0.9, y1, -4.7], F.teal);
    for (const s of [-1, 1]) weldHere(b, (t) => { t.rod([s * 1.32, y1 - H + 0.2, 0.3], [s * 1.32, y1 - 0.1, 2.4], 0.025, 'steel', { tint: F.steel, solid: false, segs: 5 }); t.rod([s * 1.32, y1 - H + 0.2, 2.4], [s * 1.32, y1 - 0.1, 0.3], 0.025, 'steel', { tint: F.steel, solid: false, segs: 5 }); });
    b.way([0.2, y1, -5.0], { note: 'paper boat box', tol: 1 }); b.way([0.35, y1 + 1.16, -0.75], { note: 'more pallets' }); b.way([0.1, y2, 0.88], { note: 'maybe box', tol: 0.5 }); b.way([1.95, y2 + 0.96, 0.95], { note: 'big crate', tol: 0.6 }); b.way([0, y3, 2.6], { note: 'good luck box', tol: 0.9 });
  });
}

// ---- 369 to 380: the steep belt, the floodlight, one more box on a cable ----
function floodlight(b: Builder): void {
  const y3 = 369, a = P(362.4, 34.4, y3), c = P(375.9, 36.2, 374.35);
  conveyor(b, a, c, 1.9, -2.4, { legs: 2, tint: F.teal });
  b.way([a[0] - 0.2, y3, a[2] - 1.3], { note: 'end of the good luck box', via: 'walk', tol: 0.8 }); b.way(mix(a, c, 0.5), { note: 'last belt', tol: 0.8 });
  ring(b, 379.2, 36.6, 0, () => {
    const g = 374.4, yard = g + 4.3;
    clod(b, [0, g - 0.25, 0], 1.7, 1.7, 2.6, { top: 'concrete' });
    weldHere(b, (t) => {
      t.disc([0, g, 0], 1.9, 0.3, 'concrete', { tint: 0xece4d6, segs: 20 }); t.rod([0, g, 0], [0, g + 13, 0], 0.32, 'paint', { tint: F.white, r2: 0.2, segs: 14 }); for (const y of [1.2, 7, 9]) t.rod([0, g + y, 0], [0, g + y + 0.4, 0], 0.34, 'paint', { tint: F.lime, solid: false, segs: 14 });
      // Brackets that hold junction boxes, then the yard
      t.slab([0.95, g + 2.1, 0.45], [1.5, 0.14, 1.2], 'container', { tint: F.ochre }); t.plank([1.5, g + 1.96, 0.45], [0.2, g + 0.9, 0.1], 0.1, 0.1, 'paint', { tint: F.iron, solid: false });
      t.slab([-3.9, yard, -0.1], [9.4, 0.3, 0.6], 'container', { tint: F.white, chamfer: 0.02 }); for (let i = 0; i < 4; i++) t.box([-1.9 - i * 1.9, yard - 0.5, 0.05], [0.9, 0.55, 0.4], 'paint', { tint: F.dark, solid: false }); for (let i = 0; i < 4; i++) t.box([-1.9 - i * 1.9, yard - 0.52, 0.27], [0.74, 0.4, 0.04], 'glow', { tint: F.glow, solid: false, chamfer: 0 });
      t.rod([0, g + 8, 0], [-7.6, yard, -0.1], 0.03, 'steel', { tint: F.steel, solid: false, segs: 5 }); t.rod([0, g + 8, 0], [-3.6, yard, -0.1], 0.03, 'steel', { tint: F.steel, solid: false, segs: 5 });
      t.disc([0, g + 12.6, 0], 1.5, 0.16, 'paint', { tint: F.white, solid: false, segs: 18 }); for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI * 2; t.box([Math.cos(q) * 1.5, g + 12.4, Math.sin(q) * 1.5], [0.5, 0.6, 0.5], 'paint', { tint: F.dark, solid: false, rot: (-i / 6) * 360 }); t.box([Math.cos(q) * 1.77, g + 12.4, Math.sin(q) * 1.77], [0.05, 0.44, 0.4], 'glow', { tint: F.glow, solid: false, chamfer: 0, rot: (-i / 6) * 360 }); }
    });
    for (let i = 0; i < 4; i++) b.light([-1.9 - i * 1.9, yard - 0.5, 0.5], F.glow, 1, i === 1 ? 0.5 : 0); b.light([0, g + 12.4, 0], F.glow, 3.4);
    gull(b, [-5.6, yard, 0.12], 0);
    b.way([-0.7, g, -1.1], { note: 'floodlight', tol: 0.8 }); b.way([1.2, g + 2.1, 0.5], { note: 'its bracket', tol: 0.5 }); b.way([-0.75, yard, -0.1], { note: 'the yard', tol: 0.5 }); b.way([-8.2, yard, -0.1], { note: 'end of the yard', via: 'walk', tol: 0.4 });
  });
  ring(b, 387.6, 26.2, 0, () => {
    const y = 379.0, up = 11, s3 = b.mover('swing3', [0, y - BOX.floor, 0], { k: 'swing', axis: [1, 0, 0], amp: 0.09, period: 6.6, pivot: [0, up, 0] }, () => { container(b, [0, 0, 0], 0, box(F.blue, 'ALMOST', { front: 'open', back: 'open' })); slings(b, BOX.short, H, 7, up); b.box([0.8, BOX.floor + 0.4, 0.6], [0.8, 0.8, 0.8], 'plywood', { rot: 15 }); b.model('duck', [0.8, BOX.floor + 0.8, 0.6], { scale: 1.6, rot: 200, collide: 'none' }); });
    skyBeam(b, [0, y + up, 0], 40);
    b.way([-0.2, BOX.floor, -2.3], { on: s3, note: 'last swinging box', tol: 0.8 }); b.way([-0.2, BOX.floor, 2.7], { on: s3, note: 'out of it', tol: 0.6, via: 'walk' });
  });
}

// ---- 380 to 395: the stack under the street ----
function lastStack(b: Builder): void {
  ring(b, 400.3, 28.2, 0, () => { const y = 379.0; clod(b, [0, y - 0.15, 0], 2, 2, 2.4, { top: 'concrete', solid: false }); b.slab([0, y, 0], [3.4, 0.3, 3.4], 'concrete', { tint: 0xece4d6 }); const top = tyre(b, [0, y, 0], 14, 4.2); b.way([0, top, 0], { note: 'last tyre', via: 'bounce', tol: 0.8 }); });
  const yA = 386.7, yB = yA + H, yC = yB + H + 0.2, E = SECTIONS[4]!.entry;
  ring(b, 403.4, 34, 0, () => { container(b, [0, yA - H, 0], 90, box(F.teal, 'NEARLY', { back: 'ajar' })); clod(b, [0, yA - H - 0.02, 0], 3, 1.7, 3, { top: 'concrete' }); palletPile(b, [0.9, yA, 0.1], 8, 5); b.way([-1.6, yA, 0], { note: 'nearly box', tol: 1 }); b.way([0.9, yA + 1.16, 0.1], { note: 'last pallets' }); });
  ring(b, 397.6, 38.6, 0, () => { container(b, [0, yB - H, 0], 0, box(F.ochre, 'THERE', {})); crate(b, [0.3, yB, -0.1], [1.7, 1.05, 1.5], 4); b.way([0.2, yB, 1.9], { note: 'there box', tol: 0.8 }); b.way([0.3, yB + 1.05, -0.1], { note: 'crate' }); });
  ring(b, 391.4, 37.4, 0, () => { container(b, [0, yC - H, 0], 90, box(F.white, 'TOP SHELF', {})); b.box([0, yC - H - 0.1, 0.9], [4, 0.2, 0.3], 'beam', { tint: F.wood, solid: false }); b.way([0.3, yC, 0.2], { note: 'top shelf', tol: 0.6 }); });
  b.at(E, -25.2, () => {
    container(b, [0, -0.15 - H, 0], 0, box(F.blue, 'THIS SIDE UP', {}));
    b.slab([0, 0, 0], [3.8, 0.15, 4.4], 'planks', { tint: F.wood }); for (const s of [-1, 1]) b.box([s * 1.6, -0.26, 0], [0.2, 0.22, 4.4], 'beam', { tint: F.wood, solid: false });
    b.model('tyre', [1.5, 0, 1.5], { scale: 1.1, rot: [80, 20, 0], collide: 'none' });
  });
  b.way(E, { note: 'the street starts here' });
}

// ---- away from the climb ----
function yard(b: Builder): void {
  // Under the last stack: a net and a box that lead back to the paper boat. Costs height, not the evening.
  ring(b, 372.6, 32.6, 0, () => container(b, [0, 363.35 - H, 0], 0, box(F.teal, 'SECOND CHANCE', { len: BOX.long, back: 'ajar' })));
  net(b, P(384.6, 32.8, 363.5), P(402, 33.6, 365.2), 8);
  // A burst box of bath toys drifting off in good order
  ring(b, 233, 20.5, 0, () => {
    container(b, [0, 301, 0], [-14, 20, 9], box(F.blue, 'BATH TIME', { front: 'open' })); clod(b, [0, 300.6, -1.4], 1.6, 2, 2.2, { top: 'concrete' });
    for (let i = 0; i < 6; i++) b.model('duck', [2.2 + i * 1.5, 302.4 + i * 1.15 + (i % 2) * 0.4, 4.6 + i * 2.1], { scale: 4.2, rot: [b.range(-14, 14), 60 + b.range(-50, 50), b.range(-12, 12)], surface: 'plastic', collide: 'hull' });
  });
  barge(b);
  // Boxes waiting their turn, out of the way
  const spare: [number, number, number, number, Rot, string][] = [
    [152, 23, 299, F.white, 40, 'LATER'], [153, 23, 301.9, F.teal, 62, 'NEVERMIND'], [116, 47, 303, F.ochre, 12, 'NORDLY'], [118, 46.5, 305.9, F.blue, -8, 'OKAPI'], [262, 50, 300, F.white, 100, 'BLUE HERON'], [264, 50, 302.9, F.ochre, 118, 'TWO SOCKS'],
    [70, 30, 332, F.teal, 30, 'OVER THERE'], [72, 30.5, 334.9, F.white, 55, 'NOT TODAY'], [230, 46, 352, F.blue, 20, 'STILL HERE'], [335, 50, 340, F.ochre, 70, 'ANY DAY NOW'], [337, 50, 342.9, F.teal, 88, 'EVENTUALLY'],
  ];
  spare.forEach(([a, r, y, t, rot, n], i) => { b.at(P(a, r, y), rot, () => container(b, [0, 0, 0], 0, box(t, n, { back: i % 3 ? 'shut' : 'ajar' }))); if (i === 0 || i === 2 || i === 4 || i === 6 || i === 8 || i === 9) clod(b, P(a, r, y - 0.02), 2.6, 2.6, 3, { top: 'concrete' }); });
}

/** A flat barge adrift under the galleon. It catches what comes off the ship and the boom, and its bow lies against the half moon box. */
function barge(b: Builder): void {
  const y = 298.3, L = 30, W = 9;
  b.at([-13.4, y, -3.6], [0, 90, 0], () => { // +Z points to +X in the world, away from the stack
    const pts: V3[] = [[W / 2, 0, -L / 2 + 1], [W / 2, 0, L / 2 - 3], [2.4, 0, L / 2], [W / 2 - 0.3, -2.6, -L / 2 + 3], [W / 2 - 0.3, -2.6, L / 2 - 5], [1.4, -2.2, L / 2 - 2.4]];
    const all = pts.flatMap(([x, h, z]) => [x, h, z, -x, h, z]); b.collider({ t: 'hull', pts: new Float32Array(all) }, [0, 0, 0], 0, 'metal');
    // Hull plates from an outline swept down in three strakes
    const ring0: [number, number][] = [[-W / 2, -L / 2 + 1], [W / 2, -L / 2 + 1], [W / 2, L / 2 - 3], [2.4, L / 2], [-2.4, L / 2], [-W / 2, L / 2 - 3]], tris: number[] = [], lay = [[1, 0, 0], [1, -1.1, 0], [0.94, -2.6, 2]] as const;
    const at = (k: number, i: number): V3 => { const [x, z] = ring0[(i + 6) % 6]!, [f, h, c] = lay[k]!; return [x * f, h, z - Math.sign(z) * c]; };
    const hullTris = (a: number, c: number) => { const o: number[] = []; for (let k = a; k < c; k++) for (let i = 0; i < 6; i++) { const p = at(k, i), q = at(k, i + 1), r = at(k + 1, i + 1), s = at(k + 1, i); o.push(...p, ...q, ...r, ...p, ...r, ...s); } return o; };
    const geo = (o: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(o), 3)); return fixWinding(g); };
    b.shape(geo(hullTris(0, 1)), [0, 0, 0], 'rust', { tint: 0x7fd0c8, collide: 'none' }); b.shape(geo(hullTris(1, 2)), [0, 0, 0], 'rust', { tint: 0xc08a78, collide: 'none' });
    for (let i = 1; i < 5; i++) tris.push(...at(2, 0), ...at(2, i), ...at(2, i + 1)); b.shape(geo(tris), [0, 0, 0], 'rust', { tint: 0xc08a78, collide: 'none' });
    const deck: number[] = []; for (let i = 1; i < 5; i++) deck.push(...at(0, 0), ...at(0, i + 1), ...at(0, i)); const dg = new BufferGeometry(); dg.setAttribute('position', new BufferAttribute(new Float32Array(deck), 3)); dg.computeVertexNormals(); b.shape(dg, [0, 0, 0], 'container', { tint: 0xb8c4c0, collide: 'none' });
    weldHere(b, (t) => {
      for (const s of [-1, 1]) { t.box([s * (W / 2 - 0.12), 0.18, -1], [0.24, 0.36, L - 4], 'paint', { tint: F.ochre, solid: false }); for (let z = -11; z < 12; z += 4.5) { t.disc([s * (W / 2 - 0.7), 0.5, z], 0.17, 0.5, 'rust', { tint: F.iron, rBottom: 0.24 }); t.mesh(FENDER, 'plastic', new Matrix4().makeRotationY(Math.PI / 2).setPosition(s * (W / 2 + 0.12), -0.6, z + 2.2), { tint: F.rubber }); } }
      // Hatch covers and a wheelhouse nobody steers from
      for (const z of [-6.5, -0.6]) { t.box([0, 0.35, z], [5, 0.7, 5], 'paint', { tint: 0x7f9c98 }); for (let i = 0; i < 5; i++) t.slab([0, 0.76, z - 2 + i], [5.1, 0.08, 0.92], 'planks', { tint: F.wood, solid: false }); }
      t.box([0, 1.5, 9.4], [4, 3, 3.4], 'container', { tint: F.white }); t.slab([0, 3.05, 9.4], [4.5, 0.12, 4], 'planks', { tint: F.wood }); for (const s of [-1, 1]) { t.box([s * 2.0, 2.0, 9.4], [0.05, 0.9, 2.4], 'glow', { tint: 0x9a6a30, solid: false, chamfer: 0 }); for (const k of [-0.6, 0.6]) t.box([s * 2.03, 2.0, 9.4 + k], [0.06, 0.95, 0.07], 'paint', { tint: F.teal, solid: false }); } t.box([0, 2.0, 7.69], [3.2, 0.9, 0.05], 'glow', { tint: 0x9a6a30, solid: false, chamfer: 0 }); for (const k of [-0.8, 0, 0.8]) t.box([k, 2.0, 7.66], [0.07, 0.95, 0.06], 'paint', { tint: F.teal, solid: false });
      t.rod([1.2, 3, 10.2], [1.2, 4.7, 10.2], 0.24, 'paint', { tint: F.ochre }); t.rod([1.2, 4.2, 10.2], [1.2, 4.5, 10.2], 0.25, 'paint', { tint: F.dark, solid: false }); word(t, 'PATIENCE', [0, -0.55, L / 2 + 0.02], 0, 0.6, F.white); for (const s of [-1, 1]) word(t, 'PATIENCE', [s * (W / 2 + 0.015), -0.62, 7.6], s * 90, 0.62, F.white);
    });
    b.light([0, 2, 7.2], F.glow, 1, 0.4); crate(b, [3, 0, -11], [1.2, 1, 1.1], 20); drum(b, [-2.8, 0, -11.6], F.lime); drum(b, [-3.4, 0, -11], F.ochre);
    gull(b, [0.4, 3.05, 8.2], 190);
  });
}
