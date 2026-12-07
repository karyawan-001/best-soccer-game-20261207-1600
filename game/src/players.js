// players.js: the footballers. One class for every player on the pitch —
// human-controlled or AI — plus the team AI: pressing, supporting runs,
// goalkeeping, and the shape a team holds when it does not have the ball.

import {
  ACCEL,
  BALL_RADIUS,
  DRIBBLE_OFFSET,
  FORMATION,
  KEEPER_DIVE_SPEED,
  KEEPER_LINE,
  KEEPER_SAVE_RADIUS,
  PITCH,
  PLAYER_RADIUS,
  POSSESSION_RADIUS,
  SPRINT_DRAIN,
  SPRINT_SPEED,
  STAMINA_MIN_SPRINT,
  STAMINA_REGEN,
  TACKLE_COOLDOWN,
  TACKLE_RADIUS,
  WALK_SPEED,
} from './config.js';

export class Footballer {
  constructor(team, squadEntry, index) {
    this.team = team.id;
    this.teamDef = team;
    this.role = squadEntry.role;
    this.number = squadEntry.number;
    this.name = squadEntry.name;
    this.index = index;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.faceX = team.attacksRight ? 1 : -1;
    this.faceY = 0;
    this.speed = this.role === 'FW' ? WALK_SPEED * 1.06 : WALK_SPEED;
    this.stamina = 100;
    this.sprinting = false;
    this.tackleTimer = 0;
    this.controlled = false;
    this.homeX = 0;
    this.homeY = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.hasBall = false;
  }

  get radius() {
    return PLAYER_RADIUS;
  }

  // Where this player stands at kickoff and drifts back to: the formation
  // anchor, mirrored for the away side, who defend the right goal.
  setHome() {
    const anchor = FORMATION[this.index];
    const fx = this.teamDef.attacksRight ? anchor.x : 1 - anchor.x;
    this.homeX = PITCH.x + fx * PITCH.w;
    this.homeY = PITCH.y + anchor.y * PITCH.h;
    this.x = this.homeX;
    this.y = this.homeY;
    this.vx = 0;
    this.vy = 0;
    this.faceX = this.teamDef.attacksRight ? 1 : -1;
    this.faceY = 0;
    this.stamina = 100;
    this.tackleTimer = 0;
  }

  // Steer toward a point at a chosen speed, with acceleration so players
  // plant, turn and go instead of teleporting.
  steerTowards(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      this.slowDown(dt);
      return;
    }
    const wantX = (dx / dist) * speed;
    const wantY = (dy / dist) * speed;
    this.vx += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, wantX - this.vx));
    this.vy += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, wantY - this.vy));
    this.faceX = dx / dist;
    this.faceY = dy / dist;
  }

  slowDown(dt) {
    const factor = Math.max(0, 1 - 8 * dt);
    this.vx *= factor;
    this.vy *= factor;
  }

  // Move, clamp to the pitch (plus a step into the goal mouth for the
  // keeper), and spend or recover stamina.
  integrate(dt, sprinting) {
    this.sprinting = sprinting;
    if (sprinting && this.stamina > 0) {
      this.stamina = Math.max(0, this.stamina - SPRINT_DRAIN * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + STAMINA_REGEN * dt);
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const margin = PLAYER_RADIUS + 2;
    // The keeper may step a foot behind the line, into the mouth; every
    // other player stays on the grass.
    const minX = PITCH.x - (this.role === 'GK' ? 12 : 0);
    this.x = Math.max(minX, Math.min(PITCH.x + PITCH.w, this.x));
    this.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, this.y));
  }

  canSprint() {
    return this.stamina > STAMINA_MIN_SPRINT;
  }

  distanceTo(x, y) {
    return Math.hypot(this.x - x, this.y - y);
  }

  // The human player: WASD or arrows to run, Shift to sprint while the
  // tank lasts. Returns the direction faced, for dribbling and passing.
  drive(move, wantSprint, dt) {
    const sprint = wantSprint && this.canSprint() && (move.x !== 0 || move.y !== 0);
    const top = sprint ? SPRINT_SPEED : this.speed;
    const wantX = move.x * top;
    const wantY = move.y * top;
    this.vx += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, wantX - this.vx));
    this.vy += Math.max(-ACCEL * dt, Math.min(ACCEL * dt, wantY - this.vy));
    if (move.x !== 0 || move.y !== 0) {
      this.faceX = move.x;
      this.faceY = move.y;
    }
    this.integrate(dt, sprint);
  }

  // A tackle is a lunge at the ball carrier: if the tackler gets close
  // enough while the carrier has the ball, the ball pops loose.
  tryTackle(ball) {
    if (ball.tackleLocked) return false;
    if (this.tackleTimer > 0 || !ball.owner || ball.owner.team === this.team) return false;
    if (this.distanceTo(ball.x, ball.y) > TACKLE_RADIUS) return false;
    this.tackleTimer = TACKLE_COOLDOWN;
    const dx = ball.x - this.x;
    const dy = ball.y - this.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.release();
    ball.kick(dx / len, dy / len, 260, 60, this);
    ball.x = this.x + (dx / len) * (PLAYER_RADIUS + BALL_RADIUS + 4);
    ball.y = this.y + (dy / len) * (PLAYER_RADIUS + BALL_RADIUS + 4);
    return true;
  }

  tickCooldown(dt) {
    if (this.tackleTimer > 0) this.tackleTimer -= dt;
  }
}

// Build both squads from the config: five players a side, each with a
// role, a shirt number and a name. No shared state between the teams.
export function createTeams(teamDefs, squads) {
  return teamDefs.map((team, t) =>
    squads[t].map((entry, i) => new Footballer(team, entry, i)),
  );
}

// Where a player should be when their team has the ball but they are not
// carrying it: push up the pitch, spread wide, offer a lane. When the
// other team has it, drop goal-side of the ball and protect the middle.
export function supportSpot(player, ball, hasPossession) {
  const attacking = player.teamDef.attacksRight ? 1 : -1;
  const shift = hasPossession ? 0.16 : -0.1;
  const ballPull = 0.28;
  let fx = (player.homeX - PITCH.x) / PITCH.w + shift * attacking;
  fx += ((ball.x - PITCH.x) / PITCH.w - 0.5) * ballPull;
  fx = Math.max(0.08, Math.min(0.92, fx));
  let fy = (player.homeY - PITCH.y) / PITCH.h;
  fy += ((ball.y - PITCH.y) / PITCH.h - fy) * 0.3;
  fy = Math.max(0.08, Math.min(0.92, fy));
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + fy * PITCH.h };
}

// The goalkeeper: hug the line, shuffle across to cover the ball's angle,
// and dive — sprint across the mouth — when a shot is flying at the goal.
export function goalkeeperMove(keeper, ball, dt) {
  const goalX = keeper.teamDef.attacksRight ? PITCH.x : PITCH.x + PITCH.w;
  const sign = keeper.teamDef.attacksRight ? 1 : -1;
  const lineX = goalX + sign * KEEPER_LINE;
  const cy = PITCH.y + PITCH.h / 2;
  const ballComing = ball.owner === null && ball.speed > 380;
  const towardsGoal = ballComing && Math.sign(ball.vx) === sign;
  let targetY = cy + (ball.y - cy) * 0.32;
  targetY = Math.max(cy - 95, Math.min(cy + 95, targetY));
  if (towardsGoal && Math.abs(ball.x - goalX) < 320) {
    // Dive: chase the ball's line across the mouth at full pace.
    const diveY = Math.max(cy - 100, Math.min(cy + 100, ball.y));
    keeper.steerTowards(lineX, diveY, KEEPER_DIVE_SPEED, dt);
  } else {
    keeper.steerTowards(lineX, targetY, keeper.speed * 0.9, dt);
  }
  keeper.integrate(dt, false);
}

// One AI brain for a whole team, called every frame. The nearest outfield
// player presses the ball carrier; the rest hold a shape around the ball;
// the keeper does their own job. Teammates of the ball carrier push up
// and offer a pass, so a move can be built instead of chased.
export function updateTeamAI(team, ball, opponents, dt) {
  const carrier = ball.owner;
  const weHaveIt = carrier !== null && carrier.team === team[0].team;
  const outfield = team.filter((p) => p.role !== 'GK');
  const keeper = team.find((p) => p.role === 'GK');
  if (keeper) goalkeeperMove(keeper, ball, dt);

  let presser = null;
  if (!weHaveIt && carrier) {
    presser = outfield.reduce((best, p) =>
      (!best || p.distanceTo(ball.x, ball.y) < best.distanceTo(ball.x, ball.y) ? p : best), null);
  } else if (!weHaveIt && !carrier) {
    // Loose ball: the nearest player goes and gets it.
    presser = outfield.reduce((best, p) =>
      (!best || p.distanceTo(ball.x, ball.y) < best.distanceTo(ball.x, ball.y) ? p : best), null);
  }

  for (const player of outfield) {
    if (player.controlled) continue;
    player.tickCooldown(dt);
    if (carrier && carrier.team !== player.team) {
      player.tryTackle(ball);
    }
    if (player === presser) {
      // Press: run at the ball, or at the loose ball, at a sprint when
      // close enough for it to matter.
      const dist = player.distanceTo(ball.x, ball.y);
      const speed = dist < 240 ? SPRINT_SPEED * 0.92 : player.speed * 1.08;
      player.steerTowards(ball.x, ball.y, speed, dt);
      player.integrate(dt, dist < 240 && player.canSprint());
    } else if (carrier === player) {
      // The AI ball carrier dribbles up the pitch toward the goal.
      const goalX = player.teamDef.attacksRight ? PITCH.x + PITCH.w : PITCH.x;
      const cy = PITCH.y + PITCH.h / 2;
      player.steerTowards(goalX, cy + (player.y - cy) * 0.4, player.speed, dt);
      player.integrate(dt, false);
    } else {
      const spot = supportSpot(player, ball, weHaveIt);
      player.steerTowards(spot.x, spot.y, player.speed * 0.85, dt);
      player.integrate(dt, false);
    }
  }
}

// A loose ball is claimed by the first player close enough to trap it.
// The keeper claims it too, but only inside their own box.
export function claimLooseBall(players, ball) {
  if (ball.owner || ball.z > 26) return null;
  let best = null;
  let bestDist = POSSESSION_RADIUS;
  for (const team of players) {
    for (const player of team) {
      if (player.role === 'GK') {
        const goalX = player.teamDef.attacksRight ? PITCH.x : PITCH.x + PITCH.w;
        if (Math.abs(ball.x - goalX) > 150) continue;
      }
      const d = player.distanceTo(ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
  }
  if (best) {
    ball.owner = best;
    best.hasBall = true;
    ball.lastTouch = best.team;
    ball.x = best.x + best.faceX * DRIBBLE_OFFSET;
    ball.y = best.y + best.faceY * DRIBBLE_OFFSET;
  }
  return best;
}

// Keep players from standing inside each other: a soft push-apart.
export function separatePlayers(players) {
  const all = players.flat();
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
