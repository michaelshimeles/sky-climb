import * as THREE from 'three';
import type { AtmosphereView } from '../game/contracts.ts';
import type { MaterialLibrary } from './worldView.ts';
/** Stand-in until the real sky lands. */
export function createAtmosphere(scene: THREE.Scene, renderer: THREE.WebGLRenderer, _mats: MaterialLibrary): AtmosphereView {
  scene.background = new THREE.Color(0x9fc4dd); scene.fog = new THREE.FogExp2(0x9fc4dd, 0.0022);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  const c = sun.shadow.camera; c.left = c.bottom = -32; c.right = c.top = 32; c.near = 1; c.far = 160;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe6ff, 0x8a7a66, 1.5));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8c7a62 })); ground.receiveShadow = true; scene.add(ground);
  return { update(f) { sun.target.position.copy(f.player); sun.position.copy(f.player).add(new THREE.Vector3(30, 60, 20)); }, setQuality() {}, render(s, cam) { renderer.render(s, cam); }, resize() {} };
}
