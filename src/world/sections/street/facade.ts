// House fronts with real window openings, used upright, flat on their back and upside down.
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { block, bx, cy, draw, fuse, once, put, sp, type Part } from './kit.ts';
import { CREAM, INK, STUCCO } from './furniture.ts';

/** Painted timber window frame with glazing bars, centred on the origin, facing +z. */
export const frameGeom = (w: number, h: number, t = 0.12, d = 0.14, bars = true) => once(`win${w},${h},${t},${d},${bars}`, () => fuse([
  bx(0, h / 2 - t / 2, 0, w, t, d), bx(0, -h / 2 + t / 2, 0, w, t, d), bx(-w / 2 + t / 2, 0, 0, t, h, d), bx(w / 2 - t / 2, 0, 0, t, h, d),
  ...(bars ? [bx(0, 0, 0, t * 0.6, h, d * 0.6), bx(0, h * 0.12, 0, w, t * 0.6, d * 0.6)] : []),
]));

export interface Front {
  /** Width in metres, number of window columns, number of floors, floor height. */
  w: number; bays: number; floors: number; fh?: number;
  win?: [number, number];
  /** Height of the sill above the floor line. */
  sill?: number;
  mat: MatName; tint?: number; trim?: number;
  /** Share of lit windows. */
  lit?: number;
  /** Depth of the window recess. */
  deep?: number;
  /** Openings go right through: no panes, no core. */
  open?: boolean;
  /** Real colliders for every pier and band. Otherwise the caller adds one box. */
  solid?: boolean;
  shutters?: number;
  /** Windows left out as [bay, floor], for doors and signs. */
  skip?: (bay: number, floor: number) => boolean;
  /** Sill side is up instead of down. */
  flip?: boolean;
}
const LIT = [0xc08a4e, 0xcc9e62, 0xae7440, 0x86aa9e];
/**
 * One face of a house in the xy plane: x across, y up from 0, outer surface at z = 0, body toward -z.
 */
export function front(b: Builder, o: Front): void {
  const fh = o.fh ?? 3.2, [ww, wh] = o.win ?? [1.4, 1.75], deep = o.deep ?? 0.32, bw = o.w / o.bays, sill = o.sill ?? 0.8, trim = o.trim ?? CREAM;
  // Bands are cut into groups of floors wider than they are tall, so that brick courses stay level.
  const per = Math.max(1, Math.floor((o.w * 0.95) / fh));
  for (let f0 = 0; f0 < o.floors; f0 += per) {
    const wall: Part[] = [];
    for (let f = f0; f < Math.min(o.floors, f0 + per); f++) {
      const y = f * fh, seg = (p: V3, s: V3) => { wall.push(bx(...p, ...s)); if (o.solid) block(b, p, s, 'stone'); };
      seg([0, y + sill / 2, -deep / 2], [o.w, sill, deep]);
      seg([0, y + (sill + wh + fh) / 2, -deep / 2], [o.w, fh - sill - wh, deep]);
      for (let i = 0; i <= o.bays; i++) {
        const l = i === 0 ? -o.w / 2 : -o.w / 2 + (i - 0.5) * bw + ww / 2, r = i === o.bays ? o.w / 2 : -o.w / 2 + (i + 0.5) * bw - ww / 2;
        seg([(l + r) / 2, y + sill + wh / 2, -deep / 2], [r - l, wh, deep]);
      }
    }
    draw(b, o.mat, wall, o.tint);
  }
  const frames: Part[] = [], sills: Part[] = [], shut: Part[] = [], dark: Part[] = [], blind: Part[] = [], lit: Part[][] = LIT.map(() => []), sil: Part[] = [], back: Part[] = [];
  const s = o.flip ? -1 : 1;
  for (let f = 0; f < o.floors; f++) for (let i = 0; i < o.bays; i++) {
    const x = -o.w / 2 + (i + 0.5) * bw, y = f * fh + sill + wh / 2;
    if (o.skip?.(i, f)) { wallPlug(b, o, x, y, ww, wh, deep); continue; }
    if (o.open) frames.push(put(frameGeom(ww, wh), [x, y, -deep * 0.55]));
    else frames.push(bx(x, y, -deep * 0.72, 0.08, wh - 0.1, 0.06), bx(x, y + wh * 0.12, -deep * 0.72, ww - 0.1, 0.08, 0.06));
    sills.push(bx(x, y - s * (wh / 2 + 0.05), 0.04, ww + 0.3, 0.12, 0.2)); if (o.floors < 6) sills.push(bx(x, y + s * (wh / 2 + 0.1), 0.02, ww + 0.2, 0.2, 0.1));
    if (o.shutters !== undefined) for (const k of [-1, 1]) shut.push(bx(x + k * (ww / 2 + 0.24), y, 0.03, 0.44, wh, 0.06), bx(x + k * (ww / 2 + 0.24), y - wh * 0.08, 0.065, 0.3, wh * 0.6, 0.02));
    if (o.open) continue;
    back.push(bx(x, y, -deep * 0.86, ww, wh, 0.03));
    const pane = bx(x, y, -deep * 0.8, ww - 0.22, wh - 0.22, 0.03);
    if (b.rand() < (o.lit ?? 0.4)) {
      lit[Math.floor(b.rand() * LIT.length)]!.push(pane);
      const k = b.rand();
      if (k < 0.3) sil.push(bx(x - ww * 0.3, y, -deep * 0.72, ww * 0.26, wh - 0.1, 0.03), bx(x + ww * 0.32, y, -deep * 0.72, ww * 0.2, wh - 0.1, 0.03));
      else if (k < 0.55) sil.push(cy(x + 0.2, y - s * (wh / 2 - 0.2), -deep * 0.7, 0.12, 0.24, 'y', 8), sp(x + 0.2, y - s * (wh / 2 - 0.5), -deep * 0.7, [0.2, 0.26, 0.05], 6));
      else if (k < 0.65) sil.push(sp(x - 0.2, y - s * (wh / 2 - 0.24), -deep * 0.7, [0.14, 0.2, 0.05], 6), sp(x - 0.2, y - s * (wh / 2 - 0.5), -deep * 0.7, [0.09, 0.09, 0.05], 6));
    } else { dark.push(pane); if (b.rand() < 0.5) blind.push(bx(x, y + s * wh * 0.22, -deep * 0.74, ww - 0.14, wh * 0.5, 0.03)); }
  }
  draw(b, 'paint', frames, trim, !o.open); draw(b, 'paint', back, trim); draw(b, STUCCO, sills, trim, true); if (shut.length) draw(b, 'paint', shut, o.shutters, true);
  draw(b, 'plastic', dark, 0x2c4450); draw(b, 'paint', blind, 0xcfc4a4, true); draw(b, 'paint', sil, INK, true);
  lit.forEach((p, i) => draw(b, 'glow', p, LIT[i]));
}
function wallPlug(b: Builder, o: Front, x: number, y: number, w: number, h: number, deep: number): void {
  draw(b, o.mat, [bx(x, y, -deep * 0.55, w, h, deep * 0.9)], o.tint);
  if (o.solid) block(b, [x, y, -deep * 0.55], [w, h, deep * 0.9], 'stone');
}

/** A whole house from the ground at y = 0: four fronts, a dark core, corner stones and a cornice. */
export function house(b: Builder, w: number, d: number, o: Omit<Front, 'w' | 'bays'> & { bays: [number, number]; cornice?: number; quoins?: boolean }): number {
  const fh = o.fh ?? 3.2, H = o.floors * fh, deep = o.deep ?? 0.32;
  b.box([0, H / 2, 0], [w - deep * 2.3, H - 0.1, d - deep * 2.3], 'plastic', { tint: 0x222d33, solid: false, chamfer: 0 });
  ([[0, d / 2, w, o.bays[0]], [90, w / 2, d, o.bays[1]], [180, d / 2, w, o.bays[0]], [270, w / 2, d, o.bays[1]]] as const).forEach(([a, r, fw, bays]) => b.at([0, 0, 0], a, () => b.at([0, 0, r], 0, () => front(b, { ...o, w: fw, bays }))));
  if (o.quoins !== false) draw(b, STUCCO, [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => Array.from({ length: Math.floor(H / 0.8) }, (_, i) => bx(x * (w / 2 - 0.2), 0.4 + i * 0.8, z * (d / 2 - 0.2), i % 2 ? 0.62 : 0.5, 0.66, i % 2 ? 0.5 : 0.62)))), o.trim ?? CREAM, true);
  return H;
}
