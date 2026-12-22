// Noise: one tiling texture made on the graphics card at start-up, and a small seeded generator for laying out the city.
import * as THREE from 'three';

const FRAG = /* glsl */`
varying vec2 vUv;
vec2 hash2( vec2 p, vec2 per ) {
	p = mod( p, per );
	p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) );
	return fract( sin( p ) * 43758.5453 );
}
float perlin( vec2 p, vec2 per ) {
	vec2 i = floor( p ), f = fract( p ), u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	float a = dot( hash2( i, per ) * 2.0 - 1.0, f );
	float b = dot( hash2( i + vec2( 1, 0 ), per ) * 2.0 - 1.0, f - vec2( 1, 0 ) );
	float c = dot( hash2( i + vec2( 0, 1 ), per ) * 2.0 - 1.0, f - vec2( 0, 1 ) );
	float d = dot( hash2( i + vec2( 1, 1 ), per ) * 2.0 - 1.0, f - vec2( 1, 1 ) );
	return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}
float worley( vec2 p, float per ) {
	vec2 i = floor( p ), f = fract( p );
	float m = 1.0;
	for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
		vec2 g = vec2( x, y ), o = hash2( i + g, vec2( per ) );
		m = min( m, length( g + o - f ) );
	}
	return m;
}
float fbm( vec2 uv, float per ) {
	float s = 0.0, a = 0.5;
	for ( int i = 0; i < 5; i ++ ) { s += a * perlin( uv * per, vec2( per ) ); per *= 2.0; a *= 0.5; }
	return s;
}
float billow( vec2 uv, float per ) {
	// Squared distance gives round heads with creases between them. Plain distance gives spikes.
	vec4 d = vec4( worley( uv * per, per ), worley( uv * per * 2.0, per * 2.0 ), worley( uv * per * 4.0, per * 4.0 ), worley( uv * per * 8.0, per * 8.0 ) );
	return dot( 1.0 - d * d, vec4( 0.52, 0.27, 0.14, 0.07 ) );
}
void main() {
	// Heaps are smooth hills of noise covered in round heads. Rough noise here would look like rock.
	// R: heaps of cloud. G: fine billows. B: plain soft noise. A: streaks along u.
	float p = perlin( vUv * 4.0, vec2( 4.0 ) ) * 0.75 + perlin( vUv * 8.0, vec2( 8.0 ) ) * 0.3 + 0.5;
	float heaps = clamp( p * 0.72 + billow( vUv, 5.0 ) * 0.62 - 0.32, 0.0, 1.0 );
	float fine = clamp( fbm( vUv + 0.17, 12.0 ) * 0.9 + 0.5 + ( billow( vUv + 0.37, 14.0 ) - 0.72 ) * 0.7, 0.0, 1.0 );
	float soft = clamp( fbm( vUv + 0.71, 8.0 ) * 1.3 + 0.5, 0.0, 1.0 );
	vec2 bend = vUv + 0.03 * vec2( 0.0, perlin( vUv * 6.0, vec2( 6.0 ) ) );
	float streak = perlin( bend * vec2( 5.0, 40.0 ), vec2( 5.0, 40.0 ) ) * 0.7 + perlin( bend * vec2( 10.0, 80.0 ), vec2( 10.0, 80.0 ) ) * 0.4;
	gl_FragColor = vec4( heaps, fine, soft, clamp( streak + 0.5, 0.0, 1.0 ) );
}`;

export function makeNoise(renderer: THREE.WebGLRenderer): THREE.Texture {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  drawQuad(renderer, rt, new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false }));
  rt.texture.anisotropy = 4;
  return rt.texture;
}

export const QUAD_VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const mesh = new THREE.Mesh(tri);
mesh.frustumCulled = false;
const cam = new THREE.Camera();

/** Runs a material over a whole target, or over the canvas when the target is null. */
export function drawQuad(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, mat: THREE.Material): void {
  mesh.material = mat;
  const clear = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(target);
  renderer.render(mesh, cam);
  renderer.autoClear = clear;
}

/** Same numbers on every machine. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
