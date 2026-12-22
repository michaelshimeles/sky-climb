// Puts the height haze, softer shadow edges and the film curve into every built-in material by editing three's shader chunks once, before
// anything compiles. Characters, sprites and lines get the same air as the tower without knowing about it.
import * as THREE from 'three';
import { SKY_GLSL, TONE_GLSL } from './look.ts';

let done = false;

function swap(chunk: keyof typeof THREE.ShaderChunk, from: string, to: string): void {
  const src = THREE.ShaderChunk[chunk];
  if (!src.includes(from)) { console.error(`sky: cannot patch ${chunk}`); return; }
  (THREE.ShaderChunk as Record<string, string>)[chunk] = src.replace(from, to);
}

export function patchShaders(data: Float32Array): void {
  if (done) return;
  done = true;
  const chunks = THREE.ShaderChunk as Record<string, string>;
  chunks.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vSkyRay;\n#endif\n';
  // A row vector times the view matrix turns it back into world space.
  chunks.fog_vertex = '#ifdef USE_FOG\n\tvSkyRay = mvPosition.xyz * mat3( viewMatrix );\n#endif\n';
  chunks.fog_pars_fragment = `#ifdef USE_FOG\n\tuniform vec3 fogColor;\n\tvarying vec3 vSkyRay;\n${SKY_GLSL}\n#endif\n`;
  const apply = /* glsl */`
#if defined( USE_FOG ) && ! defined( SKY_FOG_DONE )
	#define SKY_FOG_DONE
	{
		vec4 air = skyFogAt( vSkyRay );
		#ifdef SKY_FOG_FADE
			gl_FragColor.a *= air.a;
		#else
			gl_FragColor.rgb = mix( air.rgb, gl_FragColor.rgb, air.a );
		#endif
	}
#endif
`;
  // Haze belongs before the film curve, and three adds fog after it.
  chunks.opaque_fragment += apply;
  chunks.fog_fragment = apply;
  // Glow sprites add light, so haze has to dim them instead of painting them.
  THREE.ShaderLib.sprite.fragmentShader = `#define SKY_FOG_FADE\n${THREE.ShaderLib.sprite.fragmentShader}`;
  // Shadows end softly at the border of the map instead of in a straight line.
  swap('shadowmap_pars_fragment', 'return mix( 1.0, shadow, shadowIntensity );',
    'vec2 edge = abs( shadowCoord.xy - 0.5 ) * 2.0;\n\t\t\tshadow = mix( shadow, 1.0, smoothstep( 0.8, 1.0, max( edge.x, edge.y ) ) );\n\t\t\treturn mix( 1.0, shadow, shadowIntensity );');
  swap('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }', `${TONE_GLSL}\nvec3 CustomToneMapping( vec3 color ) { return skyTone( color * toneMappingExposure ); }`);
  // Every material that can have fog reads the shared look. Typed arrays are passed by reference when three copies uniforms.
  const uniform = { value: data };
  (THREE.UniformsLib.fog as Record<string, unknown>).uSky = uniform;
  for (const s of Object.values(THREE.ShaderLib)) if ('fogColor' in s.uniforms) (s.uniforms as Record<string, unknown>).uSky = { value: data };
}
