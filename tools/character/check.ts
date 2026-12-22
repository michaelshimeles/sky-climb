// Measures what pictures cannot show: sliding feet, jumps in the motion, hands that miss the ledge, limbs that cannot reach.
//   npx tsx tools/character/check.ts [scene] [--fps=144] [--slow=0.3]
import { Vector3 } from 'three';
import { Animator } from '../../src/character/animator.ts';
import { B, BONES, FOOT } from '../../src/character/rig.ts';
import { over } from '../../src/character/solve.ts';
import { record } from '../../src/character/stage.ts';
import { TICK } from '../../src/shared/constants.ts';
import type { CharacterPose } from '../../src/shared/types.ts';

const opt = (k: string, d: number) => +(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const fps = opt('fps', 60), slow = opt('slow', 1), DT = 1 / fps;
const only = process.argv.slice(2).find((a) => !a.startsWith('--'));
const tracks = await record(only ? [only] : undefined);
const up = new Vector3(0, 1, 0);
/** What the game draws: positions between two ticks, everything else from the newer tick. */
function frames(poses: CharacterPose[]): CharacterPose[] {
  if (fps === 60 && slow === 1) return poses;
  const out: CharacterPose[] = [];
  for (let t = 0; t < (poses.length - 1) * TICK; t += DT * slow) {
    const i = Math.min(poses.length - 2, Math.floor(t / TICK)), f = t / TICK - i, a = poses[i]!, b = poses[i + 1]!;
    const near = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]) < 2;
    out.push({ ...b, p: near ? [a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f, a.p[2] + (b.p[2] - a.p[2]) * f] : b.p, yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * f });
  }
  return out;
}
let bad = 0;
const pct = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]! : 0);
console.log('scene'.padEnd(20), 'skate cm/s (mean, p95)'.padEnd(24), 'jerk'.padEnd(30), 'hand miss cm', ' leg stretch cm', ' lowest sole cm');
for (const { scene, poses } of tracks) {
  const a = new Animator(1);
  const skate: number[] = [], stretch: number[] = [], miss: number[] = [], low: number[] = [];
  const old: (Vector3 | null)[] = [null, null];
  const p1 = BONES.map(() => new Vector3()), p2 = BONES.map(() => new Vector3());
  let jerk = 0, jerkAt = '';
  frames(poses).forEach((p, i) => {
    a.update(DT, p);
    const world = (v: Vector3) => v.applyAxisAngle(up, a.yaw).add(new Vector3(...p.p));
    a.gait.feet.forEach((f, s) => {
      const bone = s ? B.footR : B.footL;
      const heel = f.pitch > 0.02;
      const c = world(new Vector3(0, -FOOT.ankle, heel ? FOOT.heel : -FOOT.ball).applyQuaternion(a.joints.rot[bone]!).add(a.joints.pos[bone]!));
      if (p.mode === 'ground') low.push((c.y - p.p[1]) * 100);
      const settled = p.modeTime > 0.2;
      const o = old[s]!;
      if (p.mode === 'ground' && f.down && settled) { if (o && o.distanceTo(c) < 0.15) skate.push((Math.hypot(c.x - o.x, c.z - o.z) / DT) * 100); old[s] = c; } else old[s] = null;
      if (p.mode === 'ground' && f.down) stretch.push(Math.max(0, over.leg[s]!) * 100);
      const h = a.holds[s]!;
      if (p.ledge && h.w > 0.97 && h.want > 0.97) miss.push(world(a.joints.pos[s ? B.fingR : B.fingL]!.clone()).distanceTo(h.world) * 100);
    });
    BONES.forEach((n, b) => {
      if (n.startsWith('tail') || n.startsWith('hem') || n === 'tip' || n === 'satchel') return;
      // Change of speed relative to the body from one frame to the next. A foot that strikes the ground at a sprint makes about 15 cm.
      const now = a.joints.pos[b]!.clone().applyAxisAngle(up, a.yaw), j = now.clone().addScaledVector(p1[b]!, -2).add(p2[b]!).length();
      if (i > 3 && j > jerk) { jerk = j; jerkAt = `${n} ${(i * DT * slow).toFixed(2)}s ${p.mode}`; }
      p2[b]!.copy(p1[b]!); p1[b]!.copy(now);
    });
  });
  const mean = skate.reduce((x, y) => x + y, 0) / Math.max(1, skate.length);
  const cells = [`${mean.toFixed(1)}, ${pct(skate, 0.95).toFixed(1)}`, `${(jerk * 100).toFixed(1)}cm ${jerkAt}`, `${pct(miss, 0.95).toFixed(2)} (${miss.length})`, pct(stretch, 0.98).toFixed(2), pct(low, 0.01).toFixed(2)];
  if (jerk > (scene.name === 'long fall' || scene.name === 'hard landing' ? 0.24 : 0.17) || pct(skate, 0.95) > 25 || pct(miss, 0.95) > 1.5) bad++;
  console.log(scene.name.padEnd(20), cells[0]!.padEnd(24), cells[1]!.padEnd(34), cells[2]!.padEnd(14), cells[3]!.padEnd(15), cells[4]);
}
if (fps !== 60) console.log('(jerk is per frame, so it is smaller at higher frame rates)');
console.log(bad ? `${bad} scenes over the limit` : 'all within limits');
