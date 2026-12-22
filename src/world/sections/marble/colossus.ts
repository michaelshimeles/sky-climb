// The landmark: a bust 25 m tall in a ruined round temple. Up the columns, onto the shoulder, over the face, along the wreath, over the top.
import { Matrix4 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import { Batch, islandRock, lathe, once } from './forms.ts';
import { brazier, column, cypress, deadTree, debris, gild, GOLD, ivy, P, staple, urn, GILT } from './parts.ts';

const D = Math.PI / 180, SCALE = 50, TURN = 127;
/** Floor of the temple above the section floor. */
export const FLOOR = 48;
/** Middle of the head in the bust's own space, and the distance to its surface at wreath height for every 20 degrees from the nose. */
const CX = -0.5, CZ = 0.3;
const BROW = [5.85, 5.15, 4.6, 4.35, 4.35, 4.55, 4.85, 5.25, 5.55, 5.75, 5.75, 5.65, 5.4, 5.1, 5.05, 5.25, 5.9, 6.05];
const brow = (d: number) => { const k = (((d % 360) + 360) % 360) / 20, i = Math.floor(k); return BROW[i % 18]! + (BROW[(i + 1) % 18]! - BROW[i % 18]!) * (k - i); };
/** Place on the head: `d` degrees from the nose toward its right shoulder side, `r` from the middle. */
const face = (d: number, r: number, y: number): V3 => [CX + Math.sin(d * D) * r, y, CZ + Math.cos(d * D) * r];

export function colossus(b: Builder): void {
  const y = FLOOR;
  b.at([0, 605 + y, 0], 0, () => {
    // ---- temple floor ----
    b.disc([0, 0, 0], 11.4, 0.36, 'marble', { tint: 0xfff6e6, segs: 48 });
    b.disc([0, -0.36, 0], 12, 0.4, 'marble', { tint: 0xf1e2c6, segs: 48 });
    b.disc([0, -0.76, 0], 12.6, 0.5, 'sandstone', { tint: 0xffecd0, segs: 48 });
    b.mesh(islandRock(12.2, 12.2, 13, 11), 'moon', new Matrix4().makeTranslation(0, -1.2, 0), { keepUv: true, tint: 0xffe6c4 });
    b.collider({ t: 'hull', pts: new Float32Array(Array.from({ length: 17 }, (_, i) => (i === 16 ? [0, -13, 0] : [Math.cos(i * 0.3927) * 10.5, -1.3, Math.sin(i * 0.3927) * 10.5])).flat()) }, [0, 0, 0], 0, 'stone', { noGrab: true });
    b.mesh(once('inlay', () => lathe([[7.9, 0], [8.2, 0.015], [8.5, 0]], 48)), GILT, new Matrix4(), { keepUv: true, tint: GOLD, detail: true });
    b.disc([0, 0.5, 0], 5.9, 0.5, 'marble', { tint: 0xf4e6cd, segs: 40 });
  });
  b.way(P(424, 10.8, y), { note: 'temple' });
  b.trigger('hard', P(424, 10.8, y), 4, 'marble-hard');

  // ---- ring of columns, each taller than the last ----
  const tops = [1.9, 3.7, 5.5, 7.3, 9.1, 10.8];
  tops.forEach((h, i) => {
    const deg = 440 + i * 27.2, last = i === tops.length - 1;
    b.at(P(deg, 9.7, y), -deg, () => {
      column(b, [0, 0, 0], h, 0.72, { base: h > 3, cap: true, capW: 1.85, gold: last });
      if (i % 2) ivy(b, [0.6, h - 0.5, 0.3], [0.4, Math.max(0.2, h - 5), 0.7], 0.1, 60, 0.35);
      b.way([0, h, 0], { note: 'column', tol: 0.8 });
    });
  });
  // The rest of the ring: too broken or too whole to climb. Two still carry a piece of the roof ring.
  for (const [deg, h] of [[632, 3.2], [662, 13.4], [689, 13.4], [716, 6.4], [745, 2.1]] as const) b.at(P(deg, 9.7, y), -deg, () => column(b, [0, 0, 0], h, 0.72, h > 10 ? { base: true, cap: true, capW: 1.85, gold: true } : { base: true, snapped: 1 }));
  const A = P(662, 9.7, y + 14.2), B = P(689, 9.7, y + 14.2);
  b.plank([A[0] * 1.0 - (B[0] - A[0]) * 0.12, A[1], A[2] - (B[2] - A[2]) * 0.12], [B[0] + (B[0] - A[0]) * 0.22, B[1], B[2] + (B[2] - A[2]) * 0.22], 1.5, 0.8, 'marble', { tint: 0xfff3df, chamfer: 0.06 });
  deadTree(b, P(607, 9.4, y), 6.5); urn(b, P(765, 9.6, y), 1.5); urn(b, P(405, 10.4, y), 1.3); cypress(b, P(650, 10.4, y), 5);
  b.at(P(700, 15, y - 3), 0, () => debris(b, 12, [5, 3, 5], 0.9)); b.at(P(560, 15, y - 4), 0, () => debris(b, 12, [5, 3, 5], 0.9));

  for (const [deg, r] of [[430, 6.9], [562, 7.4], [672, 7.2]] as const) brazier(b, P(deg, r, y), 1.5, 1);

  // ---- the colossus ----
  b.at([0, 605 + y + 0.5, 0], TURN, () => {
    b.model('bust', [0, 0, 0], { scale: SCALE, tint: 0xfff4e4 });
    b.way(face(96, 4.6, 11.95), { note: 'shoulder', tol: 0.9 });
    // Somebody stapled the head back on. The crack runs round the neck.
    const crack: V3[] = []; for (let i = 0; i <= 24; i++) { const d = 120 - i * 6.4; crack.push(face(d, neck(d) + 0.02, 14.2 + Math.sin(i * 1.7) * 0.34 + Math.sin(i * 0.6) * 0.3)); }
    b.tube(crack, 0.055, GILT, { tint: GOLD, solid: false });
    const st: [number, number, number, number][] = [[74, 13.95, 2.5, 1.35], [51, 15.9, 3.1, 1.2], [25, 17.8, 4.65, 1.15]];
    for (const [d, h, r, out] of st) {
      b.at(face(d, r + out / 2, h), d, () => staple(b, 1.5, out));
      b.way(face(d, r + out - 0.42, h), { note: 'staple', tol: 0.6 });
    }
    // Votive lamps on the staples: whoever did the work wanted to see it.
    for (const [d, r, h] of [[74, 3.75, 13.6], [51, 4.15, 15.55], [25, 5.65, 17.45]] as const) b.at(face(d, r, h), d, () => {
      b.rod([0.5, 0, 0], [0.5, -0.35, 0], 0.015, 'steel', { tint: 0x6b4c20, detail: true });
      gild(b, once('lamp', () => lathe([[0.02, 0], [0.16, -0.06], [0.17, -0.1], [0.06, -0.12]], 12)), [0.5, -0.3, 0]); b.ball([0.5, -0.5, 0], 0.12, 'glow', { tint: 0xffb45e, solid: false }); gild(b, once('lampfoot', () => lathe([[0.12, -0.02], [0.14, 0.04], [0.05, 0.05]], 12)), [0.5, -0.66, 0]);
      b.light([0.5, -0.5, 0], 0xffb060, 0.8, 0.3);
    });
    wreath(b);
    b.way(face(48, brow(48) + 0.55, 19.75), { note: 'wreath, over the brow', tol: 0.7 });
    b.way(face(74, brow(74) + 0.55, 19.75), { tol: 0.7 }); b.way(face(101, brow(101) + 0.55, 19.75), { note: 'wreath, over the ear', tol: 0.7 });
    // Two leaves stand up from the wreath as steps.
    leafStep(b, 121, 5.2, 21.75); b.way(face(121, 5.35, 21.75), { note: 'gold leaf', tol: 0.6 });
    leafStep(b, 142, 4.7, 23.5); b.way(face(142, 4.75, 23.5), { tol: 0.6 });
    b.way([-0.6, 25.62, 0.6], { note: 'top of the head', tol: 1.3 });
    b.way(face(4, 2.9, 25.3), { note: 'forelock', tol: 1.2 });
  });
}
const neck = (d: number) => { const t = [2.9, 2.5, 2.65, 2.6, 2.5, 2.6, 2.9]; const k = Math.max(0, Math.min(5.99, d / 20)), i = Math.floor(k); return t[i]! + (t[i + 1]! - t[i]!) * (k - i); };

function wreath(b: Builder): void {
  const y = 19.75, from = 41, to = 338, n = 25, step = (to - from) / n;
  const p = (d: number, out = 0.42): V3 => face(d, brow(d) + out, y);
  for (let i = 0; i < n; i++) b.plank(p(from + i * step - 0.6), p(from + (i + 1) * step + 0.6), 1, 0.28, GILT, { tint: i % 2 ? GOLD : 0xf5ab35, chamfer: 0.07, surface: 'metal' });
  // Leaves point toward the brow from both sides, tied at the back.
  const g = new Batch(), low = new Batch(), berries = new Batch(), leaf = once('laurel', laurel), berry = once('berry', () => lathe([[0.01, -0.14], [0.12, -0.08], [0.15, 0], [0.12, 0.08], [0.01, 0.14]], 6));
  for (let d = from + 4; d < to; d += 5.2) {
    const s = d < 176 ? -1 : 1, k = Math.floor(d / 5.2);
    for (const row of [0, 1, 2]) {
      const out = [0.82, 0.96, 0.6][row]!, dy = [-0.02, -0.3, -0.42][row]!, q = p(d + row * 1.7, out);
      const yaw = d + s * (62 - row * 9);
      (row === 2 ? low : g).add(leaf, [q[0], q[1] + dy, q[2]], [-6 + row * 22 + (k % 3) * 5, yaw, s * 12], 1 + ((k * 7 + row * 3) % 5) * 0.06);
    }
    if (k % 3 === 0) { const q = p(d, 1.06); berries.add(berry, [q[0], q[1] - 0.06, q[2]]).add(berry, [q[0] + 0.13, q[1] - 0.2, q[2] + 0.1]); }
  }
  b.mesh(g.build(), GILT, new Matrix4(), { tint: 0xffc553, keepUv: true });
  b.mesh(low.build(), GILT, new Matrix4(), { tint: 0xd99a30, keepUv: true, detail: true });
  b.mesh(berries.build(), GILT, new Matrix4(), { tint: 0xe08a2a, keepUv: true, detail: true });
  // Bow at the back.
  const q = p(176, 1.05); b.at(q, 176, () => { for (const s of [-1, 1]) { b.box([s * 0.62, 0.05, 0.1], [1.1, 0.6, 0.12], 'velvet', { tint: 0x7d5f8c, rot: [0, s * 18, s * 14], solid: false }); b.box([s * 0.35, -1.2, 0.02], [0.4, 2.1, 0.06], 'velvet', { tint: 0x7d5f8c, rot: [4, 0, s * 9], solid: false }); } b.box([0, 0, 0.16], [0.4, 0.46, 0.22], GILT, { tint: GOLD, solid: false }); });
}
/** Laurel leaf about 1.5 m long pointing along +z, folded along its rib, seen from both sides. */
function laurel() {
  const b = new Batch(), prof: [number, number, number][] = [[0, 0, 0], [0.24, 0.3, 0.06], [0.33, 0.7, 0.1], [0.24, 1.15, 0.08], [0, 1.6, 0]];
  for (const s of [-1, 1]) for (let i = 0; i < prof.length - 1; i++) {
    const [w0, z0, h0] = prof[i]!, [w1, z1, h1] = prof[i + 1]!;
    const a: V3 = [0, 0, z0], c: V3 = [0, 0, z1], e: V3 = [s * w0, h0, z0], f: V3 = [s * w1, h1, z1];
    b.tri(a, e, c).tri(a, c, e).tri(e, f, c).tri(e, c, f);
  }
  return b.build();
}
function leafStep(b: Builder, d: number, r: number, y: number): void {
  b.at(face(d, r, y), d, () => {
    b.slab([0, 0, 0], [1.5, 0.16, 1.15], GILT, { tint: GOLD, chamfer: 0.06, surface: 'metal' });
    // The leaf itself curls up behind the step.
    b.shape(once('laurel', laurel), [0, -0.1, -0.5], GILT, { rot: [-72, 0, 0], scale: [2.6, 1.6, 1.25], tint: 0xffc553, collide: 'none', keepUv: true });
  });
}
