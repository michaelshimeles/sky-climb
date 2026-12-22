// Finish of the picture: bloom, film curve, grading, vignette, streaks while falling and the cool blur of slow motion.
import * as THREE from 'three';
import type { Settings } from '../../game/contracts.ts';
import { TONE_GLSL, type Look } from './look.ts';
import { drawQuad, QUAD_VERT } from './noise.ts';

const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; uniform float uFirst;
void main() {
	vec3 a = texture2D( uTex, vUv + uStep * vec2( -1.0, -1.0 ) ).rgb, b = texture2D( uTex, vUv + uStep * vec2( 1.0, -1.0 ) ).rgb;
	vec3 c = texture2D( uTex, vUv + uStep * vec2( -1.0, 1.0 ) ).rgb, d = texture2D( uTex, vUv + uStep * vec2( 1.0, 1.0 ) ).rgb;
	vec3 s;
	if ( uFirst > 0.5 ) {
		// Tiny hot spots count for less, so distant lamps do not flicker as they cross pixels.
		vec4 w = 1.0 / ( 1.0 + 0.35 * vec4( max( a.r, a.g ), max( b.r, b.g ), max( c.r, c.g ), max( d.r, d.g ) ) );
		s = ( a * w.x + b * w.y + c * w.z + d * w.w ) / ( w.x + w.y + w.z + w.w );
		s = clamp( s, 0.0, 40.0 );
	} else s = ( a + b + c + d ) * 0.25;
	if ( uCut > 0.0 ) { float m = max( s.r, max( s.g, s.b ) ); s *= smoothstep( uCut, uCut * 2.4, m ); }
	gl_FragColor = vec4( s, 1.0 );
}`;
const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uGain;
void main() {
	vec3 s = texture2D( uTex, vUv ).rgb * 4.0;
	s += ( texture2D( uTex, vUv + vec2( uStep.x, 0.0 ) ).rgb + texture2D( uTex, vUv - vec2( uStep.x, 0.0 ) ).rgb + texture2D( uTex, vUv + vec2( 0.0, uStep.y ) ).rgb + texture2D( uTex, vUv - vec2( 0.0, uStep.y ) ).rgb ) * 2.0;
	s += texture2D( uTex, vUv + uStep ).rgb + texture2D( uTex, vUv - uStep ).rgb + texture2D( uTex, vUv + vec2( uStep.x, -uStep.y ) ).rgb + texture2D( uTex, vUv + vec2( -uStep.x, uStep.y ) ).rgb;
	gl_FragColor = vec4( s / 16.0 * uGain, 1.0 );
}`;
const SHAFTS = /* glsl */`
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uSun; uniform float uAmt;
void main() {
	vec2 d = ( uSun - vUv ) * 0.85 / 18.0;
	float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	vec2 p = vUv + d * j; vec3 s = vec3( 0.0 ); float w = 1.0;
	for ( int i = 0; i < 18; i ++ ) { s += min( texture2D( uTex, p ).rgb, 6.0 ) * w; w *= 0.93; p += d; }
	gl_FragColor = vec4( s / 11.0 * uAmt, 1.0 );
}`;
const FINISH = /* glsl */`
varying vec2 vUv;
uniform sampler2D uTex, uSmall, uBloom, uShafts;
uniform float uExposure, uBloomAmt, uSat, uContrast, uFall, uSlow, uNight, uAspect, uTime, uShaftAmt;
uniform vec3 uKey;
${TONE_GLSL}
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
void main() {
	vec2 q = vUv - 0.5; float r = length( q * vec2( uAspect, 1.0 ) ) / length( vec2( uAspect, 1.0 ) * 0.5 );
	vec3 c = texture2D( uTex, vUv ).rgb;
	if ( uFall > 0.003 ) {
		// Speed pulls the edges of the picture toward the middle.
		float k = uFall * smoothstep( 0.22, 1.0, r ) * 0.085, w = 1.0;
		float j = hash( gl_FragCoord.xy );
		for ( int i = 1; i < 7; i ++ ) { float f = 1.0 - 0.14 * float( i ); c += texture2D( uTex, 0.5 + q * ( 1.0 - k * ( float( i ) - j ) / 6.0 * 1.6 ) ).rgb * f; w += f; }
		c /= w;
	}
	if ( uSlow > 0.003 ) {
		vec3 b = texture2D( uSmall, vUv ).rgb;
		c = mix( c, b, uSlow * smoothstep( 0.42, 1.0, r ) * 0.85 );
	}
	c += texture2D( uBloom, vUv ).rgb * uBloomAmt;
	#ifdef SHAFTS_ON
		c += texture2D( uShafts, vUv ).rgb * uShaftAmt;
	#endif
	c = skyTone( c * uExposure );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = mix( vec3( l ), c, uSat * ( 1.0 - 0.18 * uSlow ) );
	// Contrast around middle grey, cool shadows and warm lights.
	c = max( c, 0.0 );
	c = mix( c, c * c * ( 3.0 - 2.0 * c ), ( uContrast - 1.0 ) * 2.0 );
	c += vec3( -0.006, 0.0, 0.012 ) * ( 1.0 - smoothstep( 0.0, 0.35, l ) ) * l * 6.0;
	c *= mix( vec3( 1.0 ), mix( vec3( 1.02, 1.0, 0.965 ), vec3( 0.97, 0.99, 1.04 ), uNight ), smoothstep( 0.2, 0.9, l ) );
	if ( uSlow > 0.003 ) c = mix( c, vec3( dot( c, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 0.72, 1.02, 1.32 ), uSlow * 0.3 );
	if ( uFall > 0.003 ) {
		// Thin lines of air rushing past.
		float a = atan( q.y, q.x * uAspect ) * 28.0, id = floor( a ), h = hash( vec2( id, 7.0 ) );
		float run = fract( r * ( 0.7 + h ) - uTime * ( 2.6 + 2.0 * h ) + h * 9.0 );
		float line = smoothstep( 0.5, 0.0, abs( fract( a ) - 0.5 ) * ( 5.0 + 9.0 * h ) ) * smoothstep( 0.0, 0.3, run ) * smoothstep( 0.62, 0.3, run ) * step( 0.62, h );
		c += line * smoothstep( 0.4, 1.0, r ) * uFall * 0.16;
	}
	float vig = smoothstep( 0.45, 1.25, r );
	c *= 1.0 - vig * ( 0.42 + 0.3 * uSlow + 0.25 * uFall );
	c = clamp( c, 0.0, 1.0 );
	c = mix( c * 12.92, 1.055 * pow( c, vec3( 0.41666 ) ) - 0.055, step( 0.0031308, c ) );
	// One step of noise hides the banding in smooth skies.
	c += ( hash( gl_FragCoord.xy + fract( uTime ) * 61.0 ) + hash( gl_FragCoord.yx + 17.0 ) - 1.0 ) / 255.0;
	gl_FragColor = vec4( c, 1.0 );
}`;

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, add = false) => new THREE.ShaderMaterial({
  vertexShader: QUAD_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
  ...(add ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : { blending: THREE.NoBlending }),
});

export class Finish {
  private quality: Settings['quality'] = 'medium';
  private scene: THREE.WebGLRenderTarget | null = null;
  private levels: THREE.WebGLRenderTarget[] = [];
  private shafts: THREE.WebGLRenderTarget | null = null;
  private w = 1; private h = 1;
  private readonly down = pass(DOWN, { uTex: { value: null }, uStep: { value: new THREE.Vector2() }, uCut: { value: 0 }, uFirst: { value: 0 } });
  private readonly up = pass(UP, { uTex: { value: null }, uStep: { value: new THREE.Vector2() }, uGain: { value: 1 } }, true);
  private readonly ray = pass(SHAFTS, { uTex: { value: null }, uSun: { value: new THREE.Vector2() }, uAmt: { value: 1 } });
  private readonly end = pass(FINISH, {
    uTex: { value: null }, uSmall: { value: null }, uBloom: { value: null }, uShafts: { value: null }, uExposure: { value: 1 }, uBloomAmt: { value: 0.5 }, uSat: { value: 1 }, uContrast: { value: 1 },
    uFall: { value: 0 }, uSlow: { value: 0 }, uNight: { value: 0 }, uAspect: { value: 1 }, uTime: { value: 0 }, uShaftAmt: { value: 0 }, uKey: { value: new THREE.Vector3() },
  });
  private readonly v = new THREE.Vector3();
  fall = 0; slow = 0; time = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  setQuality(q: Settings['quality']): void {
    if (q === this.quality && this.scene) return;
    this.quality = q;
    if (q === 'high') this.end.defines = { SHAFTS_ON: '' }; else this.end.defines = {};
    this.end.needsUpdate = true;
    this.build();
  }
  resize(w: number, h: number): void {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.build();
  }

  private build(): void {
    this.scene?.dispose(); this.shafts?.dispose(); for (const l of this.levels) l.dispose();
    this.scene = this.shafts = null; this.levels = [];
    if (this.quality === 'low') return;
    // Medium packs colour into 32 bits instead of 64. With four samples per pixel that halves the memory traffic, which is what holds laptops back.
    const small = this.quality === 'medium' && this.packed();
    const format = small ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } as const : { type: THREE.HalfFloatType } as const;
    const opts = { ...format, depthBuffer: false, generateMipmaps: false } as const;
    this.scene = new THREE.WebGLRenderTarget(this.w, this.h, { ...format, samples: 4, generateMipmaps: false });
    // A quarter of the size is enough for a soft glow. High starts at half for a finer one.
    let d = this.quality === 'high' ? 2 : 4;
    for (let i = 0; i < (this.quality === 'high' ? 6 : 5); i++, d *= 2) this.levels.push(new THREE.WebGLRenderTarget(Math.max(2, Math.ceil(this.w / d)), Math.max(2, Math.ceil(this.h / d)), opts));
    if (this.quality === 'high') this.shafts = new THREE.WebGLRenderTarget(this.levels[1]!.width, this.levels[1]!.height, opts);
  }

  private canPack: boolean | null = null;
  /** Whether this browser can draw into the packed format. Asked once. */
  private packed(): boolean {
    if (this.canPack !== null) return this.canPack;
    const r = this.renderer, gl = r.getContext(), t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false });
    r.setRenderTarget(t);
    this.canPack = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    r.setRenderTarget(null); t.dispose();
    return this.canPack;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, look: Look): void {
    const { renderer: r, levels: L } = this;
    r.toneMappingExposure = look.n.exposure;
    if (!this.scene) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.scene);
    r.render(scene, camera);
    const D = this.down.uniforms, U = this.up.uniforms, E = this.end.uniforms;
    let from: THREE.WebGLRenderTarget = this.scene;
    L.forEach((to, i) => {
      D.uTex!.value = from.texture; D.uFirst!.value = i === 0 ? 1 : 0; D.uCut!.value = i === 1 ? 1.05 / look.n.exposure : 0;
      // Taps between pixels cover the whole footprint of the smaller picture.
      const k = i === 0 && this.quality !== 'high' ? 1 : 0.5;
      (D.uStep!.value as THREE.Vector2).set(k / from.width, k / from.height);
      drawQuad(r, to, this.down);
      from = to;
    });
    if (this.shafts) {
      this.v.copy(look.sunDir).multiplyScalar(1000).add(camera.position).project(camera);
      const facing = look.sunDir.dot(camera.getWorldDirection(new THREE.Vector3()));
      const amt = Math.max(0, facing - 0.25) * Math.max(0, 1 - look.n.night * 1.6) * Math.min(1, Math.max(0, (look.n.el + 4) / 6)) * (look.cloud > 0.01 ? 0.4 : 1);
      E.uShaftAmt!.value = amt * 0.34;
      this.ray.uniforms.uTex!.value = L[1]!.texture; (this.ray.uniforms.uSun!.value as THREE.Vector2).set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5);
      if (amt > 0.01) drawQuad(r, this.shafts, this.ray); else E.uShaftAmt!.value = 0;
      E.uShafts!.value = this.shafts.texture;
    }
    for (let i = L.length - 1; i > 1; i--) {
      U.uTex!.value = L[i]!.texture; (U.uStep!.value as THREE.Vector2).set(1 / L[i]!.width, 1 / L[i]!.height); U.uGain!.value = 0.95;
      drawQuad(r, L[i - 1]!, this.up);
    }
    E.uTex!.value = this.scene.texture; E.uSmall!.value = L[0]!.texture; E.uBloom!.value = L[1]!.texture;
    E.uExposure!.value = look.n.exposure; E.uBloomAmt!.value = look.n.bloom * 0.3; E.uSat!.value = look.n.sat; E.uContrast!.value = look.n.contrast;
    E.uFall!.value = this.fall; E.uSlow!.value = this.slow; E.uNight!.value = look.n.night; E.uAspect!.value = this.w / this.h; E.uTime!.value = this.time % 100;
    drawQuad(r, null, this.end);
  }
}
