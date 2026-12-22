// Material registry. Names are used by the builder; textures live in public/textures (CC0, Poly Haven, see CREDITS.md).
import type { Surface } from '../shared/types.ts';
import averages from './textureAverages.json' with { type: 'json' };

export interface MatDef {
  /** Texture set in public/textures, or null for a plain colour. */
  tex: string | null;
  /** Metres covered by one repeat of the texture. */
  scale: number;
  /** Direction of planks, grain or ridges in the image: along u, along v, or none. */
  grain: 'u' | 'v' | null;
  surface: Surface;
  roughness: number;
  metalness: number;
  /** Texture is neutral grey, so the piece's tint becomes its colour. */
  tintable?: boolean;
  /** Self-lit. Tint is the light colour. */
  glow?: number;
  opacity?: number;
}
const m = (tex: string | null, scale: number, grain: 'u' | 'v' | null, surface: Surface, roughness = 1, metalness = 0, more: Partial<MatDef> = {}): MatDef =>
  ({ tex, scale, grain, surface, roughness, metalness, ...more });

export const MATERIALS = {
  planks: m('planks', 1.6, 'v', 'wood'),
  beam: m('beam', 1.2, 'v', 'wood'),
  bluewood: m('bluewood', 1.5, 'u', 'wood'),
  plywood: m('plywood', 1.6, 'u', 'wood'),
  darkwood: m('darkwood', 1.2, 'u', 'wood', 0.8),
  finewood: m('finewood', 1.4, 'v', 'wood', 0.8),
  corrugated: m('corrugated', 1.6, 'v', 'metal', 1, 0.5),
  rustcorr: m('rustcorr', 2.0, 'v', 'metal', 1, 0.3),
  container: m('container', 2.0, 'v', 'metal', 0.9, 0.15, { tintable: true }),
  rust: m('rust', 1.8, null, 'metal', 1, 0.4),
  paintedmetal: m('paintedmetal', 2.2, 'v', 'metal', 0.9, 0.2),
  plate: m('plate', 1.0, null, 'metal', 0.8, 0.7),
  concrete: m('concrete', 3.0, null, 'stone'),
  concretefloor: m('concretefloor', 3.0, null, 'stone'),
  brick: m('brick', 1.3, 'u', 'stone'),
  plaster: m('plaster', 2.6, null, 'stone'),
  /** Painted wall. Takes its colour from the tint. */
  stucco: m('stucco', 2.4, null, 'stone', 1, 0, { tintable: true }),
  asphalt: m('asphalt', 3.0, null, 'stone'),
  marble: m('marble', 3.2, 'u', 'stone', 0.55),
  sandstone: m('sandstone', 2.2, 'u', 'stone'),
  rock: m('rock', 4.0, null, 'stone'),
  grass: m('grass', 3.0, null, 'grass'),
  dirt: m('dirt', 3.0, null, 'dirt'),
  gravel: m('gravel', 3.0, null, 'dirt'),
  moon: m('moon', 5.0, null, 'stone'),
  cobble: m('cobble', 2.0, null, 'stone'),
  rooftile: m('rooftile', 2.0, 'v', 'stone'),
  cloth: m('cloth', 0.8, null, 'cloth', 1, 0, { tintable: true }),
  velvet: m('velvet', 0.8, null, 'cloth', 1, 0, { tintable: true }),
  /** Plain colours. Set `tint`. */
  paint: m(null, 1, null, 'metal', 0.45, 0),
  plastic: m(null, 1, null, 'plastic', 0.32, 0),
  steel: m(null, 1, null, 'metal', 0.35, 0.9),
  brass: m(null, 1, null, 'metal', 0.28, 1),
  /** Brass that still reads as brass at night, when there is little to reflect. */
  gilt: m(null, 1, null, 'metal', 0.4, 0.5),
  porcelain: m(null, 1, null, 'glass', 0.12, 0),
  paper: m(null, 1, null, 'cloth', 0.95, 0),
  crystal: m(null, 1, null, 'crystal', 0.08, 0, { opacity: 0.72 }),
  glass: m(null, 1, null, 'glass', 0.05, 0, { opacity: 0.35 }),
  /** Self-lit: bulbs, neon, lava, stars. Tint is the light colour. */
  glow: m(null, 1, null, 'glass', 1, 0, { glow: 2.2 }),
} satisfies Record<string, MatDef>;

export type MatName = keyof typeof MATERIALS;

const avg = averages as unknown as Record<string, [number, number, number]>;
/** Average sRGB colour of a material, used by the far level of detail. */
export function averageColor(name: string): [number, number, number] {
  const d = MATERIALS[name as MatName] as MatDef | undefined;
  const a = d?.tex ? avg[d.tex] : undefined;
  return a ? [a[0] / 255, a[1] / 255, a[2] / 255] : [1, 1, 1];
}
