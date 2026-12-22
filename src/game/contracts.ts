// The seams between subsystems. Each one is implemented in its own folder and only talks to the others through these types.
import type * as THREE from 'three';
import type { CharacterPose, SimEvent } from '../shared/types.ts';

export interface Settings {
  /** Mouse sensitivity multiplier. 1 is the default. */
  sensitivity: number;
  invertY: boolean;
  fov: number;
  quality: 'low' | 'medium' | 'high';
  master: number;
  music: number;
  effects: number;
  voice: number;
  subtitles: boolean;
  /** Coat colour index, see COATS. */
  coat: number;
  name: string;
}
export const DEFAULT_SETTINGS: Settings = { sensitivity: 1, invertY: false, fov: 72, quality: 'medium', master: 0.9, music: 0.7, effects: 0.9, voice: 1, subtitles: true, coat: 0, name: '' };

/** Coat colours a player can pick; friends get different ones by default. */
export const COATS = [
  { name: 'Mustard', color: 0xe6a91f }, { name: 'Brick', color: 0xc8452e }, { name: 'Sea', color: 0x2f8f8b }, { name: 'Plum', color: 0x7d4a8f },
  { name: 'Moss', color: 0x6f8f3a }, { name: 'Sky', color: 0x4d8fd1 }, { name: 'Rose', color: 0xdb6f8e }, { name: 'Ink', color: 0x39424e },
] as const;

// ---- src/character ----
export interface CharacterView {
  /** Origin at the feet. The view sets position and rotation from the pose. */
  readonly object: THREE.Object3D;
  update(dt: number, pose: CharacterPose): void;
  /** Hidden from the local camera in first person, but still casting a shadow. */
  setFirstPerson(on: boolean): void;
  setCoat(coat: number): void;
  dispose(): void;
}

// ---- src/render/atmosphere ----
export interface AtmosphereFrame {
  dt: number;
  camera: THREE.PerspectiveCamera;
  /** Feet of the local player: shadows follow it. */
  player: THREE.Vector3;
  worldTime: number;
  /** 0..1 slow-motion amount. */
  slow: number;
  /** Fall speed in m/s, 0 when not falling. */
  fall: number;
}
export interface AtmosphereView {
  update(f: AtmosphereFrame): void;
  setQuality(q: Settings['quality']): void;
  /** Draws the frame, with any post-processing. */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
  resize(w: number, h: number, pixelRatio: number): void;
}

// ---- src/net ----
export interface RemotePlayer {
  id: string;
  name: string;
  coat: number;
  pose: CharacterPose;
  /** Height in metres, for the list. */
  height: number;
  finished: boolean;
  /** False while their connection is down and the server keeps their place. */
  online: boolean;
}
export type NetStatus = 'offline' | 'connecting' | 'online' | 'reconnecting';
export interface JoinResult {
  room: string;
  /** Our own last state on the server, when this browser was in the room before and the run was not quit. JSON made by `NetView.send`. */
  resume: string | null;
  /** This browser already has another tab in the room, so this one is a separate player. */
  secondTab?: boolean;
}
export interface NetView {
  readonly status: NetStatus;
  readonly room: string | null;
  /** Makes a room and joins it. */
  create(name: string, coat: number): Promise<JoinResult>;
  /** Rejects with a readable message when the room is full or cannot be reached. */
  join(room: string, name: string, coat: number): Promise<JoinResult>;
  /** Leaves on purpose. The server forgets this player's run. */
  leave(): void;
  /** Ends a run that a room still keeps for this browser, without being in the room. */
  forgetRoom(room: string): void;
  /** Starts over inside the room: the player no longer counts as having reached the top. */
  newRun(): void;
  /** Shared clock for moving pieces, in seconds. Null when not in a room. Keeps running through a dropped connection. */
  worldTime(): number | null;
  /** Call every frame; it limits its own rate. `mover` is what the player stands on or holds, so friends draw them glued to it. */
  send(pose: CharacterPose, mover: string | null, moverLocal: [number, number, number] | null, save: string): void;
  sendFinished(seconds: number): void;
  /** Smoothed poses of the other players for this frame. `moverPoint` turns a mover-local point into world space for the current frame. */
  remotes(moverPoint: (mover: string, local: [number, number, number]) => [number, number, number] | null): RemotePlayer[];
  onEvent: (e: { t: 'joined' | 'left' | 'finished' | 'dropped' | 'back'; name: string; seconds?: number }) => void;
}

// ---- src/audio ----
export interface AudioFrame {
  dt: number;
  height: number;
  section: string;
  /** Downward speed, m/s. */
  fall: number;
  speed: number;
  slow: number;
  airborne: boolean;
}
export interface AudioView {
  /** Called when the narrator starts a line, with its length in seconds. Subtitles come from here, because some lines wait for a pause. */
  onLine: ((text: string, seconds: number) => void) | null;
  /** Browsers only allow sound after a click. */
  unlock(): void;
  update(f: AudioFrame): void;
  event(e: SimEvent): void;
  /** Narration line or cue by id. Returns the subtitle, or null when there is no such line or one is already playing. */
  say(id: string): string | null;
  /** Tells the narrator what happened; it decides whether to speak. Returns the subtitle when it does. */
  narrate(what: NarrationMoment): string | null;
  apply(s: Settings): void;
  pause(on: boolean): void;
  ui(sound: 'hover' | 'click' | 'join'): void;
}
export type NarrationMoment =
  | { t: 'start'; resumed: boolean }
  | { t: 'section'; id: string; first: boolean }
  /** After landing. `lost` is metres of height lost in that fall. */
  | { t: 'fell'; lost: number; height: number }
  | { t: 'idle'; seconds: number; height: number }
  | { t: 'best'; height: number }
  | { t: 'finish'; seconds: number };

// ---- src/ui ----
export interface HudFrame {
  height: number;
  best: number;
  seconds: number;
  section: string;
  slow: boolean;
  net: NetStatus;
  room: string | null;
  players: { id: string; name: string; coat: number; height: number; me: boolean; online: boolean; finished: boolean }[];
}
export interface UiActions {
  /** Starts or resumes a solo climb. */
  solo(): void;
  /** Takes a climb out of its room and carries on alone. The room forgets it. */
  carryOnAlone(): void;
  createRoom(): Promise<string>;
  joinRoom(code: string): Promise<void>;
  resume(): void;
  pause(): void;
  /** Ends the run: next time starts on the ground, like the original. */
  quit(): void;
  /** Gives up the current height and returns to the ground, for anyone who is truly stuck. */
  restart(): void;
  settings(s: Settings): void;
  sound(s: 'hover' | 'click'): void;
}
export interface UiView {
  /** `resume` is set when an interrupted run can be picked up. `room` is set when the page was opened from an invite link. */
  showMenu(o: { resume: { height: number; seconds: number } | null; room: string | null }): void;
  hideMenu(): void;
  loading(progress: number, label: string): void;
  showPause(o: { room: string | null }): void;
  hidePause(): void;
  hud(f: HudFrame): void;
  subtitle(text: string, seconds?: number): void;
  sectionTitle(title: string, height: number): void;
  toast(text: string): void;
  /** Big "-123 m" after a bad fall. */
  fell(lost: number): void;
  ending(o: { seconds: number; falls: number; lost: number; jumps: number }): void;
  error(text: string): void;
  readonly settings: Settings;
}
