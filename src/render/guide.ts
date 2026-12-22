import * as THREE from 'three';
import type { V3, WorldDef } from '../shared/types.ts';
import type { MaterialLibrary } from './worldView.ts';

/**
 * The runaway kite's string. Paper bows hang on it along the way up, so there is always something red to look for next, without arrows
 * or markers. It hangs beside the route, never across it.
 */
export class GuideString {
  readonly group = new THREE.Group();
  private readonly bows: THREE.InstancedMesh;
  private readonly at: { p: THREE.Vector3; yaw: number; seed: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private timer = 0;

  constructor(def: WorldDef, _mats: MaterialLibrary) {
    const pts: THREE.Vector3[] = [];
    const nodes = def.route;
    let last: V3 | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (n.on) { last = null; continue; }
      const b = nodes.slice(i + 1).find((x) => !x.on);
      const dir = new THREE.Vector3(b ? b.p[0] - n.p[0] : 0, 0, b ? b.p[2] - n.p[2] : 1);
      if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
      dir.normalize();
      if (last && Math.hypot(n.p[0] - last[0], n.p[1] - last[1], n.p[2] - last[2]) < 5) continue;
      last = n.p;
      const p = new THREE.Vector3(n.p[0] - dir.z * 0.75, n.p[1] + 1.55, n.p[2] + dir.x * 0.75);
      pts.push(p);
      this.at.push({ p, yaw: Math.atan2(dir.x, dir.z), seed: (i * 0.618) % 1 });
    }
    // Bow: two folded paper triangles.
    const g = new THREE.BufferGeometry();
    const w = 0.17, h = 0.1;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, -w, h, 0.03, -w, -h, -0.03, 0, 0, 0, w, -h, 0.03, w, h, -0.03]), 3));
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xe0322b, emissive: 0x7a120e, emissiveIntensity: 0.55, roughness: 0.8, side: THREE.DoubleSide });
    this.bows = new THREE.InstancedMesh(g, mat, Math.max(1, this.at.length));
    this.bows.frustumCulled = false;
    this.group.add(this.bows);
    const line: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!, d = a.distanceTo(b);
      if (d > 16) continue;
      const n = 6; let prev = a;
      for (let k = 1; k <= n; k++) { const f = k / n; const c = a.clone().lerp(b, f); c.y -= Math.sin(f * Math.PI) * d * 0.05; line.push(prev.x, prev.y, prev.z, c.x, c.y, c.z); prev = c; }
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
    this.group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xc92a24, transparent: true, opacity: 0.75 })));
    this.update(1, new THREE.Vector3(1e6, 0, 0), 0);
    this.at.forEach((_, i) => this.place(i, 0));
  }

  private place(i: number, t: number) {
    const a = this.at[i]!;
    const s = t * 2.4 + a.seed * 20;
    this.e.set(Math.sin(s) * 0.35, a.yaw + Math.sin(s * 0.7) * 0.5, Math.sin(s * 1.3) * 0.4);
    this.m.compose(a.p, this.q.setFromEuler(this.e), this.one);
    this.bows.setMatrixAt(i, this.m);
    this.bows.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, cam: THREE.Vector3, t: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 1 / 30;
    for (let i = 0; i < this.at.length; i++) if (this.at[i]!.p.distanceToSquared(cam) < 900) this.place(i, t);
  }
}
