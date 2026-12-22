// The scarf tail and the coat hem. Points in world space, pulled by gravity, wind and the player's own speed.
import { Quaternion, Vector3 } from 'three';
import { B, hemAngle, HEMS, REST, TAIL_LEN, TAIL_ROOT, TAILS } from './rig.ts';
import { clamp } from './channels.ts';
import type { Joints } from './skin.ts';

const H = 1 / 120;
const HEM_LEN = 0.285;
const hemOut = Array.from({ length: HEMS }, (_, i) => { const a = hemAngle(i); return new Vector3(Math.sin(a), 0, -Math.cos(a)); });
const hemRoot = Array.from({ length: HEMS }, (_, i) => new Vector3(...REST[B.hem0 + i]!).sub(new Vector3(...REST[B.pelvis]!)));
const hemDir = hemRoot.map((r, i) => new Vector3(hemOut[i]!.x * 0.245, 0.455 - REST[B.pelvis]![1], hemOut[i]!.z * 0.225).sub(r).normalize());
/** Cosine of the widest angle for each point of the hem, front to back. */
const HEM_LEAST = hemOut.map((o) => (o.z < -0.5 ? 0.25 : o.z > 0.5 ? 0.74 : 0.66));
const tailRoot = new Vector3(TAIL_ROOT[0], TAIL_ROOT[1], TAIL_ROOT[2] + 0.012).sub(new Vector3(...REST[B.chest]!));

const t1 = new Vector3(), t2 = new Vector3(), t3 = new Vector3(), t4 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion();
const t5 = new Vector3(), cx = new Vector3(), cy = new Vector3(), cz = new Vector3();

/** Nearest point on a-b to p. */
function nearest(a: Vector3, b: Vector3, p: Vector3, out: Vector3): Vector3 {
  out.subVectors(b, a);
  const t = clamp(t4.subVectors(p, a).dot(out) / Math.max(1e-6, out.lengthSq()));
  return out.multiplyScalar(t).add(a);
}

interface Body { pelvis: Vector3; neck: Vector3; head: Vector3; bagL: Vector3; bagR: Vector3; hipL: Vector3; hipR: Vector3; kneeL: Vector3; kneeR: Vector3; ankleL: Vector3; ankleR: Vector3 }
const PARTS = ['pelvis', 'neck', 'head', 'bagL', 'bagR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const;
const body = (): Body => Object.fromEntries(PARTS.map((k) => [k, new Vector3()])) as unknown as Body;

export class Cloth {
  private readonly tail: Vector3[] = Array.from({ length: TAILS + 1 }, () => new Vector3());
  private readonly tailOld: Vector3[] = this.tail.map(() => new Vector3());
  private readonly hem: Vector3[] = hemOut.map(() => new Vector3());
  private readonly hemOld: Vector3[] = this.hem.map(() => new Vector3());
  private readonly rootNow = new Vector3();
  private readonly rootOld = new Vector3();
  private acc = 0;
  private time: number;
  private fresh = true;
  // World-space copies of the joints the cloth can touch.
  private readonly now = body();
  private readonly was = body();
  private readonly hipsNow = new Quaternion();
  private readonly hipsWas = new Quaternion();
  private readonly hips = new Quaternion();
  private readonly upright = new Quaternion();
  /** The body at the current substep: at a low frame rate it must not jump through the cloth. */
  private readonly w = body();

  constructor(seed: number) { this.time = seed * 7.3; }
  reset(): void { this.fresh = true; }

  /** 1 while the body is curled up: the coat wraps the legs instead of hanging. */
  cling = 0;
  /** Height the cloth may not sink below, in world space. */
  floor = -1e9;

  update(dt: number, j: Joints, origin: Vector3, facing: Quaternion, vel: Vector3): void {
    const { pos, rot } = j, n0 = this.now;
    for (const k of PARTS) this.was[k].copy(n0[k]);
    this.hipsWas.copy(this.hipsNow); this.upright.copy(facing);
    const toWorld = (p: Vector3, out: Vector3) => out.copy(p).applyQuaternion(facing).add(origin);
    toWorld(pos[B.pelvis]!, n0.pelvis); toWorld(pos[B.neck]!, n0.neck);
    toWorld(t1.set(0, 0.16, 0.02).applyQuaternion(rot[B.head]!).add(pos[B.head]!), n0.head);
    toWorld(t1.set(-0.085, -0.108, 0.045).applyQuaternion(rot[B.satchel]!).add(pos[B.satchel]!), n0.bagL);
    toWorld(t1.set(0.09, -0.108, 0.045).applyQuaternion(rot[B.satchel]!).add(pos[B.satchel]!), n0.bagR);
    toWorld(pos[B.thighL]!, n0.hipL); toWorld(pos[B.shinL]!, n0.kneeL); toWorld(pos[B.footL]!, n0.ankleL);
    toWorld(pos[B.thighR]!, n0.hipR); toWorld(pos[B.shinR]!, n0.kneeR); toWorld(pos[B.footR]!, n0.ankleR);
    this.rootOld.copy(this.rootNow);
    toWorld(t1.copy(tailRoot).applyQuaternion(rot[B.chest]!).add(pos[B.chest]!), this.rootNow);
    this.hipsNow.copy(facing).multiply(rot[B.pelvis]!);
    if (this.fresh || this.rootOld.distanceToSquared(this.rootNow) > 9) {
      this.fresh = false; this.rootOld.copy(this.rootNow); this.acc = 0;
      for (const k of PARTS) this.was[k].copy(n0[k]);
      this.hipsWas.copy(this.hipsNow);
      this.tail.forEach((p, i) => { p.copy(this.rootNow); p.y -= i * TAIL_LEN; p.addScaledVector(t1.set(0, 0, 1).applyQuaternion(facing), Math.min(0.12, i * 0.05)); this.tailOld[i]!.copy(p); });
      this.hem.forEach((p, i) => { p.copy(hemDir[i]!).multiplyScalar(HEM_LEN).add(hemRoot[i]!).applyQuaternion(this.hipsNow).add(n0.pelvis); this.hemOld[i]!.copy(p); });
    }
    this.acc += Math.min(dt, 0.1);
    const n = Math.min(12, Math.floor(this.acc / H + 1e-6));
    this.acc = n === 12 ? 0 : this.acc - n * H;
    const speed = vel.length();
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      for (const k of PARTS) this.w[k].lerpVectors(this.was[k], n0[k], f);
      this.hips.slerpQuaternions(this.hipsWas, this.hipsNow, f);
      this.time += H; this.stepTail(f, speed); this.stepHem(this.hips);
    }
    if (n === 0) { // Faster screens than the cloth: carry it along so that it does not shake against the body.
      t1.subVectors(n0.pelvis, this.was.pelvis);
      for (const p of this.hem) p.add(t1); for (const p of this.hemOld) p.add(t1);
      t1.subVectors(this.rootNow, this.rootOld);
      this.tail[0]!.copy(this.rootNow); this.tailOld[0]!.copy(this.rootNow);
    }
    this.write(j, facing, speed);
  }

  /** Slow, uneven breeze. */
  private wind(out: Vector3, at: number): Vector3 {
    const t = this.time;
    const gust = 0.75 + 0.45 * Math.sin(t * 0.61 + 1) + 0.35 * Math.sin(t * 1.37);
    return out.set(1.15 * gust + 0.3 * Math.sin(t * 2.3 + at), 0.12 * Math.sin(t * 1.9 + at * 2), 0.5 * Math.sin(t * 0.43) + 0.55 * gust);
  }

  private stepTail(f: number, speed: number) {
    const { tail, tailOld, w } = this;
    tail[0]!.lerpVectors(this.rootOld, this.rootNow, f); tailOld[0]!.copy(tail[0]!);
    for (let i = 1; i <= TAILS; i++) {
      const p = tail[i]!, o = tailOld[i]!;
      const vx = (p.x - o.x) / H, vy = (p.y - o.y) / H, vz = (p.z - o.z) / H;
      o.copy(p);
      const air = this.wind(t1, i * 0.5); air.x -= vx; air.y -= vy; air.z -= vz;
      const flow = air.length(), eff = Math.min(flow, 9);
      const c = 2.3 * (0.75 + 0.35 * i / TAILS) * (flow > 9 ? 9 / flow : 1);
      // Ripples run down the ribbon, faster in more wind.
      t2.copy(air).multiplyScalar(1 / Math.max(0.01, flow));
      t3.set(-t2.z, 0, t2.x).multiplyScalar(1); if (t3.lengthSq() < 0.05) t3.set(1, 0, 0); t3.normalize();
      const ph = this.time * (5 + eff * 2.2) - i * 1.05, amp = Math.min(13, eff * eff * 0.4) * (0.3 + i / TAILS);
      const side = Math.sin(ph) * amp, lift = Math.sin(ph * 0.83 + 1.3) * amp * 0.7;
      t4.crossVectors(t2, t3);
      const ax = air.x * c + t3.x * side + t4.x * lift, ay = -8.2 + air.y * c + t3.y * side + t4.y * lift, az = air.z * c + t3.z * side + t4.z * lift;
      p.x += (vx + ax * H) * H; p.y += (vy + ay * H) * H; p.z += (vz + az * H) * H;
    }
    for (let it = 0; it < 6; it++) {
      for (let i = 1; i <= TAILS; i++) {
        const a = tail[i - 1]!, b = tail[i]!;
        t1.subVectors(b, a); const d = t1.length() || 1e-6, e = (d - TAIL_LEN) / d;
        if (i === 1) b.addScaledVector(t1, -e); else { a.addScaledVector(t1, e * 0.42); b.addScaledVector(t1, -e * 0.58); }
      }
      // Cloth resists sharp folds.
      for (let i = 2; i <= TAILS; i++) {
        const a = tail[i - 2]!, b = tail[i]!; t1.subVectors(b, a); const d = t1.length() || 1e-6, min = TAIL_LEN * 1.45;
        if (d < min) { const e = ((min - d) / d) * 0.25; b.addScaledVector(t1, e); if (i > 2) a.addScaledVector(t1, -e); }
      }
      if (it % 3 === 2) for (let i = 1; i <= TAILS; i++) {
        const p = tail[i]!;
        this.push(p, w.head, w.head, 0.205);
        this.push(p, w.bagL, w.bagR, 0.112);
        this.push(p, w.pelvis, w.neck, 0.165);
        this.push(p, w.hipL, w.kneeL, 0.13); this.push(p, w.kneeL, w.ankleL, 0.085); this.push(p, w.hipR, w.kneeR, 0.13); this.push(p, w.kneeR, w.ankleR, 0.085);
        if (p.y < this.floor) p.y = this.floor;
      }
    }
    if (speed > 60) for (let i = 1; i <= TAILS; i++) tailOld[i]!.copy(tail[i]!);
  }

  private push(p: Vector3, a: Vector3, b: Vector3, r: number) {
    nearest(a, b, p, t2); t3.subVectors(p, t2);
    const d2 = t3.lengthSq();
    if (d2 >= r * r || d2 < 1e-9) return;
    const d = Math.sqrt(d2); p.addScaledVector(t3, (r - d) / d);
  }

  private stepHem(hips: Quaternion) {
    const { hem, hemOld, w } = this;
    for (let i = 0; i < HEMS; i++) {
      const p = hem[i]!, o = hemOld[i]!;
      const vx = (p.x - o.x) / H, vy = (p.y - o.y) / H, vz = (p.z - o.z) / H;
      o.copy(p);
      const root = t1.copy(hemRoot[i]!).applyQuaternion(hips).add(w.pelvis);
      // Cloth hangs down whatever the hips do, unless the body is curled up.
      const rest = t2.copy(hemDir[i]!).applyQuaternion(this.upright).lerp(t3.copy(hemDir[i]!).applyQuaternion(hips), 0.25 + 0.75 * this.cling);
      rest.normalize().multiplyScalar(HEM_LEN).add(root);
      const out = t5.copy(hemOut[i]!).applyQuaternion(hips);
      if (this.cling > 0) rest.lerp(t4.copy(w.kneeL).add(w.kneeR).multiplyScalar(0.5).addScaledVector(out, 0.05), this.cling * 0.9);
      const air = this.wind(t3, i * 1.7); air.x = air.x * 0.5 - vx; air.y = air.y * 0.5 - vy; air.z = air.z * 0.5 - vz;
      const flow = air.length(), c = 3.4 * Math.min(1, 7.5 / Math.max(1, flow)) * (1 - 0.7 * this.cling);
      const flap = Math.sin(this.time * (9 + Math.min(flow, 12) * 2.1) + i * 2.4) * Math.min(flow, 12) * 0.9;
      const k = 190 + 2400 * this.cling;
      const ax = (rest.x - p.x) * k + air.x * c, ay = (rest.y - p.y) * k + air.y * c - 4 + flap, az = (rest.z - p.z) * k + air.z * c;
      const damp = Math.exp(-(7 + 40 * this.cling) * H);
      p.x += (vx * damp + ax * H) * H; p.y += (vy * damp + ay * H) * H; p.z += (vz * damp + az * H) * H;
      this.clear(p, w.hipL, w.kneeL, out, 0.118, 0); this.clear(p, w.kneeL, w.ankleL, out, 0.055, 0.5);
      this.clear(p, w.hipR, w.kneeR, out, 0.118, 0); this.clear(p, w.kneeR, w.ankleR, out, 0.055, 0.5);
      // The coat is buttoned: the back may billow, but it never turns inside out. In front a knee may lift it further.
      t3.subVectors(p, root).normalize();
      const axis = t4.copy(hemDir[i]!).applyQuaternion(hips), dot = t3.dot(axis), least = this.cling > 0.5 ? -0.2 : HEM_LEAST[i]!;
      if (dot < least) { t3.addScaledVector(axis, -dot).normalize().multiplyScalar(Math.sqrt(1 - least * least)).addScaledVector(axis, least); }
      p.copy(root).addScaledVector(t3, HEM_LEN);
      if (p.y < this.floor) p.y = this.floor;
    }
    // Neighbours are sewn together.
    for (let i = 0; i < HEMS; i++) {
      const a = hem[i]!, b = hem[(i + 1) % HEMS]!; t1.subVectors(b, a); const d = t1.length() || 1e-6;
      const min = 0.12 - 0.05 * this.cling, e = d > 0.225 ? (d - 0.225) / d : d < min ? (d - min) / d : 0; a.addScaledVector(t1, e * 0.3); b.addScaledVector(t1, -e * 0.3);
    }
  }
  /** Keeps a hem point on the outer side of a leg, so the coat drapes over a raised knee. */
  private clear(p: Vector3, a: Vector3, b: Vector3, out: Vector3, r: number, lift: number) {
    cx.subVectors(b, a); const l2 = Math.max(1e-6, cx.lengthSq()), t = clamp(cy.subVectors(p, a).dot(cx) / l2, 0, 1.12);
    cz.copy(a).addScaledVector(cx, t); cy.subVectors(p, cz);
    cx.multiplyScalar(1 / Math.sqrt(l2));
    // Outward, but square to the thigh.
    cz.copy(out); cz.y += lift; cz.addScaledVector(cx, -cz.dot(cx)); const n = cz.length(); if (n < 0.2) return; cz.multiplyScalar(1 / n);
    const side = cy.dot(cz); cx.cross(cz); const across = Math.abs(cy.dot(cx)), reach = r * 1.35;
    if (across > reach || side < -0.24) return;
    const need = r * Math.sqrt(1 - (across / reach) ** 2);
    if (side < need) p.addScaledVector(cz, (need - side) * 0.6);
  }

  private write(j: Joints, facing: Quaternion, speed: number) {
    const { pos, rot } = j, inv = q2.copy(facing).invert();
    for (let i = 0; i < HEMS; i++) {
      const b = B.hem0 + i, hipsRot = rot[B.pelvis]!;
      const root = pos[b]!.copy(hemRoot[i]!).applyQuaternion(hipsRot).add(pos[B.pelvis]!);
      t1.copy(this.hem[i]!).sub(t2.copy(root).applyQuaternion(facing).add(t3.copy(this.now.pelvis).sub(t4.copy(pos[B.pelvis]!).applyQuaternion(facing)))).applyQuaternion(inv).normalize();
      t2.copy(hemDir[i]!).applyQuaternion(hipsRot);
      rot[b]!.setFromUnitVectors(t2, t1).multiply(hipsRot);
    }
    const origin = t4.copy(this.now.pelvis).sub(t3.copy(pos[B.pelvis]!).applyQuaternion(facing)).clone();
    // The ribbon starts across the back and turns as little as possible from there.
    cx.set(1, 0, 0).applyQuaternion(rot[B.chest]!);
    for (let i = 0; i < TAILS; i++) {
      const b = B.tail0 + i, p = this.tail[i]!, n = this.tail[i + 1]!;
      pos[b]!.copy(p).sub(origin).applyQuaternion(inv);
      cy.subVectors(p, n).applyQuaternion(inv).normalize();
      cx.addScaledVector(cy, -cx.dot(cy)).normalize();
      const roll = Math.sin(this.time * (4 + Math.min(speed, 9) * 1.4) - i * 0.8) * 0.085 * Math.min(1, 0.15 + speed / 6) + 0.05 * Math.min(1, speed / 5);
      cz.crossVectors(cx, cy);
      cx.multiplyScalar(Math.cos(roll)).addScaledVector(cz, Math.sin(roll)).normalize();
      cz.crossVectors(cx, cy);
      basisQuat(rot[b]!);
    }
  }
  /** World positions of the ribbon, for checks. */
  points(): readonly Vector3[] { return this.tail; }
}

/** cx, cy, cz to a quaternion. */
function basisQuat(out: Quaternion): void {
  const a = cx.x, b = cy.x, c = cz.x, d = cx.y, e = cy.y, f = cz.y, g = cx.z, h = cy.z, i = cz.z, t = a + e + i;
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); out.set((h - f) * s, (c - g) * s, (d - b) * s, 0.25 / s); }
  else if (a > e && a > i) { const s = 2 * Math.sqrt(1 + a - e - i); out.set(0.25 * s, (b + d) / s, (c + g) / s, (h - f) / s); }
  else if (e > i) { const s = 2 * Math.sqrt(1 + e - a - i); out.set((b + d) / s, 0.25 * s, (f + h) / s, (c - g) / s); }
  else { const s = 2 * Math.sqrt(1 + i - a - e); out.set((c + g) / s, (f + h) / s, 0.25 * s, (d - b) / s); }
  out.normalize();
}

/** Damped spring that stays stable at any frame time. */
export class Spring {
  x = 0; v = 0;
  constructor(private readonly w: number, private readonly z: number) {}
  update(dt: number, target: number, push = 0): number {
    let t = Math.min(dt, 0.1);
    while (t > 0) { const h = Math.min(t, 1 / 120); this.v += ((target - this.x) * this.w * this.w - 2 * this.z * this.w * this.v + push) * h; this.x += this.v * h; t -= h; }
    return this.x;
  }
  set(x: number, v = 0): void { this.x = x; this.v = v; }
}
