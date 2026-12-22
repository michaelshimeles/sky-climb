// The escapement itself: a 26 m wheel that ticks, the anchor that holds it, and the pendulum that rides below. All of it can be climbed.
import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { BODY, bell, C, cock, fuse, gear, lamp, lathe, mat4, mid, miniScrew, once, out, P, pillar, prism, RAD, rings, screw, screwRing, TAU } from './parts.ts';
import { moonDial } from './face.ts';
import { FOOT } from './train.ts';
import { cog } from './weights.ts';

/** Seconds for one full swing of the pendulum. The wheel moves one tooth in that time, in two ticks. */
const BEAT = 5.6;
export const W = { deg: 300, r: 40, y: 862, n: 15, tip: 13, pivot: 17.6, amp: 0.1 };

export function step5(b: Builder): void {
  const k = P(317.2, 42.4, 843.8);
  screw(b, k, 1.25, 1.2, 60);
  b.way(k);
}

export function wheel(b: Builder): void {
  b.at(P(W.deg, W.r, W.y), out(W.deg), () => {
    // ---- the frame that carries it ----
    for (const s of [-1, 1]) {
      pillar(b, [s * 17.4, FOOT - W.y, -3.4], 41.6, 0.75);
      pillar(b, [s * 17.4, FOOT - W.y, 4.6], 28, 0.5);
      // Base plate, split in the middle for the pendulum.
      const fy = FOOT - W.y;
      b.slab([s * 12.8, fy, 0.4], [12.4, 0.7, 10.4], BODY, { tint: C.brassDark, chamfer: 0.12 });
      b.slab([s * 12.8, fy + 0.013, 0.4], [11.4, 0.05, 9.4], 'brass', { tint: C.brassLight, solid: false, chamfer: 0 });
      b.slab([s * 12.8, fy - 0.7, 0.4], [11.2, 0.5, 9.2], BODY, { tint: C.brass, solid: false, chamfer: 0.12 });
      for (const x of [7.4, 18.2]) for (const z of [-4, 4.8]) miniScrew(b, [s * x, fy + 0.02, z], 0.26, x * 40);
      b.box([s * 17.4, 8.2, 0.6], [1.0, 0.4, 9.6], BODY, { tint: C.brassDark });
    }
    b.box([0, 21.6, -3.4], [37, 1.0, 1.5], BODY, { tint: C.brassDark });
    b.box([0, 22.3, -3.4], [33, 0.5, 1.0], BODY, { tint: C.brass, solid: false });
    b.box([0, 0, -4.2], [35, 1.1, 0.8], BODY, { tint: C.brassDark });
    b.box([0, 19.0, -3.4], [1.6, 5.0, 1.0], BODY, { tint: C.brass });
    for (let i = -4; i <= 4; i++) if (Math.abs(i) > 1) b.ball([i * 3.7, 22.8, -3.4], 0.36, 'brass', { tint: C.brassLight, solid: false, segs: 10 });

    for (const s of [-1, 1]) {
      b.tube([[s * 17.4, 13.5, -3.4], [s * 16.6, 17.6, -3.4], [s * 14.2, 20.4, -3.4], [s * 10, 21.4, -3.4]], 0.4, BODY, { tint: C.brass, solid: false, segs: 7 });
      b.tube([[s * 17.4, -12, -3.4], [s * 16.4, -6, -3.8], [s * 13.5, -1.6, -4.1], [s * 9, -0.4, -4.2]], 0.34, BODY, { tint: C.brass, solid: false, segs: 8 });
      lamp(b, [s * 17.4, 9.4, 4.6], 0.5, 1); lamp(b, [s * 17.4, 23.2, -3.4], 0.5, 1); lamp(b, [s * 15.9, FOOT - W.y, 4.6], 0.24, 1, 1.4);
    }
    moonDial(b, 27, -3.4);

    // ---- escape wheel ----
    const T = BEAT * W.n, start = 9 / 360;
    b.mover('escape-wheel', [0, 0, 0], { k: 'all', of: [{ k: 'spin', axis: [0, 0, 1], period: T, phase: start }, { k: 'swing', axis: [0, 0, 1], amp: BEAT / (2 * T), period: BEAT / 2, phase: 0.5 }] }, () => {
      gear(b, { n: W.n, r: 11.6, t: 2.4, add: 1.4, ded: 1.5, axis: 'z', tooth: 'escape', win: [[2.4, 8.4, 6, 1.0]] }, 'brass', C.brass);
      rings(b, 'z', [9.8, 8.7, 2.05], 2.4, C.brassLight, 0.05); rings(b, 'z', [9.25], 2.4, C.brassLight, 0.3);
      screwRing(b, 'z', 9.25, 15, 2.4, 0.26);
      for (const s of [-1, 1]) {
        b.rod([0, 0, s * 1.2], [0, 0, s * 1.7], 1.5, 'brass', { tint: C.brassLight, segs: 32 });
        b.rod([0, 0, s * 1.7], [0, 0, s * 2.0], 0.95, 'steel', { tint: C.blue, segs: 24 });
      }
      b.rod([0, 0, -4.4], [0, 0, 3.4], 0.5, 'steel', { tint: C.steel });
      // Ivory inlay on every spoke.
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box([Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0], [5.2, 0.36, 2.46], 'porcelain', { rot: [0, 0, (a / RAD)], tint: C.ivory, solid: false, chamfer: 0.02 }); }
    });

    // ---- anchor and pendulum, one rigid piece ----
    const top = 0.45, end = 9.3;
    const anchor = b.mover('anchor', [0, W.pivot, 0], { k: 'swing', axis: [0, 0, 1], amp: W.amp, period: BEAT, phase: 0.25 }, () => {
      const g = once('anchor', () => {
        const s = new Shape(), right: [number, number][] = [[end, top], [9.9, 0.1], [10.15, -1.6], [9.9, -4.2], [9.35, -6.6], [8.5, -8.3], [8.15, -7.3], [8.3, -5.2], [7.9, -3.2], [6.8, -1.7], [5.0, -0.95], [2.4, -0.75], [1.3, -1.25], [0, -1.45]];
        s.setFromPoints([...right.map(([x, y]) => new Vector2(x, y)), ...right.slice(0, -1).reverse().map(([x, y]) => new Vector2(-x, y))]);
        for (const e of [-1, 1]) s.holes.push(new Path(Array.from({ length: 12 }, (_, i) => new Vector2(e * 8.75 + Math.cos(-i * TAU / 12) * 0.5, -1.35 + Math.sin(-i * TAU / 12) * 0.5))));
        const x = new ExtrudeGeometry(s, { depth: 0.76, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 1, steps: 1 });
        x.translate(0, 0, -0.38); x.deleteAttribute('uv'); return x;
      });
      b.mesh(g, BODY, mat4(), { tint: C.blue });
      b.collider({ t: 'box', h: [end, 0.55, 0.45] }, [0, top - 0.55, 0], 0, 'metal');
      for (const s of [-1, 1]) {
        b.collider({ t: 'box', h: [0.95, 3.4, 0.45] }, [s * 9.0, -3.8, 0], [0, 0, s * 4], 'metal');
        b.box([s * 8.75, -7.6, 0], [0.8, 1.7, 1.0], 'crystal', { rot: [0, 0, s * -28], tint: 0x9fd0ff, solid: false });
        b.box([s * 4.6, top + 0.012, 0], [7.2, 0.03, 0.14], 'porcelain', { tint: C.ivory, solid: false, chamfer: 0 });
      }
      b.rod([0, 0, -3.2], [0, 0, 0.62], 0.72, 'brass', { tint: C.brassLight, segs: 32 });
      b.ball([0, 0, 0.62], 0.34, 'glow', { tint: 0x5a8cff, solid: false, segs: 14 }); b.light([0, 0, 1.0], 0x7fb0ff, 1.6, 0.8);
      // Gridiron rod.
      const L = 36.2, z = -2.3;
      b.rod([0, 0, z], [0, -L + 1.5, z], 0.13, 'steel', { tint: C.steel });
      for (const x of [-0.75, -0.38, 0.38, 0.75]) b.rod([x, -3, z], [x, -L + 4.6, z], 0.1, Math.abs(x) > 0.5 ? 'steel' : 'brass', { tint: Math.abs(x) > 0.5 ? C.steel : C.brassLight, solid: false });
      for (const y of [-3, -10, -17, -24, -L + 4.6]) b.box([0, y, z], [2.0, 0.42, 0.34], 'brass', { tint: C.brass, solid: false });
      // Bob: a drum, so that there is something flat to stand on.
      const bz = -0.4, R = 2.3, D = 3.2, turn: V3 = [90, 0, 0];
      b.shape(lathe([[0, -D / 2], [R - 0.2, -D / 2], [R, -D / 2 + 0.2], [R, D / 2 - 0.2], [R - 0.2, D / 2], [R - 0.7, D / 2 - 0.12], [R - 0.8, D / 2 + 0.1], [0, D / 2 + 0.35]], 56), [0, -L, bz], BODY, { rot: turn, tint: C.brass, collide: 'none' });
      lamp(b, [1.15, -L + R + 0.12, bz - 1.1], 0.16, 0.7, 0.8);
      prism(b, [0, -L, bz - D / 2], [0, -L, bz + D / 2], R, 26);
      b.mesh(fuse([1.0, 0.72, 0.44].map((k) => [lathe([[R * k * 0.7 - 0.05, 0], [R * k * 0.7 + 0.05, 0.1], [R * k * 0.7 + 0.05, 0]], 48), mat4([0, -L, bz + D / 2 + 0.1], [90, 0, 0])])), 'brass', mat4(), { tint: C.brassLight });
      b.slab([0, -L + R + 0.12, bz + 0.05], [2.7, 0.2, 2.6], BODY, { tint: C.brassLight, surface: 'metal' });
      for (const s of [-1, 1]) b.box([s * 1.25, -L + R + 0.05, bz + 0.05], [0.14, 0.24, 2.64], 'brass', { tint: C.blue, solid: false });
      b.rod([0, -L - R - 0.9, bz], [0, -L - R + 0.2, bz], 0.3, 'steel', { tint: C.blue, solid: false });
      b.box([0, -L + 1.9, z], [1.4, 1.2, 0.5], 'brass', { tint: C.brassDark, solid: false });
    });
    const bobTop = -36.2 + 2.3 + 0.12;

    // ---- the way up ----
    const y1 = W.pivot + bobTop;
    cock(b, [-7.9, y1 - 0.1, -0.4], 3.6, 3.2, 0, { jewel: true });
    b.box([-13.4, y1 - 0.55, -0.4], [8.4, 0.4, 0.7], 'brass', { tint: C.brassDark, solid: false });
    b.way([-7.9, y1 - 0.1, -0.4]);
    lamp(b, [-9.4, y1 - 0.1, 0.8], 0.2, 0.8, 1.1);
    b.way([0, bobTop, 0.2], { on: anchor, tol: 0.8 });
    cock(b, [7.9, y1 + 0.1, -0.4], 3.6, 3.2, 0);
    b.box([13.4, y1 - 0.35, -0.4], [8.4, 0.4, 0.7], 'brass', { tint: C.brassDark, solid: false });
    b.way([7.9, y1 + 0.1, -0.4]);
    lamp(b, [9.4, y1 + 0.1, -1.5], 0.2, 0.8, 1.1);

    const arm = (x: number, y: number, z: number) => { b.box(mid([x, y - 0.45, z], [17.4, y - 0.45, z < 0.6 ? -3.4 : 4.6]), [0.3, 0.3, Math.hypot(17.4 - x, (z < 0.6 ? -3.4 : 4.6) - z)], 'brass', { rot: Math.atan2(17.4 - x, (z < 0.6 ? -3.4 : 4.6) - z) / RAD, tint: C.brassDark, solid: false }); };
    const s1: V3 = [12.4, -14.1, 0.4], s2: V3 = [14.3, -12.0, -1.8], s3: V3 = [13.4, -9.9, 1.6], s4: V3 = [14.0, -7.8, 4.4];
    bell(b, s1, 1.9, C.brass); arm(...s1); b.way(s1);
    cock(b, s2, 2.4, 1.8, 90); arm(...s2); b.way(s2); lamp(b, [15.2, -12.0, -2.4], 0.16, 0.6, 0.8);
    cog(b, s3, 1.25, 11, { staff: 1.6 }); arm(...s3); b.way(s3);
    cock(b, s4, 2.2, 2.0, 90); arm(...s4); b.way(s4); lamp(b, [14.8, -7.8, 5.1], 0.16, 0.6, 0.8);
    const board: V3 = [10.7, -5.75, 3.1];
    cock(b, board, 4.4, 3.0, 90, { jewel: true, tint: C.brassLight }); arm(12.4, -5.75, 4.0);
    lamp(b, [12.6, -5.75, 4.3], 0.2, 0.9, 1.1);
    b.way(board);
    b.trigger('view', board, 4, 'escapement-view');
    // Step back up for anyone who lands on the near base plate.
    screw(b, [10.6, FOOT - W.y + 1.7, 2.9], 1.2, 1.2, 20);
    // Ride a tooth. A new one stops here on every full beat.
    const on = (deg: number, r = 11.7): V3 => [Math.cos(deg * RAD) * r, Math.sin(deg * RAD) * r, 0];
    b.way(on(-28.4), { via: 'walk', tol: 1.0 });
    const off: V3 = [11.3, 3.75, 3.1];
    cock(b, off, 4.4, 3.0, 90, { jewel: true, tint: C.brassLight }); arm(12.8, 3.75, 4.0);
    lamp(b, [13.1, 3.75, 4.3], 0.2, 0.9, 1.1);
    b.way([10.9, 3.75, 2.7], { via: 'walk', tol: 1.1 });

    const u1: V3 = [14.6, 5.8, 2.0];
    cock(b, u1, 2.4, 2.0, 0); arm(...u1); b.way(u1); lamp(b, [15.4, 5.8, 2.8], 0.16, 0.6, 0.8);
    // Rack: a toothed bar that pumps up and down.
    const rack = b.mover('rack', [14.9, 6.2, -1.2], { k: 'path', pts: [[0, 0, 0], [0, 8.1, 0]], period: 13, hold: 0.2 }, () => {
      b.box([0.95, -4.4, -0.4], [0.5, 11.4, 0.9], 'steel', { tint: C.steel });
      const teeth = Array.from({ length: 19 }, (_, i) => [once('rt', () => lathe([[0.0, -0.45], [0.2, -0.45], [0.2, 0.45], [0, 0.45]], 4)), mat4([1.25, -9.8 + i * 0.6, -0.4], [90, 0, 0])] as [ReturnType<typeof lathe>, ReturnType<typeof mat4>]);
      b.mesh(fuse(teeth), 'steel', mat4(), { tint: C.steel });
      b.slab([-0.1, 0, 0], [2.0, 0.3, 2.2], 'brass', { tint: C.brassLight });
      b.box([0.3, -0.5, -0.2], [1.4, 0.7, 0.5], 'brass', { tint: C.brassDark, solid: false });
    });
    b.mover('rack-pinion', [17.2, 5.2, -1.6], { k: 'swing', axis: [0, 0, 1], amp: 8.1 / 2 / 1.05, period: 13, phase: 0.25 }, () => {
      gear(b, { n: 11, r: 1.05, t: 0.8, axis: 'z' }, 'brass', C.brassLight, { solid: false });
      b.rod([0, 0, -1.6], [0, 0, 0.6], 0.25, 'steel', { tint: C.blue, solid: false });
    });
    b.way([-0.1, 0, 0], { on: rack, tol: 0.8 });
    const u2: V3 = [12.12, 14.25, -1.0], g: V3 = [11.7, 16.6, 1.2];
    cog(b, u2, 1.4, 12, { staff: 1.8 }); arm(...u2); b.way(u2);
    cock(b, g, 3.4, 2.6, 0, { jewel: true }); arm(...g);
    b.way(g);
    lamp(b, [12.7, 16.6, 2.5], 0.2, 0.9, 1.1);
    b.trigger('hard', [11.7, 16.6, 1.0], 2.4, 'escapement-hard');
    // Across the rocking anchor.
    b.way([7.9, top, 0], { on: anchor, tol: 0.8 });
    b.way([-7.9, top, 0], { on: anchor, tol: 0.8 });
    const land: V3 = [-12.0, 17.1, 0];
    cock(b, land, 4.0, 3.0, 90, { jewel: true });
    b.box([-14.6, 16.6, -1.7], [0.4, 0.4, 5.4], 'brass', { rot: 58, tint: C.brassDark, solid: false });
    lamp(b, [-13.3, 17.1, 1.2], 0.2, 0.9, 1.1);
    b.way(land);
  });
}
