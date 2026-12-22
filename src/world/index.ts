import { Builder } from './builder.ts';
import type { SectionInfo, V3, WorldDef } from '../shared/types.ts';

/** A section module exports `build`. It must be deterministic: use `b.rand`, never Math.random or the clock. */
export interface SectionModule { build(b: Builder): void }

/**
 * The tower, bottom to top. Each section starts from the `entry` platform, which the section below owns and builds as its last piece
 * (at least 3 x 3 m, top centre exactly at the point given here), and ends by building the next section's `entry` platform.
 */
export const SECTIONS: (SectionInfo & { entry: V3; load: () => Promise<SectionModule> })[] = [
  { id: 'tintown', title: 'Tin Town', y0: 0, y1: 95, entry: [0, 0, 40], load: () => import('./sections/tintown/index.ts') },
  { id: 'waterworks', title: 'The Waterworks', y0: 95, y1: 190, entry: [28, 95, -20], load: () => import('./sections/waterworks/index.ts') },
  { id: 'rails', title: 'Loose Rails', y0: 190, y1: 290, entry: [-30, 190, -18], load: () => import('./sections/rails/index.ts') },
  { id: 'freight', title: 'Freight', y0: 290, y1: 395, entry: [-22, 290, 30], load: () => import('./sections/freight/index.ts') },
  { id: 'street', title: 'Upright Street', y0: 395, y1: 500, entry: [34, 395, 16], load: () => import('./sections/street/index.ts') },
  { id: 'attic', title: 'The Attic', y0: 500, y1: 605, entry: [10, 500, -38], load: () => import('./sections/attic/index.ts') },
  { id: 'marble', title: 'Marble Garden', y0: 605, y1: 705, entry: [-38, 605, 4], load: () => import('./sections/marble/index.ts') },
  { id: 'fair', title: 'Night Fair', y0: 705, y1: 805, entry: [16, 705, 36], load: () => import('./sections/fair/index.ts') },
  { id: 'escapement', title: 'The Escapement', y0: 805, y1: 900, entry: [36, 805, -14], load: () => import('./sections/escapement/index.ts') },
  { id: 'quiet', title: 'The Far Quiet', y0: 900, y1: 1000, entry: [-20, 900, -32], load: () => import('./sections/quiet/index.ts') },
];
export const FINISH: V3 = [0, 1000, 0];

export const sectionAt = (y: number): SectionInfo => {
  let s: SectionInfo = SECTIONS[0]!;
  for (const c of SECTIONS) if (y >= c.y0 - 1) s = c;
  return s;
};

export interface BuildOptions {
  /** Build only these sections (for fast iteration). */
  only?: string[];
  /** Called when a section fails to load or build. Without it the error is thrown. */
  onError?: (id: string, e: unknown) => void;
}

export async function buildWorld(opts: BuildOptions = {}): Promise<WorldDef> {
  const def: WorldDef = {
    sections: SECTIONS.map(({ id, title, y0, y1 }) => ({ id, title, y0, y1 })),
    colliders: [], visuals: [], models: [], movers: [], lights: [], triggers: [], route: [], routeStart: {},
    spawn: { p: [0, 0.1, 46], yaw: 0 }, finish: { p: FINISH, r: 3 },
  };
  const wanted = SECTIONS.filter((s) => !opts.only || opts.only.includes(s.id));
  // Load side by side, build in order: the result must not depend on network timing.
  const mods = await Promise.all(wanted.map((s) => s.load().catch((e: unknown) => { if (!opts.onError) throw e; opts.onError(s.id, e); return null; })));
  // The ground is always there.
  def.colliders.push({ shape: { t: 'box', h: [600, 5, 600] }, p: [0, -5, 0], q: [0, 0, 0, 1], surface: 'dirt', noGrab: true });
  wanted.forEach((s, i) => {
    const mod = mods[i];
    if (!mod) return;
    const b = new Builder(def, s);
    def.routeStart[s.id] = def.route.length;
    b.way(s.entry, { note: `${s.id}: entry` });
    // When a section is built alone, give the player its entry platform to start from.
    if (opts.only && s.y0 > 0 && !opts.only.includes(SECTIONS[SECTIONS.indexOf(SECTIONS.find((x) => x.id === s.id)!) - 1]!.id)) b.slab(s.entry, [4, 0.4, 4], 'planks');
    try { mod.build(b); } catch (e) { if (!opts.onError) throw e; opts.onError(s.id, e); }
  });
  if (opts.only) {
    const first = wanted[0]!;
    if (first.y0 > 0) def.spawn = { p: [first.entry[0], first.entry[1] + 0.1, first.entry[2]], yaw: Math.atan2(first.entry[0], first.entry[2]) };
  }
  return def;
}
