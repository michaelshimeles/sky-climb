// Helpers shared by the rails and freight sections: polar placement, prefabs, stencil lettering, swept rails, clods of torn-off ground.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Quaternion, TorusGeometry, Vector3,
} from 'three';
import type { ColliderDef, LightDef, ModelDef, SectionInfo, V3, VisualDef, WorldDef } from '../../../shared/types.ts';
import { Builder, type PieceOpts, type Rot } from '../../builder.ts';
import { MATERIALS, type MatDef, type MatName } from '../../materials.ts';

const D = Math.PI / 180;

/** Point at `deg` around the axis, `r` metres out. */
export const P = (deg: number, r: number, y: number): V3 => [Math.cos(deg * D) * r, y, Math.sin(deg * D) * r];

/** Frame on the ring: +X points away from the axis, +Z along the way round, +Y up. */
export const ring = (b: Builder, deg: number, r: number, y: number, fn: () => void): void => b.at(P(deg, r, y), -deg, fn);

/** Turn around Y, in degrees, that points +Z from `a` to `c`. */
export const heading = (a: V3, c: V3): number => Math.atan2(c[0] - a[0], c[2] - a[2]) / D;

export const mix = (a: V3, c: V3, f: number): V3 => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f];

// ---- prefabs ----

export interface Prefab { visuals: { geom: BufferGeometry; mat: MatName; tint: number; detail: boolean; m: Matrix4 }[]; colliders: ColliderDef[]; lights: LightDef[]; models: ModelDef[] }
const fract = (x: number) => x - Math.floor(x);

/** Joins pieces of one material and colour, with the same texture projection the renderer would give each of them. */
function weld(list: VisualDef[], mat: MatName, c: Vector3): BufferGeometry {
  let nv = 0, ni = 0;
  for (const v of list) { const n = v.geom.getAttribute('position').count; nv += n; ni += v.geom.index ? v.geom.index.count : n; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  const d: MatDef = MATERIALS[mat], q = new Vector3(), n = new Vector3(), size = new Vector3();
  let vo = 0, io = 0;
  for (const v of list) {
    const g = v.geom, G = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv');
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox!.getSize(size);
    const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
    const e = v.m.elements, rot = new Matrix4().extractRotation(v.m);
    const ox = fract(Math.sin(e[12]! * 12.9898 + e[13]! * 78.233 + e[14]! * 37.719) * 43758.5453), oy = fract(ox * 91.17);
    for (let i = 0; i < G.count; i++) {
      const k = vo + i;
      q.fromBufferAttribute(G, i); n.fromBufferAttribute(N, i);
      if (v.keepUv && U) { uv[k * 2] = U.getX(i); uv[k * 2 + 1] = U.getY(i); } else {
        const l = [q.x, q.y, q.z], ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        const main = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
        let a1 = main === 0 ? 2 : 0, a2 = main === 1 ? 2 : 1;
        if (d.grain) { const along = a1 === long ? a1 : a2 === long ? a2 : -1; if (along >= 0) { const other = along === a1 ? a2 : a1; if (d.grain === 'u') { a1 = along; a2 = other; } else { a1 = other; a2 = along; } } }
        uv[k * 2] = l[a1]! / d.scale + ox; uv[k * 2 + 1] = l[a2]! / d.scale + oy;
      }
      q.applyMatrix4(v.m); n.applyMatrix4(rot);
      pos[k * 3] = q.x - c.x; pos[k * 3 + 1] = q.y - c.y; pos[k * 3 + 2] = q.z - c.z;
      nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = vo + g.index.getX(i); else for (let i = 0; i < G.count; i++) idx[io++] = vo + i;
    vo += G.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3)); out.setAttribute('normal', new BufferAttribute(nor, 3)); out.setAttribute('uv', new BufferAttribute(uv, 2));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}

const boxes = new Map<string, BoxGeometry>();
function plain(s: Vector3): BoxGeometry { const k = s.toArray().map((x) => x.toFixed(3)).join(); let g = boxes.get(k); if (!g) boxes.set(k, (g = new BoxGeometry(s.x, s.y, s.z))); return g; }

/** Builds something once in its own space and welds it into one mesh per material and colour, ready to be placed any number of times. */
export function prefab(section: SectionInfo, fn: (b: Builder) => void): Prefab {
  const def = { sections: [section], colliders: [], visuals: [], models: [], movers: [], lights: [], triggers: [], route: [], routeStart: {}, spawn: { p: [0, 0, 0], yaw: 0 }, finish: { p: [0, 0, 0], r: 1 } } as WorldDef;
  fn(new Builder(def, section));
  const by = new Map<string, VisualDef[]>();
  for (const v of def.visuals) {
    // Thin bars do not need chamfered edges, and small parts do not need to be drawn from far away.
    if (!v.geom.boundingBox) v.geom.computeBoundingBox();
    const size = v.geom.boundingBox!.getSize(new Vector3()), [d0, d1, d2] = size.toArray().sort((x, y) => x - y) as V3;
    if (v.geom.getAttribute('position').count === 132 && !v.geom.index && d1 < 0.36 && d0 < 0.2) v.geom = plain(size);
    if (d1 * d2 < 0.3 || d1 < 0.1) v.detail = true;
 const k = `${v.mat}|${v.tint.getHex()}|${v.detail}`; let l = by.get(k); if (!l) by.set(k, (l = [])); l.push(v); }
  return {
    visuals: [...by.values()].map((l) => {
      const c = new Vector3();
      for (const v of l) c.add(new Vector3().setFromMatrixPosition(v.m));
      c.divideScalar(l.length);
      return { geom: weld(l, l[0]!.mat as MatName, c), mat: l[0]!.mat as MatName, tint: l[0]!.tint.getHex(), detail: l[0]!.detail, m: new Matrix4().makeTranslation(c) };
    }),
    colliders: def.colliders, lights: def.lights, models: def.models,
  };
}

/** Puts a prefab at `p` in the current frame. */
export function place(b: Builder, f: Prefab, p: V3 = [0, 0, 0], rot: Rot = 0, o: { solid?: boolean; lights?: boolean } = {}): void {
  b.at(p, rot, () => {
    for (const v of f.visuals) b.mesh(v.geom, v.mat, v.m, { tint: v.tint, detail: v.detail, keepUv: true });
    if (o.solid !== false) for (const c of f.colliders) b.collider(c.shape, c.p, new Quaternion(...c.q), c.surface, { bounce: c.bounce, belt: c.belt, noGrab: c.noGrab });
    if (o.lights !== false) for (const l of f.lights) b.light(l.p, l.color, l.size, l.power);
  });
}
/** Builds in place, welded. For one-off objects made of many small parts. */
export const weldHere = (b: Builder, fn: (b: Builder) => void, solid = true): void => place(b, prefab(b.section, fn), [0, 0, 0], 0, { solid });

// ---- lettering ----

const FONT: Record<string, string> = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010', G: '0E11101711110E',
  H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F', M: '111B1515111111', N: '11191513111111',
  O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E',
  V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111', Y: '11110A04040404', Z: '1F01020408101F', 0: '0E11131519110E', 1: '040C040404040E',
  2: '0E11010608101F', 3: '1E01010E01011E', 4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E',
  9: '0E11110F01020C', '-': '0000001F000000', '.': '00000000000404', '!': '04040404040004', '?': '0E110102040004', '^': '040E1504040404', '>': '0004021F020400',
  '<': '0004081F080400', ',': '00000000040408', "'": '04040800000000', '/': '01010204081010', ':': '00040400040400', '+': '0004041F040400',
};
const words = new Map<string, BufferGeometry>();
function wordGeom(text: string, h: number): BufferGeometry {
  const key = `${text}|${h}`; const have = words.get(key); if (have) return have;
  const s = h / 7, pos: number[] = [], x0 = -((text.length * 6 - 1) * s) / 2;
  [...text].forEach((ch, i) => {
    const f = FONT[ch]; if (!f) return;
    for (let row = 0; row < 7; row++) {
      const bits = parseInt(f.slice(row * 2, row * 2 + 2), 16);
      for (let c = 0; c < 5; c++) {
        if (!(bits & (16 >> c))) continue;
        let e = c; while (e < 4 && bits & (16 >> (e + 1))) e++;
        const l = x0 + (i * 6 + c) * s, r = x0 + (i * 6 + e + 1) * s, t = h / 2 - row * s, d = t - s;
        pos.push(l, d, 0, r, d, 0, r, t, 0, l, d, 0, r, t, 0, l, t, 0);
        c = e;
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  words.set(key, g);
  return g;
}
/** Stencil lettering, `h` metres tall, centred on `p` and facing +Z of the rotation. */
export function word(b: Builder, text: string, p: V3, rot: Rot, h: number, tint = 0xf0e6cc, mat: MatName = 'paint'): void {
  b.shape(wordGeom(text, h), p, mat, { rot, tint, detail: true, collide: 'none' });
}
export const wordWidth = (text: string, h: number) => ((text.length * 6 - 1) * h) / 7;

// ---- swept shapes ----

export interface Frame { p: Vector3; x: Vector3; y: Vector3; z: Vector3 }
export interface Path { len: number; at(s: number): Frame; pt(s: number, side?: number, lift?: number): V3; /** Distance along the path of the point nearest to `p`. */ near(p: V3): number }

/** Smooth path through points. `up` gives the roll: the default keeps it level. */
export function path(pts: V3[], up?: (f: number) => Vector3): Path {
  const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  const len = c.getLength();
  const at = (s: number): Frame => {
    const f = Math.max(0, Math.min(1, s / len));
    const p = c.getPointAt(f), z = c.getTangentAt(f);
    const x = new Vector3().crossVectors(up ? up(f) : new Vector3(0, 1, 0), z).normalize();
    const y = new Vector3().crossVectors(z, x);
    // Past the ends the path runs on straight.
    if (s < 0) p.addScaledVector(z, s); else if (s > len) p.addScaledVector(z, s - len);
    return { p, x, y, z };
  };
  const near = (p: V3) => { let best = 0, d = Infinity; for (let i = 0; i <= 400; i++) { const q = c.getPointAt(i / 400), e = Math.hypot(q.x - p[0], (q.y - p[1]) * 0.5, q.z - p[2]); if (e < d) { d = e; best = i / 400; } } return best * len; };
  return { len, at, near, pt: (s, side = 0, lift = 0) => { const f = at(s); const v = f.p.addScaledVector(f.x, side).addScaledVector(f.y, lift); return [v.x, v.y, v.z]; } };
}
export const quatOf = (f: Frame) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(f.x, f.y, f.z));

/** Pulls a closed outline along frames. Outline points run anticlockwise seen with +Z toward the viewer. */
export function sweep(outline: [number, number][], frames: Frame[], origin: Vector3): BufferGeometry {
  const pos: number[] = [];
  const at = (f: Frame, o: [number, number]) => new Vector3().copy(f.p).addScaledVector(f.x, o[0]).addScaledVector(f.y, o[1]).sub(origin);
  const n = outline.length;
  const put = (...v: Vector3[]) => { for (const a of v) pos.push(a.x, a.y, a.z); };
  for (let i = 0; i + 1 < frames.length; i++) for (let k = 0; k < n; k++) {
    const a = at(frames[i]!, outline[k]!), c = at(frames[i]!, outline[(k + 1) % n]!), d = at(frames[i + 1]!, outline[k]!), e = at(frames[i + 1]!, outline[(k + 1) % n]!);
    put(a, e, d, a, c, e);
  }
  const caps: [Frame, boolean][] = [[frames[0]!, false], [frames[frames.length - 1]!, true]];
  for (const [f, last] of caps) for (let k = 1; k + 1 < n; k++) { const a = at(f, outline[0]!), c = at(f, outline[k]!), d = at(f, outline[k + 1]!); if (last) put(a, c, d); else put(a, d, c); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  return g;
}

/** A lump of ground torn off with whatever stood on it: flat top, ragged underside. `p` is the middle of the top. */
export function clod(b: Builder, p: V3, rx: number, rz: number, depth: number, o: { top?: MatName; under?: MatName; topTint?: number; underTint?: number; sides?: number; solid?: boolean; rot?: number } = {}): void {
  const n = o.sides ?? 13, rings = 3;
  const edge: V3[][] = [];
  const wob = Array.from({ length: n }, () => b.range(0.93, 1.04));
  for (let r = 0; r <= rings; r++) {
    const f = r / rings, shrink = r === 0 ? 1 : Math.pow(1 - f, 0.62) * 0.98 + 0.1;
    edge.push(Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, w = wob[i]! * shrink * (r === 0 ? 1 : b.range(0.82, 1.1));
      return [Math.cos(a) * rx * w, r === 0 ? 0 : -depth * (f * 0.92 + b.range(-0.1, 0.1)), Math.sin(a) * rz * w] as V3;
    }));
  }
  const geo = (tris: V3[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(tris.flat()), 3)); g.computeVertexNormals(); return g; };
  const top: V3[] = [], under: V3[] = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; top.push([0, 0, 0], edge[0]![j]!, edge[0]![i]!); }
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = edge[r]![i]!, c = edge[r]![j]!, d = edge[r + 1]![i]!, e = edge[r + 1]![j]!;
    under.push(a, c, e, a, e, d);
  }
  for (let i = 0; i < n; i++) under.push([0, -depth * 1.04, 0], edge[rings]![i]!, edge[rings]![(i + 1) % n]!);
  const mt = o.top ?? 'grass', mu = o.under ?? 'dirt';
  b.shape(geo(top), p, mt, { tint: o.topTint, rot: o.rot, collide: 'none' });
  b.shape(geo(under), p, mu, { tint: o.underTint, rot: o.rot, collide: 'none' });
  if (o.solid !== false) b.collider({ t: 'hull', pts: new Float32Array(edge.flat(2)) }, p, o.rot ?? 0, MATERIALS[mt].surface);
}

/** Chain of real links between two points. Scenery only. */
export function chain(b: Builder, a: V3, c: V3, size = 0.16, tint = 0x4a4642): void {
  const A = new Vector3(...a), dir = new Vector3(...c).sub(A), len = dir.length(); dir.normalize();
  const pitch = size * 1.25, n = Math.max(1, Math.round(len / pitch));
  const link = links.get(size) ?? new TorusGeometry(size * 0.5, size * 0.13, 4, 7).scale(0.72, 1.12, 1); links.set(size, link);
  const q0 = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir), turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  weldHere(b, (t) => {
    for (let i = 0; i < n; i++) t.mesh(link, 'steel', new Matrix4().compose(A.clone().addScaledVector(dir, (i + 0.5) * (len / n)), i % 2 ? q0.clone().multiply(turn) : q0, new Vector3(1, len / n / pitch, 1)), { tint });
  }, false);
}
const links = new Map<number, BufferGeometry>();

/** Taut wire. Scenery only. */
export const wire = (b: Builder, a: V3, c: V3, r = 0.03, tint = 0x2a2a2e): void => b.rod(a, c, r, 'paint', { tint, solid: false, segs: 5 });

export type Opts = PieceOpts;
