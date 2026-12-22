// The top: an open pocket watch the size of a courtyard, its balance wheel, and two thin arbors out to the quiet.
import { TorusGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { annulus, arbor, BODY, C, dialInk, fuse, gear, hand, lamp, lathe, LIT, mat4, once, out, P, RAD, ribbon, rings, screw, spinY, TAU } from './parts.ts';
import { cog } from './weights.ts';

export function watch(b: Builder): void {
  const A = 467.5, r = 23, y = 895.4, R = 6.6;
  // Local +X runs back along the route, toward the bow; +Z is outward.
  b.at(P(A, r, y), out(A), () => {
    const X = 1;
    b.shape(lathe([[0, -1.9], [3.5, -1.85], [R - 0.9, -1.45], [R + 0.05, -0.8], [R + 0.25, -0.35], [R + 0.25, 0.1], [R + 0.05, 0.3], [R - 0.25, 0.3], [R - 0.4, 0.02], [0, 0.02]], 56), [0, 0, 0], BODY, { tint: C.brass, collide: 'none' });
    // Engine turning on the back, for the view from below, and a polished bezel.
    b.mesh(fuse([[5.7, -1.5], [4.6, -1.73], [3.3, -1.88], [2.2, -1.9], [1.1, -1.92]].map(([q, h]) => [annulus(q!, 0.34), mat4([0, h! - 0.03, 0], [90, 0, 0])])), 'brass', mat4(), { tint: C.brassLight, detail: true });
    b.shape(lathe([[R + 0.27, -0.3], [R + 0.34, -0.1], [R + 0.12, 0.34], [R - 0.24, 0.32]], 56), [0, 0, 0], 'brass', { tint: C.brassLight, collide: 'none' });
    b.collider({ t: 'cyl', r: R + 0.15, hh: 0.5 }, [0, -0.5, 0], 0, 'glass');
    b.disc([0, 0.04, 0], R - 0.42, 0.06, 'glow', { tint: LIT, segs: 64, solid: false });
    b.mesh(dialInk(R - 0.6, [6]), 'paint', mat4([0, 0.05, 0], [0, -90, 0]), { tint: C.ink, detail: true });
    // Seconds dial at six o'clock, and a blue night sky behind the maker's name that nobody signed.
    b.at([-X * 3.4, 0.05, 0], 0, () => {
      b.disc([0, 0.01, 0], 1.35, 0.03, 'porcelain', { tint: C.enamel, solid: false, segs: 40 });
      b.mesh(fuse([[once('sr', () => new TorusGeometry(1.35, 0.05, 3, 32)), mat4([0, 0.02, 0], [90, 0, 0])], ...Array.from({ length: 12 }, (_, i) => [lathe([[0, 0], [0.05, 0], [0.05, 0.02], [0, 0.02]], 8), mat4([Math.cos(i * TAU / 12) * 1.15, 0.01, Math.sin(i * TAU / 12) * 1.15])] as [ReturnType<typeof lathe>, ReturnType<typeof mat4>])]), 'brass', mat4(), { tint: C.brassLight });
    });
    b.mover('watch-second', [-X * 3.4, 0.07, 0], spinY(-30), () => hand(b, 0, 1.1, 0.12, 0.05, 0.35, C.blue, { solid: false }));
    b.mover('watch-hands', [0, 0.05, 0], spinY(-36), () => {
      hand(b, 0.3, R - 1.3, 0.44, 0.22, 1.3, C.blue);
      b.disc([0, 0.6, 0], 0.5, 0.6, 'brass', { tint: C.brassLight });
    });
    b.mover('watch-hour', [0, 0.05, 0], spinY(-90, 0.3), () => hand(b, 0.02, R - 3.0, 0.6, 0.2, 1.0, C.blue));
    // Crown and bow. The chain is hooked to the bow.
    b.rod([X * (R + 0.1), -0.3, 0], [X * (R + 0.7), -0.3, 0], 0.55, 'brass', { tint: C.brass });
    b.rod([X * (R + 0.6), -0.35, 0], [X * (R + 1.9), -0.35, 0], 0.95, 'brass', { tint: C.brassLight, segs: 24 });
    b.mesh(fuse(Array.from({ length: 24 }, (_, i) => { const q = (i / 24) * TAU; return [lathe([[0, -0.6], [0.09, -0.6], [0.09, 0.6], [0, 0.6]], 5), mat4([X * (R + 1.25), -0.35 + Math.cos(q) * 0.95, Math.sin(q) * 0.95], [0, 0, 90])] as [ReturnType<typeof lathe>, ReturnType<typeof mat4>]; })), 'brass', mat4(), { tint: C.brass, detail: true });
    const bow: V3[] = Array.from({ length: 14 }, (_, i) => { const q = (i / 14) * TAU; return [X * (R + 3.4) + Math.cos(q) * 1.9, -0.55, Math.sin(q) * 1.6]; });
    b.tube(bow, 0.32, 'brass', { tint: C.brass, closed: true });
    // Lid, thrown wide open on the outer side.
    b.at([0, -0.1, R + 0.2], [27, 0, 0], () => {
      b.rod([-1.3, 0, 0.1], [1.3, 0, 0.1], 0.3, 'brass', { tint: C.brass });
      b.at([0, R + 0.35, 0.35], [90, 0, 0], () => {
        b.shape(lathe([[0, 1.0], [2.8, 0.92], [5.0, 0.6], [R - 0.1, 0.1], [R + 0.2, -0.1], [R + 0.2, -0.32], [R - 0.25, -0.32], [R - 0.3, -0.1], [4.9, 0.4], [2.7, 0.7], [0, 0.78]], 56), [0, 0, 0], BODY, { tint: C.brass, collide: 'none' });
        b.collider({ t: 'cyl', r: R + 0.1, hh: 0.4 }, [0, 0.25, 0], 0, 'metal', { noGrab: true });
        // Engraving: rays and rings on the inside.
        b.mesh(fuse(Array.from({ length: 36 }, (_, i) => [lathe([[0, -1.6], [0.045, -1.6], [0.02, 1.6], [0, 1.6]], 4), mat4([Math.cos(i * TAU / 36) * 4.1, 0.48, Math.sin(i * TAU / 36) * 4.1], [0, (-i * 360) / 36, 90 + 11])] as [ReturnType<typeof lathe>, ReturnType<typeof mat4>])), 'brass', mat4(), { tint: C.brassDark });
        b.mesh(fuse([[2.35, 0.7], [5.75, 0.14]].map(([q, h]) => [once(`er${q}`, () => new TorusGeometry(q, 0.06, 3, 48)), mat4([0, h!, 0], [90, 0, 0])])), 'brass', mat4(), { tint: C.brassDark });
        b.disc([0, 0.76, 0], 2.2, 0.06, 'porcelain', { tint: C.enamel, segs: 48, solid: false });
        // A crescent and seven stars in ivory on blue enamel.
        b.disc([0.25, 0.72, 0], 1.15, 0.06, 'glow', { tint: 0x9a8f78, segs: 40, solid: false }); b.light([0, -0.4, 0], 0xffe9c0, 2.6, 0.9); b.disc([0.72, 0.69, 0.1], 1.0, 0.06, 'porcelain', { tint: C.enamel, segs: 40, solid: false });
        for (let i = 0; i < 7; i++) { const q = i * 0.9 + 0.3, d = 1.45 + 0.3 * (i % 3); b.ball([Math.cos(q) * d, 0.72, Math.sin(q) * d], 0.07, 'glow', { tint: 0xfff0c0, solid: false }); }
      });
    });
    b.way([X * (R + 4.75), -0.23, 1.13], { tol: 0.5 });
    b.way([X * (R + 3.2), -0.23, 1.6], { tol: 0.5 });
    b.way([X * (R + 1.35), 0.62, 0], { tol: 0.6 });
    b.way([X * (R - 1.6), 0.05, 1.2], { tol: 0.9 });
    b.way([-X * (R - 1.0), 0.05, 1.4], { tol: 0.9 });
  });
}

export function balance(b: Builder): void {
  // Balance wheel: swings one way, then the other. Its rim is the path.
  const A = 503, c = P(A, 24.6, 896.5), rim = 4.6;
  b.mover('balance', c, { k: 'swing', axis: [0, 1, 0], amp: 0.7, period: 11 }, () => {
    b.at([0, -0.25, 0], 0, () => {
      gear(b, { n: 60, r: rim + 0.55, t: 0.5, axis: 'y', add: 0.02, ded: 0.02, win: [[1.2, rim - 0.55, 2, 1.3]] }, 'brass', C.brassLight);
      rings(b, 'y', [rim + 0.4, rim - 0.4], 0.5, C.brass, 0.04);
      for (let i = 0; i < 14; i++) if (i % 7) { const q = (i / 14) * TAU; b.rod([Math.cos(q) * (rim + 0.5), 0, Math.sin(q) * (rim + 0.5)], [Math.cos(q) * (rim + 0.95), 0, Math.sin(q) * (rim + 0.95)], 0.2, 'steel', { tint: C.blue, solid: false }); }
    });
    b.disc([0, 0.2, 0], 0.8, 0.5, 'steel', { tint: C.blue });
    b.rod([0, -4.6, 0], [0, 0.9, 0], 0.22, 'steel', { tint: C.steel });
    b.ball([0, 1.05, 0], 0.26, 'glow', { tint: 0x5a8cff, solid: false, segs: 12 }); b.light([0, 1.2, 0], 0x7fb0ff, 1.4, 0.8);
    lamp(b, [0, 0, rim + 0.35], 0.16, 0.7, 0.7); lamp(b, [0, 0, -rim - 0.35], 0.16, 0.7, 0.7);
  });
  // Hairspring under it.
  ribbon(b, (f) => { const q = f * TAU * 5, r = 0.4 + 2.9 * f; return { p: [c[0] + Math.cos(q) * r, c[1] - 1.6, c[2] + Math.sin(q) * r], depth: 0.35 }; }, 90, 0.05, 'steel', C.blueLight, false);
  b.disc([c[0], c[1] - 4.4, c[2]], 1.2, 0.4, 'brass', { tint: C.brass });
  const on = (deg: number): V3 => [c[0] + Math.cos(deg * RAD) * rim, c[1], c[2] + Math.sin(deg * RAD) * rim];
  // Near side is the direction back along the route; go round the outside.
  const near = A - 90;
  b.way(on(near), { tol: 0.6 });
  for (const d of [45, 90, 135]) b.way(on(near + d), { tol: 0.6 });

  const k0 = P(518.6, 28.4, 897.3);
  cog(b, k0, 1.4, 12, { staff: 3 });
  b.way(k0);
  lamp(b, P(518, 29.6, 897.3), 0.16, 0.7, 0.8);
  // Winding key, lying on its side.
  const key = P(541, 31.4, 898.0);
  arbor(b, k0, key, 0.14, 0.77, 0.22, C.blueLight, 0.03);
  b.at(key, out(541) + 90, () => {
    for (const s of [-1, 1]) {
      b.shape(lathe([[0.62, -0.4], [1.35, -0.4], [1.45, -0.3], [1.45, -0.08], [1.35, 0], [0.62, 0], [0.62, -0.4]], 36), [0, 0, s * 1.55], 'brass', { tint: C.brass, collide: 'none' });
      b.collider({ t: 'cyl', r: 1.42, hh: 0.2 }, [0, -0.2, s * 1.55], 0, 'metal');
      b.disc([0, -0.12, s * 1.55], 0.64, 0.2, 'porcelain', { tint: C.enamel, solid: false });
    }
    b.box([0, -0.2, 0], [1.1, 0.42, 1.4], 'brass', { tint: C.brass });
    b.disc([0, -0.4, 0], 0.36, 3.4, 'steel', { tint: C.steel, solid: false });
    b.box([0, -3.9, 0], [0.5, 0.6, 0.5], 'steel', { tint: C.blue, solid: false });
  });
  b.way(key, { tol: 0.35 });
  lamp(b, P(541, 32.4, 897.9), 0.18, 0.8, 0.9);
  const k3 = P(575, 35.6, 899.0);
  arbor(b, key, k3, 0.14, 0.94, 0.19, C.steel, 0.03);
  screw(b, k3, 1.4, 2.6, 30);
  b.way(k3);
  lamp(b, P(575.6, 36.8, 899.0), 0.18, 0.8, 0.9);
  const k4 = P(586, 36.6, 899.6);
  cog(b, k4, 1.7, 13, { staff: 3 });
  b.way(k4);
  lamp(b, P(586.6, 38.0, 899.6), 0.16, 0.6, 0.8);
}
