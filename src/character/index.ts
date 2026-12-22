import * as THREE from 'three';
import { COATS, type CharacterView } from '../game/contracts.ts';
/** Stand-in until the real character lands. */
export function createCharacter(coat: number): CharacterView {
  const object = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.9, 6, 16), new THREE.MeshStandardMaterial({ color: COATS[coat % COATS.length]!.color, roughness: 0.6 }));
  body.position.y = 0.78; body.castShadow = true; object.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  nose.position.set(0, 1.25, -0.3); object.add(nose);
  return { object, update(_dt, p) { object.position.set(...p.p); object.rotation.y = p.yaw; body.scale.y = p.crouch ? 0.65 : 1; }, setFirstPerson(on) { body.visible = nose.visible = !on; },
    setCoat(c) { (body.material as THREE.MeshStandardMaterial).color.set(COATS[c % COATS.length]!.color); }, dispose() { body.geometry.dispose(); nose.geometry.dispose(); } };
}
