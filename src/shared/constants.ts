// Movement numbers. World sections are built against these limits, so change them only with a full `npm run climb`.

export const TICK = 1 / 60;

export const MOVE = {
  radius: 0.28,
  height: 1.6,
  crouchHeight: 1.0,

  walk: 1.7,
  run: 4.6,
  sprint: 7.2,
  crouch: 2.0,
  accelGround: 38,
  decelGround: 44,
  accelAir: 11,
  turnRate: 13,

  jump: 5.8,
  gravityUp: 13,
  gravityDown: 15,
  terminal: 48,
  coyote: 0.12,
  buffer: 0.14,

  maxSlopeDeg: 48,
  step: 0.34,

  /** Highest ledge, measured above the feet, that the hands can catch. */
  grabReach: 1.62,
  /** Ledges lower than this are stepped or landed on instead of grabbed. */
  grabMin: 0.36,
  /** Below this height the climb is a quick vault. */
  vaultMax: 0.95,
  vaultTime: 0.34,
  climbTime: 0.78,

  rollSpeed: 7.4,
  rollTime: 0.55,

  /** Landing faster than this without a roll knocks the player down. */
  hardLanding: 15.5,
  stunTime: 1.05,

  slowScale: 0.3,
} as const;

/** Design limits for level authors, on flat ground, centre to centre. Landing higher shortens them, lower extends them. */
export const REACH = {
  /** Top of a standing jump. */
  jumpHeight: (MOVE.jump * MOVE.jump) / (2 * MOVE.gravityUp),
  /** Highest ledge that can be climbed from flat ground (absolute limit). Design to 2.5. */
  ledgeMax: (MOVE.jump * MOVE.jump) / (2 * MOVE.gravityUp) + MOVE.grabReach,
  sprintGap: 5.2,
  runGap: 3.2,
} as const;

export const WORLD = {
  /** The tower lives inside this radius around x=0, z=0. */
  radius: 70,
  /** Past this radius a wind pushes players back in, so nobody drifts out of the map while falling. */
  windRadius: 96,
  top: 1000,
} as const;

export const NET = {
  sendHz: 20,
  interpDelay: 0.12,
  maxPlayers: 16,
  /** How long a run survives a refresh, a crash or a lost connection. Quitting from the menu ends it at once. */
  resumeWindowMs: 30 * 60 * 1000,
} as const;
