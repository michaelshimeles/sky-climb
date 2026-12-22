// Stored things, built for somebody the size of a mouse. Every function builds in the current frame unless it takes points.
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Shape, SphereGeometry } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { bar, beam, block, bx, cb, cy, draw, letters, lump, mat4, once, put, sp, torus, type Part } from '../street/kit.ts';

export const GREEN = 0x2c6b4c, PAPER = 0xf3e8cf, BRASS = 0xdcb25e, INKY = 0x1b1a18, TEAL = 0x3f9c98, MUSTARD = 0xdba63a, ROSE = 0xd99a8c, BLUE = 0x6f9fc0;

const lerp = (a: V3, c: V3, f: number): V3 => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f];

/** Loose floorboards; `ends` are the z limits of each board. */
export function floorboards(b: Builder, width: number, ends: [number, number][], y = 0, solid = true): void {
  const w = width / ends.length;
  ends.forEach(([z0, z1], i) => {
    const x = -width / 2 + (i + 0.5) * w;
    b.slab([x, y - (i % 2) * 0.02, (z0 + z1) / 2], [w - 0.05, 0.26, z1 - z0], 'planks', { tint: i % 2 ? 0xe2b88c : 0xf0cca0, solid, chamfer: 0.025 });
    draw(b, 'steel', [cy(x - w * 0.25, y + 0.002, z0 + 0.25, 0.05, 0.02, 'y', 8), cy(x + w * 0.25, y + 0.002, z0 + 0.25, 0.05, 0.02, 'y', 8), cy(x - w * 0.25, y + 0.002, z1 - 0.25, 0.05, 0.02, 'y', 8), cy(x + w * 0.25, y + 0.002, z1 - 0.25, 0.05, 0.02, 'y', 8)], 0x7a746c, true);
  });
  const lo = Math.max(...ends.map((e) => e[0])), hi = Math.min(...ends.map((e) => e[1]));
  for (const f of [0.2, 0.8]) b.box([0, y - 0.45, lo + (hi - lo) * f], [width * 0.98, 0.4, 0.32], 'beam', { tint: 0xd8b48c, solid });
}

/** Standing domino, `h` tall, front to -z, top centre at the origin. */
export function domino(b: Builder, h: number, top: number, bottom: number): void {
  const w = h * 0.5, d = 0.62;
  b.slab([0, 0, 0], [w, h, d], 'porcelain', { tint: 0xf4ead2, chamfer: 0.09, surface: 'plastic' });
  const P: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
  const pips = [...P[top]!.map(([x, y]) => [x, y, -h * 0.25]), ...P[bottom]!.map(([x, y]) => [x, y, -h * 0.75])];
  draw(b, 'paint', [-1, 1].flatMap((s) => [bx(0, -h / 2, s * d / 2, w * 0.82, 0.05, 0.02), ...pips.map(([x, y, c]) => cy(x! * w * 0.27, c! + y! * w * 0.27, s * d / 2, w * 0.085, 0.02, 'z', 12))]), INKY);
  draw(b, 'brass', [-1, 1].map((s) => sp(0, -h / 2, s * d / 2, [0.13, 0.13, 0.05], 10)), BRASS, true);
}

/** Puffed cushion geometry, 1 x 1 x 1. */
const puff = () => once('puff', () => {
  const n = 12, pos: number[] = [], idx: number[] = [];
  for (const s of [1, -1]) for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) {
    const u = (i / n) * 2 - 1, v = (k / n) * 2 - 1, e = Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), 0.45);
    pos.push(u * 0.5 * (1 - 0.07 * (1 - v * v)), s * e * 0.5, v * 0.5 * (1 - 0.07 * (1 - u * u)));
  }
  const m = (n + 1) * (n + 1);
  for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = f * m + i * (n + 1) + k, c = a + n + 1; if (f === 0) idx.push(a, a + 1, c, c, a + 1, c + 1); else idx.push(a, c, a + 1, c, c + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
});
/** Pillow with the middle of its top at the origin. Bounces when `bounce` is set. */
export function pillow(b: Builder, size: V3, tint: number, o: { bounce?: number; mat?: MatName; stripe?: number; button?: boolean } = {}): void {
  const [w, h, d] = size;
  b.mesh(puff(), o.mat ?? 'velvet', mat4([0, -h / 2, 0], undefined, [w, h, d]), { tint });
  if (o.stripe !== undefined) draw(b, 'cloth', [-0.28, 0, 0.28].map((x) => put(puff(), [x * w, -h / 2, 0], undefined, [w * 0.07, h * 1.015, d * 0.985])), o.stripe, true);
  if (o.button) draw(b, 'brass', [sp(0, -0.02, 0, [0.14, 0.05, 0.14], 10)], BRASS, true);
  b.collider({ t: 'box', h: [w * 0.45, h * 0.44, d * 0.45] }, [0, -h * 0.47, 0], 0, 'cloth', { bounce: o.bounce, noGrab: !!o.bounce });
}

/** Round tufted footstool, top centre at the origin. */
export function footstool(b: Builder, r: number, h: number, tint: number, bounce: number): void {
  draw(b, 'velvet', [put(new SphereGeometry(1, 28, 14), [0, -0.28, 0], undefined, [r, 0.32, r]), cy(0, -0.28 - h * 0.18, 0, r * 0.98, h * 0.36, 'y', 28), torus(0, -0.3 - h * 0.36, 0, r * 0.98, 0.07, [90, 0, 0], 30, 6)], tint);
  draw(b, 'brass', [sp(0, 0.03, 0, [0.13, 0.06, 0.13], 10), ...[0, 60, 120, 180, 240, 300].flatMap((a) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return [sp(c * r * 0.6, -0.03, s * r * 0.6, [0.09, 0.05, 0.09], 8)]; }), ...Array.from({ length: 26 }, (_, i) => sp(Math.cos(i * 0.2417) * r, -0.34 - h * 0.33, Math.sin(i * 0.2417) * r, 0.05, 6))], BRASS, true);
  draw(b, 'darkwood', [45, 135, 225, 315].flatMap((a) => { const c = Math.cos(a * Math.PI / 180) * r * 0.72, s = Math.sin(a * Math.PI / 180) * r * 0.72; return [cy(c, -h * 0.8, s, 0.16, h * 0.45, 'y', 10, 1.5), sp(c, -h - 0.02, s, 0.17, 8)]; }), 0xffc8a0);
  b.collider({ t: 'cyl', r: r * 0.95, hh: h * 0.27 }, [0, -h * 0.27, 0], 0, 'cloth', { bounce, noGrab: true });
}

/** Carpenter's folding rule: boxwood strips with brass joints through the given points (top surface). */
export function foldingRule(b: Builder, pts: V3[], w = 0.66): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const o = (i % 2) * 0.13, a: V3 = [pts[i]![0], pts[i]![1] - o, pts[i]![2]], c: V3 = [pts[i + 1]![0], pts[i + 1]![1] - o, pts[i + 1]![2]];
    b.plank(a, c, w, 0.13, 'finewood', { tint: 0xffe08a, chamfer: 0.02 });
    const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), yaw = Math.atan2(c[0] - a[0], c[2] - a[2]) * 180 / Math.PI, pitch = -Math.asin((c[1] - a[1]) / L) * 180 / Math.PI;
    b.at(a, [pitch, yaw, 0], () => {
      const n = Math.floor(L / 0.16), t: Part[] = [];
      for (let k = 3; k < n - 2; k++) { const l = k % 10 === 0 ? 0.3 : k % 5 === 0 ? 0.22 : 0.12; t.push(bx(-w / 2 + l / 2, 0.003, k * 0.16, l, 0.008, 0.02), bx(w / 2 - l / 2, 0.003, k * 0.16, l, 0.008, 0.02)); }
      draw(b, 'paint', t, INKY, true);
      const marks: Part[] = []; for (const f of [0.3, 0.6]) letters(String([['7', '9'], ['1', '2'], ['7', '1'], ['9', '2'], ['1', '7']][i % 5]![f > 0.5 ? 1 : 0]), 0.16, 0.035).forEach(([g, m]) => marks.push([g, mat4([0, 0.006, L * f], [-90, 180, 0]).multiply(m)]));
      draw(b, 'paint', marks, INKY, true);
    });
  }
  pts.forEach((p) => { draw(b, 'brass', [cy(p[0], p[1] - 0.1, p[2], w * 0.52, 0.3, 'y', 20)], BRASS); b.collider({ t: 'cyl', r: w * 0.52, hh: 0.14 }, [p[0], p[1] - 0.1, p[2]], 0, 'metal'); });
  draw(b, 'brass', pts.map((p) => sp(p[0], p[1] + 0.05, p[2], [0.12, 0.04, 0.12], 10)), 0xf0d088, true);
}

/** Six-sided pencil from the rubber end `a` to the point `c`; both on the middle of the upper face. */
export function pencil(b: Builder, a: V3, c: V3, r: number, tint: number, point = true): void {
  const d = (f: number): V3 => { const p = lerp(a, c, f); return [p[0], p[1] - r * 0.87, p[2]]; };
  draw(b, 'paint', [bar(d(0.14), d(0.84), r, 6)], tint); draw(b, 'paint', [bar(d(0.0), d(0.055), r * 0.92, 14)], 0xd98f8a); draw(b, 'brass', [bar(d(0.05), d(0.14), r * 0.98, 14)], BRASS);
  draw(b, 'brass', [0.07, 0.095, 0.12].map((f) => bar(d(f - 0.004), d(f + 0.004), r * 1.04, 14)), 0xb98c3c, true);
  if (point) { draw(b, 'finewood', [bar(d(0.84), d(0.965), r, 12, 0.28)], 0xffe2b8); draw(b, 'paint', [bar(d(0.955), d(1), r * 0.31, 8, 0.1)], 0x2a2a2c); }
  beam(b, a, lerp(a, c, 0.9), r * 1.5, r * 1.6, 'wood');
}

/** Brass drawing pin pushed into a wall at z = 0, head toward +z. Top of the head at the origin height. */
export function pin(b: Builder, p: V3, yaw: number, r = 0.55, out = 0.95, tint = BRASS): void {
  b.at(p, yaw, () => {
    draw(b, 'brass', [cy(0, -r, out / 2, 0.09, out, 'z', 8), cy(0, -r, out - 0.18, r * 0.62, 0.34, 'z', 18), cy(0, -r, out, r, 0.12, 'z', 26), sp(0, -r, out + 0.05, [r * 0.96, r * 0.96, 0.12], 20), cy(0, -r, out - 0.42, r * 0.8, 0.14, 'z', 22)], tint);
    // The head carries feet: a small flat on top.
    block(b, [0, -0.2, out - 0.26], [r * 1.15, 0.4, 0.78], 'metal'); block(b, [0, -r, out - 0.26], [r * 1.7, r * 1.1, 0.78], 'metal', 0, { noGrab: true });
  });
}

/** Closed book lying flat, spine toward -x, top centre at the origin. */
export function book(b: Builder, w: number, t: number, l: number, tint: number, title = ''): void {
  draw(b, 'cloth', [cb(0, -0.05, 0, w, 0.1, l, 0.03), cb(0, -t + 0.05, 0, w, 0.1, l, 0.03), cb(-w / 2 + 0.05, -t / 2, 0, 0.12, t, l, 0.04)], tint);
  draw(b, 'paper', [bx(0.04, -t / 2, 0, w - 0.22, t - 0.18, l - 0.16)], PAPER);
  draw(b, 'paint', [0.25, 0.5, 0.75].map((f) => bx(w / 2 - 0.068, -t * f, 0, 0.01, 0.02, l - 0.18)), 0xd2c3a0, true);
  draw(b, 'brass', [...[-0.4, -0.32, 0.32, 0.4].map((f) => bx(-w / 2 - 0.012, -t / 2, f * l, 0.02, t * 0.86, 0.05)), bx(0, 0.002, l * 0.44, w * 0.86, 0.006, 0.04), bx(0, 0.002, -l * 0.44, w * 0.86, 0.006, 0.04), bx(w * 0.42, 0.002, 0, 0.04, 0.006, l * 0.88), bx(-w * 0.4, 0.002, 0, 0.04, 0.006, l * 0.88)], BRASS, true);
  if (title) draw(b, 'brass', letters(title, l * 0.62 / title.length / 1.45, 0.05).map(([g, m]): Part => [g, mat4([-w / 2 - 0.02, -t * 0.7, 0], [0, -90, 0]).multiply(m)]), BRASS, true);
  block(b, [0, -t / 2, 0], [w, t, l], 'cloth');
}

/** Matchbox with the tray pushed out by `out`. Lies flat, long side along z, top centre of the sleeve at the origin. */
export function matchbox(b: Builder, w: number, h: number, l: number, out: number, tint: number): void {
  const t = 0.08;
  draw(b, 'paper', [cb(0, -t / 2, 0, w, t, l, 0.02), cb(0, -h + t / 2, 0, w, t, l, 0.02), cb(-w / 2 + t / 2, -h / 2, 0, t, h, l, 0.02), cb(w / 2 - t / 2, -h / 2, 0, t, h, l, 0.02)], tint);
  draw(b, 'gravel', [bx(-w / 2 - 0.005, -h / 2, 0, 0.02, h * 0.7, l * 0.94), bx(w / 2 + 0.005, -h / 2, 0, 0.02, h * 0.7, l * 0.94)], 0x8a7060);
  draw(b, 'paint', [bx(0, 0.004, 0, w * 0.8, 0.01, l * 0.86), torus(0, 0.01, 0, w * 0.26, 0.03, [90, 0, 0], 20, 4)], PAPER, true);
  draw(b, 'paint', letters('SPARKS', w * 0.09, 0.035).map(([g, m]): Part => [g, mat4([0, 0.014, l * 0.3], [-90, 180, 0]).multiply(m)]), GREEN, true); draw(b, 'paint', [put(lump(4, 0.2), [0, 0.012, 0], undefined, [w * 0.1, 0.01, w * 0.18])], MUSTARD, true);
  draw(b, 'paper', [cb(0, -h + 0.14, out, w - 0.24, 0.07, l - 0.05, 0.01), cb(0, -h / 2, out + l / 2 - 0.05, w - 0.24, h - 0.24, 0.07, 0.01), cb(-w / 2 + 0.15, -h / 2, out, 0.06, h - 0.24, l - 0.05, 0.01), cb(w / 2 - 0.15, -h / 2, out, 0.06, h - 0.24, l - 0.05, 0.01)], 0xe6d4b0);
  const n = Math.floor((w - 0.4) / 0.2);
  draw(b, 'finewood', Array.from({ length: n }, (_, i) => bx(-w / 2 + 0.3 + i * 0.2, -h * 0.55 + (i % 2) * 0.06, out + 0.1, 0.09, 0.09, l * 0.84)), 0xffe2b8, true); draw(b, 'paint', Array.from({ length: n }, (_, i) => sp(-w / 2 + 0.3 + i * 0.2, -h * 0.55 + (i % 2) * 0.06, out + l * 0.42, [0.085, 0.085, 0.13], 6)), 0x8a4a2a, true);
  block(b, [0, -h / 2, 0], [w, h, l], 'cloth'); block(b, [0, -h * 0.62, out], [w - 0.24, h * 0.7, l - 0.05], 'cloth');
}

/** Wooden thread reel standing up, top centre at the origin. */
export function reel(b: Builder, r: number, h: number, tint: number, loose = 0): void {
  draw(b, 'finewood', [cy(0, -0.16, 0, r, 0.32, 'y', 30, 0.96), cy(0, -h + 0.16, 0, r * 0.96, 0.32, 'y', 30, 1.04)], 0xffdcae);
  draw(b, 'paint', [cy(0, 0.004, 0, r * 0.22, 0.02, 'y', 16)], 0x3a2a1c); draw(b, 'paper', [cy(0, 0.0, 0, r * 0.62, 0.012, 'y', 26)], PAPER, true);
  const n = 7, hh = (h - 0.64) / n; draw(b, 'cloth', Array.from({ length: n }, (_, i) => torus(0, -0.32 - hh * (i + 0.5), 0, r * 0.7, hh * 0.56, [90, 0, 0], 26, 6)).concat([cy(0, -h / 2, 0, r * 0.76, h - 0.64, 'y', 26)]), tint);
  if (loose) b.tube([[r * 0.8, -h * 0.4, 0], [r * 1.3, -h * 0.55, 0.3], [r * 1.2, -h - loose * 0.4, 0.8], [r * 1.7, -h - loose, 0.4]], 0.045, 'cloth', { tint, solid: false });
  b.collider({ t: 'cyl', r, hh: h / 2 }, [0, -h / 2, 0], 0, 'wood');
}
/** Coat button with four holes, top centre at the origin. */
export function button(b: Builder, r: number, tint: number, mat: MatName = 'plastic'): void {
  draw(b, mat, [cy(0, -0.14, 0, r, 0.2, 'y', 32), torus(0, -0.06, 0, r * 0.93, 0.1, [90, 0, 0], 34, 8)], tint);
  draw(b, 'paint', [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => cy(x! * r * 0.2, -0.035, z! * r * 0.2, r * 0.1, 0.02, 'y', 12)), 0x1c1712);
  draw(b, 'cloth', [bar([-r * 0.2, 0, -r * 0.2], [r * 0.2, 0, r * 0.2], 0.05, 6), bar([-r * 0.2, -0.0, -r * 0.2], [-r * 0.6, -0.4, -r * 1.3], 0.035, 5)], PAPER, true);
  b.collider({ t: 'cyl', r: r * 1.02, hh: 0.13 }, [0, -0.12, 0], 0, 'plastic');
}

/** Jigsaw piece lying flat, `s` across, knobs on the sides listed (+1 knob, -1 hollow, 0 flat): -z, +x, +z, -x. */
export function jigsaw(b: Builder, s: number, sides: [number, number, number, number], tint: number, picture: number): void {
  const h = s / 2, k = s * 0.13, sh = new Shape(); sh.moveTo(-h, -h);
  const C: [number, number, number, number][] = [[-h, -h, 1, 0], [h, -h, 0, 1], [h, h, -1, 0], [-h, h, 0, -1]];
  C.forEach(([x, y, dx, dy], i) => {
    const n = sides[i]!, nx = dy * n, ny = -dx * n;
    if (n) { const mx = x + dx * h, my = y + dy * h, a = Math.atan2(-ny, -nx); sh.lineTo(mx - dx * k * 0.62, my - dy * k * 0.62); const cx = mx + nx * k * 0.95, cy0 = my + ny * k * 0.95, t0 = a + (n > 0 ? 0.68 : -0.68); sh.absarc(cx, cy0, k * 1.12, t0, t0 + (n > 0 ? 1 : -1) * (Math.PI * 2 - 1.36), n < 0); sh.lineTo(mx + dx * k * 0.62, my + dy * k * 0.62); }
    sh.lineTo(x + dx * s, y + dy * s);
  });
  const g = new ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 1, curveSegments: 8 });
  // Shape y becomes z, thickness hangs below the top.
  draw(b, 'paper', [[g, mat4([0, -0.03, 0], [90, 0, 0])]], tint); draw(b, 'paint', [[g, mat4([0, 0.0, 0], [90, 0, 0], [0.985, 0.985, 0.02])]], picture);
  block(b, [0, -0.14, 0], [s, 0.28, s], 'cloth');
  C.forEach(([x, y, dx, dy], i) => { if (sides[i] === 1) { const px = x + dx * h + dy * k * 0.95, pz = y + dy * h - dx * k * 0.95; b.collider({ t: 'cyl', r: k * 1.1, hh: 0.14 }, [px, -0.14, pz], 0, 'cloth'); } });
}

/** Picture in a gilt frame facing -z, top edge centred on the origin, hung on two wires. */
export function picture(b: Builder, w: number, h: number, scene: () => void, d = 0.5, wire = 9): void {
  const t = 0.3;
  draw(b, 'brass', [cb(0, -t / 2, 0, w, t, d, 0.07), cb(0, -h + t / 2, 0, w, t, d, 0.07), cb(-w / 2 + t / 2, -h / 2, 0, t, h, d, 0.07), cb(w / 2 - t / 2, -h / 2, 0, t, h, d, 0.07)], 0xcfa04c);
  draw(b, 'finewood', [bx(0, -h / 2, 0.12, w - t, h - t, 0.1)], 0xd8b088); draw(b, 'brass', [torus(-w * 0.36, -0.06, -d / 2, 0.12, 0.04, undefined, 12, 5), torus(w * 0.36, -0.06, -d / 2, 0.12, 0.04, undefined, 12, 5), cb(0, -h + t / 2, -d / 2 - 0.02, 0.7, 0.16, 0.04, 0.01)], 0xf0d088, true);
  if (wire) draw(b, 'steel', [bar([-w * 0.36, -0.1, 0.2], [-w * 0.1, wire, 0.4], 0.02, 4), bar([w * 0.36, -0.1, 0.2], [w * 0.1, wire, 0.4], 0.02, 4)], 0x8a8478);
  b.at([0, -h / 2, 0.02], [0, 180, 0], scene);
  block(b, [0, -h / 2, 0], [w, h, d], 'wood');
}
/** Painting of hills under a sun. Faces +z, centred. */
export const landscape = (b: Builder, w: number, h: number, sky: number, hill: number, sun: number): void => {
  draw(b, 'paint', [bx(0, 0, 0, w - 0.5, h - 0.5, 0.04)], sky); draw(b, 'paint', [cy(w * 0.2, h * 0.16, 0.025, h * 0.1, 0.03, 'z', 22)], sun, true);
  draw(b, 'paint', [bx(0, -h * 0.26, 0.03, w - 0.5, h * 0.3, 0.03), ...[-0.26, 0.02, 0.28].map((x, i) => bx(x * w, -h * 0.13, 0.03, h * 0.24 - i * 0.05, h * 0.24 - i * 0.05, 0.03, [0, 0, 45]))], hill);
  draw(b, 'paint', [bx(0, -h * 0.34, 0.05, w - 0.5, h * 0.1, 0.02)], 0x8fb0a0, true);
};
/** Portrait of a respected mouse. Faces +z, centred. */
export const mousePortrait = (b: Builder, w: number, h: number): void => {
  draw(b, 'paint', [bx(0, 0, 0, w - 0.5, h - 0.5, 0.04)], 0x3f5a48); const s = Math.min(w, h) * 0.5;
  draw(b, 'paint', [sp(0, s * 0.12, 0.05, [s * 0.34, s * 0.36, 0.09], 18), sp(-s * 0.3, s * 0.46, 0.04, [s * 0.2, s * 0.2, 0.06], 14), sp(s * 0.3, s * 0.46, 0.04, [s * 0.2, s * 0.2, 0.06], 14), sp(0, -s * 0.5, 0.03, [s * 0.52, s * 0.36, 0.06], 16)], 0xa89880);
  draw(b, 'paint', [sp(-s * 0.3, s * 0.46, 0.09, [s * 0.12, s * 0.12, 0.03], 12), sp(s * 0.3, s * 0.46, 0.09, [s * 0.12, s * 0.12, 0.03], 12), sp(0, -s * 0.08, 0.15, [s * 0.07, s * 0.05, 0.05], 10)], ROSE);
  draw(b, 'paint', [sp(-s * 0.13, s * 0.18, 0.13, [s * 0.05, s * 0.06, 0.03], 10), sp(s * 0.13, s * 0.18, 0.13, [s * 0.05, s * 0.06, 0.03], 10), ...[-1, 1].flatMap((k) => [-6, 4, 14].map((a) => bx(k * s * 0.3, -s * 0.06, 0.14, s * 0.4, 0.015, 0.01, [0, 0, k * a]))), bx(-s * 0.1, -s * 0.36, 0.1, s * 0.18, s * 0.12, 0.05, [0, 0, 24]), bx(s * 0.1, -s * 0.36, 0.1, s * 0.18, s * 0.12, 0.05, [0, 0, -24])], INKY);
};

/** Glass globe with a little town in it, base on y = 0. Room to walk round the rim at y = 1.5. */
export function snowGlobe(b: Builder): void {
  draw(b, 'darkwood', [cy(0, 0.3, 0, 3.75, 0.6, 'y', 40, 0.96), cy(0, 0.95, 0, 3.35, 0.8, 'y', 40), cy(0, 1.4, 0, 3.6, 0.2, 'y', 40)], 0xffd0a8);
  draw(b, 'brass', [torus(0, 0.62, 0, 3.55, 0.07, [90, 0, 0], 44, 6), torus(0, 1.5, 0, 2.1, 0.09, [90, 0, 0], 40, 6), cb(0, 0.95, -3.38, 2.0, 0.5, 0.08, 0.02)], BRASS);
  b.at([0, 0.8, -3.43], 180, () => draw(b, 'paint', letters('HOME', 0.24, 0.05).map(([g, m]): Part => [g, mat4([0, 0, 0.01]).multiply(m)]), INKY, true));
  draw(b, 'glass', [sp(0, 3.4, 0, 2.5, 32)], 0xdff2f6);
  draw(b, 'paint', [put(new SphereGeometry(1, 28, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), [0, 3.4, 0], undefined, [2.42, 2.42, 2.42]), put(lump(6, 0.12, 2), [0, 2.05, 0], undefined, [1.9, 0.5, 1.9])], 0xf4f6f8);
  const houses = [[-0.7, 0.1, 0.62, 20, 0x9fb0a0], [0.5, -0.5, 0.75, -15, 0xc98a6a], [0.55, 0.75, 0.5, 40, 0x8fa8b8]] as const;
  for (const [x, z, s, a, t] of houses) b.at([x, 2.42, z], a, () => { draw(b, 'paint', [bx(0, s * 0.4, 0, s, s * 0.8, s * 0.8)], t); draw(b, 'paint', [bx(-s * 0.27, s * 0.98, 0, s * 0.72, 0.06, s), bx(s * 0.27, s * 0.98, 0, s * 0.72, 0.06, s)].map(([g, m], i): Part => [g, m.multiply(mat4([0, 0, 0], [0, 0, i ? -38 : 38]))]), 0xf4f6f8); draw(b, 'glow', [bx(s * 0.2, s * 0.42, s * 0.41, s * 0.22, s * 0.24, 0.02), bx(-s * 0.2, s * 0.42, -s * 0.41, s * 0.22, s * 0.24, 0.02)], 0xffc36a); });
  draw(b, 'paint', [cy(-0.3, 2.95, -0.95, 0.34, 0.9, 'y', 8, 0.05), cy(-0.3, 3.3, -0.95, 0.24, 0.7, 'y', 8, 0.05), cy(1.2, 2.8, 0.1, 0.26, 0.7, 'y', 8, 0.05)], 0x4f8a68);
  draw(b, 'paint', Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, r = 0.5 + ((i * 37) % 17) / 17 * 1.5; return sp(Math.cos(a) * r, 3.0 + ((i * 53) % 23) / 23 * 2.2, Math.sin(a) * r, 0.035, 5); }), 0xffffff, true);
  // The kite, very small.
  draw(b, 'paint', [bx(0.2, 4.9, 0.2, 0.3, 0.3, 0.03, [20, 30, 45])], 0xe0453a); b.light([0, 3.0, 0], 0xffc787, 1.6, 0.7);
  b.collider({ t: 'cyl', r: 3.6, hh: 0.75 }, [0, 0.75, 0], 0, 'wood'); b.collider({ t: 'ball', r: 2.5 }, [0, 3.4, 0], 0, 'glass', { noGrab: true });
}

/** Folded paper plane, nose to +z, standing height at y = 0. */
export function paperPlane(b: Builder): void {
  const L = 6.2, W = 2.5, tri = (pts: V3[]): Part => { const g = new BufferGeometry(); const p: number[] = []; const add = (q: V3[], up: number) => { for (const v of up > 0 ? q : [...q].reverse()) p.push(v[0], v[1] + up * 0.03, v[2]); }; for (let i = 1; i + 1 < pts.length; i++) { add([pts[0]!, pts[i]!, pts[i + 1]!], 1); add([pts[0]!, pts[i]!, pts[i + 1]!], -1); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return [g, mat4([0, 0, 0])]; };
  draw(b, 'paper', [tri([[0.16, 0, L * 0.55], [W, 0.24, -L * 0.45], [0.16, 0, -L * 0.45]]), tri([[-0.16, 0, L * 0.55], [-0.16, 0, -L * 0.45], [-W, 0.24, -L * 0.45]])], 0xfff6e2);
  draw(b, 'paper', [tri([[0.16, 0, L * 0.55], [0.16, 0, -L * 0.45], [0, -1.15, -L * 0.45], [0, -0.3, L * 0.4]]), tri([[-0.16, 0, L * 0.55], [0, -0.3, L * 0.4], [0, -1.15, -L * 0.45], [-0.16, 0, -L * 0.45]]), tri([[0.16, 0, L * 0.55], [0, -0.3, L * 0.4], [0, -1.15, -L * 0.45], [0.16, 0, -L * 0.45]]), tri([[-0.16, 0, L * 0.55], [-0.16, 0, -L * 0.45], [0, -1.15, -L * 0.45], [0, -0.3, L * 0.4]])], 0xe8dcc0);
  // Ruled lines and a school mark.
  draw(b, 'paint', [-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i) => { const z = -L * 0.4 + i * 0.62, x1 = 0.2 + (W - 0.2) * (L * 0.55 - z) / L * 0.93; return bar([s * 0.22, 0.045, z], [s * x1, 0.05 + 0.22 * x1 / W, z], 0.014, 3); })), 0x8fb4cc, true);
  draw(b, 'paint', letters('B', 0.4, 0.07).map(([g, m]): Part => [g, mat4([1.0, 0.16, -1.6], [-90, 180, 6]).multiply(m)]), 0x3f7f86, true);
  b.collider({ t: 'hull', pts: new Float32Array([0, 0.03, L * 0.55, W, 0.2, -L * 0.45, -W, 0.2, -L * 0.45, 0, -0.12, L * 0.5, W, 0.05, -L * 0.45, -W, 0.05, -L * 0.45]) }, [0, 0, 0], 0, 'cloth');
  block(b, [0, -0.55, -1.0], [0.2, 0.8, 3.2], 'cloth', 0, { noGrab: true });
}

/** Cut-out wooden shape lying flat for the crib mobile, top at the origin. */
export function cutout(b: Builder, kind: 'star' | 'moon' | 'cloud' | 'sun', r: number, tint: number): void {
  const s = new Shape();
  if (kind === 'star' || kind === 'sun') { const n = kind === 'star' ? 5 : 12, q = kind === 'star' ? 0.56 : 0.8; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, k = i % 2 ? r * q : r * 1.12; if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k); else s.moveTo(k, 0); } s.closePath(); }
  else if (kind === 'moon') { s.absarc(0, 0, r, 0.75, Math.PI * 2 - 0.75, false); s.absarc(r * 0.98, 0, r * 0.72, Math.PI * 2 - 1.9 - 0.02, 1.9, true); s.closePath(); }
  else { s.absarc(-r * 0.6, -r * 0.1, r * 0.5, Math.PI * 0.5, Math.PI * 1.5, false); s.lineTo(r * 0.6, -r * 0.6); s.absarc(r * 0.65, -r * 0.1, r * 0.5, -Math.PI * 0.5, Math.PI * 0.45, false); s.absarc(r * 0.1, r * 0.35, r * 0.6, 0.1, Math.PI * 0.95, false); s.closePath(); }
  const g = new ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelOffset: -0.04, bevelSegments: 1, curveSegments: 14 });
  draw(b, 'paint', [[g, mat4([0, -0.04, 0], [90, 0, 0])]], tint);
  if (kind === 'sun' || kind === 'star') draw(b, 'paint', [cy(-0.3, 0.005, -0.25, 0.1, 0.02, 'y', 12), cy(0.3, 0.005, -0.25, 0.1, 0.02, 'y', 12), torus(0, 0.004, 0.02, 0.36, 0.04, [90, 0, 0], 14, 4, 180)], 0x5a4026, true);
  b.collider({ t: 'cyl', r: r * (kind === 'moon' ? 0.86 : kind === 'cloud' ? 0.8 : 0.84), hh: 0.17 }, kind === 'moon' ? [-r * 0.16, -0.17, 0] : [0, -0.17, 0], 0, 'wood');
  if (kind === 'cloud') for (const x of [-0.62, 0.65]) b.collider({ t: 'cyl', r: r * 0.5, hh: 0.17 }, [r * x, -0.17, -r * 0.1], 0, 'wood');
}

/** Open umbrella standing on its handle in mid-air; the cloth throws you. Top of the dome at the origin. */
export function umbrella(b: Builder, r: number, a: number, c: number, bounce: number): void {
  const n = 8, h = r * 0.36, seg = (i: number): BufferGeometry => {
    const pos: number[] = []; const R = 5, at = (k: number, f: number): V3 => { const t = k / R, an = (i + f) * Math.PI * 2 / n, sag = 1 - 0.07 * Math.sin(f * Math.PI) * t; return [Math.cos(an) * r * t * sag, -h * t * t + (f > 0 && f < 1 ? 0.0 : 0.03 * t), Math.sin(an) * r * t * sag]; };
    for (let k = 0; k < R; k++) for (const [f0, f1] of [[0, 0.5], [0.5, 1]] as const) { const p = at(k, f0), q = at(k, f1), u = at(k + 1, f0), v = at(k + 1, f1); for (const t of [[p, q, u], [u, q, v]]) for (const w of t) pos.push(...w); for (const t of [[p, u, q], [u, v, q]]) for (const w of t) pos.push(w[0], w[1] - 0.05, w[2]); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); return g;
  };
  const id = mat4([0, 0, 0]);
  draw(b, 'cloth', [0, 2, 4, 6].map((i): Part => [seg(i), id]), a); draw(b, 'cloth', [1, 3, 5, 7].map((i): Part => [seg(i), id]), c);
  draw(b, 'steel', Array.from({ length: n }, (_, i) => { const q = i * Math.PI * 2 / n; return bar([Math.cos(q) * r * 0.96, -h * 0.96 - 0.06, Math.sin(q) * r * 0.96], [0, -h * 1.5, 0], 0.025, 4); }), 0xb8b0a0, true);
  draw(b, 'steel', [cy(0, -2.6, 0, 0.06, 5.2, 'y', 8), cy(0, 0.12, 0, 0.05, 0.36, 'y', 8, 0.4)], 0xc8c0b0); b.tube([[0, -5.0, 0], [0, -6.0, 0], [0.1, -6.6, 0], [0.55, -6.9, 0], [0.95, -6.5, 0]], 0.13, 'darkwood', { tint: 0xffc89a, solid: false });
  const pts: number[] = []; for (let i = 0; i < 16; i++) for (const t of [0.35, 0.7, 1]) { const q = i * Math.PI / 8; pts.push(Math.cos(q) * r * 0.97 * t, -h * t * t, Math.sin(q) * r * 0.97 * t); } pts.push(0, 0, 0);
  b.collider({ t: 'hull', pts: new Float32Array(pts) }, [0, 0, 0], 0, 'cloth', { bounce, noGrab: true });
}
