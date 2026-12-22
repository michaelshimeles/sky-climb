import * as THREE from 'three';
import { COATS, type CharacterView } from '../game/contracts.ts';
import type { CharacterPose } from '../shared/types.ts';
import { Animator } from './animator.ts';
import { heroGeometry } from './geometry.ts';
import { heroMaterial } from './material.ts';
import { heroMesh, writeSkin } from './skin.ts';

let made = 0;

/** The courier. One draw call per player; the mesh is shared, the skeleton and the coat colour are not. */
export function createCharacter(coat: number): CharacterView {
  const object = new THREE.Group();
  object.name = 'courier';
  const color = (i: number) => COATS[((i % COATS.length) + COATS.length) % COATS.length]!.color;
  const material = heroMaterial(color(coat));
  const mesh = heroMesh(heroGeometry(), material);
  object.add(mesh);
  const anim = new Animator(made++);
  return {
    object,
    update(dt: number, pose: CharacterPose) {
      anim.update(dt, pose);
      object.position.set(...pose.p);
      object.rotation.set(0, anim.yaw, 0);
      writeSkin(mesh, anim.joints);
    },
    setFirstPerson(on: boolean) {
      // Not drawn, but still in the shadow map.
      if (material.colorWrite !== on) return;
      material.colorWrite = material.depthWrite = !on;
    },
    setCoat(c: number) { material.coat.set(color(c)); },
    dispose() { mesh.skeleton.dispose(); material.dispose(); },
  };
}
