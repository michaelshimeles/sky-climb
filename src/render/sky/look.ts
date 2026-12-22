// What the sky, light and haze look like at each height of the climb. Everything that draws reads from here.
import * as THREE from 'three';

/** One stop on the way up. Colours are sRGB hex, distances in metres, angles in degrees. */
interface Key {
  y: number;
  /** Straight up, a third of the way up, at the horizon, and at the horizon on the sun's side. */
  zenith: number; mid: number; haze: number; hazeSun: number;
  /** Brightness of the whole sky. */
  lum: number;
  /** Glow around the sun. */
  glow: number; glowAmt: number;
  /** Where the sun stands: turn from +Z toward +X, and height above the horizon. */
  az: number; el: number;
  /** Light that casts shadows. */
  key: number; keyAmt: number;
  /** Light coming back up from below, and the strength of all soft light. */
  bounce: number; amb: number;
  /** Haze per metre: low smog and thin air. */
  smog: number; low: number; air: number;
  /** Lit and shaded side of clouds, share of the cloud sea that is filled, far cloud banks. */
  lit: number; shade: number; cover: number; bank: number;
  /** 0 by day, 1 when every lamp is lit. */
  night: number;
  stars: number; band: number; planet: number; aurora: number;
  /** Picture finish. */
  exposure: number; sat: number; contrast: number; bloom: number;
}

const KEYS: Key[] = [
  { y: 0, zenith: 0x4a80b4, mid: 0xa3b3b4, haze: 0xd4bd9f, hazeSun: 0xffcf98, lum: 0.94, glow: 0xffae5c, glowAmt: 0.6, az: 66, el: 27, key: 0xffc68c, keyAmt: 5.6, bounce: 0x7a6856, amb: 1.25,
    smog: 0xc8ac8a, low: 0.0013, air: 0.00034, lit: 0xffe2bc, shade: 0x9c8c8c, cover: 0.42, bank: 0.5, night: 0.04, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.98, sat: 1.12, contrast: 1.06, bloom: 0.5 },
  { y: 95, zenith: 0x377cc0, mid: 0x86b2cc, haze: 0xd2c8b4, hazeSun: 0xffd6a2, lum: 0.95, glow: 0xffbe76, glowAmt: 0.55, az: 62, el: 32, key: 0xffcc92, keyAmt: 5.4, bounce: 0x8a7455, amb: 1.15,
    smog: 0xc8b498, low: 0.0011, air: 0.00034, lit: 0xffe9c8, shade: 0xa39a9c, cover: 0.45, bank: 0.8, night: 0.02, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.95, sat: 1.12, contrast: 1.06, bloom: 0.45 },
  { y: 220, zenith: 0x2673c6, mid: 0x6faddc, haze: 0xc6d4d2, hazeSun: 0xffdca4, lum: 0.98, glow: 0xffd8a0, glowAmt: 0.55, az: 54, el: 40, key: 0xffe0b8, keyAmt: 5.4, bounce: 0x8b8168, amb: 1.05,
    smog: 0xd0ae7c, low: 0.001, air: 0.0003, lit: 0xfff3e0, shade: 0x9aa4b8, cover: 0.48, bank: 1, night: 0, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.88, sat: 1.12, contrast: 1.07, bloom: 0.4 },
  { y: 355, zenith: 0x2270c8, mid: 0x68aee4, haze: 0xc8dce8, hazeSun: 0xffeccb, lum: 1, glow: 0xffe6c0, glowAmt: 0.5, az: 46, el: 47, key: 0xffecd0, keyAmt: 5.2, bounce: 0x98a0a4, amb: 1,
    smog: 0xcdb48e, low: 0.0009, air: 0.00028, lit: 0xfffaf0, shade: 0x9fb0c8, cover: 0.55, bank: 0.8, night: 0, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.88, sat: 1.1, contrast: 1.06, bloom: 0.4 },
  { y: 400, zenith: 0x6f9fd0, mid: 0xa8c4de, haze: 0xe4e6e6, hazeSun: 0xfff1da, lum: 1, glow: 0xfff0d8, glowAmt: 0.5, az: 44, el: 50, key: 0xfff0dc, keyAmt: 3.2, bounce: 0xc2ccd6, amb: 1.12,
    smog: 0xcdb48e, low: 0.0008, air: 0.0003, lit: 0xffffff, shade: 0xafc0d6, cover: 0.7, bank: 0.4, night: 0, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.88, sat: 1.06, contrast: 1.02, bloom: 0.5 },
  { y: 440, zenith: 0x0f56bd, mid: 0x4b9ee8, haze: 0xb4d8f2, hazeSun: 0xf6f2e4, lum: 1.05, glow: 0xfff2dc, glowAmt: 0.6, az: 42, el: 50, key: 0xfff4e2, keyAmt: 5.6, bounce: 0xa9bccc, amb: 1.05,
    smog: 0xcab08c, low: 0.0008, air: 0.00024, lit: 0xffffff, shade: 0x92abd0, cover: 0.8, bank: 0.7, night: 0, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.86, sat: 1.15, contrast: 1.07, bloom: 0.45 },
  { y: 560, zenith: 0x0a47ab, mid: 0x3a8fe2, haze: 0xa6cfee, hazeSun: 0xffeccc, lum: 1.02, glow: 0xffe8c4, glowAmt: 0.6, az: 34, el: 41, key: 0xfff0d6, keyAmt: 5.6, bounce: 0xa4b4c6, amb: 1,
    smog: 0xc7a988, low: 0.0011, air: 0.00023, lit: 0xfffdf6, shade: 0x8aa2cc, cover: 0.78, bank: 0.6, night: 0, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.88, sat: 1.16, contrast: 1.07, bloom: 0.45 },
  { y: 635, zenith: 0x1c55a8, mid: 0x7faac8, haze: 0xeccba4, hazeSun: 0xffbe74, lum: 0.96, glow: 0xffa652, glowAmt: 0.7, az: 26, el: 19, key: 0xffb868, keyAmt: 5.8, bounce: 0xb08c78, amb: 0.95,
    smog: 0xc08a6c, low: 0.0011, air: 0.00023, lit: 0xffdcaa, shade: 0x9c92ac, cover: 0.76, bank: 0.7, night: 0.1, stars: 0, band: 0, planet: 0, aurora: 0, exposure: 0.92, sat: 1.15, contrast: 1.06, bloom: 0.55 },
  { y: 692, zenith: 0x27407e, mid: 0x9478a0, haze: 0xdc9a80, hazeSun: 0xff9a58, lum: 0.86, glow: 0xff8040, glowAmt: 0.8, az: 20, el: 7, key: 0xff8a48, keyAmt: 4.6, bounce: 0x8c6078, amb: 0.95,
    smog: 0x9a607a, low: 0.001, air: 0.00022, lit: 0xffb890, shade: 0x776a94, cover: 0.74, bank: 0.8, night: 0.4, stars: 0.08, band: 0, planet: 0.06, aurora: 0, exposure: 0.98, sat: 1.14, contrast: 1.05, bloom: 0.6 },
  { y: 738, zenith: 0x161d58, mid: 0x5a4192, haze: 0x9c6490, hazeSun: 0xf08a6c, lum: 0.72, glow: 0xff7c58, glowAmt: 0.6, az: 16, el: -1, key: 0xff9a80, keyAmt: 0.9, bounce: 0x5a4678, amb: 1.15,
    smog: 0x6a4a78, low: 0.001, air: 0.00021, lit: 0xd094b0, shade: 0x4e487e, cover: 0.74, bank: 0.7, night: 0.75, stars: 0.4, band: 0.05, planet: 0.3, aurora: 0, exposure: 1.05, sat: 1.12, contrast: 1.04, bloom: 0.65 },
  { y: 790, zenith: 0x0a1040, mid: 0x2b2a72, haze: 0x60488e, hazeSun: 0x9c5a86, lum: 0.6, glow: 0xb45a80, glowAmt: 0.35, az: 12, el: -6, key: 0xb9b4ff, keyAmt: 2, bounce: 0x34346a, amb: 1.35,
    smog: 0x3c3a68, low: 0.001, air: 0.0002, lit: 0x8486b8, shade: 0x2c305e, cover: 0.73, bank: 0.5, night: 1, stars: 0.75, band: 0.25, planet: 0.65, aurora: 0.1, exposure: 1.12, sat: 1.1, contrast: 1.04, bloom: 0.7 },
  { y: 850, zenith: 0x040823, mid: 0x0e1a4c, haze: 0x263c7c, hazeSun: 0x34457e, lum: 0.55, glow: 0x5060a0, glowAmt: 0.1, az: 8, el: -14, key: 0xc0c4ff, keyAmt: 2.7, bounce: 0x222c5c, amb: 1.5,
    smog: 0x2c3460, low: 0.001, air: 0.00019, lit: 0x7a86aa, shade: 0x1c2442, cover: 0.71, bank: 0.35, night: 1, stars: 1, band: 0.55, planet: 0.9, aurora: 0.45, exposure: 1.15, sat: 1.1, contrast: 1.05, bloom: 0.7 },
  { y: 930, zenith: 0x03030f, mid: 0x0b0c30, haze: 0x243066, hazeSun: 0x2c3468, lum: 0.52, glow: 0x5060a0, glowAmt: 0, az: 4, el: -22, key: 0xd6c8ff, keyAmt: 3, bounce: 0x222650, amb: 1.6,
    smog: 0x2a305c, low: 0.001, air: 0.00018, lit: 0x7a83a6, shade: 0x181d38, cover: 0.65, bank: 0.2, night: 1, stars: 1.25, band: 0.9, planet: 1, aurora: 0.9, exposure: 1.15, sat: 1.12, contrast: 1.06, bloom: 0.75 },
  { y: 1000, zenith: 0x020209, mid: 0x0b0828, haze: 0x2a2a66, hazeSun: 0x322e6a, lum: 0.52, glow: 0x5060a0, glowAmt: 0, az: 2, el: -26, key: 0xdccdff, keyAmt: 3.2, bounce: 0x24244e, amb: 1.6,
    smog: 0x2a2c5a, low: 0.001, air: 0.00018, lit: 0x7e82aa, shade: 0x181a36, cover: 0.63, bank: 0.1, night: 1, stars: 1.4, band: 1.1, planet: 1.05, aurora: 1.1, exposure: 1.15, sat: 1.14, contrast: 1.07, bloom: 0.8 },
];

/** The ringed planet hangs here, and lights the night. */
export const PLANET_DIR = dirFrom(-58, 27);
/** Where moonlight falls from: the planet, raised so that shadows stay short. */
const NIGHT_KEY = dirFrom(-50, 44);

function dirFrom(az: number, el: number): THREE.Vector3 {
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

/** The cloud bank the player climbs through. */
export const CLOUD_Y = 400;

type NumKey = 'lum' | 'glowAmt' | 'az' | 'el' | 'keyAmt' | 'amb' | 'low' | 'air' | 'cover' | 'bank' | 'night' | 'stars' | 'band' | 'planet' | 'aurora' | 'exposure' | 'sat' | 'contrast' | 'bloom';
type ColKey = 'zenith' | 'mid' | 'haze' | 'hazeSun' | 'glow' | 'key' | 'bounce' | 'smog' | 'lit' | 'shade';
const NUMS: NumKey[] = ['lum', 'glowAmt', 'az', 'el', 'keyAmt', 'amb', 'low', 'air', 'cover', 'bank', 'night', 'stars', 'band', 'planet', 'aurora', 'exposure', 'sat', 'contrast', 'bloom'];
const COLS: ColKey[] = ['zenith', 'mid', 'haze', 'hazeSun', 'glow', 'key', 'bounce', 'smog', 'lit', 'shade'];
const LINEAR = KEYS.map((k) => Object.fromEntries(COLS.map((c) => [c, new THREE.Color(k[c])])) as Record<ColKey, THREE.Color>);

const VEC = 18;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The look at one height, blended from the stops, and packed for the shaders. */
export class Look {
  readonly n = {} as Record<NumKey, number>;
  readonly c = Object.fromEntries(COLS.map((c) => [c, new THREE.Color()])) as Record<ColKey, THREE.Color>;
  readonly sunDir = new THREE.Vector3(0, 1, 0);
  /** Direction toward the light that casts shadows: the sun, then the planet. */
  readonly keyDir = new THREE.Vector3(0, 1, 0);
  /** Thickness of the cloud around the camera, per metre. */
  cloud = 0;
  /** Shared by every shader. A typed array, because three hands those to materials without copying. */
  readonly data = new Float32Array(VEC * 4);

  set(y: number, camY: number, time: number): void {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1]!.y <= y) i++;
    const a = KEYS[i]!, b = KEYS[i + 1]!, f = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    for (const k of NUMS) this.n[k] = a[k] + (b[k] - a[k]) * f;
    for (const k of COLS) this.c[k].copy(LINEAR[i]![k]).lerp(LINEAR[i + 1]![k], f);
    this.sunDir.copy(dirFrom(this.n.az, this.n.el));
    // The switch from sun to planet happens while both are dim.
    this.keyDir.copy(y < 745 ? dirFrom(this.n.az, Math.max(4, this.n.el)) : NIGHT_KEY);
    let key = this.n.keyAmt;
    key *= y < 745 ? 1 - smooth(715, 745, y) : smooth(745, 775, y);
    this.n.keyAmt = key;
    // Real cloud is patchy, so the thickness drifts.
    const inside = smooth(369, 389, camY) * (1 - smooth(410, 431, camY));
    this.cloud = inside * 0.052 * (1 + 0.28 * Math.sin(time * 0.31) + 0.16 * Math.sin(time * 0.83 + camY * 0.4));
    this.pack(time);
  }

  private pack(time: number): void {
    const { n, c } = this, L = n.lum, d = this.data;
    const rgb = (i: number, col: THREE.Color, k: number, w: number) => { d[i * 4] = col.r * k; d[i * 4 + 1] = col.g * k; d[i * 4 + 2] = col.b * k; d[i * 4 + 3] = w; };
    const vec = (i: number, v: THREE.Vector3, w: number) => { d[i * 4] = v.x; d[i * 4 + 1] = v.y; d[i * 4 + 2] = v.z; d[i * 4 + 3] = w; };
    rgb(0, c.zenith, L, n.stars);
    rgb(1, c.mid, L, n.band);
    rgb(2, c.haze, L, n.bank);
    rgb(3, c.hazeSun, L, n.aurora);
    vec(4, this.sunDir, smooth(-3, 1.5, n.el));
    rgb(5, c.glow, n.glowAmt, n.planet);
    vec(6, this.keyDir, n.night);
    rgb(7, c.key, n.keyAmt / Math.PI, time);
    rgb(8, c.bounce, 1, n.amb);
    rgb(9, c.smog, L, this.cloud);
    // Sunlit cloud is far brighter than white paint. The film curve needs that headroom to show its shape.
    rgb(10, c.lit, (0.35 + 0.65 * L) * (1.5 - 0.55 * n.night), n.cover);
    rgb(11, c.shade, 0.35 + 0.65 * L, 0);
    d[48] = n.low; d[49] = 1 / 42; d[50] = n.air; d[51] = 1 / 900;
    // Colour inside the cloud, and one over the distance where the world ends.
    rgb(13, c.haze, L * 1.22, 1 / 2500);
  }
}

/** Shader side of `Look.data`. */
export const SKY_GLSL = /* glsl */`
#ifndef SKY_LIB
#define SKY_LIB
uniform vec4 uSky[ ${VEC} ];
#define sZenith uSky[0].rgb
#define sStars uSky[0].a
#define sMid uSky[1].rgb
#define sBand uSky[1].a
#define sHaze uSky[2].rgb
#define sBank uSky[2].a
#define sHazeSun uSky[3].rgb
#define sAurora uSky[3].a
#define sSunDir uSky[4].xyz
#define sSunUp uSky[4].w
#define sGlow uSky[5].rgb
#define sPlanet uSky[5].a
#define sKeyDir uSky[6].xyz
#define sNight uSky[6].w
#define sKey uSky[7].rgb
#define sTime uSky[7].w
#define sBounce uSky[8].rgb
#define sAmb uSky[8].a
#define sSmog uSky[9].rgb
#define sCloud uSky[9].a
#define sLit uSky[10].rgb
#define sCover uSky[10].a
#define sShade uSky[11].rgb
#define sFog uSky[12]
#define sWhite uSky[13].rgb
#define sRim uSky[13].a

/** Colour of the horizon in this direction. */
vec3 skyHaze( vec3 d ) {
	float k = 0.5 + 0.5 * dot( d, sSunDir );
	return mix( sHaze, sHazeSun, k * k * k );
}
/** Colour of thick cloud in this direction. */
vec3 skyCloudFog( vec3 d ) {
	float k = max( dot( d, sSunDir ), 0.0 );
	// Bright overhead, blue below, warm toward the sun: enough to tell up from down in thick cloud.
	vec3 c = mix( sShade * 1.05, sWhite * 1.18, 0.45 + 0.55 * smoothstep( -0.8, 0.6, d.y ) );
	return c + sGlow * ( 0.4 * k * k + 0.8 * pow( k, 9.0 ) );
}
/** Cloud between its shaded and its sunlit side. */
vec3 skyCloud( float l ) { l = clamp( l, 0.0, 1.0 ); return mix( sShade * 0.86, sLit, l * l * ( 1.6 - 0.6 * l ) ); }
/** Haze between the eye and a point: rgb is the light it adds, a is how much of the point still shows. */
vec4 skyFogAt( vec3 ray ) {
	float len = length( ray );
	vec3 d = ray / max( len, 1e-3 );
	vec2 k = sFog.yw;
	vec2 kd = k * ray.y;
	kd = mix( kd, vec2( 1e-3 ), lessThan( abs( kd ), vec2( 1e-3 ) ) );
	vec2 od = sFog.xz * exp( -k * max( cameraPosition.y, 0.0 ) ) * ( 1.0 - exp( -kd ) ) / kd * len;
	float c = sCloud * len;
	float rim = len * sRim; rim *= rim; rim *= rim;
	float sum = od.x + od.y + c + rim;
	vec3 col = ( sSmog * od.x + skyHaze( d ) * ( od.y + rim ) + skyCloudFog( d ) * c ) / max( sum, 1e-6 );
	return vec4( col, exp( -sum ) );
}
#endif
`;
/** Sky without clouds or stars. Used by the dome and by the reflections. */
export const SKY_BASE_GLSL = /* glsl */`
vec3 skyBase( vec3 d ) {
	float y = max( d.y, 0.0 );
	vec3 up = mix( sMid, sZenith, pow( smoothstep( 0.02, 0.9, y ), 0.75 ) );
	vec3 c = mix( skyHaze( d ), up, 1.0 - exp( -y * 7.5 ) );
	float s = max( dot( d, sSunDir ), 0.0 );
	float s2 = s * s, s8 = s2 * s2 * s2 * s2;
	c += sGlow * ( 0.1 * s8 + 0.3 * s8 * s8 * s8 + 0.7 * pow( s, 180.0 ) );
	return c;
}
`;
/** Finish shared by the canvas path and the post path: exposure, film curve that keeps hues, saturation. */
export const TONE_GLSL = /* glsl */`
vec3 skyFilm( vec3 x ) {
	x *= 0.72;
	return ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 );
}
vec3 skyTone( vec3 c ) {
	c = max( c, vec3( 0.0 ) );
	// Per channel curves turn bright orange into yellow. Mixing in a curve on the brightest channel keeps the hue.
	float m = max( c.r, max( c.g, c.b ) ) + 1e-5;
	vec3 hue = c / m * skyFilm( vec3( m ) );
	return clamp( mix( skyFilm( c ), hue, 0.35 ), 0.0, 1.0 );
}
`;
