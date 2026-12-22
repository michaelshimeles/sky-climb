import type { BufferGeometry, Color, Matrix4 } from 'three';

export type V3 = [number, number, number];
export type Q4 = [number, number, number, number];

/** What a surface sounds like underfoot. */
export type Surface = 'wood' | 'metal' | 'stone' | 'cloth' | 'dirt' | 'grass' | 'glass' | 'plastic' | 'snow' | 'crystal';

/**
 * Movement of a moving piece as a pure function of world time, so that every client in a room computes the same pose.
 * Never add state or randomness here.
 */
export type Motion =
  /** Travels through offsets from the start position. `hold` is the share of each leg spent resting at its end. */
  | { k: 'path'; pts: V3[]; period: number; loop?: boolean; hold?: number; phase?: number }
  /** Turns forever around `axis` (local, unit). `period` is seconds per turn; negative turns the other way. */
  | { k: 'spin'; axis: V3; period: number; phase?: number }
  /** Swings like a pendulum. `pivot` is relative to the mover's origin; `amp` in radians. */
  | { k: 'swing'; axis: V3; amp: number; period: number; phase?: number; pivot?: V3 }
  /** Sine drift. */
  | { k: 'bob'; amp: V3; period: number; phase?: number }
  /** Orbits at `radius` around the origin in the horizontal plane (or around `axis`) while staying upright. */
  | { k: 'orbit'; axis: 'x' | 'y' | 'z'; radius: number; period: number; phase?: number }
  /** All of them together: offsets add up, rotations multiply in order. */
  | { k: 'all'; of: Motion[] };

export type ShapeDef =
  | { t: 'box'; h: V3 }
  | { t: 'cyl'; r: number; hh: number }
  | { t: 'ball'; r: number }
  | { t: 'hull'; pts: Float32Array }
  | { t: 'mesh'; pos: Float32Array; idx: Uint32Array };

export interface ColliderDef {
  shape: ShapeDef;
  p: V3;
  q: Q4;
  surface: Surface;
  /** Launch speed in m/s when landed on. 11 throws the player about 4.6 m up. */
  bounce?: number;
  /** Conveyor velocity in m/s, in the collider's parent space. */
  belt?: V3;
  /** Ledge cannot be grabbed. */
  noGrab?: boolean;
}

export interface VisualDef {
  geom: BufferGeometry;
  mat: string;
  /** Parent space: world for static pieces, mover space for moving ones. */
  m: Matrix4;
  tint: Color;
  /** Small trim. Dropped from the far level of detail. */
  detail: boolean;
  /** UVs are already final. */
  keepUv?: boolean;
}

export interface ModelDef {
  name: string;
  m: Matrix4;
  /** Multiplies the texture. Use it to turn a clay gnome into a bronze one. */
  tint?: number;
}

export interface LightDef {
  p: V3;
  color: number;
  /** Radius of the glow sprite in metres. */
  size: number;
  /** 0..1 strength of the real point light when the player is near; 0 means sprite only. */
  power: number;
}

export interface MoverDef {
  id: string;
  section: string;
  p: V3;
  q: Q4;
  motion: Motion;
  colliders: ColliderDef[];
  visuals: VisualDef[];
  models: ModelDef[];
  lights: LightDef[];
  /** Bounding radius around the origin, filled in by the builder. */
  radius: number;
}

/** One step of the intended route. The bot climbs these in order using only player inputs. */
export interface RouteNode {
  /** Where the feet stand. In mover space when `on` is set. */
  p: V3;
  on?: string;
  /** Hint for the bot. Leave it out and the bot works it out. */
  via?: 'walk' | 'jump' | 'bounce';
  /** Horizontal distance from `p` that counts as arrived. Default 0.6. */
  tol?: number;
  note?: string;
}

/** Fires once when a player first comes within `r` metres (or on every visit with `repeat`). */
export interface TriggerDef {
  id: string;
  p: V3;
  r: number;
  /** Narration line id, or an ambient cue name understood by the audio system. */
  say?: string;
  repeat?: boolean;
}

export interface SectionInfo {
  id: string;
  /** Shown to the player when they first arrive. */
  title: string;
  /** Height band in metres. */
  y0: number;
  y1: number;
}

/** Everything that can be known about the world without a renderer. Built the same way in Node and in the browser. */
export interface WorldDef {
  sections: SectionInfo[];
  colliders: ColliderDef[];
  visuals: VisualDef[];
  models: ModelDef[];
  movers: MoverDef[];
  lights: LightDef[];
  triggers: TriggerDef[];
  route: RouteNode[];
  /** Index into `route` where each section starts. */
  routeStart: Record<string, number>;
  spawn: { p: V3; yaw: number };
  /** Reaching this ends the climb. */
  finish: { p: V3; r: number };
}

/** One tick of player input. Everything the player can do passes through here, for people and for the bot. */
export interface InputState {
  /** -1..1, right positive. */
  x: number;
  /** -1..1, forward positive. */
  z: number;
  /** Camera yaw in radians. 0 looks toward -Z, positive turns left. */
  yaw: number;
  jump: boolean;
  sprint: boolean;
  walk: boolean;
  crouch: boolean;
  slow: boolean;
}

export type MoveMode = 'ground' | 'air' | 'hang' | 'climb' | 'roll' | 'stun';

export type SimEvent =
  | { t: 'jump'; sprint: boolean }
  | { t: 'land'; speed: number; surface: Surface; hard: boolean; fell: number }
  | { t: 'step'; surface: Surface; speed: number }
  | { t: 'grab'; surface: Surface }
  | { t: 'climb'; high: boolean }
  | { t: 'roll' }
  | { t: 'bounce'; speed: number }
  | { t: 'crouch'; on: boolean };

/** What a character model needs in order to animate. The same shape is used for the local player and for friends. */
export interface CharacterPose {
  /** Feet position. */
  p: V3;
  v: V3;
  /** Facing. 0 faces -Z. */
  yaw: number;
  mode: MoveMode;
  /** Seconds in the current mode. */
  modeTime: number;
  crouch: boolean;
  /** Horizontal speed relative to whatever the player stands on. */
  speed: number;
  /** Climb progress 0..1; only meaningful in 'climb'. */
  climb: number;
  climbHigh: boolean;
  /** World position of the ledge the hands hold, in 'hang' and 'climb'. */
  ledge: V3 | null;
  /** Seconds airborne. */
  airTime: number;
  /** Where the camera looks, so the head can follow. */
  lookYaw: number;
  lookPitch: number;
}
