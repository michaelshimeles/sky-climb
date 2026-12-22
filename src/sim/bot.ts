import { MOVE, TICK } from '../shared/constants.ts';
import { moverPose, newPose } from '../shared/motion.ts';
import type { InputState, RouteNode, V3, WorldDef } from '../shared/types.ts';
import { cloneState, type Controller, type PlayerState } from './controller.ts';
import type { PhysWorld } from './physics.ts';

/**
 * Climbs the route with nothing but player inputs. For every step it tries plans on a copy of the player state, using the real controller,
 * and carries out one that works. The number of plans that work tells how forgiving the step is for a person.
 */
interface Plan {
  kind: 'walk' | 'jump';
  speed: 'walk' | 'run' | 'sprint';
  /** Metres to back up first. */
  back: number;
  /** Metres along the line at which jump is pressed. */
  takeoff: number;
  /** Seconds to stand still first, for moving pieces. */
  wait: number;
  /** 'pad' steps bounce through this node to the next. */
  bounce: boolean;
}
interface Run { plan: Plan; start: V3; t0: number; phase: 'wait' | 'back' | 'go' | 'air' | 'settle'; leg: number; started: number; jumped: boolean }

export interface EdgeReport {
  index: number;
  kind: 'walk' | 'jump';
  speed: string;
  /** Width in metres of the stretch where pressing jump works. Walks report Infinity. */
  window: number;
  /** The same in milliseconds at the approach speed. */
  windowMs: number;
  waited: number;
  gap: number;
  rise: number;
  /** Real milliseconds spent searching. */
  solveMs: number;
}
export type BotStatus = 'climbing' | 'done' | 'stuck';

const SPEED = { walk: MOVE.walk, run: MOVE.run, sprint: MOVE.sprint } as const;
const NONE: InputState = { x: 0, z: 0, yaw: 0, jump: false, sprint: false, walk: false, crouch: false, slow: false };
const TAKE_STEP = 0.2;

export class Bot {
  index: number;
  status: BotStatus = 'climbing';
  readonly report: EdgeReport[] = [];
  failure = '';
  private run: Run | null = null;
  private retries = 0;
  /** Longest search for one step, in simulated ticks. Not real time, so a busy machine gets the same answer as an idle one. */
  solveBudget = 90_000;
  private spent = 0;
  /** Real clock time (Date.now) after which a search gives up as undecided. For command-line checks only. */
  deadline = Infinity;
  outOfTime = false;
  private readonly pose = newPose();

  constructor(private readonly def: WorldDef, private readonly phys: PhysWorld, private readonly ctrl: Controller, start = 0, private readonly end = def.route.length - 1) {
    this.index = start;
  }

  /** Where a route node is at time `t`. */
  nodeAt(n: RouteNode, t: number): V3 {
    if (!n.on) return n.p;
    const i = this.phys.moverIndex.get(n.on);
    if (i === undefined) throw new Error(`route refers to unknown mover ${n.on}`);
    const d = this.phys.movers[i]!.def;
    moverPose(d.p, d.q, d.motion, t, this.pose);
    const v = this.pose.p.clone().set(...n.p).applyQuaternion(this.pose.q).add(this.pose.p);
    return [v.x, v.y, v.z];
  }

  private arrived(s: PlayerState, n: RouteNode, t: number): boolean {
    if (s.mode !== 'ground') return false;
    if (n.on && s.mover !== this.phys.moverIndex.get(n.on)) return false;
    const p = this.nodeAt(n, t);
    return Math.hypot(p[0] - s.x, p[2] - s.z) < (n.tol ?? 0.6) && Math.abs(p[1] - s.y) < 0.6;
  }

  /** The input a player following `run` would give right now. */
  private policy(run: Run, s: PlayerState, t: number): InputState {
    const plan = run.plan;
    const goal = this.def.route[this.index + 1 + run.leg]!;
    const inp: InputState = { ...NONE };
    let target = this.nodeAt(goal, t);
    if (run.phase === 'wait') {
      inp.yaw = Math.atan2(-(target[0] - s.x), -(target[2] - s.z));
      if (t - run.t0 >= plan.wait - 1e-6) { run.phase = plan.back > 0 ? 'back' : 'go'; run.start = [s.x, s.y, s.z]; }
      else return inp;
    }
    const face = (tx: number, tz: number) => { inp.yaw = Math.atan2(-(tx - s.x), -(tz - s.z)); };
    if (run.phase === 'back') {
      const dx = target[0] - run.start[0], dz = target[2] - run.start[2], l = Math.hypot(dx, dz) || 1;
      const bx = run.start[0] - (dx / l) * plan.back, bz = run.start[2] - (dz / l) * plan.back;
      const d = Math.hypot(bx - s.x, bz - s.z);
      face(bx, bz);
      if (d < 0.2 || t - run.t0 > plan.wait + 2.5) run.phase = 'go'; else { inp.z = 1; inp.walk = d < 0.7; return inp; }
    }
    if (run.phase === 'go') {
      const dx = target[0] - s.x, dz = target[2] - s.z, d = Math.hypot(dx, dz);
      face(target[0], target[2]);
      inp.sprint = plan.speed === 'sprint'; inp.walk = plan.speed === 'walk';
      if (plan.kind === 'walk') {
        inp.z = d < 0.15 ? 0 : 1;
        if (d < 0.5 && !plan.bounce) { inp.walk = true; inp.sprint = false; }
        if (s.vy > 6.5) { run.phase = 'air'; run.jumped = true; }
        return inp;
      }
      inp.z = 1;
      const lx = target[0] - run.start[0], lz = target[2] - run.start[2], l = Math.hypot(lx, lz) || 1;
      const along = ((s.x - run.start[0]) * lx + (s.z - run.start[2]) * lz) / l;
      if (along >= plan.takeoff - 1e-6) { inp.jump = true; run.phase = 'air'; run.jumped = true; }
      return inp;
    }
    // In the air, on a ledge, or walking the last bit.
    if (plan.bounce && run.leg === 0 && s.vy > 6.5) { run.leg = 1; target = this.nodeAt(this.def.route[this.index + 2]!, t); }
    const g = this.def.route[this.index + 1 + run.leg]!;
    // Time until the feet come down to the target height, to lead moving targets and avoid overshooting.
    let dy = s.y - target[1];
    let left = 0;
    if (s.mode === 'air') {
      const up = Math.max(0, s.vy) / MOVE.gravityUp;
      const peak = s.y + (s.vy > 0 ? (s.vy * s.vy) / (2 * MOVE.gravityUp) : 0);
      const v0 = Math.max(0, -s.vy);
      const h = Math.max(0, peak - target[1]);
      left = up + (Math.sqrt(v0 * v0 + 2 * MOVE.gravityDown * h) - v0) / MOVE.gravityDown;
      if (g.on) { target = this.nodeAt(g, t + left); dy = s.y - target[1]; }
    }
    const dx = target[0] - s.x, dz = target[2] - s.z, d = Math.hypot(dx, dz);
    face(target[0], target[2]);
    inp.sprint = plan.speed === 'sprint';
    if (s.mode === 'air') {
      const toward = d > 0.01 ? (s.vx * dx + s.vz * dz) / d : 0;
      const landAt = toward * left;
      if (dy < 0.05 && s.vy <= 0 && d > 0.12) inp.z = 1; // reach for the ledge
      else if (landAt > d + 0.9) inp.z = -1;
      else if (landAt > d + 0.1) inp.z = 0;
      else inp.z = d < 0.1 ? 0 : 1;
    } else if (s.mode === 'hang' || s.mode === 'climb') inp.z = 1;
    else { inp.z = d < 0.12 ? 0 : 1; inp.walk = d < 0.8; }
    if (s.mode === 'ground') inp.sprint = false;
    return inp;
  }

  private near(t: number, a: V3, b: V3): boolean {
    for (const m of this.phys.movers) {
      const r = m.def.radius + 9;
      for (const p of [a, b]) if (Math.hypot(m.def.p[0] - p[0], m.def.p[1] - p[1], m.def.p[2] - p[2]) < r) return true;
    }
    return false;
  }

  /** Plays a plan on a copy of the state. Returns the seconds it took, or -1 if it failed. */
  private rollout(s0: PlayerState, t0: number, plan: Plan, movers: boolean): number {
    const s = cloneState(s0);
    const run: Run = { plan, start: [s.x, s.y, s.z], t0, phase: plan.wait > 0 ? 'wait' : plan.back > 0 ? 'back' : 'go', leg: 0, started: t0, jumped: false };
    const goalIdx = this.index + (plan.bounce ? 2 : 1);
    const goal = this.def.route[goalIdx]!;
    const len = Math.hypot(goal.p[0] - s.x, goal.p[2] - s.z);
    const limit = Math.ceil((plan.wait + (plan.kind === 'walk' ? (goal.on ? 4 : len / SPEED[plan.speed] + 1.2) : 5.5) + plan.back) / TICK);
    // The previous trial left the moving pieces at some other time.
    if (movers) this.phys.setTime(t0, s, 14);
    const target0 = this.nodeAt(goal, t0);
    const floor = Math.min(s.y, goal.on ? s.y - 6 : target0[1]) - 2.6;
    const keep = this.ctrl.events.length;
    let t = t0, ok = -1, settled = 0;
    for (let k = 0; k < limit; k++) {
      const inp = this.policy(run, s, t);
      t = t0 + (k + 1) * TICK;
      if (movers) this.phys.setTime(t, s, 14);
      this.ctrl.step(s, inp);
      this.spent++;
      if (s.y < floor || s.mode === 'stun') break;
      // Landed, but not where we wanted: give it a moment to walk over, then stop.
      if (run.jumped && s.mode === 'ground' && (!plan.bounce || run.leg === 1) && (settled += TICK) > 1.1) break;
      if (plan.kind === 'walk' && !plan.bounce && s.mode === 'air' && s.airTime > 0.3) break;
      if ((plan.kind === 'walk' ? !plan.bounce || run.leg === 1 : run.jumped && (!plan.bounce || run.leg === 1)) && this.arrived(s, goal, t)) { ok = t - t0; break; }
    }
    this.ctrl.events.length = keep;
    return ok;
  }

  /** How far the player can run toward the next node before the ground ends or something blocks the way. */
  private runway(s0: PlayerState, t0: number, max: number): number {
    const s = cloneState(s0), goal = this.nodeAt(this.def.route[this.index + 1]!, t0);
    const lx = goal[0] - s.x, lz = goal[2] - s.z, l = Math.hypot(lx, lz) || 1, x0 = s.x, z0 = s.z;
    const inp = { ...NONE, z: 1, yaw: Math.atan2(-lx, -lz) };
    let along = 0;
    const keep = this.ctrl.events.length;
    for (let k = 0; k < 200 && along < max; k++) {
      this.ctrl.step(s, inp);
      const a = ((s.x - x0) * lx + (s.z - z0) * lz) / l;
      if (s.mode !== 'ground' || (k > 12 && a - along < 0.004)) break;
      along = a;
    }
    this.ctrl.events.length = keep;
    return along;
  }

  private solve(s: PlayerState, t: number): Run | null {
    const began = performance.now();
    const next = this.def.route[this.index + 1]!;
    const bounce = next.via === 'bounce' && this.index + 2 <= this.end;
    const goal = bounce ? this.def.route[this.index + 2]! : next;
    const here: V3 = [s.x, s.y, s.z];
    const there = this.nodeAt(next, t);
    const gap = Math.hypot(there[0] - s.x, there[2] - s.z), rise = there[1] - s.y;
    const cur = this.def.route[this.index]!;
    const timed = !!goal.on || !!next.on || s.mover >= 0 || !!cur.on;
    const movers = timed || this.near(t, here, there);
    const done = (plan: Plan, window: number): Run => {
      this.report.push({ index: this.index, kind: plan.kind, speed: plan.speed, window, windowMs: (window / SPEED[plan.speed]) * 1000, waited: plan.wait, gap, rise, solveMs: performance.now() - began });
      return { plan, start: here, t0: t, phase: plan.wait > 0 ? 'wait' : plan.back > 0 ? 'back' : 'go', leg: 0, started: t, jumped: false };
    };
    try {
      const cycle = timed ? Math.min(45, Math.max(4, ...[goal.on, next.on, cur.on, s.mover >= 0 ? this.phys.movers[s.mover]!.def.id : undefined]
        .map((id) => (id ? period(this.phys.movers[this.phys.moverIndex.get(id)!]!.def.motion) : 0)))) : 8;
      const WAIT = 15;
      const waits = [0];
      if (movers) for (let k = 1; k * WAIT * TICK <= cycle; k++) waits.push(k * WAIT * TICK);
      this.spent = 0;
      // Standing still is simulated once and shared by every trial that starts after it.
      const idle = cloneState(s);
      let at = t;
      let best: { plan: Plan; window: number } | null = null, firstFound = -1;
      const edge = this.runway(s, t, Math.min(gap, 14));
      for (const wait of waits) {
        if (this.spent > this.solveBudget) break;
        if (Date.now() > this.deadline) { this.outOfTime = true; return null; }
        if (wait > 0) {
          this.phys.setTime(at, idle, 14);
          for (let k = 0; k < WAIT; k++) { at += TICK; this.phys.setTime(at, idle, 14); this.ctrl.step(idle, { ...NONE, yaw: Math.atan2(-(there[0] - idle.x), -(there[2] - idle.z)) }); }
          if (idle.mode === 'air' && idle.airTime < 0.3) continue;
          if (idle.mode !== 'ground') break;
          // Skip moments when the target will be out of reach by the time we land.
          const p = this.nodeAt(next, at + 0.85);
          if (Math.hypot(p[0] - idle.x, p[2] - idle.z) > edge + 8.5 + (next.tol ?? 0.6) || p[1] - idle.y > 3) continue;
        }
        if (next.via !== 'jump') for (const speed of ['run', 'sprint', 'walk'] as const) {
          if (wait > 0 && speed !== 'run') continue;
          const plan: Plan = { kind: 'walk', speed, back: 0, takeoff: 0, wait, bounce };
          if (this.rollout(idle, at, { ...plan, wait: 0 }, movers) >= 0) return done(plan, Infinity);
        }
        if (next.via === 'walk') continue;
        for (const back of wait > 0 ? [0] : [0, 1.2, 2.4]) {
          for (const speed of rise > 1.2 ? (['run', 'sprint'] as const) : (['sprint', 'run'] as const)) {
            // Slide the take-off point along the approach and keep the widest stretch that works.
            let from = -1, count = 0, bestFrom = 0, bestCount = 0;
            const step = wait > 0 ? TAKE_STEP * 1.5 : TAKE_STEP;
            const lo = Math.max(-back, edge - 2.6), hi = edge + 0.5;
            const n = Math.ceil((hi - lo) / step);
            // From the brink backwards: the last metre before the edge is where most jumps work.
            for (let k = 0; k <= n; k++) {
              if (Date.now() > this.deadline) { this.outOfTime = true; return null; }
              if (this.rollout(idle, at, { kind: 'jump', speed, back, takeoff: hi - k * step, wait: 0, bounce }, movers) >= 0) {
                if (from < 0) { from = k; count = 0; }
                if (++count > bestCount) { bestCount = count; bestFrom = from; }
              } else { from = -1; if (bestCount > 0) break; }
            }
            if (bestCount > 0) {
              const window = bestCount * step;
              if (!best || window > best.window) best = { window, plan: { kind: 'jump', speed, back, takeoff: hi - (bestFrom + (bestCount - 1) / 2) * step, wait, bounce } };
              if (window >= 0.8) break;
            }
          }
          if (best && best.window >= 0.75) break;
        }
        // A person would also wait for a comfortable moment, so look a little further when the first one is tight.
        if (best && firstFound < 0) firstFound = wait;
        if (best && (best.window >= 0.7 || wait - firstFound > 2)) break;
        if (best && !timed) break;
      }
      if (!best) return null;
      // The middle of the window can fall between samples, so confirm it.
      if (this.rollout(s, t, best.plan, movers) < 0) best.plan.takeoff += TAKE_STEP / 2;
      return done(best.plan, best.window);
    } finally {
      this.phys.setTime(t - TICK, s, 45);
      this.phys.setTime(t, s, 45);
    }
  }

  /** Input for the next tick. `t` is the current world time, already applied to `phys`. */
  next(s: PlayerState, t: number): InputState {
    if (this.status !== 'climbing') return { ...NONE };
    if (this.run) {
      const goalIdx = this.index + (this.run.plan.bounce ? 2 : 1);
      if ((this.run.plan.kind === 'walk' ? !this.run.plan.bounce || this.run.leg === 1 : this.run.jumped && (!this.run.plan.bounce || this.run.leg === 1)) && this.arrived(s, this.def.route[goalIdx]!, t)) {
        this.index = goalIdx; this.run = null; this.retries = 0;
      } else if (t - this.run.started > this.run.plan.wait + 9) this.run = null;
    }
    if (this.index >= this.end) { this.status = 'done'; return { ...NONE }; }
    if (!this.run) {
      if (s.mode !== 'ground') return { ...NONE };
      if (this.retries++ > 3) { this.fail(s, 'gave up'); return { ...NONE }; }
      this.run = this.solve(s, t);
      if (!this.run) {
        // On a moving piece the world looks different a moment later.
        if (s.mover >= 0 && this.retries <= 3) return { ...NONE };
        this.fail(s, 'no plan works'); return { ...NONE };
      }
    }
    return this.policy(this.run, s, t);
  }

  /** Ends the climb because the game says so: the ending starts a little before the last step is reached. */
  finish(): void { this.status = 'done'; this.run = null; }

  private fail(s: PlayerState, why: string) {
    const a = this.def.route[this.index]!, b = this.def.route[this.index + 1]!;
    this.status = 'stuck';
    const f = (p: V3) => p.map((v) => v.toFixed(2)).join(', ');
    this.failure = `${why}: node ${this.index} (${a.note ?? ''} ${f(a.p)}${a.on ? ` on ${a.on}` : ''}) -> ${this.index + 1} (${b.note ?? ''} ${f(b.p)}${b.on ? ` on ${b.on}` : ''}); player at ${f([s.x, s.y, s.z])} ${s.mode}`;
  }
}

function period(m: import('../shared/types.ts').Motion): number {
  return m.k === 'all' ? Math.max(...m.of.map(period)) : Math.abs(m.period);
}
