// Small things in the air around the camera: dust and dead leaves over the town, torn cloud in the middle, sparks of light at the top.
// Each piece lives in a box that wraps around the camera, so a few hundred of them fill the whole sky.
import * as THREE from 'three';
import { SKY_GLSL } from './look.ts';
import { seeded } from './noise.ts';

const quad = (n: number, seed: number): THREE.InstancedBufferGeometry => {
  const g = new THREE.InstancedBufferGeometry(), r = seeded(seed), s = new Float32Array(n * 4);
  for (let i = 0; i < s.length; i++) s[i] = r();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = n;
  return g;
};
const WRAP = /* glsl */`
vec3 wrap( vec3 seed, vec3 drift, float box ) { return cameraPosition + ( fract( seed + ( drift - cameraPosition ) / box ) - 0.5 ) * box; }
`;

export class Motes {
  readonly group = new THREE.Group();
  private readonly small: THREE.Mesh;
  private readonly wisps: THREE.Mesh;

  constructor(data: Float32Array, noise: THREE.Texture) {
    const small = new THREE.ShaderMaterial({
      name: 'motes', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uSky: { value: data } },
      vertexShader: /* glsl */`
attribute vec4 aSeed; varying vec2 vP; varying vec4 vCol; varying float vLeaf;
${SKY_GLSL}
${WRAP}
void main() {
	float y = cameraPosition.y, t = sTime;
	float low = 1.0 - smoothstep( 70.0, 150.0, y ), high = smoothstep( 680.0, 800.0, y );
	vLeaf = step( aSeed.w, 0.16 ) * step( 0.001, low );
	vec3 right = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ), up = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
	vP = position.xy;
	vec3 at; float show;
	if ( vLeaf > 0.5 ) {
		float k = aSeed.y * 6.283;
		at = wrap( aSeed.xyz, vec3( t * 2.3 + sin( t * 0.9 + k ) * 1.4, -t * 0.55 + sin( t * 1.7 + k ) * 0.5, t * 0.9 + cos( t * 1.1 + k ) * 1.1 ), 34.0 );
		float a = t * ( 1.2 + aSeed.x * 2.0 ) + k, b = t * ( 0.8 + aSeed.z * 1.8 ) + k * 2.0;
		vec3 e = vec3( cos( a ), sin( a ) * 0.6, sin( b ) ), f = normalize( cross( e, vec3( sin( b ), cos( a ), 0.4 ) ) );
		e = normalize( e );
		float s = 0.05 + 0.045 * fract( aSeed.x * 17.0 );
		at += e * position.x * s + f * position.y * s * 0.62;
		float lit = 0.35 + 0.65 * abs( dot( normalize( cross( e, f ) ), sKeyDir ) );
		vec3 c = mix( vec3( 0.62, 0.3, 0.07 ), vec3( 0.42, 0.4, 0.1 ), fract( aSeed.z * 9.0 ) );
		vCol = vec4( c * ( sKey * lit + sHaze * 0.35 ), 1.0 );
		show = low;
	} else {
		float k = aSeed.x * 6.283;
		vec3 wind = mix( vec3( 0.5, 0.05, 0.22 ), vec3( 0.12, 0.16, 0.05 ), high ) * t + 0.5 * vec3( sin( t * 0.4 + k ), sin( t * 0.33 + k * 2.0 ), cos( t * 0.37 + k ) );
		at = wrap( aSeed.xyz, wind, mix( 15.0, 26.0, high ) );
		float s = mix( 0.007 + 0.009 * aSeed.w, 0.011 + 0.022 * aSeed.w * aSeed.w, high );
		at += ( right * position.x + up * position.y ) * s;
		vec3 ray = normalize( at - cameraPosition );
		// Dust shows when the light is behind it.
		vec3 dust = ( sKey * ( 0.16 + 1.1 * pow( max( dot( ray, sKeyDir ), 0.0 ), 4.0 ) ) + sHaze * 0.2 ) * 0.62;
		float tw = 0.45 + 0.55 * sin( t * ( 0.7 + 1.6 * aSeed.w ) + k * 3.0 );
		vec3 spark = mix( vec3( 1.0, 0.82, 0.5 ), vec3( 0.55, 0.8, 1.0 ), step( 0.6, aSeed.z ) ) * 1.9 * tw * tw;
		vCol = vec4( mix( dust, spark, high ), 0.0 );
		show = max( low * 0.7, high );
	}
	float d = distance( at, cameraPosition );
	show *= smoothstep( 0.5, 1.6, d ) * ( 1.0 - smoothstep( 8.0, 13.0, d ) * step( vLeaf, 0.5 ) * ( 1.0 - high ) );
	vCol *= show;
	gl_Position = show > 0.004 ? projectionMatrix * viewMatrix * vec4( at, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
}`,
      fragmentShader: /* glsl */`
varying vec2 vP; varying vec4 vCol; varying float vLeaf;
#include <common>
void main() {
	float a;
	if ( vLeaf > 0.5 ) {
		// Two arcs that meet at a point.
		float w = 0.85 * ( 1.0 - vP.x * vP.x ) * ( 1.0 - 0.25 * vP.x );
		a = smoothstep( w, w - 0.16, abs( vP.y ) ) * ( 1.0 - 0.25 * smoothstep( 0.07, 0.0, abs( vP.y ) ) );
		if ( a < 0.3 ) discard;
	} else { a = max( 0.0, 1.0 - dot( vP, vP ) ); a *= a; }
	gl_FragColor = vCol * a;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
    this.small = new THREE.Mesh(quad(460, 11), small);
    this.small.frustumCulled = false; this.small.renderOrder = 5;

    const wisps = new THREE.ShaderMaterial({
      name: 'wisps', transparent: true, depthWrite: false, uniforms: { uSky: { value: data }, uNoise: { value: noise } },
      vertexShader: /* glsl */`
attribute vec4 aSeed; varying vec2 vP; varying vec3 vW; varying vec2 vInfo;
${SKY_GLSL}
${WRAP}
void main() {
	float y = cameraPosition.y;
	float near = smoothstep( 330.0, 385.0, y ) * ( 1.0 - smoothstep( 425.0, 480.0, y ) );
	float show = smoothstep( 190.0, 300.0, y ) * ( 1.0 - smoothstep( 520.0, 640.0, y ) ) * ( 0.32 + 0.68 * near );
	vec3 right = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ), up = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
	vec3 at = wrap( aSeed.xyz, vec3( 2.6, 0.1, 1.2 ) * sTime * ( 0.8 + 0.5 * aSeed.w ), 120.0 );
	float d = distance( at, cameraPosition );
	show *= smoothstep( 9.0, 24.0, d ) * ( 1.0 - smoothstep( 44.0, 58.0, d ) );
	vP = position.xy;
	vW = at + ( right * position.x * 1.9 + up * position.y * 0.62 ) * ( 9.0 + 9.0 * aSeed.w );
	vInfo = vec2( aSeed.x * 7.0 + aSeed.z, show );
	gl_Position = show > 0.004 ? projectionMatrix * viewMatrix * vec4( vW, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
}`,
      fragmentShader: /* glsl */`
varying vec2 vP; varying vec3 vW; varying vec2 vInfo; uniform sampler2D uNoise;
#include <common>
${SKY_GLSL}
void main() {
	float r = dot( vP, vP );
	if ( r > 1.0 ) discard;
	float n = texture2D( uNoise, vP * vec2( 0.2, 0.09 ) + vInfo.x + sTime * 0.004 ).b, m = texture2D( uNoise, vP * vec2( 0.42, 0.3 ) + vInfo.x * 1.7 ).r;
	float a = smoothstep( 0.42, 0.95, n * 0.6 + m * 0.55 ) * ( 1.0 - r ) * vInfo.y * 0.72;
	vec3 ray = vW - cameraPosition, v = normalize( ray );
	vec3 c = mix( skyCloudFog( v ), sLit * 0.85, 0.6 ) + sGlow * pow( max( dot( v, sSunDir ), 0.0 ), 8.0 ) * 0.4;
	gl_FragColor = vec4( c, a );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
    this.wisps = new THREE.Mesh(quad(26, 23), wisps);
    this.wisps.frustumCulled = false; this.wisps.renderOrder = 4;
    this.group.add(this.small, this.wisps);
  }

  update(y: number, all: boolean): void {
    this.small.visible = all || y < 150 || y > 680;
    this.wisps.visible = all || (y > 190 && y < 640);
  }
  setCount(small: number, wisps: number): void {
    (this.small.geometry as THREE.InstancedBufferGeometry).instanceCount = small;
    (this.wisps.geometry as THREE.InstancedBufferGeometry).instanceCount = wisps;
  }
}
