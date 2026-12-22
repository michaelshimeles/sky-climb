import * as THREE from 'three';

/** Seen from close up the cloth needs more than vertex colours: seams, weave, stripes and the crumple of a waxed coat. */
const COMMON = /* glsl */ `
  varying vec3 vRest; varying vec4 vTint; varying vec4 vSurf; varying float vAlong;
`;
const DETAIL = /* glsl */ `
  uniform vec3 uCoat;
  float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // 1 on a line of half width w, faded out when it gets thinner than a pixel.
  float seam(float d, float w) { float a = fwidth(d) + 1e-5; return (1.0 - smoothstep(w, w + a, abs(d))) * min(1.0, w * 3.0 / a); }
  float kindIs(float k) { return step(abs(vSurf.z * 255.0 - k), 0.5); }
  float heroHeight; float heroSeam;
  vec3 heroColor() {
    vec3 c = vTint.rgb; vec3 p = vRest; heroHeight = 0.0; heroSeam = 0.0;
    float px = max(length(dFdx(p)), length(dFdy(p)));
    float fine = 1.0 - smoothstep(0.0012, 0.004, px);
    if (kindIs(1.0) > 0.5) {
      float body = step(abs(p.x), 0.27);
      float crumple = noise3(p * 24.0) * 0.6 + noise3(p * 55.0 + 7.0) * 0.4;
      heroHeight = crumple * 0.0045 + noise3(p * 900.0) * 0.00012 * fine;
      float s = seam(vAlong - 0.052, 0.0028) * step(p.y, 0.66) * body;
      s = max(s, seam(abs(p.x) - 0.031, 0.0012) * step(p.z, 0.0) * step(p.y, 1.08) * body);
      s = max(s, seam(p.x, 0.0014) * step(0.02, p.z) * step(p.y, 1.1) * body);
      s = max(s, seam(abs(p.x) - 0.066 - 0.05 * smoothstep(1.55, 1.25, p.y), 0.0014) * step(1.2, p.y) * step(-0.06, p.z));
      heroSeam = s;
      c *= uCoat * (0.93 + 0.12 * crumple);
      // Worn a little paler along the hem and the hood.
      c = mix(c, c * 1.12 + 0.012, smoothstep(0.62, 0.8, noise3(p * 13.0)) * 0.5);
      c *= 1.0 - 0.42 * s;
    } else if (kindIs(2.0) > 0.5) {
      float g = noise3(p * 60.0) * 0.6 + noise3(p * 170.0) * 0.4;
      heroHeight = g * 0.0016;
      c *= 0.82 + 0.34 * g;
      float edge = seam(vAlong - 0.05, 0.007) * step(0.001, vAlong);
      c = mix(c, c * 1.7 + 0.03, edge * 0.7); heroSeam = edge;
    } else if (kindIs(3.0) > 0.5) {
      if (vAlong > 0.0) {
        // Cream with one wide and two thin stripes in every repeat.
        float loop = step(1.04, p.y) * step(length(p.xz), 0.21) * step(p.z, 0.147);
        float t = fract(vAlong * mix(4.0, 4.5, loop) + mix(0.15, 0.9, loop));
        float w = fwidth(vAlong * mix(4.0, 4.5, loop)) + 0.001;
        float band = smoothstep(0.42 - w, 0.42 + w, t) - smoothstep(0.66 - w, 0.66 + w, t);
        float thin = smoothstep(0.74 - w, 0.74 + w, t) - smoothstep(0.80 - w, 0.80 + w, t) + smoothstep(0.28 - w, 0.28 + w, t) - smoothstep(0.34 - w, 0.34 + w, t);
        c = mix(c, vec3(0.030, 0.125, 0.165), clamp(band, 0.0, 1.0));
        c = mix(c, vec3(0.62, 0.27, 0.055), clamp(thin, 0.0, 1.0));
      }
      vec2 k = vec2(p.x + p.z, p.y) * 300.0;
      heroHeight = (sin(k.x + sin(k.y) * 0.8) * 0.5 + sin(k.y) * 0.5) * 0.0011 * fine + noise3(p * 80.0) * 0.0016;
      c *= 0.9 + 0.16 * noise3(p * 90.0);
    } else if (kindIs(4.0) > 0.5) {
      c *= 0.88 + 0.16 * noise3(vec3(p.xy * 40.0, p.z * 9.0));
      heroHeight = noise3(p * 45.0) * 0.0008;
    } else if (kindIs(6.0) > 0.5) {
      heroHeight = noise3(p * 70.0) * 0.0012; c *= 0.9 + 0.18 * noise3(p * 120.0);
    } else if (kindIs(8.0) > 0.5) {
      float h = noise3(vec3(p.x * 190.0, p.y * 16.0, p.z * 60.0)); heroHeight = h * 0.0016; c *= 0.7 + 0.6 * h;
    }
    return c;
  }
  vec3 heroBump(vec3 pos, vec3 n, float face) {
    vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1) * face;
    vec3 g = sign(det) * (dFdx(heroHeight) * r1 + dFdy(heroHeight) * r2);
    return normalize(abs(det) * n - g);
  }
`;

export interface HeroMaterial extends THREE.MeshStandardMaterial { coat: THREE.Color }

export function heroMaterial(color: number): HeroMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }) as HeroMaterial;
  m.coat = new THREE.Color(color);
  m.name = 'hero';
  m.onBeforeCompile = (s) => {
    s.uniforms['uCoat'] = { value: m.coat };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aTint; attribute vec4 aSurf; attribute float aAlong;\n${COMMON}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vTint = vec4(pow(aTint.rgb, vec3(2.2)), aTint.a); vSurf = aSurf; vAlong = aAlong;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}${DETAIL}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = heroColor();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.y + heroSeam * 0.2, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kindIs(5.0) * 0.85;')
      .replace('#include <normal_fragment_maps>', `normal = heroBump(-vViewPosition, normal, faceDirection);
        // Cloth and skin glow a little at grazing angles.
        float heroRim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * (kindIs(1.0) * 0.35 + kindIs(3.0) * 0.6 + kindIs(6.0) * 0.4 + kindIs(0.0) * 0.4 + kindIs(8.0) * 0.5);
        diffuseColor.rgb *= 1.0 + heroRim;`)
      .replace('#include <aomap_fragment>', `float heroAo = vTint.a;
        reflectedLight.indirectDiffuse *= mix(0.22, 1.0, heroAo); reflectedLight.indirectSpecular *= heroAo * heroAo;
        reflectedLight.directDiffuse *= mix(0.62, 1.0, smoothstep(0.0, 0.7, heroAo)); reflectedLight.directSpecular *= smoothstep(0.1, 0.7, heroAo);`);
  };
  m.customProgramCacheKey = () => 'sky-hero';
  return m;
}
