// The locomotive that drove off the end of the line. Built lying on its wheels: +Z is forward, the nose is at z = 0, rail tops at y = 0.
// `index.ts` stands it on its nose, so distance from the nose becomes height above the ground.
import { LatheGeometry, Vector2 } from 'three';
import type { Builder } from '../../builder.ts';
import { word } from './kit.ts';
import { C, wheel } from './stock.ts';

const BLACK = 0x303036, GREEN = 0x3d8a63, LINE = 0xf0dca6;
/** Height of the boiler axis above the rails, and its radius. */
const AY = 2.95, R = 1.12;
/** Length from the nose to the back of the cab. */
export const LOCO = {
  length: 17,
  /** Places to stand when it is on its nose, as [x, y, distance from the nose]. */
  cylinder: [-1.5, 1.25, 3.4], tank: [-1.62, 3.15, 5.5], pump: [-1.12, 4.35, 7.55], dome: [0, 4.75, 9.62], generator: [1.3, 5.1, 11.3], sill: [1.58, 3.8, 14.02],
  deck: [0.9, 2.6, 15.7], beam: [0.5, 1.2, 16.6],
} as const;

export function loco(b: Builder): void {
  const at = (x: number, y: number, u: number): [number, number, number] => [x, y, -u];
  // ---- frames, buffer beam, pilot ----
  for (const s of [-1, 1]) b.box(at(s * 0.55, 1.15, 8.3), [0.14, 0.6, 15.6], 'rust', { tint: C.iron, solid: false });
  b.collider({ t: 'box', h: [0.62, 0.32, 7.8] }, at(0, 1.15, 8.3), 0, 'metal');
  b.box(at(0, 1.2, 0.3), [3, 0.75, 0.32], 'paint', { tint: GREEN });
  b.box(at(0, 1.2, 0.13), [2.7, 0.5, 0.02], 'paint', { tint: LINE, solid: false, chamfer: 0 }); b.box(at(0, 1.2, 0.125), [2.56, 0.36, 0.02], 'paint', { tint: GREEN, solid: false, chamfer: 0 });
  for (let i = 0; i <= 12; i++) { const x = (i / 12) * 2 - 1; b.plank(at(x * 1.35, 0.95, 0.1), at(x * 0.5, 0.22, -1.25 + Math.abs(x) * 0.55), 0.09, 0.09, 'rust', { tint: C.iron, solid: false }); }
  b.plank(at(-1.4, 0.86, 0.05), at(1.4, 0.86, 0.05), 0.14, 0.14, 'rust', { tint: C.iron, solid: false });
  // Plain blocks fill the pilot and the space between the engine and its track, so that nobody gets wedged in there.
  b.collider({ t: 'box', h: [1.45, 0.98, 1.35] }, at(0, 0.78, 0.05), 0, 'metal'); b.collider({ t: 'box', h: [0.95, 0.6, 6.7] }, at(0, 0.38, 6.5), 0, 'metal');
  // Front deck and saddle
  b.box(at(0, 1.72, 1.3), [2.7, 0.08, 2.1], 'plate', { tint: 0xd8cec4, solid: false }); b.box(at(0, 1.7, 2.4), [1.7, 0.7, 1.9], 'rust', { tint: C.iron, solid: false });
  for (const s of [-1, 1]) { b.plank(at(s * 0.7, 1.75, 0.4), at(s * 0.7, 2.6, 1.45), 0.07, 0.07, 'steel', { tint: 0x9b938b, solid: false }); }

  // ---- smokebox ----
  b.rod(at(0, AY, 1.45), at(0, AY, 3.7), R + 0.09, 'rust', { tint: C.coal, segs: 28 });
  b.rod(at(0, AY, 1.38), at(0, AY, 1.5), R + 0.14, 'paint', { tint: BLACK, segs: 28, solid: false });
  b.shape(new LatheGeometry([[0, 0.34], [0.35, 0.31], [0.7, 0.2], [0.92, 0.05], [0.95, 0]].map(([x, y]) => new Vector2(x, y)).reverse(), 32).rotateX(Math.PI / 2), at(0, AY, 1.4), 'paint', { tint: 0x5c5c64, collide: 'none' });
  for (const y of [-0.32, 0.32]) b.box(at(0.1, AY + y, 1.14), [1.5, 0.11, 0.05], 'paint', { tint: BLACK, solid: false });
  b.rod(at(0, AY, 1.1), at(0, AY, 0.86), 0.07, 'steel', { tint: C.steel, solid: false });
  b.at(at(0, AY, 0.9), [0, 0, 24], () => { b.box([0, 0, 0], [0.62, 0.06, 0.05], 'steel', { tint: C.steel, solid: false }); });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; b.rod(at(Math.cos(a) * 1.07, AY + Math.sin(a) * 1.07, 1.36), at(Math.cos(a) * 1.07, AY + Math.sin(a) * 1.07, 1.3), 0.045, 'steel', { tint: 0x7d7671, detail: true }); }
  // Number plate and headlamp: the lamp still burns
  b.rod(at(0, AY - 0.62, 1.12), at(0, AY - 0.62, 1.06), 0.28, 'brass', { tint: C.brass, solid: false, segs: 24 }); word(b, '7', at(0, AY - 0.62, 1.05), 0, 0.3, BLACK);
  b.box(at(0, AY + R + 0.42, 1.5), [0.62, 0.6, 0.62], 'paint', { tint: GREEN, solid: false }); b.rod(at(0, AY + R + 0.42, 1.2), at(0, AY + R + 0.42, 1.12), 0.27, 'brass', { tint: C.brass, solid: false, segs: 22 });
  b.rod(at(0, AY + R + 0.42, 1.13), at(0, AY + R + 0.42, 1.09), 0.22, 'glow', { tint: 0xffe2a0, solid: false, segs: 22 }); b.light(at(0, AY + R + 0.42, 0.95), 0xffdc96, 1.3, 0.35);
  for (const s of [-1, 1]) { b.rod(at(s * 1.1, 1.95, 0.5), at(s * 1.1, 1.75, 0.5), 0.1, 'paint', { tint: GREEN, solid: false }); b.disc(at(s * 1.1, 2.2, 0.5), 0.13, 0.28, 'glow', { tint: 0x7dffb4, solid: false }); }
  // Chimney with a flared lip
  b.shape(new LatheGeometry([[0.5, 0], [0.38, 0.18], [0.34, 0.5], [0.38, 0.95], [0.47, 1.12], [0.47, 1.2], [0.36, 1.2], [0.3, 0.6]].map(([x, y]) => new Vector2(x, y)), 24), at(0, AY + R - 0.02, 2.55), 'rust', { tint: C.coal, collide: 'none' });
  b.rod(at(0, AY + R, 2.55), at(0, AY + R + 1.18, 2.55), 0.4, 'paint', { tint: C.coal, segs: 20 }); b.rod(at(0, AY + R + 1.06, 2.55), at(0, AY + R + 1.14, 2.55), 0.485, 'brass', { tint: C.brass, solid: false, segs: 24 });

  // ---- boiler ----
  b.rod(at(0, AY, 3.7), at(0, AY, 10.3), R, 'paint', { tint: GREEN, segs: 32 });
  for (const u of [3.75, 5.2, 6.65, 8.1, 9.2, 10.25]) { b.rod(at(0, AY, u - 0.06), at(0, AY, u + 0.06), R + 0.025, 'brass', { tint: C.brass, solid: false, segs: 28 }); }
  // Sand dome, bell, steam dome, safety valves, whistle
  const dome = (u: number, r: number, h: number, tint: number, cap: number) => {
    b.shape(new LatheGeometry([[r + 0.14, 0], [r + 0.03, 0.1], [r, 0.22], [r, h - r * 0.5], [r * 0.86, h - r * 0.22], [r * 0.5, h - 0.05], [0, h]].map(([x, y]) => new Vector2(x, y)), 24), at(0, AY + R - 0.05, u), 'paint', { tint, collide: 'none' });
    b.rod(at(0, AY + R - 0.2, u), at(0, AY + R + h - 0.12, u), r, 'paint', { tint, segs: 20, solid: true, detail: true });
    b.rod(at(0, AY + R + 0.18, u), at(0, AY + R + 0.26, u), r + 0.025, 'brass', { tint: cap, solid: false, segs: 24 });
  };
  dome(5.1, 0.46, 0.75, GREEN, C.brass); dome(9.05, 0.57, 1.3, 0xc79a4a, C.brass);
  b.box(at(0, AY + R + 0.12, 6.9), [0.7, 0.1, 0.16], 'rust', { tint: C.iron, solid: false }); for (const s of [-1, 1]) b.rod(at(s * 0.3, AY + R, 6.9), at(s * 0.3, AY + R + 0.62, 6.9), 0.035, 'rust', { tint: C.iron, solid: false });
  b.shape(new LatheGeometry([[0.24, 0], [0.19, 0.1], [0.15, 0.28], [0.06, 0.36], [0, 0.38]].map(([x, y]) => new Vector2(x, y)), 18), at(0, AY + R + 0.2, 6.9), 'brass', { tint: C.brass, collide: 'none' });
  for (const s of [-0.16, 0.16]) { b.rod(at(s, AY + R + 0.1, 10.8), at(s, AY + R + 0.5, 10.8), 0.09, 'brass', { tint: C.brass, solid: false }); }

  // ---- firebox and cab ----
  b.box(at(0, AY - 0.02, 11.75), [2.36, 2.3, 2.9], 'paint', { tint: GREEN, chamfer: 0.35 }); b.box(at(0, 1.7, 11.6), [1.8, 0.9, 2.6], 'rust', { tint: C.iron, solid: false }); b.collider({ t: 'box', h: [1.18, 0.75, 1.5] }, at(0, 1.4, 11.75), 0, 'metal');
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) b.rod(at(s * 1.17, AY - 0.5 + k * 0.45, 10.75 + i * 0.5), at(s * 1.21, AY - 0.5 + k * 0.45, 10.75 + i * 0.5), 0.035, 'steel', { tint: 0x7d7671, detail: true });
  const CW = 3.3, y0 = 1.9, y1 = 4.55, u0 = 13.1, u1 = 16.2;
  b.box(at(0, (y0 + y1) / 2, u0), [CW, y1 - y0, 0.14], 'paint', { tint: GREEN }); // front sheet: the floor when it stands on its nose
  b.box(at(0, y0, (u0 + u1) / 2), [CW, 0.12, u1 - u0], 'planks', { tint: 0xf4e4d0 });
  for (const s of [-1, 1]) {
    const x = s * (CW / 2 - 0.05);
    // Side sheet: low panel, front pillar, open to the back above the sill
    b.box(at(x, y0 + 0.45, (u0 + u1) / 2), [0.1, 0.9, u1 - u0], 'paint', { tint: GREEN });
    b.box(at(x, (y0 + y1) / 2 + 0.3, u0 + 0.45), [0.1, y1 - y0 - 0.6, 0.9], 'paint', { tint: GREEN });
    b.box(at(x, (y0 + 0.9 + y1 - 0.2) / 2, u0 + 0.88), [0.36, y1 - y0 - 1.1, 0.08], 'finewood', { tint: 0xd8b890 });
    b.box(at(x, y1 - 0.1, (u0 + u1) / 2), [0.12, 0.22, u1 - u0], 'paint', { tint: GREEN });
    b.box(at(x + s * 0.055, y0 + 0.45, (u0 + u1) / 2), [0.012, 0.66, u1 - u0 - 0.24], 'paint', { tint: LINE, solid: false, chamfer: 0 }); b.box(at(x + s * 0.06, y0 + 0.45, (u0 + u1) / 2), [0.012, 0.56, u1 - u0 - 0.34], 'paint', { tint: GREEN, solid: false, chamfer: 0 });
    word(b, 'N0 7', at(x + s * 0.07, y0 + 0.45, (u0 + u1) / 2), s * 90, 0.36, LINE);
    b.rod(at(x, y0 + 0.2, u1 + 0.05), at(x, y1 - 0.2, u1 + 0.05), 0.035, 'brass', { tint: C.brass, solid: false });
    for (const k of [0, 1]) b.box(at(s * 1.45, 1.35 - k * 0.45, 15.4), [0.5, 0.06, 0.36], 'plate', { tint: 0xd8cec4, solid: false });
    for (const d of [-0.2, 0.2]) b.box(at(s * 1.5, 1.35, 15.4 + d), [0.06, 1.2, 0.05], 'rust', { tint: C.iron, solid: false });
  }
  for (const [x, w, r] of [[-1.15, 1.3, 14], [0, 1.4, 0], [1.15, 1.3, -14]] as const) b.box(at(x, y1 + (x ? 0.1 : 0.24), (u0 + u1) / 2 + 0.05), [w, 0.08, u1 - u0 + 0.7], 'rust', { tint: C.coal, rot: [0, 0, r] });
  // Backhead: fire door with a glow, gauges, regulator, seats
  b.box(at(0, 3.0, u0 + 0.25), [1.9, 1.9, 0.4], 'rust', { tint: C.coal, solid: false, chamfer: 0.12 });
  b.rod(at(0, 2.55, u0 + 0.44), at(0, 2.55, u0 + 0.5), 0.27, 'glow', { tint: 0xff8a3c, solid: false, segs: 20 }); b.light(at(0, 2.55, u0 + 0.7), 0xff8a3c, 0.9, 0.5);
  for (const [x, y] of [[-0.5, 3.6], [0, 3.72], [0.5, 3.6]] as const) { b.rod(at(x, y, u0 + 0.44), at(x, y, u0 + 0.52), 0.15, 'brass', { tint: C.brass, solid: false, segs: 18 }); b.rod(at(x, y, u0 + 0.52), at(x, y, u0 + 0.53), 0.12, 'paint', { tint: 0xf4eeda, detail: true, segs: 18 }); }
  b.rod(at(-0.6, 3.25, u0 + 0.6), at(0.35, 3.05, u0 + 0.6), 0.035, 'steel', { tint: C.steel, solid: false });
  // Fall plate and tender face: half a lid over the open end of the cab
  b.box(at(0, 2.5, 15.63), [CW - 0.05, 1.3, 0.14], 'container', { tint: 0xe6dcc4 }); b.box(at(0, 1.2, 16.3), [3, 0.75, 0.6], 'paint', { tint: GREEN }); b.box(at(0, 1.2, 16.61), [2.7, 0.5, 0.02], 'paint', { tint: LINE, solid: false, chamfer: 0 });
  b.rod(at(0, 1.05, 16.8), at(0, 1.05, 17.35), 0.09, 'rust', { tint: C.iron, solid: false });

  // ---- wheels and motion ----
  for (const s of [-1, 1]) {
    const x = s * 0.78;
    for (const u of [1.35, 3.9]) wheel(b, at(x, 0.46, u), 0.46, 0.14, s, { spokes: 8, tint: GREEN });
    for (const u of [5.95, 8.15, 10.35]) { wheel(b, at(x, 1, u), 1, 0.17, s, { spokes: 14, tint: GREEN }); b.collider({ t: 'cyl', r: 1, hh: 0.1 }, at(x, 1, u), [0, 0, 90], 'metal'); b.box(at(x, 1 - 0.55, u - 0.3), [0.12, 0.35, 0.7], 'paint', { tint: GREEN, solid: false }); }
    wheel(b, at(x, 0.55, 13.6), 0.55, 0.14, s, { spokes: 10, tint: GREEN });
    // Coupling rod, connecting rod, crosshead, slide bars
    const rx = s * 1.08;
    b.plank(at(rx, 0.68, 5.75), at(rx, 0.68, 10.55), 0.09, 0.17, 'steel', { tint: C.steel, solid: false }); for (const u of [5.95, 8.15, 10.35]) b.rod(at(s * 0.86, 0.6, u), at(s * 1.17, 0.6, u), 0.14, 'steel', { tint: 0x9b938b, solid: false });
    b.plank(at(rx + s * 0.1, 1.17, 4.7), at(rx + s * 0.1, 0.7, 8.15), 0.08, 0.2, 'steel', { tint: C.steel, solid: false }); b.box(at(rx + s * 0.08, 1.12, 4.65), [0.2, 0.42, 0.4], 'steel', { tint: 0x8d857e, solid: false });
    for (const y of [0.86, 1.38]) b.box(at(rx + s * 0.08, y, 4.6), [0.16, 0.08, 2.2], 'steel', { tint: 0xa79f97, solid: false }); b.rod(at(rx + s * 0.08, 1.12, 3.4), at(rx + s * 0.08, 1.12, 4.6), 0.05, 'steel', { tint: C.steel, solid: false });
    // Cylinder casing and steam chest
    b.box(at(s * 1.42, 1.25, 2.6), [0.95, 1.0, 1.5], 'paint', { tint: GREEN, chamfer: 0.12 }); b.box(at(s * 1.32, 1.95, 2.6), [0.6, 0.5, 1.3], 'rust', { tint: C.iron, solid: false, chamfer: 0.1 });
    for (const u of [1.82, 3.38]) b.rod(at(s * 1.42, 1.25, u - 0.03), at(s * 1.42, 1.25, u + 0.03), 0.44, 'rust', { tint: C.iron, solid: false, segs: 24 });
    b.rod(at(s * 1.42, 1.25, 1.8), at(s * 1.42, 1.25, 1.7), 0.18, 'brass', { tint: C.brass, solid: false }); b.tube([at(s * 1.2, 2.1, 2.6), at(s * 1.35, 2.6, 2.6), at(s * 1.1, 3.2, 2.6)], 0.17, 'rust', { tint: C.coal, solid: false });
    // Footplate along the boiler, hand rail
    b.box(at(s * 1.36, 2.3, 10.2), [0.66, 0.07, 5.6], 'plate', { tint: 0xd8cec4 }); b.box(at(s * 1.68, 2.24, 10.2), [0.04, 0.2, 5.6], 'paint', { tint: LINE, solid: false });
    b.rod(at(s * (R + 0.12), AY + 0.45, 1.7), at(s * (R + 0.12), AY + 0.45, 12.9), 0.03, 'brass', { tint: C.brass, solid: false, segs: 6 }); for (let u = 2.2; u < 13; u += 1.5) b.rod(at(s * (R - 0.05), AY + 0.42, u), at(s * (R + 0.13), AY + 0.45, u), 0.035, 'brass', { tint: C.brass, detail: true });
  }
  // ---- the things that make it climbable ----
  const [tx, ty, tu] = LOCO.tank; // air tank
  b.rod(at(tx, ty, tu - 1.75), at(tx, ty, tu), 0.46, 'rust', { tint: C.iron, segs: 22 }); for (const u of [0.3, 1.45]) b.rod(at(tx, ty, tu - u - 0.05), at(tx, ty, tu - u + 0.05), 0.485, 'brass', { tint: C.brass, solid: false, segs: 22 });
  const [px, py, pu] = LOCO.pump; // brake pump
  b.rod(at(px, py, pu - 0.62), at(px, py, pu), 0.43, 'rust', { tint: C.coal, segs: 20 }); b.rod(at(px, py, pu - 1.6), at(px, py, pu - 0.62), 0.34, 'rust', { tint: C.iron, segs: 20 }); for (const u of [0, 0.62, 1.6]) b.rod(at(px, py, pu - u - 0.05), at(px, py, pu - u + 0.02), 0.45, 'rust', { tint: C.iron, solid: false, segs: 20 });
  b.tube([at(px - 0.2, py + 0.3, pu - 1.1), at(px - 0.1, py + 0.6, pu - 2.2), at(px + 0.5, py + 0.35, pu - 3.2)], 0.05, 'brass', { tint: C.brass, solid: false });
  const [gx, gy, gu] = LOCO.generator; // turbine box
  b.box(at(gx, gy, gu - 0.45), [1.1, 0.95, 0.9], 'paint', { tint: GREEN, chamfer: 0.08 }); b.rod(at(gx + 0.55, gy, gu - 0.45), at(gx + 0.67, gy, gu - 0.45), 0.3, 'brass', { tint: C.brass, solid: false, segs: 20 });
  for (const s of [-0.35, 0.35]) b.plank(at(gx + s, gy - 0.3, gu - 0.45), at(0.55 + s * 0.5, AY + R - 0.2, gu - 0.45), 0.12, 0.1, 'rust', { tint: C.iron, solid: false });
  b.tube([at(gx - 0.3, gy + 0.2, gu - 0.9), at(gx - 0.5, gy + 0.3, gu - 1.6), at(0.1, AY + R + 0.3, 9.4)], 0.05, 'brass', { tint: C.brass, solid: false });
}
