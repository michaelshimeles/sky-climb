// Container port objects: containers, conveyors, a forklift, nets, buoys, an anchor, a propeller. Origins sit on the floor unless noted.
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { Builder, Rot } from '../../builder.ts';
import type { MatName } from '../../materials.ts';
import { clod, heading, mix, prefab, place, weldHere, word, type Prefab } from '../rails/kit.ts';

/** Freight palette: faded blue, teal, ochre and white. The accent is hi-vis lime. */
export const F = {
  blue: 0x6d9cc6, teal: 0x52b0a8, ochre: 0xf4bf52, white: 0xf3eee2, lime: 0xd6ee54, dark: 0x34383e, iron: 0x6e7478, steel: 0xc4cace, rubber: 0x2c2e32, wood: 0xffecd2, rope: 0xd8c49a, bronze: 0xd9a55a, glow: 0xfff0c8,
} as const;
export const BOX = { w: 2.6, h: 2.9, floor: 0.17, long: 12.2, short: 6.1 } as const;

export interface ContainerOpts { len?: number; tint: number; front?: 'open' | 'shut' | 'ajar'; back?: 'open' | 'shut' | 'ajar'; name?: string; code?: string; ink?: number; reefer?: boolean }
const made = new Map<string, Prefab>();
/** Shipping container along Z, bottom centre at `p`. Open ends can be run through. */
export function container(b: Builder, p: V3, rot: Rot, o: ContainerOpts): void {
  const key = JSON.stringify([b.section.id, o]);
  let f = made.get(key); if (!f) made.set(key, (f = prefab(b.section, (t) => containerParts(t, o))));
  place(b, f, p, rot);
}
function containerParts(b: Builder, o: ContainerOpts): void {
  const L = o.len ?? BOX.short, { w, h } = BOX, n = Math.round(L / 2.05), t = o.tint, ink = o.ink ?? (t === F.white ? 0x3f6f9e : F.white);
  const frame = { tint: t, solid: false, chamfer: 0.02 } as const, closed = (o.front ?? 'shut') === 'shut' && ((o.back ?? 'shut') === 'shut' || !!o.reefer);
  if (closed) b.collider({ t: 'box', h: [w / 2, h / 2, L / 2] }, [0, h / 2, 0], 0, 'metal');
  b.slab([0, BOX.floor, 0], [w - 0.16, 0.1, L - 0.1], 'plywood', { tint: 0xffe8cc, solid: false }); if (!closed) b.collider({ t: 'box', h: [w / 2, BOX.floor / 2, L / 2] }, [0, BOX.floor / 2, 0], 0, 'wood');
  for (let i = 0; i < n; i++) {
    const z = ((i + 0.5) / n - 0.5) * (L - 0.24), d = (L - 0.24) / n;
    for (const s of [-1, 1]) b.box([s * (w / 2 - 0.06), h / 2, z], [0.05, h - 0.3, d], 'container', { tint: t, solid: false, chamfer: 0 });
    b.box([0, h - 0.07, z], [w - 0.2, 0.05, d], 'container', { tint: t, solid: false, chamfer: 0 });
    b.box([0, 0.06, z], [w - 0.2, 0.1, 0.12], 'paint', { tint: F.dark, solid: false, chamfer: 0 });
  }
  for (const s of [-1, 1]) {
    if (!closed) b.collider({ t: 'box', h: [0.05, h / 2, L / 2] }, [s * (w / 2 - 0.05), h / 2, 0], 0, 'metal');
    b.box([s * (w / 2 - 0.06), h - 0.09, 0], [0.12, 0.16, L], 'paint', frame); b.box([s * (w / 2 - 0.06), 0.1, 0], [0.12, 0.2, L], 'paint', frame);
    for (const e of [-1, 1]) {
      b.box([s * (w / 2 - 0.08), h / 2, e * (L / 2 - 0.08)], [0.16, h, 0.16], 'paint', frame);
      for (const y of [0.08, h - 0.08]) b.box([s * (w / 2 - 0.085), y, e * (L / 2 - 0.09)], [0.2, 0.18, 0.21], 'paint', { tint: F.iron, solid: false });
    }
  }
  if (!closed) b.collider({ t: 'box', h: [w / 2, 0.05, L / 2] }, [0, h - 0.05, 0], 0, 'metal');
  for (const e of [-1, 1]) {
    b.box([0, h - 0.09, e * (L / 2 - 0.07)], [w, 0.18, 0.14], 'paint', frame); b.box([0, 0.08, e * (L / 2 - 0.07)], [w, 0.16, 0.14], 'paint', frame);
    const mode = (e > 0 ? o.front : o.back) ?? 'shut';
    if (o.reefer && e < 0) { reeferEnd(b, -L / 2, w, h); if (!closed) b.collider({ t: 'box', h: [w / 2, h / 2, 0.08] }, [0, h / 2, -L / 2 + 0.08], 0, 'metal'); continue; }
    const lw = w / 2 - 0.12;
    for (const s of [-1, 1]) {
      // Each door leaf turns on its corner post.
      const turn = mode === 'shut' ? 0 : mode === 'open' ? 262 : 118 + (s > 0 ? 20 : 0);
      b.at([s * (w / 2 - 0.1), h / 2, e * (L / 2 - 0.02)], [0, e * s * turn, 0], () => {
        b.box([-s * lw / 2, 0, 0], [lw, h - 0.36, 0.05], 'container', { tint: t, solid: false, chamfer: 0 });
        for (const y of [-1, 1]) b.box([-s * lw / 2, y * (h / 2 - 0.22), 0], [lw, 0.1, 0.08], 'paint', frame);
        for (const k of [0.3, 0.75]) { b.rod([-s * lw * k, -h / 2 + 0.2, e * 0.07], [-s * lw * k, h / 2 - 0.2, e * 0.07], 0.025, 'steel', { tint: F.steel, detail: true, segs: 6 }); b.box([-s * lw * k - s * 0.12, -0.25, e * 0.09], [0.3, 0.05, 0.03], 'steel', { tint: F.steel, detail: true }); }
        if (mode === 'ajar') b.collider({ t: 'box', h: [lw / 2, h / 2 - 0.2, 0.04] }, [-s * lw / 2, 0, 0], 0, 'metal');
      });
    }
    if (mode === 'shut' && !closed) b.collider({ t: 'box', h: [w / 2, h / 2, 0.05] }, [0, h / 2, e * (L / 2 - 0.05)], 0, 'metal');
  }
  for (const s of [-1, 1]) {
    if (o.name) word(b, o.name, [s * (w / 2 - 0.028), h * 0.56, 0], s * 90, Math.min(0.85, ((o.front === 'open' || o.back === 'open' ? L - 2.7 : L * 0.8) * 7) / (o.name.length * 6)), ink);
    if (o.code) word(b, o.code, [s * (w / 2 - 0.028), h - 0.42, s * -(L / 2 - 2.1)], s * 90, 0.17, ink);
  }
}
function reeferEnd(b: Builder, z: number, w: number, h: number): void {
  b.box([0, h / 2, z + 0.1], [w - 0.3, h - 0.3, 0.12], 'paint', { tint: F.white, solid: false });
  b.box([0, 0.7, z + 0.02], [w - 0.7, 0.8, 0.08], 'paint', { tint: F.dark, solid: false }); for (let i = 0; i < 6; i++) b.box([0, 0.38 + i * 0.13, z - 0.03], [w - 0.8, 0.05, 0.05], 'paint', { tint: F.steel, detail: true });
  b.rod([-0.5, 1.75, z + 0.06], [-0.5, 1.75, z - 0.05], 0.42, 'paint', { tint: F.dark, solid: false, segs: 20 }); for (let i = 0; i < 5; i++) b.box([-0.5, 1.75, z - 0.06], [0.76, 0.12, 0.02], 'paint', { tint: F.steel, detail: true, rot: [0, 0, i * 36] });
  b.box([0.6, 1.8, z + 0.01], [0.7, 0.9, 0.08], 'paint', { tint: F.steel, solid: false }); b.box([0.6, 2.0, z - 0.04], [0.4, 0.2, 0.03], 'glow', { tint: 0x9dff8a, solid: false, chamfer: 0 });
}

/** Wooden pallet, top centre at `p`. */
export function pallet(b: Builder, p: V3, rot: Rot = 0, tint: number = F.wood, w = 1.4): void {
  b.at(p, rot, () => {
    for (let i = 0; i < 6; i++) b.slab([0, 0, (-0.42 + i * 0.168) * w], [w, 0.03, 0.13 * w], 'planks', { tint, solid: false, chamfer: 0 });
    for (const x of [-0.44, 0, 0.44]) b.slab([x * w, -0.03, 0], [0.12, 0.11, w * 0.97], 'beam', { tint, solid: false, chamfer: 0 });
    b.collider({ t: 'box', h: [w / 2, 0.075, w * 0.485] }, [0, -0.075, 0], 0, 'wood');
  });
}
/** Pile of pallets standing on `p`. */
export function palletPile(b: Builder, p: V3, n: number, rot = 0, w = 1.5): void {
  weldHere(b, (t) => t.at(p, rot, () => {
    for (let i = 0; i < n; i++) t.at([t.range(-0.05, 0.05), (i + 1) * 0.145, t.range(-0.05, 0.05)], t.range(-4, 4), () => {
      for (let k = 0; k < 6; k++) t.slab([0, 0, (-0.42 + k * 0.168) * w], [w, 0.03, 0.13 * w], 'planks', { tint: i % 2 ? F.wood : 0xe8d2b8, solid: false, chamfer: 0 });
      for (const x of [-0.44, 0, 0.44]) t.slab([x * w, -0.03, 0], [0.12, 0.11, w * 0.97], 'beam', { tint: 0xe8d2b8, solid: false, chamfer: 0 });
    });
    t.collider({ t: 'box', h: [w / 2, n * 0.0725, w * 0.49] }, [0, n * 0.0725, 0], 0, 'wood');
  }));
}

/** Belt conveyor from `a` to `c` (middle of the belt at each end). `speed` is along the belt, `cross` pushes to +X. */
export function conveyor(b: Builder, a: V3, c: V3, w: number, speed: number, o: { cross?: number; legs?: number; tint?: number } = {}): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), pitch = (-Math.asin((c[1] - a[1]) / len) * 180) / Math.PI, yaw = heading(a, c), t0 = o.tint ?? F.ochre;
  b.at(a, [pitch, yaw, 0], () => {
    b.collider({ t: 'box', h: [w / 2, 0.12, len / 2] }, [0, -0.12, len / 2], 0, 'plastic', { belt: [o.cross ?? 0, 0, speed] });
    weldHere(b, (t) => {
      t.slab([0, 0, len / 2], [w - 0.06, 0.05, len], 'asphalt', { tint: 0x9c9ca6, solid: false, chamfer: 0 }); t.slab([0, -0.3, len / 2], [w - 0.06, 0.04, len], 'plastic', { tint: F.rubber, solid: false, chamfer: 0 });
      const dir = o.cross ? [Math.sign(o.cross), 0] : [0, Math.sign(speed)], n = Math.floor(len / 0.95);
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const z = ((i + 0.5) * len) / n;
        if (o.cross) { if (i % 2) continue; for (const x of [-0.75, 0.55]) t.box([dir[0]! * x, 0.006, z + s * 0.24], [0.72, 0.012, 0.13], 'paint', { tint: F.lime, solid: false, chamfer: 0, rot: s * dir[0]! * 40 }); }
        else t.box([s * w * 0.14, 0.006, z], [w * 0.34, 0.012, 0.11], 'paint', { tint: F.lime, solid: false, chamfer: 0, rot: s * dir[1]! * 32 });
      }
      for (const s of [-1, 1]) { // frames, with the roller ends showing
        t.box([s * (w / 2 + 0.05), -0.16, len / 2], [0.09, 0.3, len + 0.2], 'paint', { tint: t0, solid: false });
        for (let z = 0.3; z < len; z += 0.62) t.rod([s * (w / 2 + 0.08), -0.14, z], [s * (w / 2 + 0.14), -0.14, z], 0.07, 'steel', { tint: F.steel, detail: true, segs: 8 });
      }
      for (const z of [0, len]) t.rod([-w / 2, -0.16, z], [w / 2, -0.16, z], 0.17, 'steel', { tint: 0x9aa0a4, solid: false, segs: 14 });
      t.box([w / 2 + 0.36, -0.3, len - 0.5], [0.5, 0.42, 0.7], 'paint', { tint: F.teal, solid: false }); t.rod([w / 2 + 0.1, -0.16, len - 0.02], [w / 2 + 0.5, -0.16, len - 0.02], 0.12, 'steel', { tint: F.iron, solid: false });
    });
  });
  // Legs stand straight whatever the slope
  const k = o.legs ?? 2, side = new Vector3(Math.cos((yaw * Math.PI) / 180), 0, -Math.sin((yaw * Math.PI) / 180));
  for (let i = 0; i < k; i++) {
    const q = mix(a, c, (i + 0.5) / k), at = (s: number, d: number): V3 => [q[0] + side.x * s, q[1] + d, q[2] + side.z * s];
    for (const s of [-1, 1]) b.rod(at(s * (w / 2 - 0.1), -0.3), at(s * (w / 2 + 0.25), -2.6), 0.07, 'paint', { tint: t0, solid: false, segs: 8 }); b.rod(at(-w / 2 - 0.1, -1.6), at(w / 2 + 0.1, -1.6), 0.05, 'paint', { tint: t0, solid: false, segs: 6 });
    clod(b, at(0, -2.5), w * 0.62, 0.9, 1.1, { top: 'concrete', under: 'dirt', sides: 8, solid: false });
  }
}

/** Forklift without its carriage (that part moves). Forks point along +Z, wheels on y = 0. */
export function forklift(b: Builder): void {
  const O = F.ochre;
  b.box([0, 0.75, -0.9], [1.5, 0.8, 1.3], 'paint', { tint: O, chamfer: 0.1 }); b.box([0, 0.72, -1.7], [1.5, 0.95, 0.5], 'paint', { tint: F.dark, chamfer: 0.12 }); b.box([0, 0.5, 0.2], [1.4, 0.4, 1.1], 'paint', { tint: O });
  b.box([0, 1.28, -0.85], [0.66, 0.16, 0.6], 'cloth', { tint: 0x4a4e54, solid: false }); b.box([0, 1.62, -1.14], [0.62, 0.6, 0.14], 'cloth', { tint: 0x4a4e54, solid: false, rot: [-8, 0, 0] });
  b.rod([0, 0.9, 0.35], [0, 1.45, 0.05], 0.035, 'paint', { tint: F.dark, solid: false }); b.at([0, 1.45, 0.05], [62, 0, 0], () => b.mesh(new TorusGeometry(0.2, 0.025, 6, 16).rotateX(Math.PI / 2), 'plastic', new Matrix4(), { tint: F.dark, detail: true }));
  for (const x of [-0.66, 0.66]) { b.rod([x, 0.7, 0.55], [x, 2.35, 0.2], 0.05, 'paint', { tint: F.dark, solid: false }); b.rod([x, 1.1, -1.4], [x, 2.35, -1.2], 0.05, 'paint', { tint: F.dark, solid: false }); }
  for (let i = 0; i < 6; i++) b.box([0, 2.37, -1.1 + i * 0.24], [1.44, 0.05, 0.1], 'paint', { tint: F.dark, solid: false }); b.collider({ t: 'box', h: [0.72, 0.04, 0.7] }, [0, 2.37, -0.5], 0, 'metal');
  b.disc([0.45, 2.62, -1.05], 0.09, 0.2, 'glow', { tint: 0xffb43c, solid: false }); b.light([0.45, 2.56, -1.05], 0xffb43c, 0.5, 0.2);
  for (const s of [-1, 1]) for (const [z, r] of [[0.45, 0.38], [-1.35, 0.32]] as const) { b.rod([s * 0.55, r, z], [s * 0.84, r, z], r, 'plastic', { tint: F.rubber, solid: false, segs: 20 }); b.rod([s * 0.83, r, z], [s * 0.86, r, z], r * 0.55, 'paint', { tint: F.white, solid: false, segs: 14 }); }
  word(b, 'LIFTY', [0.755, 0.8, -0.9], 90, 0.22, F.dark); word(b, 'LIFTY', [-0.755, 0.8, -0.9], -90, 0.22, F.dark);
}

/** Cargo net from the bottom edge `a` to the top edge `c`, walked up as a slope. */
export function net(b: Builder, a: V3, c: V3, w: number): void {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), pitch = (-Math.asin((c[1] - a[1]) / len) * 180) / Math.PI;
  b.at(a, [pitch, heading(a, c), 0], () => {
    b.collider({ t: 'box', h: [w / 2, 0.06, len / 2] }, [0, -0.06, len / 2], 0, 'cloth');
    weldHere(b, (t) => {
      const nx = Math.round(w / 0.42), nz = Math.round(len / 0.42), sag = (x: number, z: number) => -0.05 * Math.sin((z / len) * Math.PI) * Math.cos((x / w) * Math.PI);
      for (let i = 0; i <= nx; i++) for (let k = 0; k < nz; k += 2) { const x = (i / nx - 0.5) * w, z0 = (k / nz) * len, z1 = (Math.min(nz, k + 2) / nz) * len; t.rod([x, sag(x, z0), z0], [x, sag(x, z1), z1], i % nx ? 0.028 : 0.05, 'cloth', { tint: F.rope, solid: false, segs: 5 }); }
      for (let k = 0; k <= nz; k++) { const z = (k / nz) * len; t.rod([-w / 2, sag(w / 2, z), z], [w / 2, sag(w / 2, z), z], k % nz ? 0.028 : 0.05, 'cloth', { tint: k % 5 === 2 ? F.lime : F.rope, solid: false, segs: 5 }); }
      for (const z of [0, len]) t.rod([-w / 2 - 0.25, 0, z], [w / 2 + 0.25, 0, z], 0.07, 'steel', { tint: F.steel, solid: false, segs: 8 });
    });
  });
}

/** Mooring buoy, top centre at the origin. Used inside a mover. */
export function buoy(b: Builder, tint: number, r = 1.1): void {
  b.disc([0, 0, 0], r, 1, 'paint', { tint, segs: 24 }); b.disc([0, 0.012, 0], r * 0.86, 0.02, 'planks', { tint: 0xfff2e0, solid: false, segs: 24 }); b.disc([0, -0.3, 0], r + 0.03, 0.3, 'paint', { tint: F.white, solid: false, segs: 24 });
  b.disc([0, -1, 0], r, 0.9, 'rust', { tint: 0x9fb0a8, rBottom: r * 0.3, solid: false, segs: 24 }); b.disc([0, -0.82, 0], r + 0.1, 0.16, 'plastic', { tint: F.rubber, solid: false, segs: 24 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; b.box([Math.cos(a) * r, -0.12, Math.sin(a) * r], [0.12, 0.2, 0.12], 'steel', { tint: F.steel, detail: true }); }
  b.rod([0, -1.9, 0], [0, -3.6, 0], 0.05, 'steel', { tint: 0x8a8f92, solid: false, segs: 6 });
}

/** Ship's anchor hanging from its ring. The origin is the middle of the crown (bottom); arms along Z, stock along X near the top. */
export const ANCHOR = { arm: 0.7, stock: 2.7, top: 4.3 } as const;
export function anchorIron(b: Builder): void {
  const T = 0x8f979c;
  b.plank([0, 0, 0], [0, 3.9, 0], 0.36, 0.36, 'rust', { tint: T }); b.box([0, 0.02, 0], [0.6, 0.6, 0.8], 'rust', { tint: T, chamfer: 0.1 });
  for (const s of [-1, 1]) {
    b.plank([0, 0.28, s * 0.2], [0, 0.5, s * 1.4], 0.44, 0.34, 'rust', { tint: T }); b.plank([0, 0.5, s * 1.35], [0, 1.3, s * 2.15], 0.36, 0.3, 'rust', { tint: T, solid: false });
    b.collider({ t: 'box', h: [0.22, 0.15, 0.35] }, [0, 0.62, s * 1.75], [s > 0 ? -45 : 45, 0, 0], 'metal');
    // Fluke
    const g = new BufferGeometry(), v: V3[] = [[0, 1.75, s * 2.35], [-0.62, 0.9, s * 1.6], [0.62, 0.9, s * 1.6], [0, 0.55, s * 1.5], [0, 1.0, s * 1.95]];
    g.setAttribute('position', new BufferAttribute(new Float32Array([[0, 1, 3], [0, 3, 2], [0, 4, 1], [0, 2, 4], [1, 4, 3], [2, 3, 4]].flatMap((t) => (s > 0 ? t : [t[0]!, t[2]!, t[1]!]).flatMap((i) => v[i]!))), 3)); g.computeVertexNormals();
    b.shape(g, [0, 0, 0], 'rust', { tint: T, collide: 'none' });
  }
  b.box([0, ANCHOR.stock - 0.2, 0], [3.8, 0.4, 0.46], 'beam', { tint: 0xffe6cc }); for (const x of [-1.55, -0.7, 0.7, 1.55]) b.box([x, ANCHOR.stock - 0.2, 0], [0.12, 0.44, 0.5], 'rust', { tint: F.iron, solid: false });
  b.mesh(new TorusGeometry(0.34, 0.07, 8, 18), 'rust', new Matrix4().makeTranslation(0, 4.2, 0), { tint: T });
}

/** Bronze propeller lying flat, blades around Y. The top of the blades is near y = 0. */
export function propeller(b: Builder, R: number, n = 4): void {
  const U = 9, W = 5;
  const blade = (): { g: BufferGeometry; hull: Float32Array } => {
    const pos: number[] = [], P = (u: number, w: number, top: boolean): V3 => {
      const f = u / U, x = 0.55 + f * (R - 0.55), half = (0.42 + 1.05 * Math.sin(Math.min(1, f * 1.12) * Math.PI * 0.62)) * (f > 0.9 ? 0.72 : 1), k = (w / W) * 2 - 1, pitch = 0.34 * (1 - f * 0.62), th = 0.1 * (1 - k * k) * (1 - f * 0.55) + 0.02;
      return [x, -Math.sin(pitch) * k * half - 0.1 + (top ? th : -th), Math.cos(pitch) * k * half + f * f * 0.5];
    };
    for (let u = 0; u < U; u++) for (let w = 0; w < W; w++) for (const top of [true, false]) { const a = P(u, w, top), c = P(u + 1, w, top), d = P(u + 1, w + 1, top), e = P(u, w + 1, top); if (top) pos.push(...a, ...d, ...c, ...a, ...e, ...d); else pos.push(...a, ...c, ...d, ...a, ...d, ...e); }
    for (let u = 0; u < U; u++) for (const w of [0, W]) { const a = P(u, w, true), c = P(u + 1, w, true), d = P(u + 1, w, false), e = P(u, w, false); if (w) pos.push(...a, ...d, ...c, ...a, ...e, ...d); else pos.push(...a, ...c, ...d, ...a, ...d, ...e); }
    for (let w = 0; w < W; w++) { const a = P(U, w, true), c = P(U, w + 1, true), d = P(U, w + 1, false), e = P(U, w, false); pos.push(...a, ...c, ...d, ...a, ...d, ...e); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
    const h: number[] = []; for (let u = 0; u <= U; u += 3) for (const w of [0, 2, 3, W]) for (const top of [true, false]) h.push(...P(u, w, top));
    return { g, hull: new Float32Array(h) };
  };
  const { g, hull } = blade();
  for (let i = 0; i < n; i++) b.at([0, 0, 0], (i / n) * 360, () => { b.mesh(g, 'brass', new Matrix4(), { tint: i % 2 ? F.bronze : 0xe2b066 }); b.collider({ t: 'hull', pts: hull }, [0, 0, 0], new Quaternion(), 'metal'); });
  b.disc([0, 0.32, 0], 0.62, 0.9, 'brass', { tint: 0xc99448, rBottom: 0.78, segs: 24 }); b.disc([0, 0.66, 0], 0.2, 0.36, 'brass', { tint: 0xc99448, rBottom: 0.6, solid: false, segs: 24 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.disc([Math.cos(a) * 0.46, 0.4, Math.sin(a) * 0.46], 0.06, 0.1, 'steel', { tint: F.steel, detail: true }); }
  b.rod([0, -0.5, 0], [0, -3.4, 0], 0.3, 'steel', { tint: 0x9aa0a4, solid: false, segs: 16 });
}

/** Crane paint. The joints are where the rust gets in. */
export const WORN: MatName = 'paint';

/** Box girder with stiffeners, `p` and `q` on the middle of its top. */
export function beam(b: Builder, p: V3, q: V3, w: number, h: number, tint: number, o: { solid?: boolean; ribs?: number } = {}): void {
  b.plank(p, q, w, h, WORN, { tint, solid: o.solid, chamfer: 0.04 });
  const n = o.ribs ?? Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 2.2), pitch = (-Math.asin((q[1] - p[1]) / Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])) * 180) / Math.PI;
  for (let i = 1; i < n; i++) { const m = mix(p, q, i / n); b.at(m, [Math.abs(pitch) > 89 ? pitch : pitch, Math.abs(pitch) > 89 ? 0 : heading(p, q), 0], () => b.box([0, -h / 2, 0], [w + 0.05, h + 0.05, 0.12], 'rust', { tint: 0xbfe8e2, detail: true, chamfer: 0 })); }
}

/** A gull that has seen it all. */
export function gull(b: Builder, p: V3, rot: number): void {
  weldHere(b, (t) => t.at(p, rot, () => {
    t.ball([0, 0.2, 0], 0.12, 'paint', { tint: 0xf6f4ee, solid: false, segs: 10 }); t.rod([0, 0.21, -0.02], [0, 0.23, -0.27], 0.1, 'paint', { tint: 0xa8b2ba, solid: false, r2: 0.02, segs: 8 }); t.ball([0, 0.36, 0.1], 0.075, 'paint', { tint: 0xf6f4ee, solid: false, segs: 10 }); t.rod([0, 0.27, 0.05], [0, 0.35, 0.1], 0.06, 'paint', { tint: 0xf6f4ee, solid: false, segs: 8 });
    t.rod([0, 0.35, 0.16], [0, 0.33, 0.25], 0.022, 'paint', { tint: 0xe6a93a, solid: false, r2: 0.006, segs: 6 }); for (const s of [-1, 1]) { t.rod([s * 0.045, 0, 0], [s * 0.045, 0.12, 0], 0.01, 'paint', { tint: 0xe6a93a, detail: true, segs: 4 }); t.ball([s * 0.055, 0.38, 0.14], 0.012, 'paint', { tint: 0x111111, detail: true, segs: 5 }); }
  }), false);
}

/** Oil drum standing on `p`. */
export function drum(b: Builder, p: V3, tint: number): void {
  weldHere(b, (t) => t.at(p, 0, () => {
    t.disc([0, 0.9, 0], 0.3, 0.9, 'rust', { tint, segs: 20 }); for (const y of [0.02, 0.31, 0.62, 0.92]) t.disc([0, y, 0], 0.318, 0.035, 'paint', { tint, solid: false, segs: 20 }); t.disc([0.14, 0.925, 0.08], 0.05, 0.03, 'steel', { tint: F.steel, solid: false }); t.rod([0, 0.42, 0.29], [0, 0.52, 0.31], 0.1, 'paint', { tint: F.white, detail: true });
  }));
}
/** Slatted packing case standing on `p`. */
export function crate(b: Builder, p: V3, size: V3, rot = 0, o: { solid?: boolean; tint?: number } = {}): void {
  const [w, h, d] = size, t0 = o.tint ?? 0xffe2b8;
  weldHere(b, (t) => t.at(p, rot, () => {
    t.box([0, h / 2, 0], [w - 0.06, h - 0.06, d - 0.06], 'plywood', { tint: t0, solid: false, chamfer: 0 }); t.collider({ t: 'box', h: [w / 2, h / 2, d / 2] }, [0, h / 2, 0], 0, 'wood');
    for (const s of [-1, 1]) {
      for (const y of [0.06, h - 0.06]) { t.box([0, y, s * (d / 2 - 0.02)], [w, 0.12, 0.05], 'finewood', { tint: 0xffe6c4, solid: false, chamfer: 0 }); t.box([s * (w / 2 - 0.02), y, 0], [0.05, 0.12, d], 'finewood', { tint: 0xffe6c4, solid: false, chamfer: 0 }); }
      for (const k of [-1, 1]) { t.box([k * (w / 2 - 0.06), h / 2, s * (d / 2 - 0.02)], [0.12, h, 0.05], 'finewood', { tint: 0xffe6c4, solid: false, chamfer: 0 }); t.box([s * (w / 2 - 0.02), h / 2, k * (d / 2 - 0.06)], [0.05, h, 0.12], 'finewood', { tint: 0xffe6c4, solid: false, chamfer: 0 }); }
      t.plank([-w / 2 + 0.1, 0.1, s * (d / 2 - 0.02)], [w / 2 - 0.1, h - 0.1, s * (d / 2 - 0.02)], 0.05, 0.1, 'finewood', { tint: 0xffe6c4, solid: false, chamfer: 0 });
      word(t, s > 0 ? '^ ^' : 'FRAGILE', [0, h * 0.42, s * (d / 2 + 0.008)], s > 0 ? 0 : 180, Math.min(0.2, w * 0.12), F.dark);
    }
    for (let i = 0; i < 5; i++) t.slab([0, h, (i / 4 - 0.5) * (d - 0.16)], [w, 0.04, (d / 5) * 0.9], 'finewood', { tint: 0xffe6c4, solid: false, chamfer: 0 });
  }), o.solid !== false);
}
