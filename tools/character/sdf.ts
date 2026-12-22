// Small signed distance toolkit and mesher used to sculpt the hero offline.
import type { V3 } from '../../src/shared/types.ts';

export type Sdf = (x: number, y: number, z: number) => number;

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export const ball = (x: number, y: number, z: number, c: V3, r: number) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const ellipsoid = (x: number, y: number, z: number, c: V3, r: V3) => {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
/** Ellipse in a plane. */
export const ellipse2 = (x: number, y: number, rx: number, ry: number) => {
  const k0 = Math.hypot(x / rx, y / ry), k1 = Math.hypot(x / (rx * rx), y / (ry * ry));
  return k1 < 1e-6 ? -Math.min(rx, ry) : (k0 * (k0 - 1)) / k1;
};
/** Capsule whose radius changes from one end to the other. */
export const cone = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
};
export const rbox = (x: number, y: number, z: number, h: V3, r: number) => {
  const qx = Math.abs(x) - h[0] + r, qy = Math.abs(y) - h[1] + r, qz = Math.abs(z) - h[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

export interface Mesh { pos: Float32Array; idx: Uint32Array }

/** Naive surface nets, then every vertex is pulled onto the true surface. Skips empty space in blocks of 8. */
export function mesh(sdf: Sdf, lo: V3, hi: V3, cell: number): Mesh {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 2, ny = Math.ceil((hi[1] - lo[1]) / cell) + 2, nz = Math.ceil((hi[2] - lo[2]) / cell) + 2;
  const val = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const S = 8, reach = S * cell * 0.87 * 1.7;
  for (let k0 = 0; k0 < nz; k0 += S) for (let j0 = 0; j0 < ny; j0 += S) for (let i0 = 0; i0 < nx; i0 += S) {
    const d = sdf(lo[0] + (i0 + S / 2) * cell, lo[1] + (j0 + S / 2) * cell, lo[2] + (k0 + S / 2) * cell);
    const far = Math.abs(d) > reach;
    for (let k = k0; k < Math.min(nz, k0 + S); k++) for (let j = j0; j < Math.min(ny, j0 + S); j++) for (let i = i0; i < Math.min(nx, i0 + S); i++)
      val[at(i, j, k)] = far ? d : sdf(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const g: V3 = [0, 0, 0];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    const c: number[] = [];
    for (let n = 0; n < 8; n++) { const v = val[at(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]!; c.push(v); if (v < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      const b = a | bit;
      if (b === a || (c[a]! < 0) === (c[b]! < 0)) continue;
      const t = c[a]! / (c[a]! - c[b]!);
      sx += (a & 1) + (bit === 1 ? t : 0); sy += ((a >> 1) & 1) + (bit === 2 ? t : 0); sz += (a >> 2) + (bit === 4 ? t : 0); m++;
    }
    const x0 = lo[0] + (i + sx / m) * cell, y0 = lo[1] + (j + sy / m) * cell, z0 = lo[2] + (k + sz / m) * cell;
    let x = x0, y = y0, z = z0;
    for (let it = 0; it < 4; it++) {
      const d = sdf(x, y, z);
      if (Math.abs(d) < 1e-5) break;
      const l = grad(sdf, x, y, z, cell * 0.15, g);
      const s = clamp(d / Math.max(0.35, l), -cell * 0.4, cell * 0.4);
      x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
    }
    if (Math.hypot(x - x0, y - y0, z - z0) > cell) { x = x0; y = y0; z = z0; }
    vert[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
  }
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    const dist = (p: number, q: number) => Math.hypot(pos[p * 3]! - pos[q * 3]!, pos[p * 3 + 1]! - pos[q * 3 + 1]!, pos[p * 3 + 2]! - pos[q * 3 + 2]!);
    const t = dist(a, c) < dist(b, d) ? [a, b, c, a, c, d] : [a, b, d, b, c, d];
    if (flip) for (let i = 0; i < 6; i += 3) idx.push(t[i]!, t[i + 2]!, t[i + 1]!); else idx.push(...t);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = val[at(i, j, k)]! < 0;
    if (a !== val[at(i + 1, j, k)]! < 0) quad(vert[at(i, j - 1, k - 1)]!, vert[at(i, j, k - 1)]!, vert[at(i, j, k)]!, vert[at(i, j - 1, k)]!, !a);
    if (a !== val[at(i, j + 1, k)]! < 0) quad(vert[at(i - 1, j, k - 1)]!, vert[at(i - 1, j, k)]!, vert[at(i, j, k)]!, vert[at(i, j, k - 1)]!, !a);
    if (a !== val[at(i, j, k + 1)]! < 0) quad(vert[at(i - 1, j - 1, k)]!, vert[at(i, j - 1, k)]!, vert[at(i, j, k)]!, vert[at(i - 1, j, k)]!, !a);
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}

/** Writes the unit gradient into `out` and returns its length. */
export function grad(sdf: Sdf, x: number, y: number, z: number, e: number, out: V3): number {
  const gx = (sdf(x + e, y, z) - sdf(x - e, y, z)) / (2 * e), gy = (sdf(x, y + e, z) - sdf(x, y - e, z)) / (2 * e), gz = (sdf(x, y, z + e) - sdf(x, y, z - e)) / (2 * e);
  const l = Math.hypot(gx, gy, gz) || 1;
  out[0] = gx / l; out[1] = gy / l; out[2] = gz / l;
  return l;
}
