// The sky itself: gradient, sun, far cloud banks, stars, a band of far suns, the ringed planet and the aurora.
import * as THREE from 'three';
import { CLOUD_Y, PLANET_DIR, SKY_BASE_GLSL, SKY_GLSL } from './look.ts';
import { seeded } from './noise.ts';

const DOME_FRAG = /* glsl */`
varying vec3 vDir;
uniform sampler2D uNoise;
#include <common>
#include <dithering_pars_fragment>
${SKY_GLSL}
${SKY_BASE_GLSL}
// Tilt of the band of far suns.
const vec3 BAND = vec3( 0.42, 0.55, -0.72 );
void main() {
	vec3 d = normalize( vDir );
	vec3 c = skyBase( d );
	float cover = 0.0;
	if ( sBand > 0.01 ) {
		vec3 n = normalize( BAND ), t = normalize( cross( n, vec3( 0.0, 1.0, 0.0 ) ) ), b = cross( n, t );
		float h = dot( d, n );
		// Three whole repeats around the band, so that it closes without a seam.
		vec2 uv = vec2( atan( dot( d, b ), dot( d, t ) ) * 0.15915494 * 3.0, h * 0.5 );
		float cloud = textureLod( uNoise, uv, 0.0 ).b * 0.6 + textureLod( uNoise, uv * 3.0 + 0.4, 0.0 ).b * 0.4, dust = textureLod( uNoise, uv * 2.0 + vec2( 0.0, 0.3 ), 0.0 ).r * 0.6 + textureLod( uNoise, uv * 5.0, 0.0 ).g * 0.4;
		float wide = exp( -h * h * 16.0 ), core = exp( -h * h * 90.0 );
		float lane = smoothstep( 0.4, 0.62, dust ) * exp( -( h - 0.02 ) * ( h - 0.02 ) * 140.0 );
		vec3 band = vec3( 0.075, 0.085, 0.2 ) * wide * ( 0.35 + 1.1 * cloud ) + vec3( 0.36, 0.25, 0.32 ) * core * smoothstep( 0.25, 0.8, cloud );
		// Faint coloured gas away from the band, so that the zenith is not plain black.
		vec2 g = d.xz / ( 1.2 + abs( d.y ) );
		float gas = textureLod( uNoise, g * 0.42 + 0.15, 0.0 ).b, gas2 = textureLod( uNoise, g * 0.7 + 0.6, 0.0 ).r;
		c += ( vec3( 0.05, 0.015, 0.075 ) * smoothstep( 0.4, 0.85, gas ) + vec3( 0.0, 0.03, 0.05 ) * smoothstep( 0.35, 0.8, gas2 ) ) * sBand * smoothstep( 0.0, 0.5, d.y );
		c += band * ( 1.0 - 0.8 * lane ) * sBand * smoothstep( -0.05, 0.3, d.y );
	}
	#ifdef FAR_CLOUDS
	// The cloud sea goes on to the horizon, past the end of its mesh.
	float over = cameraPosition.y - ${CLOUD_Y + 15}.0;
	if ( over > 0.0 && d.y < 0.0 ) {
		float t = over / max( -d.y, 0.004 );
		vec2 p = cameraPosition.xz + d.xz * t, w = p + vec2( 2.2, 1.3 ) * sTime;
		// Seen at a flat angle one pixel covers a long strip, so the noise is read blurred.
		float lod = clamp( log2( t * sqrt( t / over ) * 0.0004 ) + 0.6, 0.0, 7.0 );
		float n = textureLod( uNoise, w / 5600.0, max( 0.0, lod - 1.5 ) ).r * 0.5 + textureLod( uNoise, vec2( w.x * 0.83 - w.y * 0.56, w.x * 0.56 + w.y * 0.83 ) / 1500.0, lod ).r * 0.5;
		float ahead = textureLod( uNoise, ( w + sKeyDir.xz * 220.0 ) / 5600.0, max( 0.0, lod - 1.5 ) ).r * 0.5 + textureLod( uNoise, vec2( w.x * 0.83 - w.y * 0.56, w.x * 0.56 + w.y * 0.83 ) / 1500.0 + 0.05, lod ).r * 0.5;
		float a = smoothstep( 0.0, 0.1, n - mix( 0.74, 0.3, sCover ) ) * smoothstep( 2300.0, 3400.0, length( p ) );
		vec3 col = skyCloud( 0.66 + ( n - ahead ) * 2.4 + ( n - 0.5 ) * 0.9 );
		col += sGlow * 0.3 * pow( max( dot( d, sSunDir ), 0.0 ), 8.0 );
		c = mix( c, col, a * exp( -t * 0.00013 ) * smoothstep( 0.0, 30.0, over ) * 0.9 );
	}
	// Thin high streaks.
	if ( d.y > 0.02 ) {
		vec2 p = d.xz / ( d.y + 0.16 );
		float s = textureLod( uNoise, p * 0.09 + vec2( sTime * 0.0006, 0.0 ), 0.0 ).a, m = textureLod( uNoise, p.yx * 0.05 + 0.2, 0.0 ).b;
		float a = smoothstep( 0.42, 0.95, s ) * smoothstep( 0.42, 0.72, m ) * smoothstep( 0.02, 0.22, d.y ) * sBank;
		c = mix( c, sLit * 0.66 + sGlow * 0.12, a * 0.55 );
	}
	// Heaped clouds standing on the horizon.
	if ( sBank > 0.01 && d.y > -0.02 && d.y < 0.34 ) {
		float az = atan( d.x, d.z ) * 0.15915494;
		vec2 p = vec2( az * 3.0 + sTime * 0.00018, d.y * 0.95 + 0.13 );
		float shape = textureLod( uNoise, vec2( az * 2.0, 0.63 ), 3.0 ).b;
		float top = 0.045 + 0.24 * smoothstep( 0.35, 0.72, shape );
		float n1 = textureLod( uNoise, p, 0.0 ).r, n2 = textureLod( uNoise, p * 3.0 + 0.4, 0.0 ).g;
		float dens = n1 * 0.78 + n2 * 0.22 + 0.16 - smoothstep( -0.01, top, d.y ) * 0.62;
		float a = smoothstep( 0.4, 0.5, dens );
		if ( a > 0.003 ) {
			vec2 sun = vec2( clamp( atan( sSunDir.x, sSunDir.z ) * 0.15915494 - az, -0.12, 0.12 ), 0.1 );
			sun = normalize( sun + vec2( 0.0, 0.03 ) );
			float ahead = textureLod( uNoise, p + sun * 0.022, 0.0 ).r * 0.78 + textureLod( uNoise, ( p + sun * 0.012 ) * 3.0 + 0.4, 0.0 ).g * 0.22;
			float lit = clamp( 0.52 + ( n1 * 0.78 + n2 * 0.22 - ahead ) * 4.5 + ( d.y / top - 0.5 ) * 0.42, 0.0, 1.0 );
			vec3 col = skyCloud( lit );
			float rim = 1.0 - smoothstep( 0.4, 0.62, dens );
			col += sGlow * rim * pow( max( dot( d, sSunDir ), 0.0 ), 10.0 ) * 0.7;
			// Far clouds sink into the haze.
			col = mix( skyHaze( d ), col, 0.35 + 0.5 * smoothstep( 0.0, 0.16, d.y ) );
			cover = a * smoothstep( -0.015, 0.04, d.y ) * min( 1.0, sBank * 1.15 );
			c = mix( c, col, cover * 0.94 );
		}
	}
	float sd = dot( d, sSunDir );
	float disc = smoothstep( 0.99968, 0.99986, sd ) + 0.16 * exp( ( sd - 1.0 ) * 2600.0 );
	c += ( sKey * 0.6 + sGlow + 0.4 ) * disc * 9.0 * sSunUp * ( 1.0 - cover );
	#endif
	// Inside the cloud bank the sky is gone.
	if ( sCloud > 0.0005 ) {
		// Slow swirls of thicker and thinner cloud.
		vec2 p = vec2( atan( d.x, d.z ) * 0.31830989, d.y * 0.55 );
		float s = textureLod( uNoise, p + vec2( sTime * 0.006, sTime * 0.003 ), 1.0 ).b * 0.6 + textureLod( uNoise, p * 2.0 + vec2( -sTime * 0.009, sTime * 0.007 ), 1.0 ).r * 0.4;
		c = mix( skyCloudFog( d ) * ( 0.74 + 0.52 * s ), c, exp( -sCloud * 260.0 ) );
	}
	// The small float format of the medium tier has few steps, so the gradient gets a little noise before it is stored.
	c *= 1.0 + ( rand( gl_FragCoord.xy * 0.01 ) - 0.5 ) * 0.022;
	gl_FragColor = vec4( c, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#ifdef TONE_MAPPING
		#include <dithering_fragment>
	#endif
}`;

const FAR_VERT = /* glsl */`
varying vec3 vDir;
void main() {
	vDir = mat3( modelMatrix ) * position;
	gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * vDir, 1.0 );
	gl_Position.z = gl_Position.w * 0.9999999;
}`;

export function makeDome(data: Float32Array, noise: THREE.Texture): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({ name: 'sky', uniforms: { uSky: { value: data }, uNoise: { value: noise } }, vertexShader: FAR_VERT, fragmentShader: `#define FAR_CLOUDS\n${DOME_FRAG}`, side: THREE.BackSide, depthWrite: false, dithering: true });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), mat);
  m.frustumCulled = false;
  // After everything solid, so that only the open sky costs anything.
  m.renderOrder = 900;
  return m;
}

/** Stars as points: sharp at any resolution, and cheaper than looking for them in every pixel. */
export function makeStars(data: Float32Array): THREE.Points {
  const r = seeded(77), n = 5200, pos = new Float32Array(n * 3), info = new Float32Array(n * 4);
  const N = new THREE.Vector3(0.42, 0.55, -0.72).normalize(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    do v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
    v.normalize();
    if (i % 5 < 2) v.addScaledVector(N, -v.dot(N) * (0.72 + 0.28 * r())).normalize();
    if (v.y < -0.12) v.y *= -1;
    pos.set([v.x * 100, v.y * 100, v.z * 100], i * 3);
    // Many faint, few bright.
    const mag = 0.05 + 0.95 * Math.pow(r(), 11), warm = r();
    info.set([mag, warm, r() * 6.283, 0.6 + r() * 2.4], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aStar', new THREE.BufferAttribute(info, 4));
  const mat = new THREE.ShaderMaterial({
    name: 'stars', uniforms: { uSky: { value: data }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
attribute vec4 aStar; varying vec3 vCol; uniform float uPx;
${SKY_GLSL}
void main() {
	vec3 d = position * 0.01;
	gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
	gl_Position.z = gl_Position.w * 0.9999998;
	// The faint ones come out last.
	float on = smoothstep( 0.85 - aStar.x * 1.6, 1.25 - aStar.x * 1.6, sStars * 1.15 ) * exp( -sCloud * 260.0 );
	float tw = 0.75 + 0.25 * sin( sTime * aStar.w + aStar.z ) * ( 1.3 - d.y );
	float b = ( 0.12 + 3.2 * aStar.x ) * on * tw * smoothstep( -0.06, 0.22, d.y ) * min( 1.3, sStars + 0.2 );
	vCol = mix( mix( vec3( 1.0, 0.72, 0.5 ), vec3( 1.0, 0.96, 0.9 ), smoothstep( 0.0, 0.35, aStar.y ) ), vec3( 0.62, 0.76, 1.0 ), smoothstep( 0.4, 1.0, aStar.y ) ) * b;
	gl_PointSize = uPx * ( 1.35 + 2.4 * aStar.x );
	if ( b < 0.004 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`,
    fragmentShader: /* glsl */`
varying vec3 vCol;
#include <common>
void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float a = max( 0.0, 1.0 - dot( p, p ) );
	gl_FragColor = vec4( vCol * a * 1.4, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
  const m = new THREE.Points(g, mat);
  m.frustumCulled = false; m.renderOrder = -20;
  return m;
}

/** A banded rose and teal giant with wide broken rings. */
export function makePlanet(data: Float32Array, noise: THREE.Texture): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    name: 'planet', transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: { uSky: { value: data }, uNoise: { value: noise }, uCentre: { value: PLANET_DIR.clone().multiplyScalar(100) } },
    vertexShader: /* glsl */`
varying vec2 vP; uniform vec3 uCentre;
void main() {
	vec3 f = normalize( uCentre ), r = normalize( cross( vec3( 0.0, 1.0, 0.0 ), f ) ), u = cross( f, r );
	// Radius 1 on the quad is the globe. The size is about 25 degrees across.
	vP = position.xy * vec2( 2.75, 1.7 );
	vec3 w = uCentre + ( -r * vP.x + u * vP.y ) * 22.0;
	gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * w, 1.0 );
	gl_Position.z = gl_Position.w * 0.9999997;
}`,
    fragmentShader: /* glsl */`
varying vec2 vP; uniform sampler2D uNoise;
#include <common>
${SKY_GLSL}
const vec3 AXIS = vec3( -0.3355, 0.9010, 0.2751 );
const vec3 SUN = vec3( -0.6198, 0.3799, 0.6867 );
vec4 ring( float r ) {
	float t = ( r - 1.42 ) / 1.18;
	if ( t < 0.0 || t > 1.0 ) return vec4( 0.0 );
	float n = textureLod( uNoise, vec2( 0.31, t * 0.62 ), 0.0 ).b, f = textureLod( uNoise, vec2( 0.77, t * 2.6 ), 0.0 ).b;
	float a = smoothstep( 0.0, 0.05, t ) * ( 1.0 - smoothstep( 0.93, 1.0, t ) ) * ( 0.25 + 1.0 * smoothstep( 0.3, 0.62, n * 0.6 + f * 0.4 ) );
	a *= 1.0 - 0.92 * smoothstep( 0.016, 0.006, abs( t - 0.56 ) ) ;
	a *= 1.0 - 0.8 * smoothstep( 0.03, 0.01, abs( t - 0.24 ) );
	vec3 c = mix( vec3( 1.0, 0.78, 0.55 ), vec3( 0.72, 0.66, 0.98 ), smoothstep( 0.1, 0.9, t + ( f - 0.5 ) * 0.5 ) );
	return vec4( c * ( 0.65 + 0.7 * f ), clamp( a, 0.0, 1.0 ) * 0.9 );
}
void main() {
	float r = length( vP ), px = fwidth( r );
	vec4 o = vec4( 0.0 );
	float disc = 1.0 - smoothstep( 1.0 - px, 1.0 + px, r );
	if ( disc > 0.0 ) {
		vec3 n = vec3( vP, sqrt( max( 0.0, 1.0 - r * r ) ) );
		float lat = dot( n, AXIS );
		vec3 east = normalize( cross( AXIS, vec3( 0.0, 0.0, 1.0 ) ) ), front = cross( east, AXIS );
		float lon = atan( dot( n, east ), dot( n, front ) );
		float w = textureLod( uNoise, vec2( lon * 0.12 + sTime * 0.0004, lat * 0.5 ), 0.0 ).b - 0.5;
		float w2 = textureLod( uNoise, vec2( lon * 0.3 + sTime * 0.0009, lat * 1.6 ), 0.0 ).r - 0.5;
		float l = lat + w * 0.09 + w2 * 0.035;
		float bands = 0.5 + 0.5 * sin( l * 19.0 + sin( l * 7.0 ) * 1.6 ), thin = 0.5 + 0.5 * sin( l * 53.0 + 1.0 );
		vec3 c = mix( vec3( 0.78, 0.33, 0.28 ), vec3( 0.98, 0.72, 0.5 ), bands );
		c = mix( c, vec3( 0.95, 0.86, 0.74 ), thin * 0.28 );
		c = mix( c, vec3( 0.16, 0.42, 0.48 ), smoothstep( 0.48, 0.86, abs( l ) ) * 0.9 );
		c = mix( c, vec3( 0.32, 0.17, 0.32 ), smoothstep( 0.07, 0.0, abs( l + 0.29 ) ) * 0.55 );
		// One long pale storm.
		vec2 s = vec2( ( lon - 0.45 ) * 0.42, l - 0.21 );
		c = mix( c, vec3( 1.0, 0.93, 0.84 ), smoothstep( 0.085, 0.045, length( s * vec2( 0.75, 1.5 ) ) ) * 0.75 );
		float nl = dot( n, SUN );
		float day = smoothstep( -0.12, 0.5, nl );
		float t = -dot( n, AXIS ) / dot( SUN, AXIS );
		if ( t > 0.0 ) day *= 1.0 - 0.75 * ring( length( n + SUN * t ) ).a;
		c *= day * 1.15 + 0.025;
		float edge = pow( 1.0 - n.z, 3.0 );
		c += vec3( 0.45, 0.6, 1.0 ) * edge * ( 0.12 + 0.75 * smoothstep( -0.3, 0.6, nl ) );
		o = vec4( c, 1.0 ) * disc;
	}
	float side = dot( normalize( vP + 1e-4 ), normalize( SUN.xy ) );
	float air = exp( -max( r - 1.0, 0.0 ) * 11.0 ) * ( 1.0 - disc ) * smoothstep( -0.7, 0.9, side );
	o.rgb += vec3( 0.32, 0.42, 0.95 ) * air * 0.42;
	// The ring plane, seen from slightly above.
	float z = -( vP.x * AXIS.x + vP.y * AXIS.y ) / AXIS.z;
	float rr = length( vec3( vP, z ) );
	vec4 g = ring( rr );
	if ( g.a > 0.0 && ( z > 0.0 || r > 1.0 - px ) ) {
		if ( z < 0.0 ) g.a *= 1.0 - disc;
		vec3 p = vec3( vP, z );
		float along = dot( p, SUN );
		float sh = along < 0.0 ? smoothstep( 0.94, 1.04, length( p - SUN * along ) ) : 1.0;
		g.rgb *= 0.05 + 0.95 * sh;
		o = vec4( g.rgb * g.a, g.a ) + o * ( 1.0 - g.a );
	}
	float show = sPlanet * exp( -sCloud * 260.0 );
	// Pale by dusk, solid at night: the haze in front of it adds the colour of the sky.
	o *= clamp( show, 0.0, 1.0 );
	o.a *= smoothstep( 0.0, 0.9, show );
	o.rgb *= 0.78;
	gl_FragColor = o;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <premultiplied_alpha_fragment>
}`.replace('#include <premultiplied_alpha_fragment>', '') });
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false; m.renderOrder = -19;
  return m;
}

/** Hanging curtains of light, high above the far side of the world. */
export function makeAurora(data: Float32Array, noise: THREE.Texture): THREE.Mesh {
  const segs = 150, curtains = 3, pos: number[] = [], info: number[] = [], idx: number[] = [];
  for (let k = 0; k < curtains; k++) for (let i = 0; i <= segs; i++) for (let j = 0; j < 2; j++) { pos.push(i / segs, j, k); info.push(0); }
  for (let k = 0; k < curtains; k++) for (let i = 0; i < segs; i++) { const a = (k * (segs + 1) + i) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    name: 'aurora', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uSky: { value: data }, uNoise: { value: noise } },
    vertexShader: /* glsl */`
varying vec3 vP;
${SKY_GLSL}
void main() {
	float t = sTime * 0.05, u = position.x, k = position.z;
	float a = mix( 1.0, 4.4, u ) + k * 0.35 + 0.1 * sin( u * 9.0 + t * 1.3 + k * 2.0 ) + 0.05 * sin( u * 23.0 - t * 2.1 + k );
	float r = 100.0 + k * 34.0 + 16.0 * sin( u * 7.0 + k * 1.7 - t ) + 7.0 * sin( u * 17.0 + t * 1.7 );
	float h = 26.0 + k * 9.0 + 7.0 * sin( u * 5.0 + k * 2.4 + t * 0.6 );
	vec3 p = vec3( sin( a ) * r, h + position.y * ( 46.0 + 16.0 * sin( u * 6.0 + k ) ), cos( a ) * r );
	vP = vec3( u, position.y, k );
	gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * p, 1.0 );
	gl_Position.z = gl_Position.w * 0.9999996;
	if ( sAurora < 0.01 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`,
    fragmentShader: /* glsl */`
varying vec3 vP; uniform sampler2D uNoise;
#include <common>
${SKY_GLSL}
void main() {
	float t = sTime, u = vP.x * 5.0 + vP.z * 0.37;
	float rays = texture2D( uNoise, vec2( u * 1.6 + t * 0.004, 0.2 + t * 0.002 ) ).b;
	float fine = texture2D( uNoise, vec2( u * 5.0 - t * 0.008, 0.6 ) ).b;
	float sweep = texture2D( uNoise, vec2( u * 0.22 - t * 0.0035, 0.85 + vP.z * 0.2 ) ).b;
	float h = vP.y;
	float len = 0.45 + 0.9 * rays;
	float a = smoothstep( 0.0, 0.07, h ) * exp( -h * 3.4 / len ) * ( 0.55 + 0.65 * smoothstep( 0.3, 0.8, fine ) );
	a *= smoothstep( 0.3, 0.8, sweep ) * smoothstep( 0.0, 0.12, vP.x ) * smoothstep( 1.0, 0.88, vP.x );
	vec3 c = mix( vec3( 0.12, 1.0, 0.55 ), vec3( 0.12, 0.6, 0.95 ), smoothstep( 0.05, 0.4, h ) );
	c = mix( c, vec3( 0.75, 0.22, 0.85 ), smoothstep( 0.3, 0.85, h ) );
	gl_FragColor = vec4( c * a * sAurora * ( 0.75 - 0.15 * vP.z ), 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.renderOrder = -18;
  return m;
}
