import type { V3 } from '../../shared/types.ts';
import type { Builder } from '../builder.ts';
import { FINISH, SECTIONS } from '../index.ts';
import type { MatName } from '../materials.ts';

/** Plain spiral of ledges from one joint to the next. Stands in for a section that is not built yet. */
export function placeholder(b: Builder): void {
  const i = SECTIONS.findIndex((s) => s.id === b.section.id);
  const a = SECTIONS[i]!.entry, z: V3 = SECTIONS[i + 1]?.entry ?? FINISH;
  const mats: MatName[] = ['planks', 'container', 'plate', 'concrete', 'brick', 'marble', 'bluewood', 'rustcorr'];
  const a0 = Math.atan2(a[2], a[0]), r0 = Math.hypot(a[0], a[2]), a1 = Math.atan2(z[2], z[0]), r1 = Math.hypot(z[0], z[2]);
  const turn = ((a1 - a0 + Math.PI * 4) % (Math.PI * 2)) + Math.PI * 2;
  const n = Math.max(Math.ceil((z[1] - a[1]) / 1.7), Math.ceil((turn * (r0 + r1)) / 2 / 4.6));
  for (let k = 1; k <= n; k++) {
    const f = k / n, ang = a0 + turn * f, r = r0 + (r1 - r0) * f;
    const p: V3 = k === n ? z : [Math.cos(ang) * r, a[1] + (z[1] - a[1]) * f, Math.sin(ang) * r];
    if (k === n) b.slab(p, [4, 0.5, 4], 'planks', { rot: 0 });
    else if (k % 9 === 4) { const id = b.mover(`m${k}`, p, { k: 'bob', amp: [0, 0.5, 0], period: 5, phase: k / 7 }, () => b.slab([0, 0, 0], [2.6, 0.4, 2.6], 'plate')); b.way([0, 0, 0], { on: id }); continue; }
    else b.slab(p, [b.range(2, 3.2), 0.4, b.range(2, 3.2)], b.pick(mats), { rot: b.range(0, 90), tint: b.pick([0xffffff, 0xd9a05b, 0x6fa3b5, 0xc45a45]) });
    b.way(p);
  }
}
