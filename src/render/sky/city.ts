// The worn city around the tower, from 150 m out to the hills on the horizon. Laid out once from a seed and merged into a few big meshes.
import * as THREE from 'three';
import { SKY_GLSL } from './look.ts';
import { seeded } from './noise.ts';

/** Half the width of the part covered by the street map, in metres. */
const HALF = 1000, MAP = 2048, INNER = 150;
const TAU = Math.PI * 2;

// Streets are straight in plan space and bent into the world, in the same way here and in the shader that drives the cars.
const bend = (u: number, v: number): [number, number] => [
  u + 26 * Math.sin(v * 0.0061 + 1.1) + 12 * Math.sin((u + v) * 0.0083),
  v + 24 * Math.sin(u * 0.0057 + 0.4) + 10 * Math.sin((u - v) * 0.0091 + 2),
];
const BEND_GLSL = 'vec2 bend( vec2 p ) { return p + vec2( 26.0 * sin( p.y * 0.0061 + 1.1 ) + 12.0 * sin( ( p.x + p.y ) * 0.0083 ), 24.0 * sin( p.x * 0.0057 + 0.4 ) + 10.0 * sin( ( p.x - p.y ) * 0.0091 + 2.0 ) ); }\n';
const RIVER_HALF = 23;
const riverZ = (x: number) => -390 + 105 * Math.sin(x * 0.0045 + 0.6) + 34 * Math.sin(x * 0.011 + 2);
const riverDist = (x: number, z: number) => { const s = 105 * 0.0045 * Math.cos(x * 0.0045 + 0.6) + 34 * 0.011 * Math.cos(x * 0.011 + 2); return Math.abs(z - riverZ(x)) / Math.sqrt(1 + s * s); };
const RIVER_GLSL = /* glsl */`
float riverDist( vec2 p ) {
	float z = -390.0 + 105.0 * sin( p.x * 0.0045 + 0.6 ) + 34.0 * sin( p.x * 0.011 + 2.0 );
	float s = 0.4725 * cos( p.x * 0.0045 + 0.6 ) + 0.374 * cos( p.x * 0.011 + 2.0 );
	return abs( p.y - z ) / sqrt( 1.0 + s * s );
}
`;

const LIGHT_GLSL = /* glsl */`
uniform sampler2D uMap; uniform sampler2D uNoise;
vec3 soft( vec3 n ) {
	vec3 up = mix( sMid, sZenith, 0.35 ) * 0.8 + sHaze * 0.25, down = sBounce * ( sKey * 0.45 + sHaze * 0.4 );
	vec3 side = skyHaze( vec3( n.x, 0.0, n.z ) );
	vec3 c = mix( down, up, n.y * 0.5 + 0.5 ) + side * 0.18 * ( 1.0 - abs( n.y ) );
	// Pure sky blue in the shade turns red roofs grey from above.
	c = mix( c, vec3( dot( c, vec3( 0.3, 0.55, 0.15 ) ) ), 0.45 * ( 1.0 - sNight ) );
	return sAmb * c * mix( 0.72, 1.0, sNight );
}
/** Light from the key that reaches a point: house shadows from the street map, the long shadow of the tower, passing clouds. */
float reach( vec3 p ) {
	vec2 dir = normalize( sKeyDir.xz ); float climb = sKeyDir.y / max( length( sKeyDir.xz ), 0.05 );
	float s = 1.0;
	#ifdef SHADOW_STEPS
	float jitter = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	for ( int i = 0; i < SHADOW_STEPS; i ++ ) {
		float f = ( float( i ) + 0.35 + 0.65 * jitter ) / float( SHADOW_STEPS ), t = 1.5 + 34.0 * f * f / max( climb, 0.3 );
		float h = textureLod( uMap, ( p.xz + dir * t ) / ${2 * HALF}.0 + 0.5, 0.0 ).b * 60.0;
		s = min( s, 1.0 - smoothstep( 0.0, 1.2 + t * 0.06, h - p.y - t * climb ) );
	}
	#endif
	float r = length( p.xz ), out1 = smoothstep( 150.0, 300.0, r );
	float along = dot( p.xz, -dir ), across = abs( dot( p.xz, vec2( -dir.y, dir.x ) ) );
	s *= 1.0 - 0.5 * smoothstep( 58.0, 22.0, across ) * smoothstep( 150.0, 240.0, along ) * step( along * climb, 1000.0 );
	float c = textureLod( uNoise, ( p.xz + dir / max( climb, 0.35 ) * 400.0 + vec2( 2.2, 1.3 ) * sTime ) / 1500.0, 1.0 ).r;
	return s * mix( 1.0, 0.42 + 0.58 * smoothstep( 0.68, 0.5, c ), out1 * ( 1.0 - 0.6 * sNight ) );
}
`;

// ---- Building the meshes ----

type P3 = [number, number, number];
const WALL = 0, ROOF = 1, LEAF = 2, PLAIN = 3;

class Pile {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = [];
  quad(a: P3, b: P3, c: P3, d: P3, tint: THREE.Color, seed: number, kind: number, w = 0, h0 = 0, h1 = 0): void {
    const k = this.pos.length / 3;
    this.face([a, b, c, d], tint, seed, kind);
    this.uv.push(0, h0, w, h0, w, h1, 0, h1);
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a: P3, b: P3, c: P3, tint: THREE.Color, seed: number, kind: number): void {
    const k = this.pos.length / 3;
    this.face([a, b, c], tint, seed, kind);
    this.uv.push(-1, 0, -1, 0, -1, 0);
    this.idx.push(k, k + 1, k + 2);
  }
  private face(p: P3[], tint: THREE.Color, seed: number, kind: number) {
    const [a, b, c] = p as [P3, P3, P3];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of p) { this.pos.push(q[0], q[1], q[2]); this.nor.push(nx * 127, ny * 127, nz * 127, kind * 32); this.col.push(Math.sqrt(tint.r) * 255, Math.sqrt(tint.g) * 255, Math.sqrt(tint.b) * 255, seed * 255); }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('aNor', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** A spot on the ground with a heading. */
class Frame {
  private readonly c: number; private readonly s: number;
  constructor(readonly x: number, readonly z: number, a: number) { this.c = Math.cos(a); this.s = Math.sin(a); }
  at(x: number, y: number, z: number): P3 { return [this.x + x * this.c - z * this.s, y, this.z + x * this.s + z * this.c]; }
}

const hex = (h: number) => new THREE.Color(h);
const WALLS = [0xb89a72, 0xa8764f, 0x9c5f45, 0xc2ab8a, 0x8d8272, 0xa39a86, 0x7f8c86, 0xb58a6a, 0x94604a, 0xbfb29a, 0x7a6a5c, 0xad8f5e].map(hex);
const TILES = [0x8a4630, 0x9c5236, 0x74402f, 0x6b4a3c, 0x5c5450, 0x7d5540, 0x54504e].map(hex);
const TAR = [0x55504a, 0x625a50, 0x6d665c, 0x4a4745].map(hex);
const RUST = [0x7a5238, 0x66564a, 0x5d6662, 0x8a6242].map(hex);
const LEAVES = [0x4a5a26, 0x5c6630, 0x6f6a2a, 0x3d4d28, 0x7d6a2c].map(hex);
const SOOT = hex(0x4c4038), BRICK = hex(0x7d4a36), PALE = hex(0xa8a294), STONE = hex(0x9a9080);

function boxAt(p: Pile, f: Frame, cx: number, cz: number, w: number, d: number, y0: number, y1: number, tint: THREE.Color, seed: number, kind: number, top: THREE.Color | null, topKind = ROOF): void {
  const c: [number, number][] = [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]];
  for (let i = 0; i < 4; i++) {
    const a = c[i]!, b = c[(i + 1) % 4]!;
    p.quad(f.at(b[0], y0, b[1]), f.at(a[0], y0, a[1]), f.at(a[0], y1, a[1]), f.at(b[0], y1, b[1]), tint, seed, kind, i % 2 ? d : w, y0, y1);
  }
  if (top) p.quad(f.at(...lift(c[0]!, y1)), f.at(...lift(c[3]!, y1)), f.at(...lift(c[2]!, y1)), f.at(...lift(c[1]!, y1)), top, seed, topKind);
}
const lift = (c: [number, number], y: number): P3 => [c[0], y, c[1]];

function gable(p: Pile, f: Frame, w: number, d: number, h: number, rise: number, wall: THREE.Color, tile: THREE.Color, seed: number, hip: number): void {
  const t = (x: number, z: number) => f.at(x, h, z), r0 = f.at(-w / 2 + hip, h + rise, 0), r1 = f.at(w / 2 - hip, h + rise, 0);
  const a = t(-w / 2, -d / 2), b = t(w / 2, -d / 2), c = t(w / 2, d / 2), e = t(-w / 2, d / 2);
  p.quad(b, a, r0, r1, tile, seed, ROOF); p.quad(e, c, r1, r0, tile, seed, ROOF);
  p.tri(c, b, r1, hip > 0 ? tile : wall, seed, hip > 0 ? ROOF : PLAIN); p.tri(a, e, r0, hip > 0 ? tile : wall, seed, hip > 0 ? ROOF : PLAIN);
}

/** Round thing from a list of [radius, height]. */
function lathe(p: Pile, f: Frame, cx: number, cz: number, rings: [number, number][], n: number, tint: THREE.Color, seed: number, kind = PLAIN): void {
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
    const [r0, y0] = rings[k]!, [r1, y1] = rings[k + 1]!, a = i / n * TAU, b = (i + 1) / n * TAU;
    const q = (r: number, y: number, t: number) => f.at(cx + Math.cos(t) * r, y, cz + Math.sin(t) * r);
    if (r1 < 0.01) p.tri(q(r0, y0, b), q(r0, y0, a), q(r1, y1, a), tint, seed, kind);
    else if (r0 < 0.01) p.tri(q(r0, y0, a), q(r1, y1, a), q(r1, y1, b), tint, seed, kind);
    else p.quad(q(r0, y0, b), q(r0, y0, a), q(r1, y1, a), q(r1, y1, b), tint, seed, kind);
  }
}

export interface City { group: THREE.Group; stacks: THREE.Vector3[]; lights: THREE.Points; setSteps(n: number): void; stats: { buildings: number; triangles: number } }

export function makeCity(data: Float32Array, noise: THREE.Texture): City {
  const r = seeded(1907), pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)]!, range = (a: number, b: number) => a + (b - a) * r();
  const sectors = Array.from({ length: 8 }, () => new Pile());
  const pileAt = (x: number, z: number) => sectors[Math.floor(((Math.atan2(z, x) + TAU) % TAU) / TAU * 8) % 8]!;
  const stacks: THREE.Vector3[] = [], lamps: number[] = [];
  let buildings = 0;

  // Street map: red is road, green is planted ground, blue is roof height.
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = MAP;
  const g = canvas.getContext('2d')!, S = MAP / (2 * HALF), px = (m: number) => (m + HALF) * S;
  g.fillStyle = '#000'; g.fillRect(0, 0, MAP, MAP);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const footprint = (f: Frame, w: number, d: number, h: number) => {
    const c = [f.at(-w / 2, 0, -d / 2), f.at(w / 2, 0, -d / 2), f.at(w / 2, 0, d / 2), f.at(-w / 2, 0, d / 2)];
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = `rgb(0,0,${Math.min(255, Math.round(h / 60 * 255))})`;
    g.beginPath(); c.forEach((q, i) => { if (i) g.lineTo(px(q[0]), px(q[2])); else g.moveTo(px(q[0]), px(q[2])); }); g.closePath(); g.fill();
    g.globalCompositeOperation = 'lighter';
  };

  // Plan lines with uneven spacing.
  const lines = (wide: number, vary: number) => { const out: number[] = []; let x = -HALF - 40; while (x < HALF + 40) { out.push(x); x += wide + (r() - 0.5) * vary; } return out; };
  const us = lines(82, 34), vs = lines(66, 26);
  const edge = (x: number, z: number) => { const a = Math.atan2(z, x); return 820 + 60 * Math.sin(a * 3 + 1) + 40 * Math.sin(a * 7 + 2); };
  const bridges = new Set(us.map((_, i) => i).filter((i) => i % 4 === 1));

  // Streets.
  const street = (at: (t: number) => [number, number], from: number, to: number, width: number, bridge: boolean) => {
    const step = 12;
    for (let t = from, k = 0; t < to; t += step, k++) {
      const a = at(t), b = at(t + step), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, rad = Math.hypot(mx, mz);
      if (rad < INNER - 6 || rad > edge(mx, mz) + 60) continue;
      const wet = riverDist(mx, mz) < RIVER_HALF + 5;
      if (wet && !bridge) continue;
      g.strokeStyle = '#f00'; g.lineWidth = width * S;
      g.beginPath(); g.moveTo(px(a[0]), px(a[1])); g.lineTo(px(b[0]), px(b[1])); g.stroke();
      const dx = (b[0] - a[0]) / step, dz = (b[1] - a[1]) / step;
      if (wet) {
        const f = new Frame(mx, mz, Math.atan2(dz, dx)), p = pileAt(mx, mz);
        for (const s of [-1, 1]) boxAt(p, f, 0, s * (width / 2 + 0.4), step + 0.6, 0.8, -0.2, k % 3 ? 1.2 : 2.6, STONE, 0.2, PLAIN, STONE, PLAIN);
      }
      if (k % (rad < 520 ? 3 : 5) === 0) { const s = k % 2 ? 1 : -1; lamps.push(mx - dz * s * width * 0.42, 5.4, mz + dx * s * width * 0.42, r() < 0.12 ? 1 : 0, r()); }
    }
  };
  us.forEach((u, i) => street((t) => bend(u, t), -HALF, HALF, bridges.has(i) ? 12 : 8.5, bridges.has(i)));
  vs.forEach((v, i) => street((t) => bend(t, v), -HALF, HALF, i % 5 === 2 ? 12 : 8.5, false));

  const free = (x: number, z: number, m: number) => { const rad = Math.hypot(x, z); return rad > INNER + 6 + m && rad < edge(x, z) && riverDist(x, z) > RIVER_HALF + 6 + m; };
  const tree = (x: number, z: number, h: number) => {
    const p = pileAt(x, z), f = new Frame(x, z, r() * 3), c = pick(LEAVES), w = h * range(0.3, 0.42);
    lathe(p, f, 0, 0, [[w * 0.55, h * 0.16], [w, h * 0.48], [w * 0.62, h * 0.84], [0, h]], 5, c, r(), LEAF);
  };
  const house = (f: Frame, w: number, d: number, h: number, near: boolean) => {
    const p = pileAt(f.x, f.z), wall = pick(WALLS), seed = r(), pitched = r() < 0.62;
    boxAt(p, f, 0, 0, w, d, -0.3, h, wall, seed, WALL, pitched ? null : pick(TAR));
    footprint(f, w, d, h + (pitched ? 1.2 : 0));
    const tile = pick(TILES);
    if (pitched) {
      const rise = d * range(0.24, 0.36), hip = r() < 0.25 ? d * 0.35 : 0;
      gable(p, f, w, d, h, rise, wall, tile, seed, hip);
      if (near) for (let k = r() < 0.4 ? 2 : 1; k > 0; k--) { const cx = (r() - 0.5) * (w - 2.5), cz = (r() - 0.5) * d * 0.4; boxAt(p, f, cx, cz, 1.1, 0.8, h + 0.4, h + rise + range(0.8, 1.7), BRICK, 0.1, PLAIN, SOOT, PLAIN); }
    } else if (near) {
      if (r() < 0.7) boxAt(p, f, (r() - 0.5) * w * 0.5, (r() - 0.5) * d * 0.4, range(2, 3.6), range(2, 3), h, h + range(1.6, 2.6), pick(WALLS), 0.05, PLAIN, pick(RUST));
      if (r() < 0.3) lathe(p, f, w * 0.28, d * 0.2, [[1.1, h + 0.9], [1.1, h + 2.7], [0, h + 3.3]], 7, pick(RUST), 0.1);
    }
    buildings++;
  };

  // Blocks.
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
    const u0 = us[i]! + 6, u1 = us[i + 1]! - 6, v0 = vs[j]! + 6, v1 = vs[j + 1]! - 6;
    const [mx, mz] = bend((u0 + u1) / 2, (v0 + v1) / 2), rad = Math.hypot(mx, mz);
    if (rad < INNER - 20 || rad > edge(mx, mz)) continue;
    const near = rad < 470, kind = r(), wu = u1 - u0, wv = v1 - v0;
    const frame = (u: number, v: number, along: 'u' | 'v') => { const a = bend(u, v), b = along === 'u' ? bend(u + 2, v) : bend(u, v + 2); return new Frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])); };
    const green = (share: number, inset: number) => {
      const c = ([[u0 + inset, v0 + inset], [u1 - inset, v0 + inset], [u1 - inset, v1 - inset], [u0 + inset, v1 - inset]] as const).map(([u, v]) => bend(u, v));
      g.fillStyle = `rgb(0,${Math.round(share * 255)},0)`; g.beginPath(); c.forEach((q, k) => { if (k) g.lineTo(px(q[0]), px(q[1])); else g.moveTo(px(q[0]), px(q[1])); }); g.closePath(); g.fill();
    };
    const trees = (n: number, inset: number, h0: number, h1: number) => { for (let k = 0; k < n; k++) { const [x, z] = bend(range(u0 + inset, u1 - inset), range(v0 + inset, v1 - inset)); if (free(x, z, 1)) tree(x, z, range(h0, h1)); } };
    if (kind < 0.07 && rad > 190) { green(1, 1); trees(near ? 22 : 12, 3, 6, 11); continue; }
    if (kind < 0.16 && rad > 230) {
      // Works: long sheds with saw-tooth roofs and a chimney.
      green(0.12, 2);
      const bays = Math.max(2, Math.floor(wv / 13)), wall = pick([BRICK, PALE, ...RUST]), roof = pick(RUST), f = frame((u0 + u1) / 2, (v0 + v1) / 2, 'u');
      if (!free(f.x, f.z, 30)) { trees(6, 4, 5, 9); continue; }
      const p = pileAt(f.x, f.z), w = wu - 8, h = range(7, 10);
      for (let k = 0; k < bays; k++) {
        const z = (k - (bays - 1) / 2) * 12.4, seed = r();
        boxAt(p, f, 0, z, w, 12.4, -0.3, h, wall, seed, WALL, null);
        const a = f.at(-w / 2, h, z - 6.2), b = f.at(w / 2, h, z - 6.2), c = f.at(w / 2, h, z + 6.2), e = f.at(-w / 2, h, z + 6.2), t0 = f.at(-w / 2, h + 4, z - 6.2), t1 = f.at(w / 2, h + 4, z - 6.2);
        p.quad(b, a, t0, t1, PALE, seed, WALL, w, 0.5, 4.5); p.quad(e, c, t1, t0, roof, seed, ROOF); p.tri(c, b, t1, wall, seed, PLAIN); p.tri(a, e, t0, wall, seed, PLAIN);
        const q = f.at(0, 0, z); footprint(new Frame(q[0], q[2], Math.atan2(f.at(1, 0, 0)[2] - f.z, f.at(1, 0, 0)[0] - f.x)), w, 12.4, h + 2);
      }
      buildings += bays;
      if (stacks.length < 7) {
        const top = range(36, 54), cx = -w / 2 - 1, cz = range(-8, 8), at = f.at(cx, top, cz);
        lathe(p, f, cx, cz, [[2.5, 0], [1.7, top - 2], [2.1, top - 2], [2.1, top], [1.2, top]], 9, BRICK, 0.3);
        stacks.push(new THREE.Vector3(...at));
      }
      continue;
    }
    if (kind < 0.215 && rad > 280) {
      // Slab blocks on worn grass: the tall silhouettes.
      green(0.7, 2); trees(7, 5, 5, 9);
      const n = r() < 0.4 ? 1 : 2, wall = pick(WALLS).clone().lerp(PALE, 0.55);
      for (let k = 0; k < n; k++) {
        const f = frame((u0 + u1) / 2 + (k - (n - 1) / 2) * 30, (v0 + v1) / 2, 'v'); if (!free(f.x, f.z, 10)) continue;
        const h = 3 * Math.floor(range(9, 17)), p = pileAt(f.x, f.z), w = Math.min(wv - 8, range(24, 40)), seed = r();
        boxAt(p, f, 0, 0, w, 12, -0.3, h, wall, seed, WALL, pick(TAR)); footprint(f, w, 12, h);
        boxAt(p, f, w * 0.2, 0, 5, 5, h, h + 3.4, PALE, 0.1, PLAIN, pick(TAR));
        boxAt(p, f, -w * 0.3, 2, 0.25, 0.25, h, h + 9, SOOT, 0.1, PLAIN, SOOT, PLAIN);
        buildings++;
      }
      continue;
    }
    if (kind < 0.23 && rad > 240) {
      // Church on a square.
      green(0.5, 3); trees(8, 3, 6, 10);
      const f = frame((u0 + u1) / 2, (v0 + v1) / 2, 'u'); if (!free(f.x, f.z, 20)) continue;
      const p = pileAt(f.x, f.z), slate = TILES[4]!;
      boxAt(p, f, 4, 0, 30, 12, -0.3, 11, STONE, 0.4, PLAIN, null); gable(p, f, 38, 12, 11, 7, STONE, slate, 0.4, 0);
      boxAt(p, f, -16, 0, 8, 8, -0.3, 27, STONE, 0.4, PLAIN, slate);
      lathe(p, f, -16, 0, [[4.9, 27], [0, 46]], 4, slate, 0.4, ROOF); footprint(f, 38, 12, 16);
      buildings++;
      continue;
    }
    // Houses round a yard.
    green(r() < 0.5 ? 0.55 : 0.2, 15);
    const floors = Math.floor(range(2, 5)), far = rad > 620;
    const side = (along: 'u' | 'v', fixed: number, a: number, b: number) => {
      let t = a;
      while (t < b - 6) {
        let w = far ? range(15, 26) : range(9, 17);
        if (t + w > b - 5) w = b - t;
        const d = range(9.5, 12.5), inward = fixed < (along === 'u' ? (v0 + v1) / 2 : (u0 + u1) / 2) ? 1 : -1, c = t + w / 2;
        const f = along === 'u' ? frame(c, fixed + inward * d / 2, 'u') : frame(fixed + inward * d / 2, c, 'v');
        t += w;
        if (r() < 0.07 || !free(f.x, f.z, 4)) continue;
        house(f, w - (r() < 0.2 ? 1.5 : 0), d, Math.max(2, floors + Math.floor(r() * 3) - 1) * 3.05 + 0.6, near);
      }
    };
    side('u', v0, u0, u1); side('u', v1, u0, u1); side('v', u0, v0 + 12.5, v1 - 12.5); side('v', u1, v0 + 12.5, v1 - 12.5);
    trees(near ? 4 : 2, 16, 5, 9);
  }

  // Trees on the river banks.
  for (let x = -900; x < 900; x += range(9, 26)) for (const s of [-1, 1]) { const z = riverZ(x) + s * (RIVER_HALF + 9) * 1.08; if (Math.hypot(x, z) < 860 && r() < 0.7) tree(x, z, range(6, 11)); }
  // Two cooling towers and two gas holders, for the skyline.
  for (const [x, z] of [[-705, 250], [-650, 318]] as const) {
    const h = 74, f = new Frame(x, z, 0), rings: [number, number][] = [];
    for (let k = 0; k <= 9; k++) { const t = k / 9; rings.push([19 + 13 * Math.pow(Math.abs(t - 0.74) / 0.74, 1.7), t * h]); }
    rings.push([17.5, h], [17, h - 9]);
    lathe(pileAt(x, z), f, 0, 0, rings, 18, PALE, 0.5); stacks.push(new THREE.Vector3(x, h - 2, z));
  }
  for (const [x, z] of [[330, 545], [585, -120]] as const) lathe(pileAt(x, z), new Frame(x, z, 0), 0, 0, [[17, 0], [17, 21], [16, 21.4], [0, 25]], 20, RUST[2]!, 0.5);

  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false; map.colorSpace = THREE.NoColorSpace; map.anisotropy = 4; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const uniforms = { uSky: { value: data }, uMap: { value: map }, uNoise: { value: noise } };

  const walls = new THREE.ShaderMaterial({
    name: 'city', uniforms, defines: { SHADOW_STEPS: 6 },
    vertexShader: /* glsl */`
attribute vec4 aNor; attribute vec4 aCol;
varying vec3 vW; varying vec3 vN; varying vec4 vCol; varying vec2 vUv; varying float vKind;
void main() {
	vW = position; vN = aNor.xyz; vKind = aNor.w * 127.0 / 32.0; vCol = aCol; vUv = uv;
	gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
}`,
    fragmentShader: /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec4 vCol; varying vec2 vUv; varying float vKind;
#include <common>
${SKY_GLSL}
${LIGHT_GLSL}
float hash( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
void main() {
	vec3 n = normalize( vN ), ray = vW - cameraPosition;
	// Stored as square roots, to keep dark tones smooth in 8 bits.
	vec3 base = vCol.rgb; base *= base;
	float side = abs( n.x ) > abs( n.z ) ? vW.z : vW.x;
	vec4 grime = texture2D( uNoise, vKind > 0.5 ? vW.xz / 46.0 : vec2( side / 60.0, vW.y / 26.0 ) );
	base *= 0.62 + 0.85 * grime.r;
	vec3 glow = vec3( 0.0 );
	float ao = 1.0;
	if ( vKind < 0.5 ) {
		ao = 0.5 + 0.5 * smoothstep( -1.0, 13.0, vW.y );
		// Windows: whole ones up close, an even tone when they get smaller than a pixel.
		float bay = 2.5 + vCol.a * 0.9;
		vec2 g = vec2( vUv.x / bay, vUv.y / 3.05 ), id = floor( g ), c = fract( g ) - vec2( 0.5, 0.54 );
		vec2 px = fwidth( g );
		vec2 w = smoothstep( vec2( 0.23, 0.29 ) + px, vec2( 0.23, 0.29 ) - px, abs( c ) );
		float fade = smoothstep( 0.35, 1.0, max( px.x, px.y ) );
		float win = mix( w.x * w.y, 0.27, fade ) * step( 0.0, vUv.x );
		float h = hash( vec3( id, vCol.a * 251.0 ) );
		float street = 1.0 - step( 1.0, id.y );
		vec3 glass = mix( vec3( 0.03, 0.035, 0.04 ), sHaze * 0.5, 0.25 + 0.4 * pow( 1.0 - abs( dot( n, normalize( ray ) ) ), 3.0 ) );
		base = mix( base, base * 1.35 + 0.02, smoothstep( 0.36, 0.3, abs( c.x ) ) * smoothstep( 0.42, 0.38, abs( c.y ) ) * ( 1.0 - fade ) * 0.5 );
		base = mix( base, glass, win * 0.9 );
		// Each window has its own hour.
		float on = mix( smoothstep( h * 1.5 - 0.02, h * 1.5 + 0.05, sNight ), sNight * 0.52, fade );
		vec3 lamp = mix( vec3( 1.0, 0.56, 0.2 ), vec3( 1.0, 0.8, 0.5 ), fract( h * 13.0 ) );
		lamp = mix( lamp, vec3( 0.45, 0.75, 1.0 ), step( 0.92, fract( h * 37.0 ) ) );
		glow = lamp * win * on * ( 0.55 + 1.3 * fract( h * 71.0 ) ) * 1.25;
		glow += vec3( 1.0, 0.5, 0.18 ) * base * sNight * 1.5 * exp( -max( vW.y, 0.0 ) / 4.5 );
	} else if ( vKind < 1.5 ) {
		base *= 0.78 + 0.5 * texture2D( uNoise, vW.xz / 11.0 ).g;
	} else if ( vKind < 2.5 ) {
		base *= 0.6 + 0.9 * texture2D( uNoise, vW.xz / 9.0 + vW.y / 7.0 ).g; ao = 0.55 + 0.45 * smoothstep( 0.0, 8.0, vW.y );
	} else ao = 0.7 + 0.3 * smoothstep( 0.0, 16.0, vW.y );
	float l = max( dot( n, sKeyDir ), 0.0 );
	if ( vKind > 1.5 && vKind < 2.5 ) l = l * 0.7 + 0.2;
	vec3 c = base * ( sKey * 1.15 * l * ( l > 0.0 ? reach( vW + n * 0.4 ) : 0.0 ) + soft( n ) * ao ) + glow;
	vec4 air = skyFogAt( ray );
	gl_FragColor = vec4( mix( air.rgb, c, air.a ), 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
  const group = new THREE.Group();
  let triangles = 0;
  for (const s of sectors) { triangles += s.idx.length / 3; const m = new THREE.Mesh(s.geometry(), walls); m.matrixAutoUpdate = false; group.add(m); }

  const ground = makeGround(uniforms);
  group.add(ground);
  triangles += ground.geometry.index!.count / 3;

  const lights = makeLights(data, lamps, us, vs, bridges, r);
  group.add(lights);
  let steps = 6;
  const setSteps = (n: number) => { if (n === steps) return; steps = n; for (const m of [walls, ground.material as THREE.ShaderMaterial]) { if (n) m.defines.SHADOW_STEPS = n; else delete m.defines.SHADOW_STEPS; m.needsUpdate = true; } };
  return { group, stacks, lights, setSteps, stats: { buildings, triangles } };
}

// ---- Ground, river, fields and hills ----

function valueNoise(seed: number): (x: number, z: number) => number {
  const r = seeded(seed), t = Float32Array.from({ length: 4096 }, () => r());
  const at = (i: number, j: number) => t[((i & 63) << 6) | (j & 63)]!;
  return (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
}

function makeGround(uniforms: Record<string, THREE.IUniform>): THREE.Mesh {
  const n1 = valueNoise(5), segs = 160;
  const radii = [140, INNER, 190, 260, 360, 480, 620, 760, 880, 960];
  while (radii[radii.length - 1]! < 3650) radii.push(radii[radii.length - 1]! * 1.045 + 12);
  const height = (x: number, z: number, r: number) => {
    const up = Math.min(1, Math.max(0, (r - 930) / 1500)), e = up * up * (3 - 2 * up);
    const a = n1(x / 520 + 9, z / 520), b = n1(x / 210, z / 210 + 4), c = n1(x / 90, z / 90), ridge = 1 - Math.abs(2 * n1(x / 780, z / 780 + 20) - 1);
    const h = e * (ridge * ridge * 190 + a * 120 + b * 46 + c * 14 - 30);
    const d = riverDist(x, z);
    return Math.max(0, h) * Math.min(1, Math.max(0.02, (d - 40) / 420));
  };
  const pos: number[] = [], idx: number[] = [];
  radii.forEach((r, i) => { for (let j = 0; j <= segs; j++) { const a = (j + (i % 2) * 0.5) / segs * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, i === 0 ? -0.8 : i === 1 ? -0.04 : height(x, z, r), z); } });
  for (let i = 0; i < radii.length - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    name: 'ground', uniforms, defines: { SHADOW_STEPS: 6 }, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    vertexShader: 'varying vec3 vW; varying vec3 vN;\nvoid main() { vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */`
varying vec3 vW; varying vec3 vN;
#include <common>
${SKY_GLSL}
${LIGHT_GLSL}
${RIVER_GLSL}
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 field( vec2 p, float px ) {
	float bend = ( texture2D( uNoise, p / 1900.0 ).b - 0.5 ) * 240.0;
	vec2 q = vec2( p.x * 0.88 + p.y * 0.47 + bend, p.y * 0.88 - p.x * 0.47 + bend * 0.6 ) / vec2( 128.0, 84.0 );
	q.x += 0.5 * floor( mod( q.y, 2.0 ) );
	float h = hash( floor( q ) + 40.0 );
	vec3 c = h < 0.25 ? vec3( 0.2, 0.15, 0.06 ) : h < 0.5 ? vec3( 0.13, 0.15, 0.045 ) : h < 0.75 ? vec3( 0.27, 0.2, 0.08 ) : vec3( 0.09, 0.12, 0.04 );
	c *= 0.8 + 0.4 * fract( h * 17.0 );
	vec2 e = abs( fract( q ) - 0.5 );
	float hedge = smoothstep( 0.462, 0.49, max( e.x, e.y ) );
	c = mix( c, vec3( 0.06, 0.075, 0.03 ), hedge * 0.55 * smoothstep( 9.0, 2.0, px ) );
	return mix( c, vec3( 0.16, 0.145, 0.055 ), smoothstep( 14.0, 60.0, px ) );
}
void main() {
	vec3 ray = vW - cameraPosition, n = normalize( vN );
	float r = length( vW.xz ), px = length( fwidth( vW.xz ) );
	vec2 uv = vW.xz / ${2 * HALF}.0 + 0.5;
	vec4 m = texture2D( uMap, uv );
	float grain = texture2D( uNoise, vW.xz / 37.0 ).r, large = texture2D( uNoise, vW.xz / 410.0 ).b, fine = texture2D( uNoise, vW.xz / 9.0 ).g;
	float town = smoothstep( 930.0, 800.0, r + ( large - 0.5 ) * 220.0 );
	// Yards of trodden earth and patched paving.
	vec3 yard = mix( vec3( 0.23, 0.18, 0.125 ), vec3( 0.15, 0.135, 0.115 ), smoothstep( 0.35, 0.65, large ) ) * ( 0.6 + 0.8 * grain );
	vec3 grass = mix( vec3( 0.13, 0.135, 0.045 ), vec3( 0.2, 0.17, 0.07 ), grain ) * ( 0.7 + 0.6 * fine );
	vec3 c = mix( yard, grass, smoothstep( 0.25, 0.75, m.g + ( grain - 0.5 ) * 0.5 ) );
	float road = smoothstep( 0.35, 0.65, m.r );
	float kerb = smoothstep( 0.08, 0.4, m.r ) * ( 1.0 - road );
	c = mix( c, vec3( 0.25, 0.225, 0.19 ) * ( 0.75 + 0.5 * fine ), kerb );
	c = mix( c, vec3( 0.105, 0.095, 0.085 ) * ( 0.65 + 0.7 * grain ), road );
	vec3 wild = field( vW.xz, px );
	float woods = smoothstep( 0.54, 0.6, texture2D( uNoise, vW.xz / 1300.0 + 0.3 ).b + ( grain - 0.5 ) * 0.14 + smoothstep( 40.0, 220.0, vW.y ) * 0.1 );
	wild = mix( wild, vec3( 0.045, 0.062, 0.024 ) * ( 0.6 + 0.9 * fine ), woods );
	c = mix( wild, c, town );
	float d = riverDist( vW.xz );
	float bank = smoothstep( 27.0, 25.5, d ), water = smoothstep( 23.6, 22.8, d ) * ( 1.0 - road * town );
	c = mix( c, vec3( 0.17, 0.15, 0.125 ) * ( 0.7 + 0.5 * fine ), bank * ( 1.0 - road * town ) );
	float shade = textureLod( uMap, uv, 3.0 ).b;
	float ao = 1.0 - 0.5 * smoothstep( 0.0, 0.17, shade ) * town;
	float lit = reach( vW );
	vec3 col = c * ( sKey * 1.15 * max( dot( n, sKeyDir ), 0.0 ) * lit + soft( n ) * ao );
	// Street light pooling on the road and spilling over the kerb.
	float spill = textureLod( uMap, uv, 2.5 ).r, pool = 0.45 + 0.9 * smoothstep( 0.35, 0.75, texture2D( uNoise, vW.xz / 150.0 ).g );
	col += vec3( 1.0, 0.47, 0.15 ) * ( spill * 0.2 + 0.015 ) * pool * sNight * town * ( 0.4 + 3.0 * c.r );
	if ( water > 0.0 ) {
		vec3 v = normalize( ray );
		vec2 w = vW.xz / 23.0 + vec2( sTime * 0.02, sTime * 0.012 );
		vec2 wave = vec2( texture2D( uNoise, w ).g, texture2D( uNoise, w * 1.7 + 0.5 ).g ) - 0.45;
		vec3 wn = normalize( vec3( wave.x * 0.16, 1.0, wave.y * 0.16 ) );
		vec3 rf = reflect( v, wn ); rf.y = abs( rf.y );
		float fres = 0.04 + 0.96 * pow( 1.0 - max( dot( wn, -v ), 0.0 ), 5.0 );
		vec3 sky = mix( skyHaze( rf ), mix( sMid, sZenith, rf.y ), 1.0 - exp( -rf.y * 5.0 ) );
		vec3 wc = vec3( 0.03, 0.035, 0.022 ) * ( sKey * 0.5 * lit + soft( vec3( 0.0, 1.0, 0.0 ) ) ) + sky * ( fres * 0.9 + 0.1 );
		wc += sKey * 3.0 * pow( max( dot( rf, sKeyDir ), 0.0 ), 90.0 ) * lit;
		// Lamps along the bank, drawn out on the water.
		wc += vec3( 1.0, 0.5, 0.2 ) * sNight * 0.3 * smoothstep( 9.0, 22.0, d ) * smoothstep( 0.45, 0.75, texture2D( uNoise, vec2( vW.x / 60.0, vW.z / 260.0 ) ).g );
		col = mix( col, wc, water );
	}
	// Scattered farm lights would be too small to draw. The far edge melts into the horizon.
	vec4 air = skyFogAt( ray );
	col = mix( air.rgb, col, air.a );
	float end = smoothstep( 2100.0, 3450.0, length( ray.xz ) );
	col = mix( col, mix( skyHaze( normalize( ray ) ), skyCloudFog( normalize( ray ) ), 1.0 - exp( -sCloud * 260.0 ) ), end );
	gl_FragColor = vec4( col, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
  const m = new THREE.Mesh(g, mat);
  m.matrixAutoUpdate = false;
  m.renderOrder = 800;
  return m;
}

// ---- Street lamps and cars, as points ----

function makeLights(data: Float32Array, lamps: number[], us: number[], vs: number[], bridges: Set<number>, r: () => number): THREE.Points {
  const pos: number[] = [], info: number[] = [];
  for (let i = 0; i < lamps.length; i += 5) { pos.push(lamps[i]!, lamps[i + 1]!, lamps[i + 2]!); info.push(0, lamps[i + 3]!, lamps[i + 4]!, 0); }
  // A car keeps to one street: position holds the street's plan line, the start and the speed.
  for (let i = 0; i < 220; i++) {
    const cross = r() < 0.4, k = Math.floor(r() * (cross ? vs.length : us.length)), dir = r() < 0.5 ? 1 : -1;
    pos.push(cross ? vs[k]! : us[k]!, r() * 1700, dir * (7 + r() * 8)); info.push(cross ? 2 : 1, !cross && bridges.has(k) ? 1 : 0, r(), 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
  const mat = new THREE.ShaderMaterial({
    name: 'lamps', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSky: { value: data }, uPx: { value: 1 }, uFocal: { value: 700 } },
    vertexShader: /* glsl */`
attribute vec4 aInfo; varying vec3 vCol; uniform float uPx; uniform float uFocal;
${SKY_GLSL}
${BEND_GLSL}
${RIVER_GLSL}
void main() {
	vec3 p = position; float size = 2.6, on = smoothstep( aInfo.z * 0.5, aInfo.z * 0.5 + 0.08, sNight );
	vec3 c = aInfo.y > 0.5 ? vec3( 0.75, 0.9, 1.0 ) : vec3( 1.0, 0.55, 0.2 );
	if ( aInfo.x > 0.5 ) {
		float along = mod( position.y + position.z * sTime, 1700.0 ) - 850.0, lane = 2.4 * sign( position.z );
		vec2 plan = aInfo.x > 1.5 ? vec2( along, position.x + lane ) : vec2( position.x - lane, along );
		vec2 step1 = aInfo.x > 1.5 ? vec2( sign( position.z ), 0.0 ) : vec2( 0.0, sign( position.z ) );
		vec2 w = bend( plan ), head = normalize( bend( plan + step1 ) - w );
		p = vec3( w.x, 1.0, w.y ); size = 1.7;
		vec2 eye = normalize( cameraPosition.xz - w );
		c = mix( vec3( 1.0, 0.07, 0.03 ) * 0.9, vec3( 1.0, 0.92, 0.75 ) * 1.5, smoothstep( -0.25, 0.25, dot( head, eye ) ) );
		float rad = length( w );
		on = smoothstep( 0.2, 0.5, sNight ) * step( ${INNER}.0, rad ) * step( rad, 830.0 ) * ( aInfo.y > 0.5 ? 1.0 : step( 28.0, riverDist( w ) ) );
	} else if ( aInfo.z > 0.965 ) on *= step( 0.35, fract( sin( floor( sTime * 9.0 ) * 12.9 + aInfo.z * 900.0 ) * 437.5 ) );
	vec3 ray = p - cameraPosition;
	gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
	float want = size * uFocal / max( gl_Position.w, 1.0 ), least = 1.7 * uPx;
	gl_PointSize = clamp( want, least, 40.0 * uPx );
	// Smaller than a pixel: keep the size and drop the brightness, or the far streets would sparkle.
	float k = min( 1.0, want / least );
	vCol = c * on * ( 0.35 + 0.65 * k ) * 1.7 * skyFogAt( ray ).a;
	if ( on < 0.01 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`,
    fragmentShader: /* glsl */`
varying vec3 vCol;
#include <common>
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0; float d = dot( p, p );
	float a = max( 0.0, 1.0 - d ); a = a * a * 0.55 + smoothstep( 0.22, 0.06, d );
	gl_FragColor = vec4( vCol * a, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
  const m = new THREE.Points(g, mat);
  m.frustumCulled = false; m.renderOrder = -15;
  return m;
}
