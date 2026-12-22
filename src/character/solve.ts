// Turns a pose (a list of channels) into bone positions and turns.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { B, LEN, REST } from './rig.ts';
import { A, ARM, Ch, clamp, L, LEG, SIDE, type P } from './channels.ts';
import type { Joints } from './skin.ts';

export interface Grip {
  /** 0..1 how firmly the hand holds the point. */
  w: number;
  /** Knuckles in object space. */
  p: Vector3;
  /** Angle of the hand above level, and how far the fingers fold over. */
  pitch: number; curl: number;
}

const v = (i: number) => new Vector3(...REST[i]!);
const off = (b: number, parent: number) => v(b).sub(v(parent));
const O = {
  spine: off(B.spine, B.pelvis), chest: off(B.chest, B.spine), neck: off(B.neck, B.chest), head: off(B.head, B.neck),
  tip: off(B.tip, B.head), eyes: off(B.eyes, B.head), clav: [off(B.clavL, B.chest), off(B.clavR, B.chest)], arm: [off(B.armL, B.clavL), off(B.armR, B.clavR)],
  shoulder: [off(B.armL, B.chest), off(B.armR, B.chest)], thigh: [off(B.thighL, B.pelvis), off(B.thighR, B.pelvis)], toe: [off(B.toeL, B.footL), off(B.toeR, B.footR)],
  bag: off(B.satchel, B.chest), palm: [off(B.fingL, B.handL), off(B.fingR, B.handR)],
};
const m4 = new Matrix4(), ax = new Vector3(), ay = new Vector3(), az = new Vector3();
/** Turn that maps rest axes (dir, side) onto new ones. */
function frame(dir: Vector3, side: Vector3, inv: Quaternion | null, out: Quaternion): Quaternion {
  ax.copy(dir).normalize(); az.copy(side).addScaledVector(ax, -side.dot(ax)).normalize(); ay.crossVectors(az, ax);
  out.setFromRotationMatrix(m4.makeBasis(ax, ay, az));
  return inv ? out.multiply(inv) : out;
}
const inv = (dir: Vector3, side: Vector3) => frame(dir, side, null, new Quaternion()).invert();
const back = new Vector3(0, 0, 1), front = new Vector3(0, 0, -1);
const restLimb = (a: number, b: number, c: number, pole: Vector3) => {
  const u = off(b, a), l = off(c, b);
  return { u: inv(u, new Vector3().crossVectors(u, pole)), l: inv(l, new Vector3().crossVectors(l, pole)) };
};
const RA = [restLimb(B.armL, B.foreL, B.handL, back), restLimb(B.armR, B.foreR, B.handR, back)];
const RL = [restLimb(B.thighL, B.shinL, B.footL, front), restLimb(B.thighR, B.shinR, B.footR, front)];
/** Hand at rest: fingers along the forearm, palm facing down and in. */
const RH = [0, 1].map((s) => { const d = O.palm[s]!.clone().normalize(); const n = new Vector3().crossVectors(front, d); if (n.y > 0) n.negate(); n.normalize(); return { d, n, inv: inv(d, n), curl: new Vector3().crossVectors(d, n).normalize() }; });

const qe = new Quaternion(), q1 = new Quaternion(), dir = new Vector3(), pole = new Vector3(), nrm = new Vector3(), tmp = new Vector3(), goal = new Vector3(), palm = new Vector3(), hinge = new Vector3();
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/** Forward lean, turn to the left, roll toward the right. */
export function turn(out: Quaternion, lean: number, yaw: number, roll: number): Quaternion {
  out.setFromAxisAngle(Y, yaw);
  out.multiply(qe.setFromAxisAngle(X, -lean));
  return out.multiply(qe.setFromAxisAngle(Z, -roll));
}

/** Two bones from `a` toward `goal`. Eases into full stretch instead of snapping straight. Returns how much further than its reach the goal was. */
function limb(a: Vector3, target: Vector3, l1: number, l2: number, p: Vector3, rest: { u: Quaternion; l: Quaternion }, mid: Vector3, end: Vector3, qu: Quaternion, ql: Quaternion): number {
  dir.subVectors(target, a);
  const full = l1 + l2, soft = full * 0.035, want = Math.max(1e-4, dir.length());
  dir.divideScalar(want);
  let d = want > full - soft ? full - soft * Math.exp(-(want - (full - soft)) / soft) : want;
  d = clamp(d, Math.abs(l1 - l2) + 0.02, full - 1e-4);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c);
  nrm.copy(p).addScaledVector(dir, -p.dot(dir));
  if (nrm.lengthSq() < 1e-6) nrm.set(dir.y, -dir.x, 0.01).addScaledVector(dir, 0);
  nrm.normalize();
  mid.copy(a).addScaledVector(dir, l1 * c).addScaledVector(nrm, l1 * s);
  end.copy(a).addScaledVector(dir, d);
  const side = hinge.crossVectors(dir, nrm);
  frame(tmp.subVectors(mid, a), side, rest.u, qu);
  frame(tmp.subVectors(end, mid), side, rest.l, ql);
  return want - full;
}

const BL = [
  { clav: B.clavL, armH: B.armHL, arm: B.armL, elb: B.elbHL, fore: B.foreL, hand: B.handL, fing: B.fingL, thigh: B.thighL, knee: B.kneeHL, shin: B.shinL, foot: B.footL, toe: B.toeL },
  { clav: B.clavR, armH: B.armHR, arm: B.armR, elb: B.elbHR, fore: B.foreR, hand: B.handR, fing: B.fingR, thigh: B.thighR, knee: B.kneeHR, shin: B.shinR, foot: B.footR, toe: B.toeR },
] as const;

/** Extra give that is not part of the pose: the cloth module and springs fill these in. */
export interface Loose { satPitch: number; satRoll: number; satLift: number; tipPitch: number; tipRoll: number }

export const over = { arm: [0, 0], leg: [0, 0] };

/** Places the bag and the tip of the hood, once the body is known. */
export function dangle(loose: Loose, j: Joints): void {
  const { pos, rot } = j, chest = rot[B.chest]!;
  pos[B.tip]!.copy(O.tip).applyQuaternion(rot[B.head]!).add(pos[B.head]!);
  rot[B.tip]!.copy(rot[B.head]!).multiply(turn(q1, loose.tipPitch, 0, loose.tipRoll));
  // The bag hangs from the shoulders but rests on the back.
  tmp.copy(O.bag); tmp.y += loose.satLift;
  pos[B.satchel]!.copy(tmp).applyQuaternion(chest).add(pos[B.chest]!);
  rot[B.satchel]!.copy(chest).slerp(rot[B.spine]!, 0.4).multiply(turn(q1, loose.satPitch, 0, loose.satRoll));
}

export function solve(p: P, pelvis: Quaternion, grip: readonly Grip[], j: Joints): void {
  const { pos, rot } = j;
  pos[B.pelvis]!.set(REST[B.pelvis]![0] + p[Ch.X]!, REST[B.pelvis]![1] + p[Ch.Y]!, REST[B.pelvis]![2] + p[Ch.Z]!);
  rot[B.pelvis]!.copy(pelvis);
  const put = (b: number, parent: number, o: Vector3) => pos[b]!.copy(o).applyQuaternion(rot[parent]!).add(pos[parent]!);
  put(B.spine, B.pelvis, O.spine);
  rot[B.spine]!.copy(pelvis).multiply(turn(q1, p[Ch.Lean]! * 0.45, p[Ch.Twist]! * 0.45, p[Ch.Bend]! * 0.45));
  put(B.chest, B.spine, O.chest);
  rot[B.chest]!.copy(pelvis).multiply(turn(q1, p[Ch.Lean]!, p[Ch.Twist]!, p[Ch.Bend]!));
  put(B.neck, B.chest, O.neck);
  const chest = rot[B.chest]!;
  rot[B.neck]!.copy(chest).multiply(turn(q1, p[Ch.Nod]! * 0.4, p[Ch.Look]! * 0.4, p[Ch.Tilt]! * 0.4));
  put(B.head, B.neck, O.head);
  rot[B.head]!.copy(chest).multiply(turn(q1, p[Ch.Nod]!, p[Ch.Look]!, p[Ch.Tilt]!));
  put(B.eyes, B.head, O.eyes); rot[B.eyes]!.copy(rot[B.head]!);

  for (let s = 0; s < 2; s++) {
    const sg = SIDE[s]!, b = BL[s]!, o = ARM(s), g = grip[s]!;
    put(b.clav, B.chest, O.clav[s]!);
    const qc = rot[b.clav]!.copy(chest);
    q1.setFromAxisAngle(Z, sg * p[o + A.Shrug]!); qc.multiply(q1); q1.setFromAxisAngle(Y, sg * p[o + A.Reach]!); qc.multiply(q1);
    put(b.arm, b.clav, O.arm[s]!); pos[b.armH]!.copy(pos[b.arm]!);
    goal.copy(O.shoulder[s]!); goal.x += sg * p[o + A.Out]!; goal.y += p[o + A.Up]!; goal.z -= p[o + A.Fwd]!;
    goal.applyQuaternion(chest).add(pos[B.chest]!);
    const cp = Math.cos(g.pitch), sp = Math.sin(g.pitch);
    if (g.w > 0) { tmp.set(0, sp, -cp).multiplyScalar(-LEN.palm).add(g.p); goal.lerp(tmp, g.w); }
    pole.set(sg * p[o + A.POut]!, p[o + A.PUp]!, -p[o + A.PFwd]!).applyQuaternion(chest);
    over.arm[s] = limb(pos[b.arm]!, goal, LEN.upper, LEN.lower, pole, RA[s]!, pos[b.fore]!, pos[b.hand]!, rot[b.arm]!, rot[b.fore]!);
    rot[b.armH]!.copy(qc).slerp(rot[b.arm]!, 0.5);
    pos[b.elb]!.copy(pos[b.fore]!); rot[b.elb]!.copy(rot[b.arm]!).slerp(rot[b.fore]!, 0.5);
    const h = RH[s]!, qh = rot[b.hand]!.copy(rot[b.fore]!);
    q1.setFromAxisAngle(h.curl, p[o + A.Bend]!); qh.multiply(q1); q1.setFromAxisAngle(h.d, sg * p[o + A.Twist]!); qh.multiply(q1);
    let curl = p[o + A.Curl]!;
    if (g.w > 0) {
      dir.set(0, sp, -cp); palm.set(-sg * 0.12, -cp, -sp);
      qh.slerp(frame(dir, palm, h.inv, q1), g.w);
      curl += (g.curl - curl) * g.w;
    }
    pos[b.fing]!.copy(O.palm[s]!).applyQuaternion(qh).add(pos[b.hand]!);
    rot[b.fing]!.copy(qh).multiply(q1.setFromAxisAngle(h.curl, curl));

    const l = LEG(s);
    put(b.thigh, B.pelvis, O.thigh[s]!);
    goal.set(p[l + L.X]!, p[l + L.Y]!, p[l + L.Z]!); pole.set(p[l + L.KX]!, p[l + L.KY]!, p[l + L.KZ]!);
    over.leg[s] = limb(pos[b.thigh]!, goal, LEN.thigh, LEN.shin, pole, RL[s]!, pos[b.shin]!, pos[b.foot]!, rot[b.thigh]!, rot[b.shin]!);
    pos[b.knee]!.copy(pos[b.shin]!); rot[b.knee]!.copy(rot[b.thigh]!).slerp(rot[b.shin]!, 0.5);
    const free = p[l + L.Free]!;
    turn(rot[b.foot]!, -p[l + L.Pitch]!, p[l + L.Yaw]!, p[l + L.Roll]!);
    if (free > 0) rot[b.foot]!.slerp(q1.setFromAxisAngle(X, p[l + L.Pitch]!).premultiply(rot[b.shin]!), free);
    pos[b.toe]!.copy(O.toe[s]!).applyQuaternion(rot[b.foot]!).add(pos[b.foot]!);
    rot[b.toe]!.copy(rot[b.foot]!).multiply(q1.setFromAxisAngle(X, p[l + L.Toe]!));
  }
}
