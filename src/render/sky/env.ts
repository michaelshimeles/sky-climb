// Reflections and soft light from the sky. The sky shader is smooth enough to be drawn blurred, so each sharpness level is drawn directly:
// tiny pictures, one level a frame, and no filtering pass that could make the game stutter.
import * as THREE from 'three';
import { SKY_BASE_GLSL, SKY_GLSL } from './look.ts';

const SIZE = 64, LODS = 4;

export class SkyReflections {
  readonly texture: THREE.CubeTexture;
  private readonly target: THREE.WebGLCubeRenderTarget;
  private readonly cube: THREE.CubeCamera;
  private readonly box: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  /** What the picture was last drawn from. */
  private readonly drawn: Float32Array;
  private lod = LODS;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly data: Float32Array) {
    this.target = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
    const t = this.target.texture as THREE.CubeTexture & { isPMREMTexture: boolean };
    for (let i = 0; i < LODS; i++) (t.mipmaps as unknown[]).push({ width: SIZE >> i, height: SIZE >> i });
    // Same layout as three's own prefiltered maps: sharp at level 0, fully rough at the last.
    t.isPMREMTexture = true;
    this.texture = t;
    this.drawn = new Float32Array(data.length).fill(-9);
    this.mat = new THREE.ShaderMaterial({
      name: 'sky light', uniforms: { uSky: { value: data }, uRough: { value: 0 } }, side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position.z = gl_Position.w; }',
      fragmentShader: /* glsl */`
varying vec3 vDir; uniform float uRough;
#include <common>
${SKY_GLSL}
${SKY_BASE_GLSL}
vec3 whole( vec3 d ) {
	vec3 up = skyBase( d );
	// Below the horizon: light thrown back by the town, the clouds or the night.
	vec3 light = sKey * max( sKeyDir.y, 0.0 ) * 0.55 + sMid * 0.45 + sHaze * 0.25;
	vec3 down = sBounce * light;
	down = mix( skyHaze( d ), down, smoothstep( 0.0, 0.35, -d.y ) );
	return mix( up, down, smoothstep( 0.01, -0.03, d.y ) );
}
void main() {
	vec3 n = normalize( vDir ), sum = vec3( 0.0 );
	if ( uRough < 0.01 ) sum = whole( n );
	else {
		vec3 t = normalize( cross( n, abs( n.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) ), b = cross( n, t );
		// Cosine lobe for the roughest level, narrower cones before it.
		float spread = uRough > 0.95 ? 1.0 : uRough * uRough;
		for ( int i = 0; i < 48; i ++ ) {
			float f = ( float( i ) + 0.5 ) / 48.0, a = float( i ) * 2.39996;
			float s = sqrt( f ) * sqrt( spread ), z = sqrt( max( 0.0, 1.0 - s * s ) );
			sum += whole( normalize( n * z + ( t * cos( a ) + b * sin( a ) ) * s ) );
		}
		sum /= 48.0;
	}
	sum = mix( skyCloudFog( n ), sum, exp( -sCloud * 90.0 ) );
	gl_FragColor = vec4( min( sum, vec3( 12.0 ) ), 1.0 );
}` });
    this.box = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), this.mat);
    this.box.frustumCulled = false;
    this.cube = new THREE.CubeCamera(1, 10, this.target);
  }

  /** Draws every level at once, for the first frame. */
  now(): void { this.lod = 0; this.drawn.set(this.data); while (this.lod < LODS) this.level(); }

  /** Draws at most one level. Starts a new round only when the look has moved on. */
  update(): void {
    if (this.lod < LODS) { this.level(); return; }
    let diff = 0;
    // Slot 31 is the clock, which always moves.
    for (let i = 0; i < this.data.length; i++) if (i !== 31) diff = Math.max(diff, Math.abs(this.data[i]! - this.drawn[i]!));
    if (diff > 0.012) { this.drawn.set(this.data); this.lod = 0; this.level(); }
  }

  private level(): void {
    const l = this.lod++, size = SIZE >> l;
    this.mat.uniforms.uRough!.value = 1 - Math.sqrt(1 - l / (LODS - 1));
    (this.cube as THREE.CubeCamera & { activeMipmapLevel: number }).activeMipmapLevel = l;
    this.target.viewport.set(0, 0, size, size);
    this.cube.update(this.renderer, this.box as unknown as THREE.Scene);
    this.target.viewport.set(0, 0, SIZE, SIZE);
  }
}
