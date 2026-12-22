import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import data from './hero.json';

function bytes(s: string): ArrayBuffer {
  const raw = atob(s), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

let shared: BufferGeometry | null = null;
/** The hero mesh. Built once and used by every player on screen. */
export function heroGeometry(): BufferGeometry {
  if (shared) return shared;
  const g = new BufferGeometry();
  const p16 = new Int16Array(bytes(data.position)), pos = new Float32Array(p16.length);
  for (let i = 0; i < p16.length; i++) pos[i] = (p16[i]! / 32767) * data.scale;
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(bytes(data.normal)), 3, true));
  g.setAttribute('aTint', new BufferAttribute(new Uint8Array(bytes(data.tint)), 4, true));
  g.setAttribute('aSurf', new BufferAttribute(new Uint8Array(bytes(data.surf)), 4, true));
  g.setAttribute('aAlong', new BufferAttribute(new Uint16Array(bytes(data.along)), 1, true));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(bytes(data.skinIndex)), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(bytes(data.skinWeight)), 4, true));
  g.setIndex(new BufferAttribute(new Uint16Array(bytes(data.index)), 1));
  g.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.9);
  shared = g;
  return g;
}
