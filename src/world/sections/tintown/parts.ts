// Things you find in Tin Town. Each one is a recognisable object; the route and the ground put them together.
import { BoxGeometry, Matrix4, PlaneGeometry, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import { basis, type Builder, type PieceOpts, type Rot } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { cord, D2R, facing, type Prefab, prefab, put, shared, surf, tinSheet } from './prefab.ts';

/** Section colours: sun-bleached paint over rust, with marigold as the accent. */
export const C = {
  teal: 0x6fb0a6, sea: 0x4f8f97, sky: 0x8fb4c4, cream: 0xe9dab4, peach: 0xe0ab84, ochre: 0xcf9a4a, marigold: 0xf2a51e, bone: 0xd9d0bd, moss: 0x8b9a5b,
  dust: 0xb9a68a, dark: 0x23262a, soot: 0x3a3733, iron: 0x5d6063, steel: 0xaab0b2, white: 0xffffff, plum: 0x8a6078,
} as const;

/** Wall and roof skins: material and tint. */
export type Skin = readonly [MatName, number];
export const WALLS: readonly Skin[] = [
  ['corrugated', 0xffffff], ['corrugated', 0xd5dcd6], ['rustcorr', 0xffd9c0], ['container', 0x7fb3ab], ['container', 0xd9c08d], ['container', 0x8fb2bf], ['container', 0xd89f7c],
  ['planks', 0xffffff], ['plywood', 0xffffff], ['bluewood', 0xffffff], ['paintedmetal', 0xffe2d0],
];
export const ROOFS: readonly Skin[] = [
  ['rust', 0xdfe2df], ['rust', 0xe6b48f], ['rust', 0x9cc3bd], ['container', 0xc9c4b4], ['container', 0x7fb3ab], ['rust', 0xf0ddb5], ['container', 0xc98d68], ['corrugated', 0xffffff],
];

const thin: PieceOpts = { chamfer: 0, solid: false };
const trim: PieceOpts = { chamfer: 0, detail: true };

const PLANE = new PlaneGeometry(1, 1);

// ---- lettering ----

/** Letters as brush strokes on a grid 2 wide and 4 high: pairs of digits x y, strokes split by a bar. */
const GLYPHS: Record<string, string> = {
  A: '0003142320|0222', B: '000414231202|12211000', C: '231403011021', D: '00041423211000', E: '24040020|0212', F: '240400|0212', G: '2314030110212212', H: '0004|2024|0222',
  I: '1014', J: '24211001', K: '0004|240220', L: '040020', M: '0004122420', N: '00042024', O: '100103142321' + '10', P: '000414231202', Q: '10010314232110|1120', R: '000414231202|1220',
  S: '23140312211001', T: '0424|1410', U: '0401102124', V: '041024', W: '0400122024', X: '0024|0420', Y: '041224|1210', Z: '04240020',
  0: '10010314232110', 1: '031410', 2: '0314230020', 3: '042412211001', 4: '20240121', 5: '24040212211001', 6: '2314030110211202', 7: '042410', 8: '1203142312011021' + '12', 9: '2212031423211001',
  '-': '0222', "'": '1413', '!': '1412|1011', '?': '03142312|1110', '.': '1011', '/': '0024', ',': '1100',
};
export const textWidth = (s: string, size: number): number => (s.length * 3 - 1) * size * 0.25;
/** Hand-painted sign writing, centred on `p`, facing local +Z. `size` is the height of the capitals. */
export function text(b: Builder, s: string, p: V3, size: number, tint: number, o: { rot?: Rot; mat?: MatName; /** Raised letters. Leave it out for flat paint. */ depth?: number; far?: boolean } = {}): void {
  const u = size / 4, w = size * 0.15, x0 = -textWidth(s, size) / 2, depth = o.depth;
  b.at(p, o.rot ?? 0, () => {
    [...s.toUpperCase()].forEach((ch, i) => {
      const wob = (Math.sin(i * 12.9 + s.length) * 43758.5) % 1;
      for (const stroke of (GLYPHS[ch] ?? '').split('|')) for (let k = 0; k + 3 < stroke.length; k += 2) {
        const ax = +stroke[k]!, ay = +stroke[k + 1]!, bx = +stroke[k + 2]!, by = +stroke[k + 3]!;
        const dx = (bx - ax) * u, dy = (by - ay) * u, l = Math.hypot(dx, dy);
        const c: V3 = [x0 + i * 3 * u + ((ax + bx) / 2) * u, ((ay + by) / 2 - 2) * u + wob * size * 0.03, 0], turn = Math.atan2(dy, dx);
        if (depth) b.box(c, [l + w * 0.8, w, depth], o.mat ?? 'paint', { rot: [0, 0, turn / D2R], tint, chamfer: 0, detail: !o.far, solid: false });
        else b.mesh(PLANE, o.mat ?? 'paint', new Matrix4().compose(new Vector3(c[0], c[1], k * 0.0004), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn), new Vector3(l + w * 0.8, w, 1)), { tint, detail: !o.far });
      }
    });
  });
}

/** Painted board with a frame and lettering, centred on `p`, facing local +Z. */
export function sign(b: Builder, p: V3, rot: Rot, lines: string[], o: { size?: number; board?: number; ink?: number; mat?: MatName; w?: number; solid?: boolean } = {}): void {
  const size = o.size ?? 0.34, w = o.w ?? Math.max(...lines.map((l) => textWidth(l, size))) + size * 1.2, h = lines.length * size * 1.45 + size * 0.5;
  b.at(p, rot, () => {
    b.box([0, 0, 0], [w, h, 0.05], o.mat ?? 'paint', { tint: o.board ?? C.cream, chamfer: 0, solid: o.solid ?? false });
    for (const s of [-1, 1]) {
      b.box([0, (s * h) / 2, 0.01], [w + 0.08, 0.06, 0.09], 'beam', trim);
      b.box([(s * w) / 2, 0, 0.01], [0.06, h, 0.09], 'beam', trim);
    }
    lines.forEach((l, i) => text(b, l, [0, h / 2 - size * 0.95 - i * size * 1.45, 0.035], size, o.ink ?? C.dark));
  });
}

/** Box with bricks lying flat: tall ones are laid in courses, because the texture runs along the longest side. */
export function bricks(b: Builder, p: V3, size: V3, tint = 0xffffff, o: PieceOpts & { mat?: MatName } = {}): void {
  const n = Math.max(1, Math.ceil(size[1] / (Math.max(size[0], size[2]) * 0.98))), h = size[1] / n;
  b.at(p, o.rot ?? 0, () => {
    for (let i = 0; i < n; i++) b.box([0, -size[1] / 2 + h * (i + 0.5), 0], [size[0], h, size[2]], o.mat ?? 'brick', { chamfer: 0, tint, detail: o.detail, solid: false });
    if (o.solid) b.collider({ t: 'box', h: [size[0] / 2, size[1] / 2, size[2] / 2] }, [0, 0, 0], 0, 'stone', { noGrab: o.noGrab });
  });
}

// ---- doors, windows, small fittings ----

/** One flat quad facing local +Z. Cheap windows for far houses. */
export function quad(b: Builder, p: V3, w: number, h: number, mat: MatName, tint: number, detail = false): void {
  b.mesh(PLANE, mat, new Matrix4().compose(new Vector3(...p), new Quaternion(), new Vector3(w, h, 1)), { tint, detail });
}

/** Darker version of a colour, for rails and shadows painted on. */
export const shade = (c: number, f: number): number => (Math.round((c >> 16) * f) << 16) | (Math.round(((c >> 8) & 255) * f) << 8) | Math.round((c & 255) * f);

/** Panelled door standing up, bottom centre at the origin, both sides dressed. */
export function door(b: Builder, w: number, h: number, tint: number, o: { mat?: MatName; solid?: boolean; knob?: number; oneSide?: boolean; cheap?: boolean } = {}): void {
  const m = o.mat ?? 'paint', t = 0.07, rail = shade(tint, 0.68);
  b.box([0, h / 2, 0], [w, h, t], m, { tint, solid: o.solid ?? false, surface: 'wood', chamfer: o.cheap ? 0 : 0.012 });
  if (o.cheap) { // seen from across the street: two raised panels and a knob
    for (const [y0, ph] of [[0.1, 0.32], [0.5, 0.4]] as const) b.box([0, y0 * h + (ph * h) / 2, t / 2 + 0.008], [w * 0.7, ph * h, 0.02], m, { ...trim, tint: rail });
    b.box([w * 0.4, h * 0.46, t / 2 + 0.04], [0.06, 0.06, 0.06], 'brass', { ...trim, tint: 0xe0b04a });
    return;
  }
  const pw = w * 0.36, rows: [number, number][] = [[0.12, 0.3], [0.48, 0.42]];
  for (const s of o.oneSide ? [1] : [-1, 1]) {
    for (const x of [-1, 1]) for (const [y0, ph] of rows) {
      const cx = x * w * 0.22, cy = y0 * h + (ph * h) / 2;
      for (const k of [-1, 1]) {
        b.box([cx, cy + (k * ph * h) / 2, s * (t / 2 + 0.008)], [pw, 0.035, 0.02], m, { ...trim, tint: rail });
        b.box([cx + (k * pw) / 2, cy, s * (t / 2 + 0.008)], [0.035, ph * h, 0.02], m, { ...trim, tint: rail });
      }
    }
    b.ball([w * 0.4, h * 0.46, s * (t / 2 + 0.05)], 0.045, 'brass', { tint: o.knob ?? 0xe0b04a, detail: true, segs: 6 });
  }
}

/** A door lying on its back in the air: the top of the slab is centred on the origin, long side along Z. */
export function flatDoor(b: Builder, p: V3, rot: Rot, tint: number, o: { w?: number; l?: number; way?: boolean } = {}): void {
  const w = o.w ?? 1.35, l = o.l ?? 2.7;
  b.at(p, rot, () => {
    const rail = shade(tint, 0.62);
    b.slab([0, 0, 0], [w, 0.1, l], 'paint', { tint, surface: 'wood', chamfer: 0.015 });
    for (const s of [1, -1]) for (const x of [-1, 1]) for (const [z, len] of [[-0.27, 0.36], [0.2, 0.46]] as const) for (const k of [-1, 1]) {
      const y = s > 0 ? 0.008 : -0.108;
      b.box([x * w * 0.22, y, z * l + (k * len * l) / 2], [w * 0.36, 0.024, 0.05], 'paint', { ...trim, tint: rail });
      b.box([x * w * 0.22 + (k * w * 0.36) / 2, y, z * l], [0.05, 0.024, len * l], 'paint', { ...trim, tint: rail });
    }
    b.ball([w * 0.4, 0.05, l * 0.02], 0.055, 'brass', { tint: 0xe0b04a, detail: true, segs: 6 });
    for (const z of [-0.36, 0.36]) b.box([-w / 2 - 0.01, -0.05, z * l], [0.03, 0.12, 0.16], 'brass', { ...trim, tint: 0xb08a40 });
  });
}

export function windowUnit(b: Builder, p: V3, w: number, h: number, o: { frame?: number; lit?: boolean; bars?: boolean; shutters?: number; cheap?: boolean } = {}): void {
  b.at(p, 0, () => {
    if (o.cheap) {
      const f = o.frame ?? C.bone;
      b.box([0, 0, 0.03], [w + 0.14, h + 0.14, 0.05], 'paint', { ...trim, tint: f });
      quad(b, [0, 0, 0.058], w, h, o.lit ? 'glow' : 'paint', o.lit ? 0xb3793a : 0x20282c);
      b.box([0, 0, 0.06], [0.04, h, 0.02], 'paint', { ...trim, tint: f });
      if (o.shutters !== undefined) for (const s of [-1, 1]) b.box([s * (w / 2 + w * 0.3), 0, 0.06], [w * 0.46, h + 0.06, 0.035], 'container', { ...trim, tint: o.shutters });
      return;
    }
    quad(b, [0, 0, 0.032], w, h, o.lit ? 'glow' : 'paint', o.lit ? 0xb3793a : 0x20282c);
    const f = o.frame ?? C.bone;
    for (const s of [-1, 1]) {
      b.box([0, (s * h) / 2, 0.04], [w + 0.14, 0.07, 0.07], 'paint', { ...trim, tint: f });
      b.box([(s * w) / 2, 0, 0.04], [0.07, h, 0.07], 'paint', { ...trim, tint: f });
    }
    b.box([0, 0, 0.045], [0.035, h, 0.03], 'paint', { ...trim, tint: f });
    b.box([0, -h / 2 - 0.05, 0.09], [w + 0.24, 0.05, 0.18], 'concrete', trim);
    if (o.bars) for (let i = 1; i < 5; i++) b.box([-w / 2 + (w * i) / 5, 0, 0.09], [0.02, h, 0.02], 'steel', { ...trim, tint: 0x4a4c4e });
    if (o.shutters !== undefined) for (const s of [-1, 1]) b.box([s * (w / 2 + w * 0.27), 0, 0.075], [w * 0.5, h + 0.06, 0.035], 'container', { ...trim, tint: o.shutters });
  });
}

/** Slack electric cable with a droop, thin. */
export const wire = (b: Builder, a: V3, c: V3, sag = 0.6, r = 0.018): void => cord(b, a, c, sag, r, 'paint', 0x1b1c1e);

/** Loose tyre lying flat or leaning. */
export const satDish = (r: number): Prefab => shared(`dish${r}`, (b) => {
  const g = surf(`dishsurf${r}`, 12, 2, (u, v) => { const a = u * Math.PI * 2, q = 0.02 + v * 0.98; return [Math.sin(a) * r * q, Math.cos(a) * r * q, q * q * r * 0.32]; }, 0.02);
  b.mesh(g, 'paint', new Matrix4(), { tint: 0xd8d4c8 });
  b.rod([0, -r * 0.95, r * 0.28], [0, -r * 0.05, r * 0.95], 0.018, 'steel', { tint: C.iron, detail: true });
  b.box([0, 0, r * 0.95], [0.09, 0.09, 0.16], 'plastic', { ...trim, tint: 0xe8e4da });
  b.rod([0, 0, -0.02], [0, -0.3, -0.35], 0.03, 'steel', { tint: C.iron, solid: false });
  b.rod([0, -0.3, -0.35], [0, -0.95, -0.35], 0.03, 'steel', { tint: C.iron, solid: false });
});

/** Plastic roof tank with ribs and a lid. */
export const roofTank = (tint: number): Prefab => shared(`rooftank${tint}`, (b) => {
  b.disc([0, 1.15, 0], 0.55, 1.05, 'plastic', { tint, segs: 9, surface: 'plastic' });
  b.disc([0, 1.32, 0], 0.26, 0.18, 'plastic', { tint, segs: 9, rBottom: 0.5, solid: false });
  b.disc([0, 1.38, 0], 0.22, 0.08, 'plastic', { tint: C.soot, segs: 10, detail: true });
  for (const y of [0.5, 0.85]) b.disc([0, y, 0], 0.575, 0.05, 'plastic', { tint, segs: 9, detail: true });
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]] as const) b.box([x, 0.05, z], [0.2, 0.12, 0.3], 'brick', trim);
});

// ---- cloth ----

const drape = (w: number, h: number, k: number) => surf(`drape${w},${h},${k}`, w > 0.8 ? 5 : 3, w > 0.8 ? 3 : 2, (u, v) => {
  const x = (u - 0.5) * w * (1 - 0.05 * Math.sin(v * 2));
  return [x, -v * h + Math.sin(u * Math.PI) * -0.04 * w, (Math.sin(u * 7 + k) * 0.05 + Math.sin(u * 13 + k * 3) * 0.025) * (0.3 + v) + v * v * 0.1 * Math.sin(k * 2.1)];
}, 0.008);

/** Washing on a line from `a` to `c`. */
export function laundry(b: Builder, a: V3, c: V3, o: { sag?: number; colors?: number[]; fill?: number } = {}): void {
  const len = Math.hypot(c[0] - a[0], c[2] - a[2]), sag = o.sag ?? len * 0.035;
  const pf = prefab(`wash${a.join()}${c.join()}`, (g) => {
    cord(g, [0, 0, -len / 2], [0, c[1] - a[1], len / 2], sag, 0.012, 'paint', 0xcfc8b8);
    const colors = o.colors ?? [C.cream, C.teal, C.marigold, C.peach, C.sky, C.white, C.plum, C.moss];
    let z = -len / 2 + 0.7 + g.range(0, 0.4);
    while (z < len / 2 - 0.8) {
      const f = z / len + 0.5, y = (c[1] - a[1]) * f - sag * 4 * f * (1 - f) - 0.01;
      const kind = g.rand(), tint = g.pick(colors), k = Math.floor(g.range(0, 5));
      let w = 0.6;
      if (kind < 0.34) { // bed sheet
        w = g.pick([1.3, 1.7]); const h = g.pick([1.2, 1.5]);
        g.mesh(drape(w, h, k), 'cloth', new Matrix4().compose(new Vector3(0, y, z + w / 2), basis(new Vector3(1, 0, 0)), new Vector3(1, 1, 1)), { tint });
      } else if (kind < 0.75) { // shirt
        w = 0.95;
        g.at([0, y, z + w / 2], 90, () => {
          g.mesh(drape(0.56, 0.72, k), 'cloth', new Matrix4(), { tint, detail: true });
          for (const s of [-1, 1]) g.mesh(drape(0.24, 0.42, k), 'cloth', new Matrix4().compose(new Vector3(s * 0.36, -0.02, 0), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), s * 0.42), new Vector3(1, 1, 1)), { tint, detail: true });
        });
      } else { // trousers
        w = 0.55;
        g.at([0, y, z + w / 2], 90, () => { for (const s of [-1, 1]) g.mesh(drape(0.24, 0.95, k), 'cloth', new Matrix4().makeTranslation(s * 0.125, 0, 0), { tint, detail: true }); });
      }
      for (const s of [0.06, w - 0.06]) g.box([0, y + 0.015, z + s], [0.03, 0.09, 0.02], 'plywood', trim);
      z += w + g.range(0.12, 0.5);
    }
  });
  put(b, pf, [(a[0] + c[0]) / 2, a[1], (a[2] + c[2]) / 2], facing(a, c), { solid: false });
}

/** Striped cloth awning. Back edge at the origin, leaning down toward +Z. */
export function awning(b: Builder, w: number, l: number, drop: number, tints: [number, number], o: { solid?: boolean; bounce?: number; sag?: number } = {}): void {
  const n = Math.max(3, Math.round(w / 0.42)), sw = w / n, sag = o.sag ?? 0.1;
  const ang = Math.atan2(drop, l) / D2R, len = Math.hypot(l, drop);
  const strip = surf(`awn${sw.toFixed(3)},${len.toFixed(2)},${sag}`, 1, 3, (u, v) => [(u - 0.5) * sw, -Math.sin(v * Math.PI) * sag, v * len], 0.012);
  const flap = surf(`flap${sw.toFixed(3)}`, 2, 1, (u, v) => [(u - 0.5) * sw, -v * (0.16 + 0.08 * Math.sin(u * Math.PI)), 0], 0.012);
  b.at([0, 0, 0], [ang, 0, 0], () => {
    for (let i = 0; i < n; i++) b.mesh(strip, 'cloth', new Matrix4().makeTranslation((i + 0.5) * sw - w / 2, 0, 0), { tint: tints[i % 2]! });
    if (o.solid !== false) b.collider({ t: 'box', h: [w / 2, 0.05, len / 2] }, [0, -0.05 - sag * 0.6, len / 2], 0, 'cloth', { bounce: o.bounce });
  });
  for (let i = 0; i < n; i++) b.mesh(flap, 'cloth', new Matrix4().makeTranslation((i + 0.5) * sw - w / 2, -drop, l), { tint: tints[i % 2]! });
}

/** Market stall: posts, counter, produce, striped awning. Faces +Z. Awning top is about 2.5 m up. */
export const stall = (kind: number, w = 2.8): Prefab => shared(`stall${kind},${w}`, (b) => {
  const stripes: [number, number][] = [[C.marigold, C.cream], [C.teal, C.cream], [C.peach, C.white], [C.sky, C.marigold]];
  for (const x of [-1, 1]) { b.box([(x * w) / 2, 1.3, -0.9], [0.09, 2.6, 0.09], 'beam', thin); b.box([(x * w) / 2, 1.05, 1.0], [0.08, 2.1, 0.08], 'beam', thin); }
  b.box([0, 0.82, 0.35], [w, 0.07, 1.1], 'planks', { solid: false });
  b.box([0, 0.42, 0.85], [w, 0.78, 0.05], kind % 2 ? 'bluewood' : 'planks', { chamfer: 0, solid: false });
  b.collider({ t: 'box', h: [w / 2, 0.43, 0.55] }, [0, 0.43, 0.35], 0, 'wood');
  b.at([0, 2.62, -1.0], 0, () => awning(b, w + 0.4, 2.3, 0.55, stripes[kind % 4]!, { solid: true }));
  const goods = [[0xe8862a, 0.075], [0x7f9b3c, 0.1], [0xd9b83c, 0.07], [0xb9683a, 0.08], [0x8a5a8c, 0.06]] as const;
  for (let i = 0; i < Math.round(w / 0.93); i++) {
    const x = -w / 2 + 0.48 + i * 0.92;
    b.at([x, 0.86, 0.4], [14, 0, 0], () => {
      b.box([0, 0.09, 0], [0.8, 0.18, 0.8], 'plywood', trim);
      const [tint, r] = goods[(i + kind) % goods.length]!;
      for (let gx = 0; gx < 3; gx++) for (let gz = 0; gz < 2; gz++) b.ball([-0.25 + gx * 0.25 + (gz % 2) * 0.04, 0.2 + ((gx + gz) % 2) * 0.02, -0.18 + gz * 0.33], r * 1.95, 'plastic', { tint, detail: true, segs: 5 });
    });
  }
  b.box([0, 2.0, -0.95], [w, 1.1, 0.04], 'plywood', thin);
  b.rod([0.3, 2.35, 0.2], [0.3, 1.9, 0.2], 0.012, 'steel', { tint: C.dark, detail: true });
  b.box([0.3, 1.78, 0.2], [0.34, 0.03, 0.34], 'steel', { ...trim, tint: C.steel });
  sign(b, [0, 1.72, 1.1], 0, [['ONIONS', 'SOUP', 'KEYS CUT', 'NICE HATS'][kind % 4]!], { size: 0.24, board: C.cream });
});

// ---- shacks ----

export interface ShackOpts { w: number; d: number; h: number; /** Roof slope in degrees, falling toward the front. */ slope?: number; over?: number; roof?: Skin; wall?: Skin; wall2?: Skin; awn?: number; plain?: boolean; chimney?: boolean; roofSolid?: boolean; /** Wider ridges, fewer triangles. */ cheap?: boolean }
/** Height of a shack roof above its floor at local `z`. */
export const shackRoof = (o: ShackOpts, z: number): number => o.h + (o.d / 2 - z) * Math.tan((o.slope ?? 8) * D2R) + 0.09;

/** Leaning shack of odd sheets. Floor centre at the origin, front along +Z. */
export function shack(b: Builder, o: ShackOpts): void {
  const { w, d, h } = o, slope = o.slope ?? 8, over = o.over ?? 0.32, tan = Math.tan(slope * D2R);
  const wall = o.wall ?? b.pick(WALLS), wall2 = o.wall2 ?? b.pick(WALLS), roof = o.roof ?? b.pick(ROOFS);
  const top = (z: number) => h + (d / 2 - z) * tan;
  const side = (len: number, hAt: (x: number) => number) => {
    const n = Math.max(2, Math.round(len / (o.cheap ? 1.45 : 1.05))), sw = len / n;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * sw, hh = hAt(x);
      const [m, t] = b.chance(0.72) ? wall : b.chance(0.6) ? wall2 : b.pick(WALLS);
      b.box([x, hh / 2 - 0.03, b.range(0, 0.02)], [sw + 0.03, hh + 0.06, 0.05], m, { tint: t, chamfer: 0, solid: false, rot: [0, 0, b.range(-0.4, 0.4)] });
    }
  };
  const doorX = (b.chance(0.5) ? 1 : -1) * w * b.range(0.14, 0.24), winX = -Math.sign(doorX) * w * 0.24;
  b.at([0, 0, d / 2], 0, () => side(w, () => h));
  b.at([w / 2, 0, 0], 90, () => side(d, (x) => top(-x)));
  b.at([0, 0, -d / 2], 180, () => side(w, () => top(-d / 2)));
  b.at([-w / 2, 0, 0], -90, () => side(d, (x) => top(x)));
  b.collider({ t: 'box', h: [w / 2, h / 2, d / 2] }, [0, h / 2, 0], 0, wall[0] === 'planks' || wall[0] === 'plywood' ? 'wood' : 'metal');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box([(x * w) / 2, top((z * d) / 2) / 2, (z * d) / 2], [0.12, top((z * d) / 2), 0.12], 'beam', { ...thin, detail: o.cheap });
  b.box([0, 0.12, 0], [w + 0.14, 0.24, d + 0.14], 'concrete', thin);
  // Front: door, step, window.
  b.at([doorX, 0.06, d / 2 + 0.05], 0, () => {
    door(b, 0.95, 2.05, b.pick([C.teal, C.cream, C.peach, C.sky, C.ochre]), { oneSide: true, cheap: o.cheap });
    for (const s of [-1, 1]) b.box([s * 0.53, 1.05, 0], [0.09, 2.2, 0.12], 'beam', trim);
    b.box([0, 2.14, 0], [1.2, 0.1, 0.14], 'beam', trim);
    b.box([0, -0.02, 0.32], [1.2, 0.16, 0.5], 'concrete', { solid: false });
  });
  if (w > 3) b.at([winX, 1.45, d / 2], 0, () => windowUnit(b, [0, 0, 0], 0.95, 0.8, { lit: b.chance(0.35), bars: b.chance(0.4), shutters: b.chance(0.5) ? b.pick([C.teal, C.ochre, C.cream]) : undefined, cheap: o.cheap }));
  b.at([w / 2, 1.5, b.range(-0.2, 0.2) * d], 90, () => windowUnit(b, [0, 0, 0], 0.8, 0.7, { lit: b.chance(0.25), cheap: o.cheap }));
  if (b.chance(0.5)) b.at([-w / 2, 1.5, b.range(-0.2, 0.2) * d], -90, () => windowUnit(b, [0, 0, 0], 0.8, 0.7, { shutters: C.sea, cheap: o.cheap }));
  // Roof.
  const L = (d + over * 2) / Math.cos(slope * D2R), W = w + over * 2;
  b.at([0, h + (d / 2) * tan + 0.06, 0], [slope, 0, 0], () => {
    if (o.roofSolid !== false) b.collider({ t: 'box', h: [W / 2, 0.05, L / 2] }, [0, -0.02, 0], 0, 'metal');
    const n = Math.max(2, Math.round(W / (o.cheap ? 1.3 : 1.05))), sw = W / n, pitch = o.cheap ? 0.52 : 0.2;
    for (let i = 0; i < n; i++) {
      const [m, t] = b.chance(0.66) ? roof : b.pick(ROOFS);
      const y = 0.03 + (i % 2) * 0.012, x = -W / 2 + (i + 0.5) * sw;
      if (b.chance(o.cheap ? 0.3 : 0.4)) {
        const cut = b.range(0.4, 0.6) * L;
        b.mesh(tinSheet(sw + 0.1, cut + 0.12, pitch, o.cheap), m, new Matrix4().makeTranslation(x, y, L / 2 - cut / 2), { tint: t });
        const [m2, t2] = b.pick(ROOFS);
        b.mesh(tinSheet(sw + 0.1, L - cut + 0.1, pitch, o.cheap), m2, new Matrix4().makeTranslation(x, y + 0.02, -L / 2 + (L - cut) / 2), { tint: t2 });
      } else b.mesh(tinSheet(sw + 0.1, L + b.range(-0.05, 0.1), pitch, o.cheap), m, new Matrix4().makeTranslation(x, y, 0), { tint: t });
    }
    if (o.cheap) b.box([0, -0.04, 0], [W, 0.05, L], roof[0], { ...thin, tint: shade(roof[1], 0.7) }); else for (const z of [-L / 2 + 0.2, 0, L / 2 - 0.25]) b.box([0, -0.05, z], [W - 0.1, 0.07, 0.07], 'beam', thin);
    if (!o.plain && !o.cheap) for (let i = 0; i < 4; i++) b.box([(b.chance(0.5) ? 1 : -1) * W * b.range(0.4, 0.47), 0.08, b.range(-0.45, 0.45) * L], [0.21, 0.1, 0.1], 'brick', { ...trim, rot: b.range(0, 90) });
  });
  if (o.awn !== undefined) b.at([winX, 2.15, d / 2 + 0.04], 0, () => awning(b, 1.6, 0.8, 0.4, [o.awn!, C.cream], { solid: false, sag: 0.03 }));
  if (o.chimney) {
    b.rod([-w * 0.3, h, -d * 0.2], [-w * 0.3, h + 1.7, -d * 0.2], 0.09, 'rust', { solid: false, tint: 0xc9b8a8, segs: 7 });
    b.disc([-w * 0.3, h + 1.88, -d * 0.2], 0.05, 0.12, 'rust', { rBottom: 0.2, segs: 7, solid: false });
  }
  // Meter box and a pipe down the side.
  b.box([w / 2 - 0.35, 1.7, d / 2 + 0.06], [0.24, 0.34, 0.12], 'paint', { ...trim, tint: C.iron });
  b.rod([w / 2 - 0.35, 1.9, d / 2 + 0.06], [w / 2 - 0.35, h, d / 2 + 0.06], 0.016, 'steel', { tint: C.iron, detail: true });
}

export const SHACK_KINDS = 9;
/** A few ready-made shacks for the town. Returns the prefab and its size. */
export function townShack(i: number): { pf: Prefab; o: ShackOpts } {
  const list: ShackOpts[] = [
    { w: 5, d: 4, h: 2.7, awn: C.marigold }, { w: 4.2, d: 3.6, h: 2.5, chimney: true }, { w: 6, d: 4.2, h: 2.8, slope: 6 }, { w: 3.6, d: 3.4, h: 2.4, slope: 11 },
    { w: 4.6, d: 4.4, h: 3.0, awn: C.teal }, { w: 5.4, d: 3.6, h: 2.6, chimney: true, slope: 9 }, { w: 4, d: 4, h: 4.9, slope: 7 }, { w: 5, d: 4.4, h: 5.2, slope: 6, awn: C.peach }, { w: 6.4, d: 4.6, h: 3.1, slope: 7 },
  ];
  const o = list[i % SHACK_KINDS]!;
  return {
    o, pf: shared(`shack${i % SHACK_KINDS}`, (b) => {
      shack(b, { ...o, cheap: true });
      if (o.h > 4) { // upper floor: slab line, window, balcony
        b.box([0, 2.45, 0], [o.w + 0.2, 0.16, o.d + 0.2], 'concrete', thin);
        b.at([0, 3.6, o.d / 2], 0, () => { windowUnit(b, [-o.w * 0.22, 0, 0], 1, 0.9, { shutters: C.ochre, cheap: true }); windowUnit(b, [o.w * 0.22, 0, 0], 1, 0.9, { lit: true, cheap: true }); });
        b.box([0, 2.52, o.d / 2 + 0.45], [o.w * 0.8, 0.1, 0.9], 'planks', { solid: false });
        for (let k = 0; k <= 6; k++) b.box([-o.w * 0.4 + (o.w * 0.8 * k) / 6, 2.95, o.d / 2 + 0.88], [0.03, 0.8, 0.03], 'steel', { ...trim, tint: C.sea });
        b.box([0, 3.36, o.d / 2 + 0.88], [o.w * 0.8 + 0.05, 0.05, 0.05], 'steel', { ...trim, tint: C.sea });
      }
    }),
  };
}

// ---- frames and lattices ----

export type Bar = [V3, V3, number, number?];
/** Square bars between points, merged, with one mesh collider for all of them. */
export function bars(b: Builder, seed: string, list: Bar[], mat: MatName, tint: number, o: { solid?: boolean; detail?: boolean } = {}): void {
  const pos: number[] = [], idx: number[] = [];
  const pf = prefab(seed, (g) => {
    for (const [a, c, w, h] of list) {
      const A = new Vector3(...a), dir = new Vector3(...c).sub(A), len = dir.length();
      const q = basis(dir), mid = A.addScaledVector(dir, 0.5), geo = new BoxGeometry(w, h ?? w, len);
      const m = new Matrix4().compose(mid, q, new Vector3(1, 1, 1));
      g.mesh(geo, mat, m, { tint, detail: o.detail });
      const p = geo.getAttribute('position'), v = new Vector3(), base = pos.length / 3;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
      for (let i = 0; i < geo.index!.count; i++) idx.push(base + geo.index!.getX(i));
    }
  });
  put(b, pf, [0, 0, 0], 0);
  if (o.solid !== false) b.collider({ t: 'mesh', pos: new Float32Array(pos), idx: new Uint32Array(idx) }, [0, 0, 0], 0, 'metal');
}

/** Scaffold deck of loose boards. Top centre at `p`, boards along local X. */
export function deck(b: Builder, p: V3, w: number, d: number, o: { rot?: Rot; mat?: MatName; tint?: number; joists?: boolean } = {}): void {
  b.at(p, o.rot ?? 0, () => {
    const n = Math.max(2, Math.round(d / 0.3)), bw = d / n, k = Math.abs(Math.round(p[0] * 7 + p[1] * 3 + p[2]));
    for (let i = 0; i < n; i++) {
      const off = (((i * 37 + k * 11) % 10) / 10 - 0.45) * 0.24;
      b.box([off, -0.03, -d / 2 + (i + 0.5) * bw], [w, 0.06, bw - 0.02], o.mat ?? 'planks', { chamfer: 0, solid: false, tint: o.tint ?? ((i + k) % 3 ? 0xffffff : 0xe2cfb4) });
    }
    if (o.joists !== false) for (const x of [-w * 0.36, w * 0.36]) b.box([x, -0.11, 0], [0.09, 0.1, d], 'beam', { chamfer: 0, solid: false });
    b.collider({ t: 'box', h: [w / 2, 0.08, d / 2] }, [0, -0.08, 0], 0, 'wood');
  });
}

/** Tube scaffold. Local X is the long way, levels are deck heights; `decks` lists [level, x0, x1] in metres. */
export function scaffold(b: Builder, len: number, depth: number, levels: number[], decks: [number, number, number][], topRail = 1.0): void {
  const n = Math.max(1, Math.round(len / 2.4)), top = levels[levels.length - 1]! + topRail;
  const tube = (a: V3, c: V3, tint: number, detail = false) => b.rod(a, c, 0.032, 'paint', { tint, solid: false, detail, segs: 5 });
  for (let i = 0; i <= n; i++) for (const z of [-1, 1]) tube([-len / 2 + (len * i) / n, 0, (z * depth) / 2], [-len / 2 + (len * i) / n, top - (z > 0 ? 0.9 : 0), (z * depth) / 2], i % 2 ? C.ochre : C.iron);
  for (const y of levels) {
    for (const z of [-1, 1]) tube([-len / 2 - 0.2, y - 0.14, (z * depth) / 2], [len / 2 + 0.2, y - 0.14, (z * depth) / 2], C.iron);
    for (let i = 0; i <= n; i++) tube([-len / 2 + (len * i) / n, y - 0.1, -depth / 2 - 0.15], [-len / 2 + (len * i) / n, y - 0.1, depth / 2 + 0.15], C.iron, true);
  }
  for (let i = 0; i < n; i++) { const x0 = -len / 2 + (len * i) / n, x1 = x0 + len / n; tube([i % 2 ? x1 : x0, 0.1, -depth / 2], [i % 2 ? x0 : x1, levels[0]!, -depth / 2], C.ochre, true); }
  for (const [y, x0, x1] of decks) deck(b, [(x0 + x1) / 2, y, 0], x1 - x0, depth - 0.1, { joists: false });
}

/** Wooden power pole with cross arm, insulators, a transformer and a lamp. Returns the wire points in world space. */
export function pole(b: Builder, p: V3, rot: number, o: { h?: number; lean?: number; lamp?: boolean; box?: boolean } = {}): V3[] {
  const h = o.h ?? 8.5, kind = `${h},${o.lamp ? 1 : 0},${o.box ? 1 : 0}`;
  const pf = shared(`pole${kind}`, (g) => {
    g.rod([0, 0, 0], [0, h, 0], 0.15, 'beam', { r2: 0.1, segs: 9 });
    g.box([0, h - 0.5, 0.1], [2.2, 0.13, 0.12], 'beam', thin);
    g.box([0, h - 1.3, 0.1], [1.5, 0.11, 0.1], 'beam', thin);
    for (const x of [-1, -0.45, 0.45, 1]) { g.rod([x, h - 0.45, 0.1], [x, h - 0.28, 0.1], 0.045, 'porcelain', { tint: 0xe9e4d6, detail: true, segs: 6 }); }
    g.rod([-0.6, h - 1.25, 0.1], [0, h - 0.6, 0.1], 0.025, 'steel', { tint: C.iron, detail: true });
    if (o.box) { g.rod([0.02, h - 2.6, 0.32], [0.02, h - 1.7, 0.32], 0.24, 'paint', { tint: 0x8c9692, segs: 10, solid: false }); for (const x of [-0.1, 0.14]) g.rod([x, h - 1.7, 0.32], [x, h - 1.52, 0.32], 0.035, 'porcelain', { tint: 0xb98a5a, detail: true }); }
    if (o.lamp) {
      g.rod([0, h - 2.6, 0], [0, h - 2.1, 1.3], 0.03, 'steel', { tint: C.iron, solid: false });
      g.box([0, h - 2.12, 1.45], [0.2, 0.1, 0.5], 'paint', { ...thin, tint: C.bone });
      g.box([0, h - 2.19, 1.45], [0.14, 0.05, 0.36], 'glow', { ...thin, tint: 0xffd9a0 });
    }
    for (let i = 0; i < 6; i++) g.box([i % 2 ? 0.16 : -0.16, 1.6 + i * 0.6, 0], [0.16, 0.025, 0.03], 'steel', { ...trim, tint: C.iron });
    g.box([0.12, 1.5, 0.13], [0.3, 0.42, 0.012], 'paper', { ...trim, tint: C.cream, rot: [0, 12, 4] });
  });
  const out: V3[] = [];
  b.at(p, [0, rot, o.lean ?? 0], () => {
    put(b, pf, [0, 0, 0], 0);
    if (o.lamp) b.light([0, h - 2.25, 1.45], 0xffc27a, 0.7, 0.4);
    for (const x of [-1, -0.45, 0.45, 1]) out.push(b.point([x, h - 0.28, 0.1]));
  });
  return out;
}

/** Picket fence between two ground points, with one thin collider. */
export function fence(b: Builder, a: V3, c: V3, tint: number, h = 0.9): void {
  const len = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.round(len / 0.2);
  put(b, prefab(`fence${a.join()}${c.join()}${tint}`, (g) => {
    for (let i = 0; i <= n; i++) { const x = -len / 2 + (len * i) / n, k = Math.sin(i * 9.7) * 0.5; if (i % 11 === 7) continue; g.box([x, h / 2 + k * 0.03, 0], [0.1, h + k * 0.06, 0.025], 'planks', { ...thin, tint, rot: [0, 0, k * 4] }); }
    for (const y of [0.28, 0.68]) g.box([0, y * h, -0.03], [len, 0.07, 0.03], 'planks', { ...thin, tint });
  }), [(a[0] + c[0]) / 2, a[1], (a[2] + c[2]) / 2], facing(a, c) - 90);
  b.collider({ t: 'box', h: [len / 2, h / 2, 0.05] }, [(a[0] + c[0]) / 2, a[1] + h / 2, (a[2] + c[2]) / 2], facing(a, c) - 90, 'wood');
}

/** Stairs with one sloped collider, so that they cost little and walk smoothly. From foot `a` to top `c`. */
export function flight(b: Builder, a: V3, c: V3, width: number, mat: MatName, o: { tint?: number; open?: boolean } = {}): void {
  const rise = c[1] - a[1], run = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.ceil(rise / 0.22), yaw = facing(a, c);
  put(b, prefab(`flight${a.join()}${c.join()}`, (g) => {
    for (let i = 0; i < n; i++) g.box([0, (rise * (i + 1)) / n - (o.open ? 0.03 : 0.12), (run * (i + 0.5)) / n], [width, o.open ? 0.06 : 0.26, run / n + 0.03], mat, { tint: o.tint, solid: false, chamfer: 0.01 });
    const L = Math.hypot(rise, run), ang = -Math.atan2(rise, run) / D2R;
    if (o.open) for (const s of [-1, 1]) g.box([(s * width) / 2, rise / 2 - 0.08, run / 2], [0.07, 0.26, L], mat, { ...thin, tint: o.tint, rot: [ang, 0, 0] });
    else g.box([0, rise / 2 - 0.3, run / 2], [width * 0.92, 0.3, L], mat, { ...thin, tint: o.tint, rot: [ang, 0, 0] });
  }), a, yaw);
  const A = new Vector3(...a), dir = new Vector3(...c).sub(A), q = basis(dir), mid = A.addScaledVector(dir, 0.5).add(new Vector3(0, -0.09, 0).applyQuaternion(q));
  b.collider({ t: 'box', h: [width / 2, 0.12, dir.length() / 2 + 0.04] }, [mid.x, mid.y, mid.z], q, mat === 'planks' ? 'wood' : mat === 'concrete' ? 'stone' : 'metal');
}

/** Unfinished brick block: concrete frame, brick infill, bare steel sprouting from the roof. Origin at the floor centre, roof top at floors * fh. */
export function brickBlock(b: Builder, w: number, d: number, floors: number, fh: number, o: { open?: number; plaster?: number } = {}): void {
  const H = floors * fh, bx = Math.round(w / 3.3), bz = Math.round(d / 3.3);
  for (let f = 0; f < floors; f++) b.box([0, (f + 1) * fh - 0.14, 0], [w + 0.3, 0.28, d + 0.3], 'concrete', { solid: false, chamfer: 0.02 });
  for (let i = 0; i <= bx; i++) for (const s of [-1, 1]) b.box([-w / 2 + (w * i) / bx, H / 2, (s * d) / 2], [0.36, H, 0.36], 'concrete', thin);
  for (let i = 1; i < bz; i++) for (const s of [-1, 1]) b.box([(s * w) / 2, H / 2, -d / 2 + (d * i) / bz], [0.36, H, 0.36], 'concrete', thin);
  const face = (len: number, n: number, seedK: number) => {
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const x = -len / 2 + (len * (i + 0.5)) / n, y = f * fh + (fh - 0.28) / 2, k = (i * 5 + f * 3 + seedK) % 7;
      const mat: MatName = o.plaster !== undefined && k < 3 ? 'concrete' : 'brick';
      bricks(b, [x, y, -0.1], [len / n - 0.3, fh - 0.28, 0.1], mat !== 'brick' ? o.plaster : k === 4 ? 0xffe0d0 : 0xffffff, { mat });
      if (f === 0 && k === 1) b.at([x, 0, 0], 0, () => door(b, 1.1, 2.2, C.sea, { cheap: true }));
      else if (k !== 5) windowUnit(b, [x, y + 0.1, -0.05], 1.25, 1.15, { lit: k === 2, cheap: true, frame: k % 2 ? C.sky : C.bone, shutters: k === 3 ? C.teal : undefined });
    }
  };
  b.at([0, 0, d / 2 + 0.05], 0, () => face(w, bx, 1));
  b.at([w / 2 + 0.05, 0, 0], 90, () => face(d, bz, 3));
  b.at([0, 0, -d / 2 - 0.05], 180, () => face(w, bx, 5));
  b.at([-w / 2 - 0.05, 0, 0], -90, () => face(d, bz, 0));
  b.collider({ t: 'box', h: [w / 2 + 0.15, H / 2, d / 2 + 0.15] }, [0, H / 2, 0], 0, 'stone');
  for (let i = 0; i <= bx; i++) for (const s of [-1, 1]) {
    const x = -w / 2 + (w * i) / bx;
    b.box([x, H + 0.2, (s * d) / 2], [0.34, 0.4, 0.34], 'concrete', { solid: false, chamfer: 0.02 });
    for (const [rx, rz] of [[-0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]] as const) b.rod([x + rx, H + 0.4, (s * d) / 2 + rz], [x + rx * 1.8 + 0.06, H + 1.1 + ((i * 3 + s) % 3) * 0.15, (s * d) / 2 + rz * 1.5], 0.014, 'rust', { detail: true, segs: 4 });
  }
}

/** The front half of a town bus. Origin under the middle of the roof line at road level, nose along +Z, torn open at the back. */
export const halfBus = (L: number): Prefab => shared(`bus${L}`, (b) => {
  const body = C.marigold, low = C.cream, W = 2.5;
  b.box([0, 0.62, 0], [W - 0.1, 0.18, L], 'plate', { solid: false });
  for (const s of [-1, 1]) {
    b.box([(s * W) / 2, 1.0, 0], [0.08, 0.86, L], 'container', { tint: low, solid: false });
    b.box([(s * W) / 2 + s * 0.012, 1.42, 0], [0.08, 0.14, L], 'paint', { tint: body, solid: false });
    b.box([(s * W) / 2, 2.52, 0], [0.08, 0.34, L], 'paint', { tint: body, solid: false });
    const n = Math.round(L / 1.35);
    for (let i = 0; i <= n; i++) {
      const z = -L / 2 + (L * i) / n;
      b.box([(s * W) / 2, 1.92, z], [0.09, 0.95, 0.12], 'paint', { tint: body, ...thin });
      if (i < n && i !== 1) b.box([(s * W) / 2, 1.92, z + L / n / 2], [0.02, 0.86, L / n - 0.1], 'glass', { ...thin, tint: 0xa9c4c4 });
    }
    for (const z of [L * 0.28]) {
      b.rod([s * (W / 2 - 0.3), 0.5, z], [s * (W / 2 + 0.06), 0.5, z], 0.5, 'plastic', { tint: 0x26272a, solid: false, segs: 18 });
      b.rod([s * (W / 2 + 0.06), 0.5, z], [s * (W / 2 + 0.1), 0.5, z], 0.26, 'steel', { tint: 0xb8b8b0, detail: true, segs: 12 });
      b.box([(s * W) / 2 + s * 0.03, 1.02, z], [0.06, 0.1, 1.35], 'paint', { ...trim, tint: C.soot });
    }
    b.box([s * (W / 2 - 0.02), 0.62, -0.2], [0.05, 0.12, L * 0.7], 'paint', { ...trim, tint: C.soot });
    b.collider({ t: 'box', h: [0.06, 1.05, L / 2] }, [(s * W) / 2, 1.62, 0], 0, 'metal');
    b.rod([s * (W / 2 - 0.16), 2.72, -L / 2], [s * (W / 2 - 0.16), 2.72, L / 2], 0.17, 'paint', { tint: body, solid: false, segs: 12 });
  }
  b.slab([0, 2.9, 0], [W - 0.28, 0.12, L], 'container', { tint: low, surface: 'metal' });
  for (let i = 0; i < 6; i++) b.box([0, 2.905, -L / 2 + 0.8 + i * ((L - 1.6) / 5)], [W - 0.34, 0.02, 0.06], 'paint', { ...trim, tint: C.dust });
  b.box([0, 2.95, L * 0.12], [0.8, 0.12, 0.8], 'paint', { tint: C.bone, solid: false });
  b.collider({ t: 'box', h: [W / 2 - 0.05, 0.12, L / 2] }, [0, 0.6, 0], 0, 'metal');
  // Nose.
  b.box([0, 1.05, L / 2 + 0.02], [W, 1.0, 0.1], 'container', { tint: low, solid: false });
  b.box([0, 1.98, L / 2 + 0.01], [W - 0.2, 0.9, 0.04], 'glass', { ...thin, tint: 0x8fb0b2 });
  b.box([0, 1.98, L / 2 + 0.02], [0.08, 0.92, 0.08], 'paint', { ...thin, tint: body });
  b.box([0, 2.6, L / 2 + 0.03], [W, 0.4, 0.12], 'paint', { tint: C.dark, solid: false });
  text(b, 'NOT TODAY', [0, 2.6, L / 2 + 0.1], 0.24, 0xffc24a, { mat: 'glow' });
  b.box([0, 0.62, L / 2 + 0.12], [W + 0.06, 0.24, 0.22], 'steel', { tint: 0x9a9a92, solid: false });
  for (const s of [-1, 1]) {
    b.rod([s * 0.9, 1.0, L / 2 + 0.05], [s * 0.9, 1.0, L / 2 + 0.12], 0.17, 'steel', { tint: 0xc8c8c0, solid: false });
    b.rod([s * 0.9, 1.0, L / 2 + 0.1], [s * 0.9, 1.0, L / 2 + 0.14], 0.13, 'glow', { tint: 0xffe2ad, solid: false });
    b.box([s * 1.45, 2.0, L / 2 + 0.2], [0.24, 0.42, 0.06], 'paint', { ...trim, tint: C.dark });
  }
  for (let i = 0; i < 5; i++) b.box([0, 0.86 + i * 0.09, L / 2 + 0.08], [1.1, 0.035, 0.04], 'paint', { ...trim, tint: C.soot });
  b.collider({ t: 'box', h: [W / 2, 1.05, 0.08] }, [0, 1.62, L / 2], 0, 'metal');
  // Seats.
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = -L / 2 + 1.1 + i * 1.5;
    b.box([s * 0.72, 1.08, z], [0.85, 0.14, 0.46], 'velvet', { tint: C.sea, solid: false });
    b.box([s * 0.72, 1.45, z - 0.24], [0.85, 0.72, 0.1], 'velvet', { tint: C.sea, solid: false, rot: [-8, 0, 0] });
    b.rod([s * 0.4, 0.7, z], [s * 0.4, 2.8, z - 0.24], 0.02, 'brass', { tint: 0xd9a940, detail: true });
  }
  // Torn edge.
  for (let i = 0; i < 9; i++) {
    const x = -W / 2 + 0.15 + i * 0.275, l = 0.25 + ((i * 7) % 5) * 0.14;
    b.box([x, 0.62, -L / 2 - l / 2], [0.22, 0.05, l], 'plate', { ...thin, rot: [((i * 5) % 7) * 3, 0, 0] });
    if (i % 2) b.box([x, 2.84, -L / 2 - l * 0.35], [0.24, 0.03, l * 0.8], 'paint', { ...thin, tint: low, rot: [-((i * 3) % 5) * 7, 0, 0] });
  }
  for (const [x, y] of [[-0.8, 2.75], [0.5, 2.7], [1.0, 1.5], [-1.1, 1.3]] as const) b.tube([[x, y, -L / 2], [x + 0.1, y - 0.2, -L / 2 - 0.4], [x, y - 0.8, -L / 2 - 0.5], [x + 0.15, y - 1.1, -L / 2 - 0.3]], 0.016, 'plastic', { tint: C.dark, detail: true });
});

/** A lump of ground torn out of the town. Top at the origin, `w` by `d`, grass above and soil below. */
export function island(b: Builder, seed: string, w: number, d: number, deep: number, o: { top?: MatName; under?: MatName; tint?: number } = {}): void {
  const k = seed.length + w;
  const shape = (u: number, v: number): V3 => {
    const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)) * 0.72 + 0.28;
    const taper = Math.pow(1 - v, 0.62), rough = 1 + 0.09 * Math.sin(a * 5 + k) * v + 0.07 * Math.sin(a * 9 + v * 9);
    return [c * (w / 2) * Math.min(sq, 1.32) * taper * rough, -0.12 - v * deep * (0.88 + 0.12 * Math.sin(a * 3 + k)), s * (d / 2) * Math.min(sq, 1.32) * taper * rough];
  };
  const under = surf(`isle${seed}`, 26, 7, (u, v) => shape(1 - u, v), 0.02);
  b.mesh(under, o.under ?? 'dirt', new Matrix4(), { tint: 0xb89a7e });
  const pts: number[] = [];
  for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) pts.push(...shape(i / 12, j / 6.4));
  b.collider({ t: 'hull', pts: new Float32Array(pts) }, [0, -0.2, 0], 0, 'dirt', { noGrab: true });
  b.slab([0, 0, 0], [w, 0.34, d], o.top ?? 'grass', { chamfer: 0.12, tint: o.tint });
  // Roots and a bit of broken pipe.
  for (let i = 0; i < 9; i++) { const a = i * 2.39, r = 0.3 + (i % 3) * 0.1, x = Math.cos(a) * w * r, z = Math.sin(a) * d * r, y = -deep * (1 - r * 1.5) * 0.8; b.tube([[x, y + 0.3, z], [x * 1.05, y - 0.4, z * 1.05], [x * 1.02 + 0.2, y - 1.0, z]], 0.03, 'beam', { detail: true }); }
}

// ---- far town ----

/** Low-cost house for the hillside. */
export const hut = (i: number): Prefab => shared(`hut${i}`, (b) => {
  const w = [5, 4.2, 6, 5, 7, 4.4, 5.5, 6.4][i % 8]!, d = [4, 4, 4.5, 5, 4, 4.4, 4, 5][i % 8]!, h = [3, 5.6, 3.2, 5.4, 3, 2.8, 6, 3.4][i % 8]!;
  const skins: Skin[] = [['concrete', 0xffdca8], ['brick', 0xfff0e8], ['concrete', 0xa8d8d0], ['concrete', 0xffbfa0], ['container', 0xd8c08c], ['concrete', 0xf4ecd8], ['concrete', 0xb4cfe4], ['container', 0x7fb3ab]];
  const [m, t] = skins[i % 8]!, [rm, rt] = ROOFS[[1, 3, 4, 0][i % 4]!]!;
  bricks(b, [0, h / 2 - 1, 0], [w, h + 2, d], t, { mat: m, solid: true });
  b.box([0, h + 0.2, 0], [w + 0.7, 0.07, d + 0.8], rm, { tint: rt, chamfer: 0, rot: [i % 2 ? 6 : -6, 0, 0], solid: false });
  const floors = h > 5 ? 2 : 1;
  for (let f = 0; f < floors; f++) {
    const y = 1.5 + f * 2.7;
    if (f) b.box([0, 2.75, 0], [w + 0.2, 0.18, d + 0.2], 'concrete', { ...thin, tint: 0xf4ecd8 });
    b.at([0, y, d / 2 + 0.02], 0, () => { quad(b, [-w * 0.26, 0, 0], 1, 0.9, 'paint', 0x232b2f); quad(b, [w * 0.26, 0, 0], 1, 0.9, (i + f) % 3 ? 'paint' : 'glow', (i + f) % 3 ? 0x232b2f : 0xa06a34); });
    b.at([w / 2 + 0.02, y, 0], 90, () => quad(b, [0, 0, 0], 0.9, 0.8, 'paint', 0x232b2f));
    b.at([-w / 2 - 0.02, y, 0], -90, () => quad(b, [0, 0, 0], 0.9, 0.8, 'paint', 0x232b2f));
  }
  quad(b, [w * 0.02, 1.0, d / 2 + 0.025], 0.95, 2.0, 'paint', [C.teal, C.ochre][i % 2]!);
  if (i % 3 === 0) { b.disc([-w * 0.25, h + 1.5, -d * 0.2], 0.55, 1.2, 'plastic', { tint: i % 2 ? 0x2d3a4a : C.sky, segs: 7, solid: false }); }
  if (i % 3 === 1) for (const x of [-0.6, 0.1]) b.box([x, h + 0.75, 0], [0.05, 1.3, 0.05], 'steel', { ...trim, tint: C.iron });
});

const TUFT = surf('tuft', 1, 2, (u, v) => [(u - 0.5) * 0.13 * (1 - v * 0.96), v * 0.44 - v * v * 0.08, v * v * 0.24], 0.003, true);
/** Things left lying about in yards and lanes. Small ones are trim; crates, drums and planks are solid. */
export const clutter = (i: number): Prefab => shared(`clutter${i % 10}`, (b) => {
  const box = (p: V3, s: V3, m: MatName, tint: number, rot: Rot = 0, solid = false) => { b.box(p, s, m, { chamfer: 0, tint, rot, detail: true, solid }); };
  switch (i % 10) {
    case 0: box([0, 0.24, 0], [0.7, 0.48, 0.5], 'planks', 0xffffff, 8, true); box([0.62, 0.2, 0.25], [0.55, 0.4, 0.42], 'plywood', 0xffe8c8, -24, true); box([0.1, 0.66, 0.02], [0.52, 0.36, 0.4], 'planks', 0xe8d2b4, 31, true); break;
    case 1: b.mesh(new TorusGeometry(0.25, 0.1, 4, 9).rotateX(Math.PI / 2), 'plastic', new Matrix4().makeTranslation(0, 0.1, 0), { tint: 0x2b2c2e, detail: true }); b.mesh(new TorusGeometry(0.25, 0.1, 4, 9).rotateX(Math.PI / 2 + 0.1), 'plastic', new Matrix4().makeTranslation(0.06, 0.29, 0.03), { tint: 0x2b2c2e, detail: true }); break;
    case 2: for (const [x, z, t] of [[0, 0, C.sea], [0.66, 0.12, C.ochre]] as const) { b.rod([x, 0, z], [x, 0.86, z], 0.29, 'rust', { tint: t === C.sea ? 0x9cc3bd : 0xe6c08f, detail: true, solid: true, segs: 8 }); b.rod([x, 0.42, z], [x, 0.46, z], 0.31, 'rust', { tint: 0xcfc8bc, detail: true, segs: 8 }); } break;
    case 3: for (let k = 0; k < 5; k++) box([0.02 * k, 0.05 + Math.floor(k / 3) * 0.07, -0.3 + (k % 3) * 0.26 + (k > 2 ? 0.12 : 0)], [2.1, 0.06, 0.2], 'planks', k % 2 ? 0xffffff : 0xe2cfb4, (k * 7) % 5 - 2); break;
    case 4: for (let k = 0; k < 7; k++) box([((k * 37) % 9) * 0.09 - 0.36, 0.05 + (k > 4 ? 0.1 : 0), ((k * 53) % 7) * 0.1 - 0.3], [0.21, 0.1, 0.1], 'brick', 0xffe8dc, k * 47); break;
    case 5: for (const [x, z, h] of [[0, 0, 0.3], [0.42, 0.14, 0.22], [-0.3, 0.3, 0.2]] as const) { b.rod([x, 0, z], [x, h, z], h * 0.42, 'rooftile', { tint: 0xffd8c0, detail: true, segs: 7, r2: h * 0.58 }); b.ball([x, h + h * 0.55, z], h * 0.8, 'grass', { tint: 0xb8d080, detail: true, segs: 5 }); } break;
    case 6: for (const [x, z, k] of [[0, 0, 0.32], [0.45, 0.1, 0.26], [0.2, 0.42, 0.28]] as const) b.ball([x, k * 0.72, z], k, 'plastic', { tint: x ? 0x2c3338 : 0x3a5560, detail: true, segs: 5 }); break;
    case 7: for (let k = 0; k < 11; k++) { const q = Math.sqrt(k / 11) * 0.42; b.mesh(TUFT, 'grass', new Matrix4().makeRotationY(k * 2.2).setPosition(Math.cos(k * 2.4) * q, 0, Math.sin(k * 2.4) * q), { tint: 0xe4e8a0, detail: true }); } break;
    case 8: b.rod([0, 0, 0], [0, 0.3, 0], 0.18, 'plastic', { tint: C.sky, detail: true, segs: 8, r2: 0.24 }); b.rod([0.55, 0, 0.1], [0.55, 0.14, 0.1], 0.3, 'plastic', { tint: C.marigold, detail: true, segs: 9, r2: 0.38 }); break;
    default: // a hen
      b.ball([0, 0.24, 0], 0.17, 'cloth', { tint: 0xf4ead8, detail: true, segs: 6 }); box([0, 0.42, 0.14], [0.1, 0.16, 0.1], 'cloth', 0xf4ead8); box([0, 0.52, 0.14], [0.03, 0.07, 0.1], 'cloth', C.ochre); box([0, 0.43, 0.22], [0.04, 0.03, 0.07], 'paint', C.marigold); box([0, 0.33, -0.18], [0.05, 0.18, 0.12], 'cloth', C.dust, [-30, 0, 0]);
      for (const x of [-0.05, 0.05]) box([x, 0.05, 0], [0.02, 0.12, 0.02], 'paint', C.marigold);
  }
});

/** Lean-to, coop, outhouse: tiny fillers for the yards. */
export const shed = (i: number): Prefab => shared(`shed${i}`, (b) => {
  const w = [2.2, 1.6, 3, 2.4][i % 4]!, d = [1.8, 1.6, 1.7, 2.4][i % 4]!, h = [1.9, 2.2, 1.7, 2.3][i % 4]!, [m, t] = ([['planks', 0xffffff], ['container', 0x7fb3ab], ['rust', 0xe6c8a8], ['bluewood', 0xffffff]] as Skin[])[i % 4]!, [rm, rt] = ROOFS[[1, 3, 4, 0][i % 4]!]!;
  b.box([0, h / 2, 0], [w, h, d], m, { tint: t, chamfer: 0 });
  b.box([0, h + 0.12, 0], [w + 0.4, 0.05, d + 0.5], rm, { tint: rt, chamfer: 0, rot: [7, 0, 0], solid: false });
  quad(b, [w * 0.12, 0.85, d / 2 + 0.012], 0.75, 1.65, 'paint', [C.teal, C.ochre][i % 2]!);
});

/** Flats that close the view. About 22 m wide, facing +Z. */
export const flats = (i: number): Prefab => shared(`flats${i}`, (b) => {
  const w = 23, d = 13, floors = [5, 7, 4, 6, 8, 5][i % 6]!, fh = 2.9, H = floors * fh;
  const skins: Skin[] = [['concrete', 0xffdca8], ['brick', 0xfff0e8], ['concrete', 0xa8d8d0], ['concrete', 0xf4ecd8], ['concrete', 0xffbfa0], ['brick', 0xffffff]];
  const [m, t] = skins[i % 6]!;
  bricks(b, [0, H / 2 - 2, 0], [w, H + 4, d], t, { mat: m, solid: true });
  for (let f = 1; f <= floors; f += f === floors - 1 || floors - f < 2 ? 1 : 2) b.box([0, f * fh, 0], [w + 0.4, 0.22, d + 0.4], 'concrete', { ...thin, tint: 0xf4ecd8 });
  b.box([0, H + 0.55, d / 2 - 0.1], [w, 0.9, 0.2], m, { ...thin, tint: t });
  for (let f = 0; f < floors; f++) for (let k = 0; k < 7; k++) {
    const x = -w / 2 + 1.9 + k * 3.2, q = (k * 5 + f * 3 + i) % 8, lit = q === 1;
    quad(b, [x, f * fh + 1.55, d / 2 + 0.03], 1.5, 1.3, lit ? 'glow' : 'paint', lit ? 0xa06a34 : 0x232b2f);
    if (q === 3 && f > 0) { const t2 = k % 2 ? 0x7fb3ab : 0xd8c08c; quad(b, [x, f * fh + 0.55, d / 2 + 1.1], 2.4, 0.95, 'container', t2); b.at([x, f * fh + 1.0, d / 2 + 0.55], [-90, 0, 0], () => quad(b, [0, 0, 0], 2.4, 1.1, 'container', t2)); }
    if (q === 5) b.at([x, f * fh + 2.2, d / 2 + 0.35], [-58, 0, 0], () => quad(b, [0, 0, 0], 1.8, 0.8, 'container', k % 2 ? 0xd8c08c : 0x7fb3ab));
  }
  for (const s of [-1, 1]) b.at([(s * w) / 2, 0, 0], s * 90, () => { for (let f = 0; f < floors; f++) for (const x of [-3, 3]) quad(b, [x, f * fh + 1.55, 0.03], 1.2, 1.2, 'paint', 0x232b2f); });
  b.box([-6 + i * 2, H + 1.5, -2], [4, 3, 3.5], m, { ...thin, tint: t });
  b.disc([5 - i, H + 2.6, 1], 0.9, 1.9, 'plastic', { tint: i % 2 ? 0x2d3a4a : C.sky, segs: 7, solid: false });
});

/** The row behind the flats: just enough shape to stand on the skyline. */
export const skyline = (i: number): Prefab => shared(`sky${i}`, (b) => {
  const w = 21, floors = [6, 8, 5, 7][i % 4]!, H = floors * 2.9, [m, t] = ([['concrete', 0xffdca8], ['brick', 0xfff0e8], ['concrete', 0xffbfa0], ['concrete', 0xb4cfe4]] as Skin[])[i % 4]!;
  bricks(b, [0, H / 2 - 5, 0], [w, H + 10, 10], t, { mat: m });
  for (let f = 2; f < floors; f++) for (let k = 0; k < 6; k++) quad(b, [-w / 2 + 2 + k * 3.4, f * 2.9 + 1.5, 5.03], 1.5, 1.3, (k * 3 + f + i) % 7 ? 'paint' : 'glow', (k * 3 + f + i) % 7 ? 0x232b2f : 0xa06a34);
  b.box([-4 + i * 3, H + 1.2, 0], [4, 2.6, 4], m, { ...thin, tint: t });
});

/** Small round tree. */
export const tree = (i: number): Prefab => shared(`tree${i}`, (b) => {
  const h = 2.2 + (i % 3) * 0.7;
  b.rod([0, 0, 0], [0.15, h, 0.05], 0.16, 'beam', { r2: 0.09, segs: 6 });
  for (const [x, y, z, r] of [[0, 0.7, 0, 1.3], [0.85, 0.4, 0.3, 0.9], [-0.6, 0.9, -0.4, 0.95]] as const) b.ball([x, h + y, z], r, 'grass', { tint: i % 2 ? 0xc6d08c : 0x9fb56c, segs: 5, solid: false });
});
