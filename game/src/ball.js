// ball.js: the ball's own physics — rolling friction, wall bounces, and
// the third dimension. z is height above the grass; a shot leaves the
// ground, its shadow stays behind, and gravity brings it back down.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_WALL_BOUNCE,
  GOAL_DEPTH,
  GOAL_HALF,
  GRAVITY,
  PITCH,
} from './config.js';

export class Ball {
  constructor() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the Footballer dribbling it, or null when loose
    this.lastTouch = null; // team id of the last player to touch it
    this.resting = true;
  }

  get radius() {
    return BALL_RADIUS;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  resetToCentre() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null;
    this.lastTouch = null;
    this.resting = true;
  }

  place(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null;
    this.resting = true;
  }

  // A kick: a direction, a speed along the ground, and an optional lift.
  // The kicker becomes the last touch, so the match knows who to credit.
  kick(dx, dy, speed, loft = 0, kicker = null) {
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * speed;
    this.vy = (dy / len) * speed;
    this.vz = loft;
    this.owner = null;
    if (kicker) this.lastTouch = kicker.team;
    this.resting = false;
  }

  // The owner dribbles: the ball rides just ahead of the player's feet,
  // picking up a little of the player's speed so a sprint carries it.
  dribbleWith(player) {
    this.owner = player;
    this.lastTouch = player.team;
    this.x = player.x + player.faceX * 20;
    this.y = player.y + player.faceY * 20;
    this.z = 0;
    this.vx = player.vx * 0.55;
    this.vy = player.vy * 0.55;
  }

  release() {
    this.owner = null;
  }

  update(dt) {
    if (this.owner) return; // a dribbled ball moves with its owner
    if (this.resting && this.vx === 0 && this.vy === 0 && this.vz === 0) return;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0) this.vz -= GRAVITY * dt;
    if (this.z <= 0) {
      this.z = 0;
      if (this.vz < 0) this.vz = 0;
    }

    // Ground friction only bites while the ball is on the grass; a ball
    // in the air keeps its pace, which is what makes a shot feel fast.
    const drag = this.z > 0 ? 0.985 : BALL_FRICTION;
    const keep = Math.pow(drag, dt * 60);
    this.vx *= keep;
    this.vy *= keep;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    if (this.vx === 0 && this.vy === 0 && this.vz === 0 && this.z === 0) {
      this.resting = true;
    }

    this.bounceOffBoards();
  }

  // Street-football boards: the ball bounces off the touchlines, and off
  // the end walls everywhere except inside a goal mouth, where it is a
  // goal and the match, not the ball, decides what happens next.
  bounceOffBoards() {
    const left = PITCH.x;
    const right = PITCH.x + PITCH.w;
    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.h;
    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(this.y - cy) < GOAL_HALF;

    if (this.y - BALL_RADIUS < top) {
      this.y = top + BALL_RADIUS;
      this.vy = Math.abs(this.vy) * BALL_WALL_BOUNCE;
    } else if (this.y + BALL_RADIUS > bottom) {
      this.y = bottom - BALL_RADIUS;
      this.vy = -Math.abs(this.vy) * BALL_WALL_BOUNCE;
    }

    if (!inMouth) {
      if (this.x - BALL_RADIUS < left) {
        this.x = left + BALL_RADIUS;
        this.vx = Math.abs(this.vx) * BALL_WALL_BOUNCE;
      } else if (this.x + BALL_RADIUS > right) {
        this.x = right + BALL_RADIUS;
        this.vx = -Math.abs(this.vx) * BALL_WALL_BOUNCE;
      }
    } else {
      // Inside the mouth the net catches it: stop it a little past the
      // line so the goal reads, then let the match reset the kickoff.
      if (this.x < left - GOAL_DEPTH) {
        this.x = left - GOAL_DEPTH;
        this.vx = 0;
      } else if (this.x > right + GOAL_DEPTH) {
        this.x = right + GOAL_DEPTH;
        this.vx = 0;
      }
    }
  }

  // Has the ball crossed a goal line inside the mouth? The match asks
  // this every frame while the ball is loose.
  crossedLine() {
    const cy = PITCH.y + PITCH.h / 2;
    if (Math.abs(this.y - cy) >= GOAL_HALF) return null;
    if (this.x <= PITCH.x - 2) return 'home';
    if (this.x >= PITCH.x + PITCH.w + 2) return 'away';
    return null;
  }
}
