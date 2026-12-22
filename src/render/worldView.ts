import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { LightDef, ModelDef, VisualDef, WorldDef } from '../shared/types.ts';
import { averageColor, MATERIALS, type MatDef, type MatName } from '../world/materials.ts';
import type { PhysWorld } from '../sim/physics.ts';

const CELL_XZ = 48;
const CELL_Y = 32;

export interface QualityTier {
  /** Distance at which cells switch to the flat-colour version. */
  near: number;
  /** Texture anisotropy. */
  aniso: number;
}

/** Creates the shared materials. One instance per material name, so geometry can be merged by name. */
export class MaterialLibrary {
  private readonly made = new Map<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>();
  private readonly loader = new THREE.TextureLoader();
  readonly far = new THREE.MeshLambertMaterial({ vertexColors: true });
  readonly farGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
  /** Called with every material so the atmosphere can patch shaders (height fog and so on). */
  onCreate: (m: THREE.Material) => void = () => {};
  aniso = 4;

  init(): void { this.onCreate(this.far); this.onCreate(this.farGlow); }

  private tex(name: string, color: boolean): THREE.Texture {
    const t = this.loader.load(`/textures/${name}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = this.aniso;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  get(name: string): THREE.MeshStandardMaterial {
    const have = this.made.get(name);
    if (have) return have;
    const d: MatDef = MATERIALS[name as MatName];
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: d.roughness, metalness: d.metalness });
    m.name = name;
    if (d.tex) {
      m.map = this.tex(`${d.tex}_d`, true);
      m.normalMap = this.tex(`${d.tex}_n`, false);
      m.roughnessMap = m.aoMap = this.tex(`${d.tex}_r`, false);
      m.normalScale.set(1.1, 1.1);
    }
    if (d.glow) {
      // Vertex colour drives the light colour.
      m.emissive = new THREE.Color(1, 1, 1);
      m.emissiveIntensity = d.glow;
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); };
      m.customProgramCacheKey = () => 'glow';
    }
    if (d.opacity) { m.transparent = true; m.opacity = d.opacity; m.depthWrite = false; m.side = THREE.DoubleSide; }
    this.onCreate(m);
    this.made.set(name, m);
    return m;
  }
}

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

/** Merges pieces into one geometry, projecting textures in metres so that every piece has the same texture density. */
export function merge(list: VisualDef[], opts: { flat?: boolean; origin?: THREE.Vector3 } = {}): THREE.BufferGeometry {
  let verts = 0, tris = 0;
  for (const v of list) { const c = v.geom.getAttribute('position').count; verts += c; tris += v.geom.index ? v.geom.index.count : c; }
  const pos = new Float32Array(verts * 3), nor = new Int8Array(verts * 4), col = new Uint8Array(verts * 4), uv = opts.flat ? null : new Float32Array(verts * 2);
  const idx = verts > 65535 ? new Uint32Array(tris) : new Uint16Array(tris);
  let vo = 0, io = 0;
  const o = opts.origin ?? new THREE.Vector3();
  for (const v of list) {
    const g = v.geom, P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv');
    const d: MatDef = MATERIALS[v.mat as MatName];
    if (!g.boundingBox) g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new THREE.Vector3());
    const scale = new THREE.Vector3().setFromMatrixScale(v.m); size.multiply(scale);
    // Grain runs along the longest side.
    const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
    // Shift the texture per piece so that neighbours do not look stamped from one mould.
    const e = v.m.elements;
    const ox = fract(Math.sin(e[12]! * 12.9898 + e[13]! * 78.233 + e[14]! * 37.719) * 43758.5453), oy = fract(ox * 91.17);
    let r = v.tint.r, gg = v.tint.g, b = v.tint.b;
    if (opts.flat) { const a = averageColor(v.mat); const c = new THREE.Color().setRGB(a[0], a[1], a[2], THREE.SRGBColorSpace); r *= c.r; gg *= c.g; b *= c.b; }
    // Colours are stored square-root encoded to keep dark tones smooth in 8 bits, and decoded by the shader patch below.
    const R = clamp255(r), G = clamp255(gg), B = clamp255(b);
    _nm.getNormalMatrix(v.m);
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i) * scale.x, ly = P.getY(i) * scale.y, lz = P.getZ(i) * scale.z;
      _p.fromBufferAttribute(P, i).applyMatrix4(v.m);
      _n.fromBufferAttribute(N, i);
      const k = vo + i;
      if (uv) {
        if (v.keepUv && U) { uv[k * 2] = U.getX(i); uv[k * 2 + 1] = U.getY(i); }
        else {
          const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z);
          const c = [lx, ly, lz];
          const main = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
          let a1 = (main + 1) % 3, a2 = (main + 2) % 3;
          if (main === 0) { a1 = 2; a2 = 1; } else if (main === 1) { a1 = 0; a2 = 2; } else { a1 = 0; a2 = 1; }
          if (d.grain) { const along = a1 === long ? a1 : a2 === long ? a2 : -1; if (along >= 0) { const other = along === a1 ? a2 : a1; if (d.grain === 'u') { a1 = along; a2 = other; } else { a1 = other; a2 = along; } } }
          uv[k * 2] = c[a1]! / d.scale + ox; uv[k * 2 + 1] = c[a2]! / d.scale + oy;
        }
      }
      _n.applyMatrix3(_nm).normalize();
      pos[k * 3] = _p.x - o.x; pos[k * 3 + 1] = _p.y - o.y; pos[k * 3 + 2] = _p.z - o.z;
      nor[k * 4] = _n.x * 127; nor[k * 4 + 1] = _n.y * 127; nor[k * 4 + 2] = _n.z * 127;
      col[k * 4] = R; col[k * 4 + 1] = G; col[k * 4 + 2] = B; col[k * 4 + 3] = 255;
    }
    const mirrored = v.m.determinant() < 0;
    const put = (a: number, b2: number, c: number) => { idx[io++] = vo + a; idx[io++] = vo + (mirrored ? c : b2); idx[io++] = vo + (mirrored ? b2 : c); };
    if (g.index) for (let i = 0; i < g.index.count; i += 3) put(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2));
    else for (let i = 0; i < P.count; i += 3) put(i, i + 1, i + 2);
    vo += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  out.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
const IDENTITY = new THREE.Matrix4();
const fract = (x: number) => x - Math.floor(x);
const clamp255 = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 255);

/** One block of scenery. `near` and `far` list its parts inside the shared batches. */
interface Cell { center: THREE.Vector3; radius: number; near: Part[]; far: Part[]; close: boolean }
interface Part { batch: THREE.BatchedMesh; id: number }

/** Draws the static scenery in cells with two levels of detail, the moving pieces, the scanned models and the glow lights. */
export class WorldView {
  readonly group = new THREE.Group();
  readonly movers: THREE.Group[] = [];
  private readonly cells: Cell[] = [];
  private readonly moverParts: { near: THREE.Object3D[]; far: THREE.Object3D[] }[] = [];
  private readonly models: { obj: THREE.Object3D; pos: THREE.Vector3; size: number; mover: number }[] = [];
  private readonly glows: { def: LightDef; mover: number; at: THREE.Vector3 }[] = [];
  private glowMesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private readonly pool: THREE.PointLight[] = [];
  private lightTimer = 0;
  /** Moving pieces the game has taken off the stage. */
  readonly hidden = new Set<string>();
  quality: QualityTier = { near: 120, aniso: 4 };
  /** Resolves when the scanned models have arrived. The game is playable before that. */
  readonly ready: Promise<void>;

  constructor(private readonly def: WorldDef, readonly mats: MaterialLibrary) {
    const cells = new Map<string, VisualDef[]>();
    for (const v of def.visuals) {
      const e = v.m.elements;
      const key = `${Math.floor(e[12]! / CELL_XZ + 0.5)},${Math.floor(e[13]! / CELL_Y)},${Math.floor(e[14]! / CELL_XZ + 0.5)}`;
      let l = cells.get(key);
      if (!l) cells.set(key, (l = []));
      l.push(v);
    }
    this.buildCells([...cells.values()]);
    def.movers.forEach((m, i) => {
      const g = new THREE.Group();
      g.name = m.id;
      const near = this.byMaterial(m.visuals), far = this.flat(m.visuals).map((f) => new THREE.Mesh(f.geom, f.glow ? this.mats.farGlow : this.mats.far));
      for (const o of far) o.visible = false;
      for (const o of [...near, ...far]) g.add(o);
      this.group.add(g);
      this.movers.push(g);
      this.moverParts.push({ near, far });
      for (const l of m.lights) this.glows.push({ def: l, mover: i, at: new THREE.Vector3(...l.p) });
    });
    for (const l of def.lights) this.glows.push({ def: l, mover: -1, at: new THREE.Vector3(...l.p) });
    this.buildGlows();
    for (let i = 0; i < 4; i++) { const p = new THREE.PointLight(0xffffff, 0, 14, 1.8); this.pool.push(p); this.group.add(p); }
    this.ready = this.loadModels();
  }

  private byMaterial(list: VisualDef[]): THREE.Mesh[] {
    const by = new Map<string, VisualDef[]>();
    for (const v of list) { let l = by.get(v.mat); if (!l) by.set(v.mat, (l = [])); l.push(v); }
    return [...by].map(([mat, l]) => {
      const mesh = new THREE.Mesh(merge(l), this.mats.get(mat));
      const see = !!(MATERIALS[mat as MatName] as MatDef).opacity;
      mesh.castShadow = !see; mesh.receiveShadow = !see;
      return mesh;
    });
  }

  /** Flat-coloured stand-ins for a list of pieces: one mesh for lit pieces and one for glowing ones. */
  private flat(list: VisualDef[]): { geom: THREE.BufferGeometry; glow: boolean }[] {
    const isGlow = (v: VisualDef) => !!(MATERIALS[v.mat as MatName] as MatDef).glow;
    const lit = list.filter((v) => !v.detail && !isGlow(v)), glow = list.filter(isGlow);
    return [...(lit.length ? [{ geom: merge(lit, { flat: true }), glow: false }] : []), ...(glow.length ? [{ geom: merge(glow, { flat: true }), glow: true }] : [])];
  }

  /** Puts all static scenery into one batch per material, so the whole tower costs a few dozen draw calls. Cells switch on and off inside it. */
  private buildCells(lists: VisualDef[][]) {
    const waiting = new Map<string, { geom: THREE.BufferGeometry; parts: Part[] }[]>();
    const put = (key: string, geom: THREE.BufferGeometry, parts: Part[]) => { let l = waiting.get(key); if (!l) waiting.set(key, (l = [])); l.push({ geom, parts }); };
    for (const list of lists) {
      const cell: Cell = { center: new THREE.Vector3(), radius: 0, near: [], far: [], close: false };
      const box = new THREE.Box3(), by = new Map<string, VisualDef[]>();
      for (const v of list) { let l = by.get(v.mat); if (!l) by.set(v.mat, (l = [])); l.push(v); }
      for (const [mat, l] of by) { const g = merge(l); g.computeBoundingBox(); box.union(g.boundingBox!); put(mat, g, cell.near); }
      for (const f of this.flat(list)) put(f.glow ? '#glow' : '#far', f.geom, cell.far);
      const s = box.getBoundingSphere(new THREE.Sphere());
      cell.center.copy(s.center); cell.radius = s.radius;
      this.cells.push(cell);
    }
    for (const [key, list] of waiting) {
      const verts = list.reduce((n, x) => n + x.geom.getAttribute('position').count, 0), idx = list.reduce((n, x) => n + x.geom.index!.count, 0);
      const far = key.startsWith('#'), mat = key === '#far' ? this.mats.far : key === '#glow' ? this.mats.farGlow : this.mats.get(key);
      const batch = new THREE.BatchedMesh(list.length, verts, idx, mat);
      batch.sortObjects = false; batch.frustumCulled = false; // each part is culled on its own
      const solid = !far && !(MATERIALS[key as MatName] as MatDef).opacity;
      batch.castShadow = batch.receiveShadow = solid;
      for (const x of list) { const id = batch.addInstance(batch.addGeometry(x.geom)); batch.setMatrixAt(id, IDENTITY); batch.setVisibleAt(id, far); x.parts.push({ batch, id }); x.geom.dispose(); }
      this.group.add(batch);
    }
  }

  /** All glow sprites in one draw call. */
  private buildGlows() {
    const n = this.glows.length;
    if (!n) return;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new THREE.Color();
    this.glows.forEach((l, i) => { at.set([...l.def.p, l.def.size], i * 4); c.set(l.def.color).toArray(col, i * 3); });
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3));
    g.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aAt; attribute vec3 aColor; varying vec2 vP; varying vec3 vC;
        void main() { vP = position.xy; vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0); float d = -mv.z;
          float fade = clamp(1.0 - d / (90.0 + aAt.w * 90.0), 0.0, 1.0); vC = aColor * min(1.0, fade * 2.5) * 0.8;
          mv.xy += position.xy * aAt.w; gl_Position = fade <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vP; varying vec3 vC;
        void main() { float r = length(vP); if (r > 1.0) discard; float a = mix(0.42, 0.0, smoothstep(0.2, 1.0, r)) + 0.58 * smoothstep(0.26, 0.0, r);
          gl_FragColor = vec4(vC * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.glowMesh = new THREE.Mesh(g, m);
    this.glowMesh.frustumCulled = false; this.glowMesh.renderOrder = 5;
    this.group.add(this.glowMesh);
  }

  private async loadModels(): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const uses: { def: ModelDef; mover: number }[] = [
      ...this.def.models.map((def) => ({ def, mover: -1 })),
      ...this.def.movers.flatMap((m, i) => m.models.map((def) => ({ def, mover: i }))),
    ];
    const names = [...new Set(uses.map((u) => u.def.name))];
    await Promise.all(names.map(async (name) => {
      let src: THREE.Object3D;
      try { src = (await loader.loadAsync(`/models/${name}.glb`)).scene; } catch (e) { console.error('model failed', name, e); return; }
      const tinted = new Map<string, THREE.Material>();
      src.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; this.mats.onCreate(o.material as THREE.Material); } });
      for (const u of uses) {
        if (u.def.name !== name) continue;
        const obj = src.clone();
        if (u.def.tint !== undefined) obj.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const key = `${(o.material as THREE.Material).uuid}${u.def.tint}`;
          let m = tinted.get(key) as THREE.MeshStandardMaterial | undefined;
          if (!m) { m = (o.material as THREE.MeshStandardMaterial).clone(); m.color.set(u.def.tint!); this.mats.onCreate(m); tinted.set(key, m); }
          o.material = m;
        });
        obj.applyMatrix4(u.def.m);
        const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()).length();
        this.models.push({ obj, pos: box.getCenter(new THREE.Vector3()), size, mover: u.mover });
        if (u.mover >= 0) this.movers[u.mover]!.add(obj); else { obj.updateMatrixWorld(true); obj.matrixAutoUpdate = false; this.group.add(obj); }
      }
    }));
  }

  /** Call once a frame. `phys` supplies the moving pieces, blended by `alpha` between the last two ticks. */
  update(dt: number, cam: THREE.Vector3, phys: PhysWorld | null, alpha: number): void {
    const near = this.quality.near;
    for (const c of this.cells) {
      const d = c.center.distanceTo(cam) - c.radius * 0.7;
      // A little slack stops cells flickering between the two versions.
      const on = c.close ? d < near + 8 : d < near;
      if (c.close === on) continue;
      c.close = on;
      for (const p of c.near) p.batch.setVisibleAt(p.id, on);
      for (const p of c.far) p.batch.setVisibleAt(p.id, !on);
    }
    if (phys) for (let i = 0; i < this.movers.length; i++) {
      const m = phys.movers[i]!, g = this.movers[i]!;
      g.position.lerpVectors(m.prev.p, m.cur.p, alpha);
      g.quaternion.slerpQuaternions(m.prev.q, m.cur.q, alpha);
      const d = g.position.distanceTo(cam);
      g.visible = d < 320 + m.def.radius * 30 && !this.hidden.has(m.def.id);
      if (!g.visible) continue;
      const parts = this.moverParts[i]!, close = d - m.def.radius < near * 0.85;
      if (parts.near[0] && parts.near[0].visible !== close) { for (const o of parts.near) o.visible = close; for (const o of parts.far) o.visible = !close; }
    }
    this.moveGlows();
    for (const m of this.models) {
      const d = m.mover >= 0 ? this.movers[m.mover]!.position.distanceTo(cam) : m.pos.distanceTo(cam);
      m.obj.visible = d < 40 + m.size * 70;
    }
    this.lightTimer -= dt;
    if (this.lightTimer <= 0) { this.lightTimer = 0.2; this.assignLights(cam); }
  }

  private readonly tmp = new THREE.Vector3();
  private moveGlows() {
    const a = this.glowMesh?.geometry.getAttribute('aAt') as THREE.InstancedBufferAttribute | undefined;
    if (!a) return;
    let changed = false;
    for (let i = 0; i < this.glows.length; i++) {
      const l = this.glows[i]!;
      if (l.mover < 0) continue;
      // Pieces out of sight count too: their lights would otherwise sit at the centre of the map.
      const g = this.movers[l.mover]!;
      l.at.set(...l.def.p).applyQuaternion(g.quaternion).add(g.position);
      a.setXYZ(i, l.at.x, l.at.y, l.at.z);
      changed = true;
    }
    if (changed) a.needsUpdate = true;
  }

  private assignLights(cam: THREE.Vector3) {
    const list: { d: number; i: number }[] = [];
    this.glows.forEach((g, i) => { if (g.def.power > 0) { const d = this.tmp.copy(g.at).distanceTo(cam); if (d < 40) list.push({ d, i }); } });
    list.sort((a, b) => a.d - b.d);
    this.pool.forEach((p, k) => {
      const l = list[k];
      if (!l) { p.intensity = 0; return; }
      const g = this.glows[l.i]!;
      p.position.copy(g.at);
      p.color.set(g.def.color); p.intensity = g.def.power * 40; p.distance = 9 + g.def.size * 5;
    });
  }
}
