// The town itself: blocks and lanes, terraces climbing the hillside, and the ring of flats that closes the view.
import { BufferAttribute, BufferGeometry, Matrix4, Path, Shape, ShapeGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import { type Builder, rng } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { C, clutter, fence, flats, hut, laundry, pole, quad, roofTank, satDish, shed, skyline, stall, townShack, tree, wire } from './parts.ts';
import { D2R, facing, flatPoly, fused, group, polar, put } from './prefab.ts';

type P2 = [number, number];
/** Inner town radius. Outside it the terraces begin. */
const R0 = 74;
const SECTORS = 18;
/** Kerb height of the blocks above the lanes. */
const KERB = 0.14;

/** Centres of the blocks. The lanes run halfway between neighbours, so the plan looks grown, not ruled. */
const SITES: { p: P2; kind: 'yard' | 'paved' | 'green' | 'plaza' | 'dirt'; tint?: number }[] = [
  { p: [-13, 61], kind: 'yard' }, { p: [13, 61], kind: 'paved' }, { p: [-13, 43], kind: 'dirt' }, { p: [13, 43], kind: 'yard' }, { p: [-13, 25], kind: 'dirt' }, { p: [13, 25], kind: 'paved' },
  { p: [1, 2], kind: 'plaza' }, { p: [-22, 6], kind: 'yard' }, { p: [22, 6], kind: 'dirt' },
  { p: [-20, -23], kind: 'green' }, { p: [4, -22], kind: 'dirt' }, { p: [-4, -42], kind: 'yard' }, { p: [-34, -4], kind: 'paved' }, { p: [27, -14], kind: 'yard' },
  { p: [-38, -26], kind: 'dirt' }, { p: [20, -36], kind: 'green' }, { p: [-22, -46], kind: 'paved' }, { p: [8, -61], kind: 'dirt' }, { p: [-13, -64], kind: 'yard' },
  { p: [-54, 8], kind: 'dirt' }, { p: [-57, -14], kind: 'yard' }, { p: [-38, 20], kind: 'green' }, { p: [44, 6], kind: 'paved' }, { p: [47, -16], kind: 'dirt' }, { p: [40, 28], kind: 'yard' },
  { p: [-34, 42], kind: 'yard' }, { p: [33, 47], kind: 'dirt' }, { p: [30, 26], kind: 'green' }, { p: [-52, -38], kind: 'yard' }, { p: [42, -42], kind: 'yard' }, { p: [30, -60], kind: 'paved' },
  { p: [-37, -60], kind: 'dirt' }, { p: [-55, 32], kind: 'dirt' }, { p: [57, 24], kind: 'green' }, { p: [64, -4], kind: 'yard' }, { p: [61, -32], kind: 'dirt' }, { p: [-36, 62], kind: 'paved' }, { p: [36, 63], kind: 'yard' }, { p: [-68, -2], kind: 'yard' },
];

/** Keeps the part of a convex polygon where `nx * x + nz * z <= d`. */
function clip(poly: P2[], nx: number, nz: number, d: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, c = poly[(i + 1) % poly.length]!, da = nx * a[0] + nz * a[1] - d, dc = nx * c[0] + nz * c[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0) !== (dc < 0) && da !== dc) { const f = da / (da - dc); out.push([a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]); }
  }
  return out;
}
const rim = (r: number, off = 0): P2[] => Array.from({ length: SECTORS }, (_, i) => { const a = ((i + off) / SECTORS) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });

function blockCell(i: number): P2[] {
  const { p } = SITES[i]!;
  let poly = rim(R0 - 2.2);
  SITES.forEach(({ p: q }, j) => {
    if (j === i) return;
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = dx / l, nz = dz / l;
    const main = Math.abs(p[0] + q[0]) < 0.1 && p[1] === q[1];
    const inset = main ? 3.9 : l < 16 ? 1.3 : 1.65;
    poly = clip(poly, nx, nz, (nx * (p[0] + q[0]) + nz * (p[1] + q[1])) / 2 - inset);
  });
  return poly;
}

const shapeOf = (poly: P2[], holes: P2[][] = []): Shape => {
  const s = new Shape(); poly.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  for (const h of holes) { const q = new Path(); h.forEach(([x, z], i) => (i ? q.lineTo(x, -z) : q.moveTo(x, -z))); s.holes.push(q); }
  return s;
};
const middle = (poly: P2[]): P2 => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
/** Flat face looking up, in place. */
function face(b: Builder, key: string, poly: P2[], y: number, mat: MatName, tint: number, o: { holes?: P2[][]; detail?: boolean } = {}): void {
  const [cx, cz] = middle(poly);
  b.mesh(flatPoly(key, () => new ShapeGeometry(shapeOf(poly, o.holes)).rotateX(-Math.PI / 2).translate(-cx, 0, -cz)), mat, new Matrix4().makeTranslation(cx, y, cz), { tint, detail: o.detail });
}
/** Vertical band round a polygon, from `y0` to `y1`. */
function skirt(b: Builder, key: string, poly: P2[], y0: number, y1: number, mat: MatName, tint: number): void {
  const [cx, cz] = middle(poly);
  b.mesh(flatPoly(key, () => {
    const pos: number[] = []; let area = 0;
    poly.forEach((a, i) => { const c = poly[(i + 1) % poly.length]!; area += a[0] * c[1] - c[0] * a[1]; });
    const list = area > 0 ? [...poly].reverse() : poly;
    list.forEach((a, i) => { const c = list[(i + 1) % list.length]!; pos.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y0, a[1], c[0], y1, c[1], a[0], y1, a[1]); });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); return g.translate(-cx, 0, -cz);
  }), mat, new Matrix4().makeTranslation(cx, 0, cz), { tint });
}
function prism(b: Builder, poly: P2[], y0: number, y1: number, surface: 'dirt' | 'stone' | 'grass'): void {
  const pts = new Float32Array(poly.length * 6);
  poly.forEach(([x, z], i) => { pts.set([x, y0, z, x, y1, z], i * 6); });
  b.collider({ t: 'hull', pts }, [0, 0, 0], 0, surface);
}
const inside = (poly: P2[], x: number, z: number, margin: number): boolean => {
  const area = poly.reduce((s, a, i) => { const c = poly[(i + 1) % poly.length]!; return s + a[0] * c[1] - c[0] * a[1]; }, 0), k = area > 0 ? 1 : -1;
  return poly.every((a, i) => { const c = poly[(i + 1) % poly.length]!, dx = c[0] - a[0], dz = c[1] - a[1]; return (k * (dx * (z - a[1]) - dz * (x - a[0]))) / Math.hypot(dx, dz) > margin; });
};

/** Terrace heights grow toward the north, so the town looks up at its own hillside. */
const terrace = (sector: number, tier: number): number => {
  const a = ((sector + 0.5) / SECTORS) * 360, north = (1 - Math.sin(a * D2R)) / 2, k = 0.5 + north * 0.85;
  return [2.1, 4.4, 7.2][tier]! * k + ((sector * 7 + tier * 3) % 5) * 0.12;
};
const TIER_R = [R0, 87, 101, 152];

/** Places kept clear for the route: x, z, radius. */
export const KEEP: [number, number, number][] = [
  [0, 46, 7], [-3, 27, 5], [-8.5, 22.5, 6], [-9, 14, 6.5], [-22, 7.5, 5.5], [-31, -1, 9.5], [-19, -22, 7.5], [6, 32.6, 2.3], [6, 28.6, 2.3], [6, 24.6, 2.3], [0, 2, 9], [-3, 36, 3.5], [-6, 38.4, 2.3],
];

export function ground(b: Builder): void {
  const cells = SITES.map((_, i) => blockCell(i));
  const street: P2[] = [[-3.45, 71], [3.45, 71], [3.45, 17], [-3.45, 17]];
  // Lanes: everything between the blocks. The main street is a hole in it, filled with asphalt.
  face(b, 'lanes', rim(R0), 0.012, 'dirt', 0xb6ac94, { holes: [...cells, street] });
  face(b, 'street', street, 0.014, 'asphalt', 0xf2f0ec);
  cells.forEach((poly, i) => {
    const k = SITES[i]!.kind;
    const [mat, tint]: [MatName, number] = k === 'plaza' ? ['cobble', 0xf0ece4] : k === 'paved' ? ['concrete', 0xd6d2ca] : k === 'green' ? ['grass', 0xe8e4b8] : k === 'dirt' ? ['dirt', 0x9d9686] : ['dirt', [0xc6cac8, 0xa9adab, 0xb8b6ae][i % 3]!];
    face(b, `block${i}`, poly, KERB, mat, tint);
    skirt(b, `kerb${i}`, poly, 0, KERB, 'concrete', 0xf4ecd8);
    prism(b, poly, -0.5, KERB, k === 'paved' || k === 'plaza' ? 'stone' : k === 'green' ? 'grass' : 'dirt');
  });
  streetPaint(b);
  hillside(b);
  town(b, cells);
}

/** Worn paint, patches, puddles of oil, drains: things you only see when you stand there. */
function streetPaint(b: Builder): void {
  const r = rng('street');
  group(b, 'paint', [0, 0, 44], 0, (g) => {
    for (let z = -26; z < 26; z += 3.2) if (r() > 0.18) g.box([(r() - 0.5) * 0.1, 0.021, z], [0.14, 0.006, 1.5 + r() * 0.3], 'paint', { tint: 0xcfc4a4, chamfer: 0, detail: true });
    for (let i = 0; i < 6; i++) g.box([-2.6 + i * 1.04, 0.021, -9.5], [0.56, 0.006, 2.6], 'paint', { tint: 0xc9bfa6, chamfer: 0, detail: true });
    for (let i = 0; i < 12; i++) g.disc([(r() - 0.5) * 6, 0.026, (r() - 0.5) * 50], 0.4 + r() * 0.9, 0.01, i % 3 ? 'asphalt' : 'concretefloor', { tint: i % 3 ? 0xc2bab0 : 0xa8a49c, segs: 11, detail: true });
    for (const z of [-14, 2, 15]) { g.disc([1.6, 0.03, z], 0.42, 0.02, 'plate', { tint: 0xb0a898, detail: true, segs: 20 }); for (const s of [-1, 1]) g.box([s * 3.2, 0.026, z + 5], [0.4, 0.02, 0.9], 'plate', { tint: 0x8a857a, detail: true, chamfer: 0 }); }
  });
}

function hillside(b: Builder): void {
  const mats: [MatName, number][] = [['dirt', 0xcfd2cc], ['grass', 0xe0dcb0], ['dirt', 0xb4b6b2], ['gravel', 0xeaf0ee], ['grass', 0xcfd0a8]];
  const walls: [MatName, number][] = [['sandstone', 0xf2e8d8], ['brick', 0xfff0e8], ['concrete', 0xf4ecd8], ['sandstone', 0xf2e8d8], ['concrete', 0xf4ecd8]];
  const r = rng('hill');
  const pos: number[] = [], idx: number[] = [];
  const tier = (s: number, t: number) => {
    const a0 = (s / SECTORS) * 360, a1 = ((s + 1) / SECTORS) * 360, y = terrace(s, t);
    const poly = [polar(a0, TIER_R[t]!, 0), polar(a1, TIER_R[t]!, 0), polar(a1, TIER_R[t + 1]!, 0), polar(a0, TIER_R[t + 1]!, 0)].map((p): P2 => [p[0], p[2]]);
    const k = (s * 3 + t * 2) % 5, at = pos.length / 3;
    face(b, `ter${s},${t}`, poly, y, mats[k]![0], mats[k]![1]);
    skirt(b, `terw${s},${t}`, poly, -0.2, y, walls[(s + t * 2) % 5]![0], walls[(s + t * 2) % 5]![1]);
    for (const [x, z] of poly) pos.push(x, y, z, x, -1, z);
    idx.push(at, at + 4, at + 2, at, at + 6, at + 4);
    for (let i = 0; i < 4; i++) { const p = at + i * 2, q = at + ((i + 1) % 4) * 2; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  };
  for (let s = 0; s < SECTORS; s++) for (let t = 0; t < 3; t++) tier(s, t);
  b.collider({ t: 'mesh', pos: new Float32Array(pos), idx: new Uint32Array(idx) }, [0, 0, 0], 0, 'dirt');
  fused(b, 'huts', 'stone', false, (g) => {
    for (let s = 0; s < SECTORS; s++) for (let t = 0; t < 2; t++) {
      const a0 = (s / SECTORS) * 360, a1 = ((s + 1) / SECTORS) * 360, y = terrace(s, t);
      const mid = (TIER_R[t]! + TIER_R[t + 1]!) / 2 + 0.6;
      for (const f of t === 0 ? [0.14, 0.36, 0.64, 0.86] : [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const a = a0 + (a1 - a0) * (f + (r() - 0.5) * 0.05), pos = polar(a, mid + (r() - 0.5) * 4.4, y);
        const turn = facing(pos, [0, 0, 0]) + (r() - 0.5) * 22;
        if (r() < 0.16) put(g, tree(Math.floor(r() * 4)), pos, r() * 360, { solid: false });
        else put(g, hut(Math.floor(r() * 8)), pos, turn);
      }
      if (s % 2 !== t) continue;
      // A stair up the retaining wall.
      const base = t ? terrace(s, 0) : 0, a = (a0 + a1) / 2, chord = TIER_R[t]! * Math.cos((180 / SECTORS) * D2R), rise = y - base, n = Math.ceil(rise / 0.3), run = n * 0.34;
      g.at(polar(a, chord, base), facing(polar(a, chord, 0), [0, 0, 0]), () => {
        for (let i = 0; i < n; i++) { const h = (rise * (n - i)) / n; quad(g, [0, h - rise / n / 2, (i + 1) * 0.34], 1.8, rise / n + 0.01, 'concrete', 0xf4ecd8); g.at([0, h, 0.17 + i * 0.34], [-90, 0, 0], () => quad(g, [0, 0, 0], 1.8, 0.35, 'concrete', 0xf4ecd8)); }
        for (const q of [-1, 1]) g.box([q * 0.95, rise / 2 - 0.2, run / 2], [0.16, 0.5, Math.hypot(rise, run) + 0.2], 'concrete', { chamfer: 0, tint: 0xf4ecd8, solid: false, rot: [Math.atan2(rise, run) / D2R, 0, 0] });
        g.collider({ t: 'box', h: [0.9, 0.1, Math.hypot(rise, run) / 2] }, [0, rise / 2 - 0.02, run / 2], [Math.atan2(rise, run) / D2R, 0, 0], 'stone');
      });
    }
  });
  // Flats shoulder to shoulder, and a second row behind so that the skyline has depth.
  fused(b, 'flats', 'stone', true, (g) => {
    for (let i = 0; i < 36; i++) { const a = (i / 36) * 360 + 3, p = polar(a, 124 + (i % 3) * 1.6, terrace(Math.floor((a % 360) / (360 / SECTORS)), 2)); put(g, flats((i * 5 + (i >> 2)) % 6), p, facing(p, [0, 0, 0])); }
  });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 360 + 9, p = polar(a, 141, terrace(Math.floor(((a % 360) / 360) * SECTORS), 2) + 5 + ((i * 5) % 4) * 1.6); put(b, skyline((i * 7 + 2) % 4), p, facing(p, [0, 0, 0]), { solid: false }); }
}

function town(b: Builder, cells: P2[][]): void {
  fused(b, 'fillers', 'wood', false, (sheds) => fused(b, 'fillhouses', 'stone', false, (houses) => townIn(b, cells, sheds, houses)));
}
function townIn(b: Builder, cells: P2[][], sheds: Builder, houses: Builder): void {
  const r = rng('town');
  const taken: [number, number, number][] = [...KEEP];
  const free = (x: number, z: number, rad: number) => taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > tr + rad);
  const wires: V3[][] = [];
  cells.forEach((poly, ci) => {
    if (SITES[ci]!.kind === 'plaza') return;
    const cx = SITES[ci]!.p[0], cz = SITES[ci]!.p[1], far = Math.hypot(cx, cz) > 48;
    const want = far ? 1 : 2;
    let here = 0;
    const edges = poly.map((a, i) => ({ a, c: poly[(i + 1) % poly.length]! })).filter((e) => Math.hypot(e.a[0] - e.c[0], e.a[1] - e.c[1]) > 5.5).sort((x, y) => Math.abs(x.a[0] + x.c[0]) - Math.abs(y.a[0] + y.c[0]));
    for (const e of edges) {
      if (here >= want) break;
      const len = Math.hypot(e.c[0] - e.a[0], e.c[1] - e.a[1]);
      const tries = len > 13 ? [0.28, 0.72] : [0.5];
      for (const f of tries) {
        if (here >= want) break;
        const kind = Math.floor(r() * 9), { pf, o } = townShack(kind);
        // Outward normal of this edge.
        let nx = (e.c[1] - e.a[1]) / len, nz = -(e.c[0] - e.a[0]) / len;
        const mx = e.a[0] + (e.c[0] - e.a[0]) * f, mz = e.a[1] + (e.c[1] - e.a[1]) * f;
        if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
        const x = mx - nx * (o.d / 2 + 0.55), z = mz - nz * (o.d / 2 + 0.55), rad = Math.hypot(o.w, o.d) / 2 - 0.5;
        if (!inside(poly, x, z, o.d / 2) || !free(x, z, rad)) continue;
        const turn = Math.atan2(nx, nz) / D2R + (r() - 0.5) * 5;
        put(b, pf, [x, KERB - 0.02, z], [(r() - 0.5) * 1.5, turn, (r() - 0.5) * 3]);
        taken.push([x, z, rad]); here++;
        if (r() < 0.45) put(b, roofTank([0x33414f, C.sky, 0x2a3136][Math.floor(r() * 3)]!), [x - nx * o.d * 0.2, KERB + o.h + (o.d * 0.7) * Math.tan((o.slope ?? 8) * D2R), z - nz * o.d * 0.2], turn, { solid: false });
        else if (r() < 0.6) put(b, satDish(0.5), [x + nz * o.w * 0.3, KERB + o.h + 1.4, z - nx * o.w * 0.3], [-28, 160 + r() * 40, 0], { solid: false });
      }
    }
    // Something in the yard.
    const yx = cx + (r() - 0.5) * 4, yz = cz + (r() - 0.5) * 4;
    if (free(yx, yz, 2)) {
      const kind = SITES[ci]!.kind;
      if (kind === 'green' || r() < 0.3) { put(b, tree(ci % 4), [yx, KERB, yz], r() * 360, { solid: false }); b.collider({ t: 'cyl', r: 0.2, hh: 1.2 }, [yx, KERB + 1.2, yz], 0, 'wood'); }
      else if (r() < 0.75) {
        const a = r() * 180, dx = Math.cos(a * D2R) * 4, dz = Math.sin(a * D2R) * 4;
        if (inside(poly, yx + dx, yz + dz, 0.5) && inside(poly, yx - dx, yz - dz, 0.5)) {
          for (const s of [-1, 1]) b.box([yx + dx * s, KERB + 1.2, yz + dz * s], [0.1, 2.4, 0.1], 'beam', { chamfer: 0, solid: false });
          laundry(b, [yx - dx, KERB + 2.3, yz - dz], [yx + dx, KERB + 2.3, yz + dz]);
        }
      }
      taken.push([yx, yz, 1.5]);
    }
    // Fill what is left with small houses and sheds: this town uses every metre.
    for (let i = 0; i < 26; i++) {
      const x = cx + (r() - 0.5) * 24, z = cz + (r() - 0.5) * 24, big = i < 12, rad = big ? 2.9 : 1.35;
      const turn = r() * 360, kind = Math.floor(r() * 8);
      if (!inside(poly, x, z, big ? 2.4 : 1.2) || !free(x, z, rad)) continue;
      if (big) put(houses, hut(kind), [x, KERB, z], turn); else put(sheds, shed(kind), [x, KERB, z], turn);
      taken.push([x, z, rad]);
    }
  });

  // Junk against walls and along kerbs, thickest where people walk and fall.
  fused(b, 'clutter', 'wood', false, (g) => {
    let placed = 0;
    for (let i = 0; i < 900 && placed < 108; i++) {
      const a = r() * Math.PI * 2, d = 6 + r() * 58, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) < 3.7 && z > 6) continue;
      // Near a house, but not inside it.
      let gap = 9; for (const [tx, tz, tr] of taken) gap = Math.min(gap, Math.hypot(tx - x, tz - z) - tr);
      if (gap < 0.5 || gap > 2.1) continue;
      const cell = cells.findIndex((q) => inside(q, x, z, 0.4)); if (cell < 0) continue;
      const kind = Math.floor(r() * 12); put(g, clutter(kind > 9 ? 7 : kind), [x, KERB, z], r() * 360); taken.push([x, z, 0.55]); placed++;
    }
    for (const [k, x, z, t] of [[0, -4.6, 31.6, 20], [2, -4.55, 19.4, 80], [5, -4.5, 25.9, 0], [8, 4.7, 36.4, 40], [1, 4.6, 21.3, 10], [9, -5.6, 34.6, 120], [9, -6.6, 35.4, 200], [9, 5.4, 43.5, 300], [7, -4.2, 41.2, 0], [7, 4.2, 38.4, 0], [6, -4.6, 44.6, 60], [4, 4.7, 46.2, 0], [3, -5.4, 47.6, 85], [5, 4.5, 26.6, 0]] as const) put(g, clutter(k), [x, KERB, z], t);
  });

  // Power poles down the main street and along the lanes.
  const line = (ps: [number, number, number][], o: { box?: number } = {}) => {
    let last: V3[] | null = null;
    ps.forEach(([x, z, lean], i) => {
      const n = ps[Math.min(i + 1, ps.length - 1)]!, m = ps[Math.max(i - 1, 0)]!;
      const turn = facing([m[0], 0, m[1]], [n[0], 0, n[1]]);
      const w = pole(b, [x, KERB, z], turn, { lean, h: 8.5, lamp: i % 2 === 0, box: o.box === i });
      if (last) w.forEach((q, k) => wire(b, last![k]!, q, 0.55 + (k % 2) * 0.35));
      last = w; wires.push(w);
    });
  };
  line([[4.35, 64, 2], [4.4, 50, -1], [4.3, 35, 3], [4.6, 20.5, -2], [11, 9.5, 2], [17, -5, -3], [14.6, -19, 2]], { box: 2 });
  line([[-4.35, 57, -2], [-4.4, 43, 1], [-14.6, 31.6, 2], [-27, 26, -2], [-45, 13, 3]], { box: 1 });
  for (const [k, x, z, y] of [[0, 5, 30, 5], [2, -5.2, 21, 3.4], [1, 9, 12, 5], [1, -7, 43, 3], [2, 6.2, 41, 3.5]] as const) wire(b, wires[k]![1]!, [x, y, z], 0.5, 0.014);

  // Washing across the main street and the lanes.
  laundry(b, [-5.2, 6.3, 34.6], [5.4, 6.6, 33.2], { sag: 0.5 });
  laundry(b, [-4.6, 4.7, 16.2], [6.2, 5.2, 13.4], { sag: 0.55 });
  laundry(b, [4.9, 6.1, 29.4], [-5.0, 6.4, 30.4], { sag: 0.45, colors: [C.marigold, C.cream, C.teal] });

  // Market along the right side of the street.
  for (const [k, x, z, rot] of [[0, 5.6, 32.6, -90], [1, 5.6, 28.6, -88], [2, 5.7, 24.6, -93], [3, -5.6, 38.4, 90]] as const) put(b, stall(k), [x, KERB, z], rot);
  for (const [k, x, z, rot] of [[1, 6, 6, -40], [0, 2.5, -3.5, 10], [3, -6, -1.5, 60]] as const) put(b, stall(k), [x, KERB, z], rot);

  // A green yard with a fence round the foot of the pylon.
  fence(b, [-25.5, KERB, -17.5], [-26, KERB, -27], C.cream); fence(b, [-14, KERB, -29.5], [-24.5, KERB, -29.5], C.cream);
}
