// Neon Kickoff — five-a-side football under the floodlights.
// config.js: every number that tunes the game lives here, so the rest of
// the code reads like the rules of the match instead of a pile of literals.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits inside the stands. Everything on the field is measured
// from this rectangle, so the renderer and the physics always agree.
export const PITCH = { x: 120, y: 96, w: 1040, h: 528 };
export const GOAL_HALF = 78; // half the height of a goal mouth, in pixels
export const GOAL_DEPTH = 26; // how far the net sticks out past the line

// One match, one clock: three minutes, no halves, sudden full time.
export const MATCH_SECONDS = 180;
export const KICKOFF_PAUSE = 1.2; // seconds the whistle holds before play
export const GOAL_CELEBRATION = 2.8; // seconds the GOAL banner stays up

// The two clubs. Original names, original kits, nothing borrowed.
export const TEAMS = [
  {
    id: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#e8452c',
    trim: '#ffd23e',
    gkKit: '#f5a623',
    attacksRight: true,
  },
  {
    id: 'away',
    name: 'Azure Gulls',
    short: 'GUL',
    kit: '#1f7ae0',
    trim: '#7ee0ff',
    gkKit: '#9b59d0',
    attacksRight: false,
  },
];

// Squads: five-a-side, so goalkeeper, two defenders, one midfielder, one
// forward. Names are invented; numbers are the ones on the shirts.
export const SQUADS = [
  [
    { role: 'GK', number: 1, name: 'Kip Vale' },
    { role: 'DF', number: 4, name: 'Bram Holt' },
    { role: 'DF', number: 5, name: 'Dara Quinn' },
    { role: 'MF', number: 8, name: 'Milo Ash' },
    { role: 'FW', number: 9, name: 'Finn Blaze' },
  ],
  [
    { role: 'GK', number: 1, name: 'Sal Maren' },
    { role: 'DF', number: 3, name: 'Cove Tide' },
    { role: 'DF', number: 6, name: 'Reed Gull' },
    { role: 'MF', number: 7, name: 'Ash Finch' },
    { role: 'FW', number: 10, name: 'Kai Storm' },
  ],
];

// Formation anchors, as fractions of the pitch from the team's own goal.
// The home side attacks right; the away side is mirrored by the code.
export const FORMATION = [
  { x: 0.06, y: 0.5 }, // GK
  { x: 0.28, y: 0.22 }, // DF
  { x: 0.28, y: 0.78 }, // DF
  { x: 0.52, y: 0.5 }, // MF
  { x: 0.72, y: 0.5 }, // FW
];

// Movement and stamina. Sprinting is fast but it empties the tank; a
// player who sprints everywhere is walking by the second minute.
export const PLAYER_RADIUS = 15;
export const WALK_SPEED = 205;
export const SPRINT_SPEED = 305;
export const SPRINT_DRAIN = 34; // stamina per second while sprinting
export const STAMINA_REGEN = 20; // stamina per second while not sprinting
export const STAMINA_MIN_SPRINT = 12; // need this much to start a sprint
export const ACCEL = 1500; // how quickly a player reaches top speed
export const DRIBBLE_OFFSET = 20; // ball sits this far ahead of its owner

// Ball physics. The ball rolls, slides and, on a shot, leaves the ground:
// z is its height, so a shot visibly rises and its shadow stays behind.
export const BALL_RADIUS = 9;
export const BALL_FRICTION = 0.8; // velocity kept per second on the ground
export const BALL_WALL_BOUNCE = 0.55;
export const GRAVITY = 900; // pulls a lofted ball back down
export const PASS_SPEED = 580;
export const PASS_LEAD = 0.35; // seconds of a receiver's run the pass leads
export const SHOT_SPEED = 820;
export const SHOT_LOFT = 260; // upward speed of a shot, so it rises
export const CLEAR_SPEED = 430;
export const TACKLE_RADIUS = 30;
export const TACKLE_COOLDOWN = 0.9;
export const POSSESSION_RADIUS = 26; // how close a player must be to own it

// Goalkeeper behaviour: how far off the line the keeper comes, and how
// fast the keeper dives across the mouth when a shot is coming.
export const KEEPER_LINE = 34;
export const KEEPER_DIVE_SPEED = 430;
export const KEEPER_SAVE_RADIUS = 24;
