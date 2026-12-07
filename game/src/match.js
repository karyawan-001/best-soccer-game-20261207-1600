// match.js: the match itself — the clock, the score, the phases of play
// (title, kickoff, play, goal, full time), who controls which player, and
// the three actions that make it football: pass, shoot and tackle.

import {
  CLEAR_SPEED,
  GOAL_CELEBRATION,
  GOAL_HALF,
  KEEPER_SAVE_RADIUS,
  KICKOFF_PAUSE,
  MATCH_SECONDS,
  PASS_LEAD,
  PASS_SPEED,
  PITCH,
  SHOT_LOFT,
  SHOT_SPEED,
  TEAMS,
} from './config.js';
import { Ball } from './ball.js';
import { claimLooseBall, createTeams, separatePlayers, updateTeamAI } from './players.js';
import { SQUADS } from './config.js';

export const PHASES = ['title', 'kickoff', 'play', 'goal', 'fulltime'];

export class Match {
  constructor(sounds) {
    this.sounds = sounds;
    this.ball = new Ball();
    this.teams = createTeams(TEAMS, SQUADS);
    this.phase = 'title';
    this.phaseTimer = 0;
    this.clock = MATCH_SECONDS;
    this.score = [0, 0];
    this.kickoffTeam = 0;
    this.lastScorer = null;
    this.lastGoalText = '';
    this.controlled = null;
    this.paused = false;
    this.shotCharge = 0;
    this.shotCharging = false;
    this.lastOwner = undefined; // who had the ball last frame, for control switches
    this.tackleGrace = 0; // seconds after a kickoff when nobody may tackle
    this.keeperHold = 0; // how long the keeper has held the ball
    this.message = '';
    this.messageTimer = 0;
    this.goalFlash = 0;
    this.shotsTaken = 0;
    this.passesMade = 0;
    this.tacklesMade = 0;
    this.resetPositions();
  }

  get home() {
    return this.teams[0];
  }

  get away() {
    return this.teams[1];
  }

  get allPlayers() {
    return this.teams.flat();
  }

  get leader() {
    if (this.score[0] > this.score[1]) return 0;
    if (this.score[1] > this.score[0]) return 1;
    return null;
  }

  get winnerText() {
    if (this.score[0] > this.score[1]) return `${TEAMS[0].name} win the match!`;
    if (this.score[1] > this.score[0]) return `${TEAMS[1].name} win the match!`;
    return 'Honours even — a draw under the lights.';
  }

  resetPositions() {
    for (const team of this.teams) {
      for (const player of team) player.setHome();
    }
    this.ball.resetToCentre();
    this.controlled = null;
  }

  // A kickoff: everybody home, the ball on the spot, the kicking team's
  // forward standing over it, and a short whistle-held pause.
  setupKickoff(teamIndex) {
    this.resetPositions();
    this.kickoffTeam = teamIndex;
    const kicker = this.teams[teamIndex][4];
    kicker.x = PITCH.x + PITCH.w / 2 - (TEAMS[teamIndex].attacksRight ? 26 : -26);
    kicker.y = PITCH.y + PITCH.h / 2;
    this.ball.place(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    this.ball.owner = kicker;
    kicker.hasBall = true;
    this.ball.lastTouch = kicker.team;
    this.tackleGrace = 1.2; // the kicker gets a second to play the ball
    this.phase = 'kickoff';
    this.phaseTimer = KICKOFF_PAUSE;
    this.pickControlled();
  }

  startMatch() {
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.shotsTaken = 0;
    this.passesMade = 0;
    this.tacklesMade = 0;
    this.lastScorer = null;
    this.lastGoalText = '';
    this.goalFlash = 0;
    this.sounds.ensure();
    this.sounds.startCrowdBed();
    this.sounds.whistle(1);
    this.setupKickoff(0);
  }

  // The player runs the outfield player nearest the ball. If a Fox
  // already has the ball, that player is the one to run — the kicker at
  // kickoff, or the teammate who just won it back.
  pickControlled() {
    for (const player of this.allPlayers) player.controlled = false;
    const owner = this.ball.owner;
    if (owner && owner.team === 'home' && owner.role !== 'GK') {
      this.controlled = owner;
      owner.controlled = true;
      return;
    }
    const outfield = this.home.concat(this.away).filter((p) => p.role !== 'GK');
    let best = outfield[0];
    let bestDist = Infinity;
    for (const player of outfield) {
      if (player.team !== 'home') continue;
      const d = player.distanceTo(this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    this.controlled = best;
    best.controlled = true;
  }

  switchControlled() {
    const outfield = this.home.filter((p) => p.role !== 'GK');
    // Next nearest to the ball after the current one: cycle through the
    // team in order of distance, so Q always finds someone useful.
    const sorted = [...outfield].sort(
      (a, b) => a.distanceTo(this.ball.x, this.ball.y) - b.distanceTo(this.ball.x, this.ball.y),
    );
    const current = sorted.indexOf(this.controlled);
    const next = sorted[(current + 1) % sorted.length];
    for (const player of this.allPlayers) player.controlled = false;
    this.controlled = next;
    next.controlled = true;
    this.sounds.blip();
  }

  // Pass: to the teammate the player is facing or the mouse is pointing
  // at, leading their run so the ball arrives where they will be. A pass
  // to nobody goes to space in the aimed direction instead.
  passBall(aimX, aimY) {
    const passer = this.ball.owner;
    if (!passer) return;
    const mates = this.teams[passer.team === 'home' ? 0 : 1]
      .filter((p) => p !== passer && p.role !== 'GK');
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30 || dist > 620) continue;
      const aimLen = Math.hypot(aimX - passer.x, aimY - passer.y) || 1;
      const dot = (dx / dist) * ((aimX - passer.x) / aimLen) + (dy / dist) * ((aimY - passer.y) / aimLen);
      const score = dot * 2 - dist / 620;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    let tx;
    let ty;
    if (best) {
      tx = best.x + best.vx * PASS_LEAD;
      ty = best.y + best.vy * PASS_LEAD;
    } else {
      tx = aimX;
      ty = aimY;
    }
    passer.hasBall = false;
    this.ball.kick(tx - passer.x, ty - passer.y, PASS_SPEED, 0, passer);
    this.sounds.kick(0.45);
    this.passesMade++;
  }

  // Shoot: hard, rising, at the goal — aimed with the mouse when the
  // player is using it, otherwise straight at the far post. A shot from
  // distance is weaker, so shaping a move close in pays off.
  shootBall(aimX, aimY) {
    const shooter = this.ball.owner;
    if (!shooter) return;
    const goalX = shooter.teamDef.attacksRight ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    const distToGoal = Math.abs(goalX - shooter.x);
    const power = Math.max(0.55, 1 - distToGoal / 1400);
    // Aim: where the mouse points, clamped inside the mouth, so a player
    // can pick a corner; without the mouse, aim at the far post.
    let targetY = cy + (shooter.teamDef.attacksRight ? -1 : 1) * GOAL_HALF * 0.6;
    if (aimX !== null && aimY !== null) {
      targetY = Math.max(cy - GOAL_HALF + 14, Math.min(cy + GOAL_HALF - 14, aimY));
    }
    shooter.hasBall = false;
    this.ball.kick(goalX - shooter.x, targetY - shooter.y, SHOT_SPEED * power, SHOT_LOFT, shooter);
    this.sounds.kick(1);
    this.shotsTaken++;
  }

  // A goal: the scorer's team celebrates, the crowd erupts, the banner
  // goes up, and after the celebration the other team kicks off.
  onGoal(concededBy) {
    const scoringTeam = concededBy === 'home' ? 1 : 0;
    this.score[scoringTeam]++;
    this.lastScorer = scoringTeam;
    this.lastGoalText = `${TEAMS[scoringTeam].name} score!`;
    this.phase = 'goal';
    this.phaseTimer = GOAL_CELEBRATION;
    this.goalFlash = 1;
    this.sounds.cheer(true);
    this.sounds.whistle(1);
  }

  // The main loop calls this with the frame time. It steps the clock,
  // the ball, the players and the phases, and reads the player's actions.
  update(dt, input) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.goalFlash > 0) this.goalFlash = Math.max(0, this.goalFlash - dt * 0.5);

    // A staged screenshot scene: the match does not advance, so the
    // frame is repeatable. The goal celebration still breathes, and the
    // renderer keeps the crowd moving on its own clock.
    if (this.frozen) {
      if (this.phase === 'goal') this.celebrationDrift(dt);
      return;
    }

    if (this.phase === 'title') {
      this.idleDrift(dt);
      if (input.tapped('Enter', 'Space') || input.mouseClicked) {
        this.sounds.ensure();
        this.sounds.blip();
        this.startMatch();
      }
      return;
    }

    if (input.tapped('KeyP', 'Escape')) {
      this.paused = !this.paused;
      this.sounds.blip();
    }
    if (this.paused) return;
    if (input.tapped('KeyM')) {
      this.sounds.setMuted(!this.sounds.muted);
    }
    if (input.tapped('KeyR') && (this.phase === 'fulltime' || this.phase === 'play')) {
      this.startMatch();
      return;
    }

    if (this.phase === 'kickoff') {
      this.phaseTimer -= dt;
      this.idleDrift(dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'play';
        this.sounds.whistle(1);
      }
      return;
    }

    if (this.phase === 'goal') {
      this.phaseTimer -= dt;
      this.celebrationDrift(dt);
      if (this.phaseTimer <= 0) {
        this.setupKickoff(this.lastScorer === 0 ? 1 : 0);
      }
      return;
    }

    if (this.phase === 'fulltime') {
      this.idleDrift(dt);
      return;
    }

    // Phase: play.
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.phase = 'fulltime';
      this.sounds.whistle(3);
      this.sounds.cheer(true);
      return;
    }

    this.playFrame(dt, input);
  }

  // One frame of open play: drive the controlled player, run the AI,
  // move the ball, settle possession, watch for goals.
  playFrame(dt, input) {
    const me = this.controlled;
    if (me) {
      const move = input.moveVector();
      me.drive(move, input.sprinting(), dt);
      me.tickCooldown(dt);
      if (input.tapped('KeyQ', 'Tab')) this.switchControlled();
    }

    // Mouse aim: the pass and the shot go where the pointer is, so a
    // mouse player can pick a lane or a corner like a keyboard player
    // picks one with their movement keys.
    const aim = this.aimPoint(input);
    if (this.ball.owner === me) {
      if (input.tapped('Space') || input.mouseClicked) this.passBall(aim.x, aim.y);
      if (input.tapped('KeyX') || input.rightClicked) this.shootBall(aim.x, aim.y);
    }
    // Clear it long when the keeper or a defender wins it deep: hold C
    // to hoof it up the pitch instead of passing.
    if (this.ball.owner && this.ball.owner.team === 'home' && input.tapped('KeyC')) {
      const owner = this.ball.owner;
      const goalX = owner.teamDef.attacksRight ? PITCH.x + PITCH.w : PITCH.x;
      owner.hasBall = false;
      this.ball.kick(goalX - owner.x, (PITCH.y + PITCH.h / 2 - owner.y) * 0.4, CLEAR_SPEED, 120, owner);
      this.sounds.kick(0.8);
    }

    // The other team thinks for itself; the home AI fills in around the
    // player the human is running. Tackles stay locked during the
    // kickoff grace, wherever the tackle is attempted from.
    if (this.tackleGrace > 0) this.tackleGrace -= dt;
    this.ball.tackleLocked = this.tackleGrace > 0;
    updateTeamAI(this.away, this.ball, this.home, dt);
    updateTeamAI(this.home, this.ball, this.away, dt);

    // Dribbling: the ball rides with its owner, and the owner's stamina
    // decides whether a sprint keeps the ball glued to their feet.
    if (this.ball.owner) {
      this.ball.dribbleWith(this.ball.owner);
    } else {
      this.ball.update(dt);
      claimLooseBall(this.teams, this.ball);
    }
    for (const player of this.allPlayers) player.hasBall = player === this.ball.owner;

    // A keeper who gathers the ball distributes it: hold for a beat,
    // then launch it upfield to the furthest-forward teammate, so play
    // never stalls with the ball in the keeper's hands.
    if (this.ball.owner && this.ball.owner.role === 'GK') {
      this.keeperHold += dt;
      if (this.keeperHold > 1.2) {
        const keeper = this.ball.owner;
        const mates = this.teams[keeper.team === 'home' ? 0 : 1]
          .filter((p) => p.role !== 'GK');
        const attacking = keeper.teamDef.attacksRight ? 1 : -1;
        const target = mates.reduce((best, p) =>
          (!best || (p.x - keeper.x) * attacking > (best.x - keeper.x) * attacking ? p : best), null);
        keeper.hasBall = false;
        this.ball.kick(target.x - keeper.x, target.y - keeper.y, CLEAR_SPEED, 200, keeper);
        this.sounds.kick(0.7);
        this.keeperHold = 0;
      }
    } else {
      this.keeperHold = 0;
    }

    // Tackles from the AI presser, and from the controlled player when
    // they run into the carrier — never during the kickoff grace.
    if (this.tackleGrace <= 0) {
      for (const player of this.allPlayers) {
        if (player === this.ball.owner) continue;
        if (player.tryTackle(this.ball)) {
          this.tacklesMade++;
          this.sounds.kick(0.3);
        }
      }
    }

    // The keeper smothers a slow ball on the line; a fast shot beats
    // them only if it is placed away from their dive.
    this.keeperSaveCheck();

    separatePlayers(this.teams);

    // Control follows possession, but only when possession actually
    // changes hands: re-picking every frame would yank the player
    // between teammates as they run past the ball.
    if (this.ball.owner !== this.lastOwner) {
      this.lastOwner = this.ball.owner;
      this.pickControlled();
    }

    const concededBy = this.ball.crossedLine();
    if (concededBy) this.onGoal(concededBy);

    // The crowd leans in when the ball is in the final third.
    const danger = this.dangerLevel();
    this.sounds.setCrowdExcitement(danger);
  }

  // Where the player's pass or shot is aimed: the mouse when it has
  // moved over the pitch, otherwise the way the controlled player faces.
  aimPoint(input) {
    if (input.mouse.inside) return { x: input.mouse.x, y: input.mouse.y };
    const me = this.controlled;
    if (!me) return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
    return { x: me.x + me.faceX * 220, y: me.y + me.faceY * 220 };
  }

  // How dangerous the moment is, 0 to 1: the ball close to either goal
  // with pace on it. The crowd bed and the renderer's roar follow it.
  dangerLevel() {
    const leftDist = Math.abs(this.ball.x - PITCH.x);
    const rightDist = Math.abs(this.ball.x - (PITCH.x + PITCH.w));
    const nearest = Math.min(leftDist, rightDist);
    const closeness = Math.max(0, 1 - nearest / 340);
    const pace = Math.min(1, this.ball.speed / 500);
    return Math.max(closeness * 0.8, closeness * pace);
  }

  keeperSaveCheck() {
    if (this.ball.owner || this.ball.z > 24) return;
    for (const team of this.teams) {
      const keeper = team.find((p) => p.role === 'GK');
      if (!keeper) continue;
      const goalX = keeper.teamDef.attacksRight ? PITCH.x : PITCH.x + PITCH.w;
      const movingAtGoal = keeper.teamDef.attacksRight ? this.ball.vx < -120 : this.ball.vx > 120;
      if (!movingAtGoal) continue;
      if (Math.abs(this.ball.x - goalX) > 60) continue;
      const d = keeper.distanceTo(this.ball.x, this.ball.y);
      // A low ball the keeper is standing on gets gathered; a rising or
      // well-placed shot beats them — placement matters, not just power.
      if (d < KEEPER_SAVE_RADIUS + 14) {
        // Smothered: the keeper gathers it, play resets to a goal kick.
        this.ball.place(goalX + (keeper.teamDef.attacksRight ? 40 : -40), PITCH.y + PITCH.h / 2);
        this.ball.owner = keeper;
        keeper.hasBall = true;
        this.sounds.bounce();
        this.showMessage(`${keeper.name} gathers it — safe hands!`);
      }
    }
  }

  showMessage(text) {
    this.message = text;
    this.messageTimer = 2.2;
  }

  // Title and full-time screens are alive, not frozen: players hold a
  // loose shape and shuffle, the ball sits on the spot. The ball's owner
  // stays put — at kickoff the kicker waits over the ball, not drifts home.
  idleDrift(dt) {
    for (const team of this.teams) {
      for (const player of team) {
        if (player === this.ball.owner) continue;
        player.steerTowards(player.homeX, player.homeY, player.speed * 0.4, dt);
        player.integrate(dt, false);
      }
    }
    this.ball.update(dt);
  }

  // During a goal celebration the scorers run to the corner and jump;
  // the conceding team walks back to halfway.
  celebrationDrift(dt) {
    for (const team of this.teams) {
      for (const player of team) {
        if (team[0].team === TEAMS[this.lastScorer].id && player.role !== 'GK') {
          const cornerX = TEAMS[this.lastScorer].attacksRight
            ? PITCH.x + PITCH.w - 60 : PITCH.x + 60;
          player.steerTowards(cornerX, PITCH.y + 70, player.speed * 1.1, dt);
        } else {
          player.steerTowards(player.homeX, player.homeY, player.speed * 0.5, dt);
        }
        player.integrate(dt, false);
      }
    }
    this.ball.update(dt);
  }

  // A frozen, staged scene for a screenshot: kickoff, an attack, a goal
  // celebration or the full-time whistle, with the score and clock set
  // to match. The game keeps drawing — crowd, confetti, ball — but the
  // match itself does not advance, so the frame is repeatable.
  setupShotScene(name) {
    this.sounds.ensure();
    this.frozen = true;
    if (name === 'attack') {
      this.score = [1, 0];
      this.clock = 72;
      this.shotsTaken = 2;
      this.passesMade = 6;
      this.tacklesMade = 3;
      this.phase = 'play';
      this.resetPositions();
      const striker = this.home[4];
      striker.x = PITCH.x + PITCH.w * 0.78;
      striker.y = PITCH.y + PITCH.h * 0.44;
      striker.faceX = 1;
      this.ball.place(striker.x + 20, striker.y);
      this.ball.owner = striker;
      striker.hasBall = true;
      const defender = this.away[2];
      defender.x = striker.x + 90;
      defender.y = striker.y + 40;
      const keeper = this.away[0];
      keeper.x = PITCH.x + PITCH.w - 40;
      keeper.y = PITCH.y + PITCH.h / 2 - 30;
      this.pickControlled();
      this.controlled = striker;
      for (const p of this.allPlayers) p.controlled = false;
      striker.controlled = true;
    } else if (name === 'goal') {
      this.score = [2, 1];
      this.clock = 47;
      this.shotsTaken = 5;
      this.passesMade = 12;
      this.tacklesMade = 4;
      this.phase = 'goal';
      this.phaseTimer = GOAL_CELEBRATION;
      this.lastScorer = 0;
      this.lastGoalText = `${TEAMS[0].name} score!`;
      this.goalFlash = 1;
      this.resetPositions();
      this.ball.place(PITCH.x + PITCH.w - 10, PITCH.y + PITCH.h / 2 + 20);
      this.celebrationDrift(0.016);
    } else if (name === 'fulltime') {
      this.score = [3, 2];
      this.clock = 0;
      this.shotsTaken = 7;
      this.passesMade = 18;
      this.tacklesMade = 6;
      this.phase = 'fulltime';
      this.resetPositions();
      this.ball.place(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    } else {
      // kickoff: the cover shot — both teams in shape, 0-0, 3:00.
      this.score = [0, 0];
      this.clock = MATCH_SECONDS;
      this.setupKickoff(0);
      this.phase = 'kickoff';
      this.phaseTimer = 99;
    }
    this.paused = false;
  }

  // A small JSON snapshot for the play-test driver and the debug overlay.
  snapshot() {
    return {
      phase: this.phase,
      clock: Math.round(this.clock * 10) / 10,
      score: [...this.score],
      ball: { x: Math.round(this.ball.x), y: Math.round(this.ball.y), z: Math.round(this.ball.z) },
      ballOwner: this.ball.owner ? `${this.ball.owner.team} #${this.ball.owner.number}` : null,
      controlled: this.controlled ? `#${this.controlled.number} ${this.controlled.name}` : null,
      stamina: this.controlled ? Math.round(this.controlled.stamina) : null,
      shots: this.shotsTaken,
      passes: this.passesMade,
      tackles: this.tacklesMade,
      paused: this.paused,
    };
  }
}
