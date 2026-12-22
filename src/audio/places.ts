import { SECTIONS } from '../world/index.ts';
/** Height band of a section, for music that fills in on the way up. */
export function sectionSpan(id: string): [number, number] { const s = SECTIONS.find((x) => x.id === id); return s ? [s.y0, s.y1] : [0, 100]; }
