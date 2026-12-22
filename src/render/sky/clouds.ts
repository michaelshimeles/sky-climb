// The cloud sea at 400 m, heaps of cloud near the tower, and smoke from the town's chimneys.
import * as THREE from 'three';
import { CLOUD_Y, SKY_GLSL } from './look.ts';
import { seeded } from './noise.ts';

const SEA_GLSL = /* glsl */`
uniform sampler2D uNoise;
/** How much cloud stands over a spot: below 0 is open air. */
float seaAt( vec2 p ) {
	vec2 w = p + vec2( 2.2, 1.3 ) * sTime;
	vec2 q = vec2( w.x * 0.83 - w.y * 0.56, w.x * 0.56 + w.y * 0.83 );
	// Read as blurred as the mesh is coarse, or round heads turn into spikes.
	float lod = log2( 6.0 + length( p ) * 0.022 );
	float n = textureLod( uNoise, w / 1500.0, max( 0.0, lod - 1.4 ) ).r * 0.52 + textureLod( uNoise, q / 560.0, lod ).r * 0.48;
	// The tower keeps a ragged hole open, so the drop below stays in view.
	float r = length( p ) + ( textureLod( uNoise, p / 260.0, 0.0 ).b - 0.5 ) * 150.0;
	// It widens for climbers high above, who look down through it at the town.
	float wide = 1.0 + 0.9 * smoothstep( 620.0, 900.0, cameraPosition.y );
	return ( n - mix( 0.74, 0.3, sCover ) ) * 2.4 - smoothstep( 140.0 * wide, 50.0 * wide, r ) * 0.62;
}
float seaHeight( vec2 p, float dens ) {
	float d = clamp( dens, 0.0, 1.0 );
	// Round heads on the heaps, only where the mesh is fine enough to carry them.
	float heads = textureLod( uNoise, ( p + vec2( 2.2, 1.3 ) * sTime ) / 330.0, 0.8 + log2( 6.0 + length( p ) * 0.022 ) ).r - 0.4;
	// Steep shoulders and a rolling top. A height that kept growing toward the middle would look like snowy mountains.
	return 24.0 * ( 1.0 - exp( -d * d * 15.0 ) ) + 10.0 * d + heads * 50.0 * smoothstep( 0.04, 0.42, d ) * smoothstep( 1500.0, 500.0, length( p ) );
}
`;

export function makeSea(data: Float32Array, noise: THREE.Texture): THREE.Mesh {
  // Rings from the outside in, so that near heaps are drawn over far ones without sorting.
  const rings = 96, segs = 208, pos: number[] = [], idx: number[] = [];
  const radius = (i: number) => { const f = 1 - i / rings; return 40 + 960 * f * 0.62 + 2900 * Math.pow(f, 3.2); };
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) { const a = (j + (i % 2) * 0.5) / segs * Math.PI * 2, r = radius(i); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    name: 'cloud sea', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSky: { value: data }, uNoise: { value: noise } },
    vertexShader: /* glsl */`
varying vec3 vW; varying vec3 vN; varying float vDens;
${SKY_GLSL}
${SEA_GLSL}
void main() {
	vec2 p = position.xz;
	float e = 9.0 + length( p ) * 0.012;
	float d0 = seaAt( p ), h0 = seaHeight( p, d0 );
	float hx = seaHeight( p, seaAt( p + vec2( e, 0.0 ) ) ), hz = seaHeight( p, seaAt( p + vec2( 0.0, e ) ) );
	vN = normalize( vec3( h0 - hx, e, h0 - hz ) );
	vDens = d0;
	vW = vec3( p.x, ${CLOUD_Y - 10}.0 + h0, p.y );
	gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 );
}`,
    fragmentShader: /* glsl */`
varying vec3 vW; varying vec3 vN; varying float vDens; uniform sampler2D uNoise;
#include <common>
${SKY_GLSL}
void main() {
	vec3 ray = vW - cameraPosition;
	float dist = length( ray );
	vec3 v = ray / dist, n = normalize( vN );
	vec2 w = vW.xz + vec2( 2.2, 1.3 ) * sTime;
	// Fold small billows into the slope, so that light picks them out.
	vec2 q = w / 170.0;
	float b0 = texture2D( uNoise, q ).r, bx = texture2D( uNoise, q + vec2( 0.035, 0.0 ) ).r, bz = texture2D( uNoise, q + vec2( 0.0, 0.035 ) ).r;
	n = normalize( n + vec3( b0 - bx, 0.0, b0 - bz ) * 2.6 * smoothstep( 3000.0, 500.0, dist ) );
	float detail = ( b0 - 0.5 ) * 0.8 + ( texture2D( uNoise, w.yx / 61.0 ).g - 0.5 ) * 0.3 * smoothstep( 700.0, 120.0, dist );
	float dens = vDens + detail * 0.22;
	float a = smoothstep( 0.0, 0.24, dens );
	// Heaps taller than the eye still show their lit outside.
	float outside = max( step( 404.0, cameraPosition.y ), smoothstep( 0.05, -0.25, dot( normalize( vN ), v ) ) );
	float facing = abs( dot( n, v ) );
	a *= mix( 0.35 + 0.65 * smoothstep( 0.0, 0.3, facing ), 1.0, smoothstep( 260.0, 1100.0, dist ) );
	a *= smoothstep( 14.0, 60.0, dist ) * ( 1.0 - smoothstep( 2300.0, 3500.0, length( vW.xz ) ) );
	if ( a < 0.004 ) discard;
	float toward = max( dot( v, sSunDir ), 0.0 );
	vec3 c = vec3( 0.0 ), under = vec3( 0.0 );
	if ( outside > 0.0 ) {
		float h = clamp( ( vW.y - ${CLOUD_Y - 10}.0 ) / 52.0, 0.0, 1.0 );
		float l = clamp( dot( n, sKeyDir ) * 1.05 - 0.08 + detail * 0.55, 0.0, 1.0 );
		l *= 0.45 + 0.55 * smoothstep( 0.05, 0.75, h );
		c = skyCloud( l );
		c += sGlow * ( 0.1 * toward + 0.4 * pow( toward, 8.0 ) ) * ( 1.0 - 0.6 * h );
		// By night the town glows through from below.
		c += vec3( 0.9, 0.42, 0.16 ) * sNight * 0.2 * smoothstep( 950.0, 250.0, length( vW.xz ) ) * ( 1.0 - smoothstep( 0.05, 0.5, dens ) );
	}
	if ( outside < 1.0 ) {
		// From below: thin parts glow with the light behind them, thick parts are heavy and dark.
		float t = clamp( dens * 1.25 + detail * 0.55, 0.0, 1.0 );
		under = mix( sLit * 0.66, sShade * 0.68, smoothstep( 0.0, 0.8, t ) );
		under += sGlow * ( 0.12 + 0.9 * pow( toward, 10.0 ) ) * ( 1.0 - t );
	}
	c = mix( under, c, outside );
	vec4 air = skyFogAt( ray );
	gl_FragColor = vec4( mix( air.rgb, c, air.a ), a );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

const STRIDE = 12;

/** Heaps built from soft round pictures that always face the camera, drawn in one call and sorted now and then. */
export class Puffs {
  readonly mesh: THREE.Mesh;
  private readonly src: Float32Array;
  private readonly attr: THREE.InstancedInterleavedBuffer;
  private readonly order: { i: number; d: number }[];
  private readonly at = new THREE.Vector3(1e9, 0, 0);
  private wait = 0;

  constructor(data: Float32Array, noise: THREE.Texture, stacks: THREE.Vector3[]) {
    const r = seeded(4021), list: number[] = [];
    const heap = (x: number, y: number, z: number, size: number, n: number, dim: number) => {
      const turn = r() * Math.PI, long = 1.6 + r() * 0.8, c = Math.cos(turn), s = Math.sin(turn);
      for (let i = 0; i < n; i++) {
        // Big ones in the middle, small ones on the shoulders, all on one flat base.
        const f = i / (n - 1), a = i * 2.4 + r(), d = Math.sqrt(f) * 0.95, part = size * (0.98 - 0.45 * f) * (0.85 + r() * 0.3);
        const ox = Math.cos(a) * d * long, oz = Math.sin(a) * d * 0.75, oy = (1 - d) * (0.1 + 0.6 * r());
        list.push(x + (ox * c - oz * s) * size, y + oy * size + part * 0.45, z + (ox * s + oz * c) * size, part, r() * 50, 0, dim, part / size, ox * c - oz * s, oy * 1.3 - 0.1, ox * s + oz * c, 0);
      }
    };
    const ring = (n: number, y0: number, y1: number, r0: number, r1: number, s0: number, s1: number, dim: number, parts = 13) => {
      for (let i = 0; i < n; i++) { const a = (i + r() * 0.8) / n * Math.PI * 2 + y0, d = r0 + (r1 - r0) * r(); heap(Math.cos(a) * d, y0 + (y1 - y0) * r(), Math.sin(a) * d, s0 + (s1 - s0) * r(), parts, dim); }
    };
    ring(5, 130, 260, 150, 320, 18, 34, 0.8);
    ring(7, 265, 365, 120, 300, 20, 38, 0.9);
    ring(10, 380, 402, 135, 260, 24, 38, 0.95);
    ring(7, 440, 560, 120, 280, 16, 34, 0.92);
    ring(6, 560, 720, 120, 280, 16, 28, 0.75);
    ring(5, 720, 860, 130, 260, 14, 24, 0.45, 9);
    for (const s of stacks) for (let i = 0; i < 11; i++) list.push(s.x, s.y, s.z, 5 + r() * 2, i / 11 + r() * 0.04, 1, 0.55, 1, 0, 0, 0, 0);
    this.src = new Float32Array(list);
    const n = list.length / STRIDE;
    this.order = Array.from({ length: n }, (_, i) => ({ i, d: 0 }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.attr = new THREE.InstancedInterleavedBuffer(new Float32Array(this.src), STRIDE);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    ['aAt', 'aInfo', 'aOut'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.attr, 4, i * 4)));
    g.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      name: 'puffs', transparent: true, depthWrite: false, uniforms: { uSky: { value: data }, uNoise: { value: noise } },
      vertexShader: /* glsl */`
// Place and size. Seed, smoke, strength, share of the heap. Direction from the middle of the heap.
attribute vec4 aAt; attribute vec4 aInfo; attribute vec4 aOut;
varying vec2 vP; varying vec3 vW; varying vec3 vInfo; varying vec3 vOut;
${SKY_GLSL}
void main() {
	vec3 at = aAt.xyz, away = aOut.xyz; float size = aAt.w, show = aInfo.z;
	vec3 right = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ), up = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
	vP = position.xy;
	float a;
	if ( aInfo.y > 0.5 ) {
		// Smoke rises, leans with the wind and thins out.
		float f = fract( aInfo.x + sTime * 0.022 );
		at += vec3( 95.0 * f * f + 8.0 * f, 105.0 * sqrt( f ) * f + 22.0 * f, 46.0 * f * f );
		size *= 0.8 + 6.5 * f;
		show *= smoothstep( 0.0, 0.06, f ) * ( 1.0 - f ) * ( 1.0 - f );
		a = aInfo.x * 40.0 + f * 2.0;
		vP = mat2( cos( a ), -sin( a ), sin( a ), cos( a ) ) * vP;
	} else {
		a = sTime * 0.0021;
		mat2 turn = mat2( cos( a ), -sin( a ), sin( a ), cos( a ) );
		at.xz = turn * at.xz; away.xz = turn * away.xz;
	}
	float d = distance( at, cameraPosition );
	show *= smoothstep( 6.0, 44.0, d - size * 0.5 );
	vec3 off = right * position.x + up * position.y;
	vW = at + off * size;
	vOut = away + off * aInfo.w * 0.85 - normalize( at - cameraPosition ) * 0.45;
	vInfo = vec3( aInfo.xy, show );
	gl_Position = show > 0.003 ? projectionMatrix * viewMatrix * vec4( vW, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
}`,
      fragmentShader: /* glsl */`
varying vec2 vP; varying vec3 vW; varying vec3 vInfo; varying vec3 vOut; uniform sampler2D uNoise;
#include <common>
${SKY_GLSL}
void main() {
	float r = length( vP );
	if ( r > 1.0 ) discard;
	vec2 uv = vP * 0.17 + vInfo.x * vec2( 0.371, 0.717 );
	vec4 big = texture2D( uNoise, uv + sTime * 0.0004 ), small = texture2D( uNoise, uv * 2.7 + 0.3 );
	float rough = ( big.r - 0.5 ) * 1.0 + ( small.r - 0.5 ) * 0.5 + ( small.g - 0.5 ) * 0.25;
	float dens = 0.94 - r + rough * 0.95;
	float a = smoothstep( 0.08, 0.6, dens ) * smoothstep( 1.0, 0.7, r ) * vInfo.z;
	if ( a < 0.004 ) discard;
	vec3 ray = vW - cameraPosition, v = normalize( ray );
	vec3 n = normalize( vOut );
	float l = clamp( dot( n, sKeyDir ) * 0.42 + n.y * 0.2 + 0.4 + rough * 0.75, 0.0, 1.0 );
	vec3 c = skyCloud( l );
	// Edges light up when the sun is behind.
	c += sGlow * pow( max( dot( v, sSunDir ), 0.0 ), 9.0 ) * ( 1.0 - smoothstep( 0.1, 0.8, dens ) ) * smoothstep( 0.55, 1.2, length( vOut ) ) * 0.8;
	// Smoke is sooty and warm.
	c = mix( c, mix( sSmog * 0.6, sShade * 0.55, 0.45 ) * ( 0.7 + 0.6 * l ), vInfo.y );
	vec4 air = skyFogAt( ray );
	gl_FragColor = vec4( mix( air.rgb, c, air.a ), a * 0.9 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -9;
  }

  update(dt: number, cam: THREE.Vector3, time: number): void {
    this.wait -= dt;
    if (this.wait > 0 || this.at.distanceToSquared(cam) < 4) return;
    this.wait = 0.25; this.at.copy(cam);
    const a = time * 0.0021, c = Math.cos(a), s = Math.sin(a), x = cam.x * c - cam.z * s, z = cam.x * s + cam.z * c, S = this.src;
    for (const o of this.order) { const k = o.i * STRIDE; o.d = (S[k]! - x) ** 2 + (S[k + 1]! - cam.y) ** 2 + (S[k + 2]! - z) ** 2; }
    this.order.sort((p, q) => q.d - p.d);
    const out = this.attr.array as Float32Array;
    this.order.forEach((o, k) => { out.set(S.subarray(o.i * STRIDE, (o.i + 1) * STRIDE), k * STRIDE); });
    this.attr.needsUpdate = true;
  }
}
