// The face of the clock: a ring of hours wider than anything else in the tower, with hands that sweep. It faces down, toward everyone below.
import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three';
import type { Builder } from '../../builder.ts';
import { annulus, BODY, C, cock, fuse, hand, lamp, lathe, mat4, once, out, P, RAD, roman, spinY, TAU, unit } from './parts.ts';
import type { BufferGeometry, Matrix4 } from 'three';

export const FACE = { y: 867.4, in: 53.4, out: 59.6, t: 0.8 };

export function face(b: Builder): void {
  const { y, t } = FACE, r = (FACE.in + FACE.out) / 2, w = FACE.out - FACE.in;
  b.at([0, y, 0], 0, () => {
    const band = (r0: number, r1: number, top: number, low: number, n: number) => lathe([[r0, low], [r1, low], [r1, top], [r0, top], [r0, low]], n);
    b.shape(band(FACE.in, FACE.out, 0, -t, 72), [0, 0, 0], 'porcelain', { tint: 0x24357c, collide: 'mesh', surface: 'stone' });
    for (const q of [FACE.in, FACE.out]) b.shape(band(q - 0.22, q + 0.22, 0.12, -t - 0.12, 72), [0, 0, 0], BODY, { tint: C.brassLight, collide: 'none' });
    // Numerals go right through, so they read properly from below and backwards from above.
    const ink: [BufferGeometry, Matrix4][] = [];
    for (let h = 1; h <= 12; h++) {
      const a = (90 - h * 30) * RAD, base = mat4([0, 0, 0], [180, 0, 0]).multiply(mat4([Math.cos(a) * r, t / 2, -Math.sin(a) * r], [0, a / RAD - 90, 0], [w * 0.78, (t + 0.14) / 0.03, w * 0.78]));
      for (const [g, m] of roman(h)) ink.push([g, base.clone().multiply(m)]);
    }
    for (let k = 0; k < 60; k++) if (k % 5) { const a = (k / 60) * TAU; ink.push([unit(), mat4([Math.cos(a) * (r + w * 0.3), -t / 2, Math.sin(a) * (r + w * 0.3)], [0, -a / RAD, 0], [w * 0.16, t + 0.14, 0.24])]); }
    b.mesh(fuse(ink), 'glow', mat4(), { tint: 0xc9a868 });
  });
  // Stepping stone from the ring to the shelf under the bells, for anyone who fell this far.
  cock(b, P(335.5, 52.2, 869.1), 2.6, 1.9, out(335.5) + 90, { tint: C.brassDark });
  // Hands on the centre arbor.
  const hour = 1440, minute = 120;
  b.mover('sky-minute', [0, 859.6, 0], spinY(minute), () => {
    hand(b, 0, 31, 1.5, 0.45, 7, C.ivory);
    for (const s of [-1, 1]) b.box([10, 0.22 + s * 0.24, 0], [26, 0.05, 0.22], 'glow', { tint: 0xb08a4a, solid: false, chamfer: 0 });
    b.disc([0, 0.75, 0], 2.0, 1.0, 'brass', { tint: C.brassLight });
  });
  b.mover('sky-hour', [0, 858.6, 0], spinY(hour, 0.62), () => {
    hand(b, 0, 21, 2.2, 0.45, 5, C.ivory);
    for (const s of [-1, 1]) b.box([6.5, 0.22 + s * 0.24, 0], [16, 0.05, 0.3], 'glow', { tint: 0xb08a4a, solid: false, chamfer: 0 });
    b.disc([0, 0.6, 0], 2.6, 0.8, 'brass', { tint: C.brass });
  });
}

/** Moon dial over the escapement. Local frame: X along the frame, Y up, Z toward the viewer. */
export function moonDial(b: Builder, y: number, z: number): void {
  const R = 5.6;
  b.mover('moon-dial', [0, y, z - 0.5], { k: 'spin', axis: [0, 0, 1], period: 80, phase: 0.2 }, () => {
    b.disc([0, 0, 0.12], R, 0.24, 'porcelain', { rot: [90, 0, 0], tint: 0x1c2f86, segs: 56, solid: false });
    for (const s of [-1, 1]) {
      b.disc([0, s * 3.5, 0.2], 1.62, 0.12, 'glow', { rot: [90, 0, 0], tint: 0x9a8f78, segs: 36, solid: false });
      // Sleepy face.
      for (const e of [-1, 1]) b.tube([[e * 0.75, s * 3.5 + s * 0.35, 0.3], [e * 0.5, s * 3.5 + s * 0.2, 0.3], [e * 0.25, s * 3.5 + s * 0.35, 0.3]], 0.05, 'paint', { tint: C.brassDark, solid: false, segs: 4 });
      b.tube([[-0.45, s * 3.5 - s * 0.55, 0.3], [0, s * 3.5 - s * 0.72, 0.3], [0.45, s * 3.5 - s * 0.55, 0.3]], 0.05, 'paint', { tint: C.brassDark, solid: false, segs: 4 });
      b.light([0, s * 3.5, 0.6], 0xffe9c0, 2.1, 0);
    }
    const star = once('star5', () => { const s = new Shape(Array.from({ length: 10 }, (_, i) => { const q = (i / 10) * TAU, k = i % 2 ? 0.4 : 1; return new Vector2(Math.sin(q) * k, Math.cos(q) * k); })); const g = new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }); g.deleteAttribute('uv'); return g; });
    b.mesh(fuse(Array.from({ length: 16 }, (_, i) => { const q = (i / 16) * TAU + (i % 2) * 0.1, far = Math.abs(Math.sin(q)) > 0.75 ? 1.1 + (i % 3) * 0.3 : 2.4 + (i % 3) * 1.15; return [star, mat4([Math.cos(q) * far, Math.sin(q) * far, 0.12], [0, 0, i * 31], 0.16 + 0.09 * (i % 3))] as [BufferGeometry, Matrix4]; })), 'glow', mat4(), { tint: 0xd8b060 });
  });
  // The sun on the back, for people looking out from the middle of the tower.
  b.disc([0, y, z - 0.62], R, 0.1, 'porcelain', { rot: [-90, 0, 0], tint: 0x1c2f86, segs: 48, solid: false });
  const ray = lathe([[0, 0], [0.3, 0.1], [0.16, 1.1], [0.0, 2.3]], 4);
  b.mesh(fuse(Array.from({ length: 24 }, (_, i) => { const q = (i / 24) * TAU; return [ray, mat4([Math.cos(q) * 2.55, y + Math.sin(q) * 2.55, z - 0.76], [0, 0, q / RAD - 90], [1, i % 2 ? 0.5 : 1.15, 0.3])] as [BufferGeometry, Matrix4]; })), BODY, mat4(), { tint: 0xe2a53c });
  b.shape(lathe([[2.4, 0], [2.4, 0.1], [2.1, 0.22], [1.6, 0.16], [0, 0.42]], 36), [0, y, z - 0.68], 'glow', { rot: [-90, 0, 0], tint: 0x8a5a1c, collide: 'none' });
  b.mesh(fuse([[R - 0.2, 0], [2.5, 0]].map(([q]) => [annulus(q!, 0.2), mat4([0, y, z - 0.75], [0, 180, 0])])), 'brass', mat4(), { tint: C.brassLight, detail: true });
  const mask = once('moonmask', () => {
    const s = new Shape(), O = R + 0.75;
    s.moveTo(-O, -5); s.lineTo(O, -5); s.lineTo(O, 0); s.absarc(0, 0, O, 0, Math.PI, false); s.lineTo(-O, -5);
    const h = new Path(); h.absarc(0, 0, R - 0.1, 0, Math.PI, false); h.lineTo(-(R - 0.1), 0.0);
    // Two hills hide the moon while it is on its way round.
    h.absellipse(-3.1, 0, 2.4, 0.95, Math.PI, 0, true); h.lineTo(0.7, 0); h.absellipse(3.1, 0, 2.4, 0.95, Math.PI, 0, true);
    s.holes.push(h);
    const g = new ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelSize: 0.06, bevelOffset: -0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 28 });
    g.deleteAttribute('uv'); return g;
  });
  b.mesh(mask, BODY, mat4([0, y, z]), { tint: C.brass });
  // Tide scale under the moon: ivory plate, twelve marks.
  b.box([0, y - 2.5, z + 0.4], [9.6, 1.5, 0.1], 'porcelain', { tint: C.ivory, solid: false });
  b.mesh(fuse(Array.from({ length: 12 }, (_, i) => { const h = i % 3 === 0; return [unit(), mat4([-4.4 + i * 0.8, y - (h ? 2.5 : 2.7), z + 0.46], [0, 0, 0], [h ? 0.14 : 0.08, h ? 1.0 : 0.6, 0.03])] as [BufferGeometry, Matrix4]; })), 'paint', mat4(), { tint: C.ink, detail: true });
  b.box([0.9, y - 2.5, z + 0.5], [0.1, 1.3, 0.05], 'paint', { tint: C.blue, solid: false });
  b.collider({ t: 'cyl', r: R + 0.75, hh: 0.5 }, [0, y, z - 0.2], [90, 0, 0], 'metal');
  b.collider({ t: 'box', h: [R + 0.75, 2.5, 0.5] }, [0, y - 2.5, z - 0.2], 0, 'metal');
  b.mesh(fuse([[R + 0.45, 0], [R - 0.02, 0]].map(([q]) => [annulus(q!, 0.14), mat4([0, y, z + 0.44])])), 'brass', mat4(), { tint: C.brassLight, detail: true });
  b.ball([0, y + R + 1.2, z + 0.2], 0.6, 'brass', { tint: C.brassLight, solid: false });
}

/** On the shelf under the bells the clock's keeper has stopped for tea. Only people who fall get to see it. */
export function keeper(b: Builder): void {
  const c = P(329, 44.5, 870.6);
  b.at(c, out(329) + 180, () => {
    b.disc([0.6, 0.04, 2.6], 2.1, 0.05, 'velvet', { tint: 0x33508f, solid: false, segs: 32 });
    b.mesh(annulus(1.95, 0.1), 'velvet', mat4([0.6, 0.05, 2.6], [-90, 0, 0]), { tint: 0xd9b56a, detail: true });
    b.model('armchair', [1.7, 0.03, 3.0], { rot: 215, collide: 'box', surface: 'cloth', tint: 0xb9c8ff });
    b.disc([0.3, 0.65, 2.2], 0.55, 0.05, 'finewood'); b.rod([0.3, 0, 2.2], [0.3, 0.62, 2.2], 0.05, 'finewood', { solid: false }); b.disc([0.3, 0.06, 2.2], 0.3, 0.05, 'finewood', { solid: false });
    b.model('teaset', [0.3, 0.65, 2.2], { scale: 0.85, rot: 20, collide: 'none' });
    b.model('alarmclock', [-0.6, 0, 3.6], { scale: 5, rot: 190, collide: 'box', surface: 'metal' });
    lamp(b, [2.4, 0, 1.6], 0.2, 0.9, 1.7);
  });
}
