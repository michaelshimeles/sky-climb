// What travels between browser and server. Shared by both, so it may use neither DOM nor Node APIs.
import type { MoveMode, V3 } from '../shared/types.ts';

export const ROOM_CODE = /^[a-z0-9-]{3,24}$/;
export const TOKEN = /^[a-f0-9]{32}$/;
/** Largest run a client may leave with the server, in UTF-8 bytes. */
export const MAX_SAVE = 6 * 1024;
export const MAX_NAME = 20;
const MAX_MOVER = 48;

/** First byte of a binary frame. */
export const FRAME = { states: 1, ping: 2, save: 3 } as const;

// ---- text frames ----

export interface PeerInfo {
  /** Short number used in binary frames. */
  n: number;
  /** Stable name for this player. Survives a server restart. Says nothing about their token. */
  id: string;
  name: string;
  coat: number;
  online: boolean;
  finished: boolean;
}
export type ClientMessage =
  /** Without `room` the server makes one. `clock` and `recover` let a client bring back a room the server has lost. */
  | { t: 'join'; room?: string; token: string; tab: string; name: string; coat: number; recover?: boolean; clock?: number }
  | { t: 'leave' }
  | { t: 'finished'; seconds: number }
  /** Climbing again after having finished. */
  | { t: 'again' }
  /** Leaves without joining, for a player who quit while the connection was down. */
  | { t: 'forget'; room: string; token: string };
export type ErrorCode = 'full' | 'busy' | 'bad' | 'limit';
export type ServerMessage =
  /** Room time is the server's own clock (see the ping frame) plus `base`. */
  | { t: 'welcome'; room: string; base: number; resume: string | null; peers: PeerInfo[]; /** The room was just brought back and friends may still be on their way. */ settling: boolean }
  | { t: 'peer'; peer: PeerInfo; how: 'joined' | 'back' | 'quiet' }
  /** `away` is silent; `dropped` follows when they stay away for more than a moment. */
  | { t: 'gone'; n: number; how: 'left' | 'away' | 'dropped' | 'expired' }
  | { t: 'finished'; n: number; seconds: number }
  | { t: 'clock'; base: number }
  | { t: 'error'; code: ErrorCode; text: string };

// ---- player states ----

export interface NetState {
  /** Room time at which the sender was here, in seconds. */
  t: number;
  /** Feet, in the world. */
  p: V3;
  v: V3;
  yaw: number;
  lookYaw: number;
  lookPitch: number;
  mode: MoveMode;
  crouch: boolean;
  climbHigh: boolean;
  modeTime: number;
  airTime: number;
  speed: number;
  climb: number;
  /** From the feet to the held ledge; in the mover's axes when on one. */
  ledge: V3 | null;
  mover: string | null;
  /** Feet in mover space. */
  local: V3 | null;
  /** Facing relative to the mover, when the mover stays upright. */
  turn: number | null;
}

const MODES: readonly MoveMode[] = ['ground', 'air', 'hang', 'climb', 'roll', 'stun'];
const TAU = Math.PI * 2;
const LIMIT = 20_000;
const FIXED = 40;
/** Largest encoded state: everything set and the longest mover id. */
export const MAX_STATE = FIXED + 6 + 1 + MAX_MOVER + 12 + 2;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const angle = (a: number) => Math.round((a - Math.floor(a / TAU) * TAU) * (65536 / TAU)) & 0xffff;
const unAngle = (u: number) => { const a = u * (TAU / 65536); return a > Math.PI ? a - TAU : a; };
const i16 = (v: number, scale: number) => clamp(Math.round(v * scale), -32767, 32767);
const u16 = (v: number, scale: number) => clamp(Math.round(v * scale), 0, 65535);

/** Writes a state at `at` and returns the offset after it. */
export function writeState(d: DataView, at: number, s: NetState): number {
  const mover = s.mover && s.local && s.mover.length <= MAX_MOVER ? s.mover : null;
  const mode = Math.max(0, MODES.indexOf(s.mode));
  d.setFloat64(at, s.t, true);
  d.setFloat32(at + 8, s.p[0], true); d.setFloat32(at + 12, s.p[1], true); d.setFloat32(at + 16, s.p[2], true);
  d.setInt16(at + 20, i16(s.v[0], 256), true); d.setInt16(at + 22, i16(s.v[1], 256), true); d.setInt16(at + 24, i16(s.v[2], 256), true);
  d.setUint16(at + 26, angle(s.yaw), true); d.setUint16(at + 28, angle(s.lookYaw), true); d.setInt16(at + 30, i16(s.lookPitch, 16384), true);
  d.setUint8(at + 32, mode | (s.crouch ? 8 : 0) | (s.climbHigh ? 16 : 0) | (s.ledge ? 32 : 0) | (mover ? 64 : 0) | (mover && s.turn !== null ? 128 : 0));
  d.setUint16(at + 33, u16(s.modeTime, 1000), true); d.setUint16(at + 35, u16(s.airTime, 1000), true);
  d.setUint16(at + 37, u16(s.speed, 256), true); d.setUint8(at + 39, clamp(Math.round(s.climb * 255), 0, 255));
  at += FIXED;
  if (s.ledge) { for (const c of s.ledge) { d.setInt16(at, i16(c, 4096), true); at += 2; } }
  if (mover) {
    d.setUint8(at++, mover.length);
    for (let i = 0; i < mover.length; i++) d.setUint8(at++, mover.charCodeAt(i));
    for (const c of s.local!) { d.setFloat32(at, c, true); at += 4; }
    if (s.turn !== null) { d.setUint16(at, angle(s.turn), true); at += 2; }
  }
  return at;
}

/** Reads the state in `len` bytes at `at`. Returns null for anything that is not exactly one well-formed state. */
export function readState(d: DataView, at: number, len: number): NetState | null {
  if (len < FIXED || len > MAX_STATE || at + len > d.byteLength) return null;
  const end = at + len;
  const f = (o: number) => d.getFloat32(o, true), v = (o: number) => d.getInt16(o, true) / 256;
  const flags = d.getUint8(at + 32), mode = MODES[flags & 7];
  if (!mode) return null;
  const s: NetState = {
    t: d.getFloat64(at, true), p: [f(at + 8), f(at + 12), f(at + 16)], v: [v(at + 20), v(at + 22), v(at + 24)],
    yaw: unAngle(d.getUint16(at + 26, true)), lookYaw: unAngle(d.getUint16(at + 28, true)), lookPitch: d.getInt16(at + 30, true) / 16384,
    mode, crouch: !!(flags & 8), climbHigh: !!(flags & 16), modeTime: d.getUint16(at + 33, true) / 1000, airTime: d.getUint16(at + 35, true) / 1000,
    speed: d.getUint16(at + 37, true) / 256, climb: d.getUint8(at + 39) / 255, ledge: null, mover: null, local: null, turn: null,
  };
  at += FIXED;
  if (flags & 32) {
    if (at + 6 > end) return null;
    s.ledge = [d.getInt16(at, true) / 4096, d.getInt16(at + 2, true) / 4096, d.getInt16(at + 4, true) / 4096];
    at += 6;
  }
  if (flags & 64) {
    const n = at < end ? d.getUint8(at++) : 0, turn = flags & 128 ? 2 : 0;
    if (!n || n > MAX_MOVER || at + n + 12 + turn > end) return null;
    let id = '';
    for (let i = 0; i < n; i++) { const c = d.getUint8(at++); if (c < 0x21 || c > 0x7e) return null; id += String.fromCharCode(c); }
    s.mover = id;
    s.local = [f(at), f(at + 4), f(at + 8)];
    at += 12;
    if (turn) { s.turn = unAngle(d.getUint16(at, true)); at += 2; }
  } else if (flags & 128) return null;
  if (at !== end || !Number.isFinite(s.t)) return null;
  for (const c of s.local ? [...s.p, ...s.local] : s.p) if (!(Math.abs(c) < LIMIT)) return null;
  return s;
}

// ---- names ----

/** Makes a name safe to draw anywhere: no control, direction or invisible characters, no stacks of accents, at most 20 characters. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Climber';
  const s = raw.slice(0, 200).normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/\s+/gu, ' ').trim();
  return [...s].slice(0, MAX_NAME).join('').trim() || 'Climber';
}
