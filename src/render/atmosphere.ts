// Sky, light, air, the far city and the finish of the picture. The parts live in ./sky; this file joins them and keeps them in step with the climb.
import * as THREE from 'three';
import type { AtmosphereView, Settings } from '../game/contracts.ts';
import { makeSea, Puffs } from './sky/clouds.ts';
import { makeCity } from './sky/city.ts';
import { makeAurora, makeDome, makePlanet, makeStars } from './sky/dome.ts';
import { SkyReflections } from './sky/env.ts';
import { Look } from './sky/look.ts';
import { Motes } from './sky/motes.ts';
import { makeNoise } from './sky/noise.ts';
import { patchShaders } from './sky/patch.ts';
import { Finish } from './sky/post.ts';
import type { MaterialLibrary } from './worldView.ts';

const TIERS = {
  low: { map: 1024, half: 26, steps: 0, small: 160, wisps: 10 },
  medium: { map: 2048, half: 36, steps: 5, small: 340, wisps: 20 },
  high: { map: 4096, half: 54, steps: 8, small: 460, wisps: 26 },
} as const;

const NIGHT_FILL = new THREE.Color(0x8f9be0), NIGHT_UNDER = new THREE.Color(0x6a5a9c);

export function createAtmosphere(scene: THREE.Scene, renderer: THREE.WebGLRenderer, mats: MaterialLibrary): AtmosphereView {
  const look = new Look();
  patchShaders(look.data);
  look.set(0, 0, 100);
  renderer.toneMapping = THREE.CustomToneMapping;
  // Several passes make one frame, so the counters are reset by hand.
  renderer.info.autoReset = false;
  // Turns fog on in every material. The numbers come from the look.
  scene.fog = new THREE.Fog(0xffffff, 1, 1000);
  scene.background = null;
  mats.onCreate = (m) => {
    // Bare metal lives off its reflections. Everything else keeps a little less, so that wet-looking highlights do not flatten the texture.
    if (m instanceof THREE.MeshStandardMaterial) m.envMapIntensity = m.metalness > 0.6 ? 1.15 : 1;
  };

  const noise = makeNoise(renderer);
  const env = new SkyReflections(renderer, look.data);
  env.now();
  scene.environment = env.texture;

  const sun = new THREE.DirectionalLight(0xffffff, 4);
  sun.castShadow = true;
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035; sun.shadow.radius = 1.6;
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(sun, sun.target, hemi);

  const city = makeCity(look.data, noise);
  const stars = makeStars(look.data), planet = makePlanet(look.data, noise), aurora = makeAurora(look.data, noise);
  const sea = makeSea(look.data, noise), puffs = new Puffs(look.data, noise, city.stacks), motes = new Motes(look.data, noise);
  scene.add(makeDome(look.data, noise), stars, planet, aurora, city.group, sea, puffs.mesh, motes.group);

  const finish = new Finish(renderer);
  let tier: (typeof TIERS)[Settings['quality']] = TIERS.medium;
  let skyY = 0, time = 100, frames = 0, height = 720;
  const right = new THREE.Vector3(), up = new THREE.Vector3(), focus = new THREE.Vector3(), ahead = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  const placeSun = (camera: THREE.PerspectiveCamera, player: THREE.Vector3) => {
    // Follow the player, a little toward what the camera sees. Free cameras get the light where they look.
    camera.getWorldDirection(ahead);
    if (camera.position.distanceToSquared(player) < 900) focus.copy(player).addScaledVector(ahead, tier.half * 0.3);
    else focus.copy(camera.position).addScaledVector(ahead, tier.half * 0.7);
    // Move in whole texels of the shadow map, or its edges would crawl.
    right.crossVectors(UP, look.keyDir).normalize(); up.crossVectors(look.keyDir, right);
    const texel = tier.half * 2 / tier.map, x = focus.dot(right), y = focus.dot(up);
    focus.addScaledVector(right, Math.round(x / texel) * texel - x).addScaledVector(up, Math.round(y / texel) * texel - y);
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(look.keyDir, 130);
    sun.color.copy(look.c.key); sun.intensity = look.n.keyAmt;
  };

  return {
    update(f) {
      const y = f.camera.position.y;
      // The look follows the camera with some slack, so that jumping on the spot does not swing the shadows.
      skyY = Math.min(y + 2.2, Math.max(y - 2.2, skyY));
      time += f.dt * (1 - 0.7 * f.slow);
      if (time > 7200) time -= 7200;
      look.set(skyY, y, time);
      env.update();
      scene.environmentIntensity = 0.85 * look.n.amb;
      // The share of soft light that also reaches materials without reflections.
      // At night it fills the shade with blue, because a truly dark side would hide the ledges.
      const night = look.n.night;
      hemi.intensity = 0.42 * look.n.amb * (1 - night) + 1.9 * night;
      hemi.color.copy(look.c.mid).lerp(look.c.haze, 0.4).multiplyScalar(look.n.lum).lerp(NIGHT_FILL, night);
      hemi.groundColor.copy(look.c.bounce).multiplyScalar(0.5 * look.n.lum).lerp(NIGHT_UNDER, night);
      placeSun(f.camera, f.player);
      puffs.update(f.dt, f.camera.position, time);
      // Everything is drawn in the first frames so that nothing has to compile halfway up.
      const warm = frames++ < 4;
      motes.update(y, warm);
      stars.visible = warm || look.n.stars > 0.01; planet.visible = warm || look.n.planet > 0.01; aurora.visible = warm || look.n.aurora > 0.01; city.lights.visible = warm || look.n.night > 0.01;
      const px = Math.max(1, height / 820);
      (stars.material as THREE.ShaderMaterial).uniforms.uPx!.value = px;
      const lamps = (city.lights.material as THREE.ShaderMaterial).uniforms;
      lamps.uPx!.value = px; lamps.uFocal!.value = height / (2 * Math.tan(f.camera.fov * Math.PI / 360));
      finish.time = time; finish.slow = f.slow;
      const fall = Math.min(1, Math.max(0, (f.fall - 20) / 22));
      finish.fall += (fall - finish.fall) * (1 - Math.exp(-f.dt * 7));
    },
    setQuality(q) {
      tier = TIERS[q];
      const s = sun.shadow, c = s.camera;
      if (s.mapSize.x !== tier.map) { s.mapSize.set(tier.map, tier.map); s.map?.dispose(); s.map = null; }
      c.left = c.bottom = -tier.half; c.right = c.top = tier.half; c.near = 1; c.far = 230; c.updateProjectionMatrix();
      city.setSteps(tier.steps); motes.setCount(tier.small, tier.wisps);
      finish.setQuality(q);
    },
    render(s, camera) { renderer.info.reset(); finish.render(s, camera, look); },
    resize(w, h, ratio) { height = h * ratio; finish.resize(w * ratio, h * ratio); },
  };
}
