// render.js: everything the eye sees — the stands and their crowd, the
// striped pitch and its markings, the goals and nets, the players and the
// ball, the scoreboard and clock, and the overlays for goals, pauses and
// full time. All of it is drawn, nothing is an image file.

import { CANVAS_H, CANVAS_W, GOAL_DEPTH, GOAL_HALF, PITCH, TEAMS } from './config.js';

const STAND = 84; // depth of the crowd stands around the pitch

export class Renderer {
  constructor() {
    this.confetti = [];
    this.crowdSeed = [];
    this.buildCrowd();
  }

  // The crowd is a fixed scatter of dots per stand, so it does not shimmer
  // from frame to frame; only their bounce is animated.
  buildCrowd() {
    let seed = 20261207;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const palette = ['#ffd23e', '#ff7b6b', '#7ee0ff', '#ffffff', '#ff9ff3', '#9dff8a', '#ffb347'];
    for (let i = 0; i < 900; i++) {
      const side = i % 4;
      let x;
      let y;
      if (side === 0) { // top stand
        x = 40 + rand() * (CANVAS_W - 80);
        y = 14 + rand() * (PITCH.y - STAND + 52);
      } else if (side === 1) { // bottom stand
        x = 40 + rand() * (CANVAS_W - 80);
        y = PITCH.y + PITCH.h + 18 + rand() * (CANVAS_H - (PITCH.y + PITCH.h) - 34);
      } else if (side === 2) { // left stand
        x = 12 + rand() * (PITCH.x - 40);
        y = PITCH.y - 20 + rand() * (PITCH.h + 40);
      } else { // right stand
        x = PITCH.x + PITCH.w + 16 + rand() * (CANVAS_W - (PITCH.x + PITCH.w) - 40);
        y = PITCH.y - 20 + rand() * (PITCH.h + 40);
      }
      this.crowdSeed.push({
        x, y,
        color: palette[Math.floor(rand() * palette.length)],
        phase: rand() * Math.PI * 2,
        size: 2.0 + rand() * 2.0,
      });
    }
  }

  burst(x, y, count = 160) {
    const colors = ['#ffd23e', '#ff5b4d', '#7ee0ff', '#ffffff', '#9dff8a', '#ff9ff3'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 380;
      this.confetti.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 160,
        life: 1.6 + Math.random() * 1.2,
        age: 0,
        color: colors[i % colors.length],
        size: 4 + Math.random() * 5,
        spin: (Math.random() - 0.5) * 12,
      });
    }
  }

  draw(ctx, match, input, time) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    this.drawStands(ctx, match, time);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawAim(ctx, match, input);
    this.drawPlayers(ctx, match, time);
    this.drawBall(ctx, match);
    this.drawConfetti(ctx, 1 / 60);
    this.drawScoreboard(ctx, match);
    this.drawOverlays(ctx, match, time);
  }

  drawStands(ctx, match, time) {
    // Night sky and floodlight glow around the arena.
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#0b1026');
    bg.addColorStop(1, '#131c3a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Floodlight glow in the corners.
    for (const [x, y] of [[70, 40], [CANVAS_W - 70, 40], [70, CANVAS_H - 40], [CANVAS_W - 70, CANVAS_H - 40]]) {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 130);
      glow.addColorStop(0, 'rgba(255, 244, 200, 0.28)');
      glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 130, y - 130, 260, 260);
    }

    // The crowd: dots that sit still, then jump when a goal goes in.
    const excitement = match.phase === 'goal' ? 1 : match.dangerLevel();
    const bounce = match.phase === 'goal' ? 9 : excitement * 5;
    for (const dot of this.crowdSeed) {
      const jump = Math.abs(Math.sin(time * 3 + dot.phase)) * bounce;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // The arena name on the top stand, where a broadcast camera puts it.
    // It sits above the scoreboard bar, clear of it.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N E O N   A R E N A', CANVAS_W / 2, 17);
  }

  drawPitch(ctx) {
    const { x, y, w, h } = PITCH;
    // Mowing stripes, eight of them, so the grass reads even shrunk.
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2fae5f' : '#279a52';
      ctx.fillRect(x + (w / 8) * i, y, w / 8, h);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    // Halfway line and centre circle with its spot.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes, six-yard boxes and penalty spots at both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? x : x + w - 150, y + h / 2 - 132, 150, 264);
      ctx.strokeRect(side === 0 ? x : x + w - 62, y + h / 2 - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(gx + dir * 104, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs, quarter circles inside the pitch at each corner.
      const topArc = side === 0 ? [0, Math.PI / 2] : [Math.PI / 2, Math.PI];
      const bottomArc = side === 0 ? [-Math.PI / 2, 0] : [Math.PI, Math.PI * 1.5];
      ctx.beginPath();
      ctx.arc(gx, y, 16, topArc[0], topArc[1]);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx, y + h, 16, bottomArc[0], bottomArc[1]);
      ctx.stroke();
    }
  }

  drawGoals(ctx) {
    const { x, y, w, h } = PITCH;
    const cy = y + h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? -1 : 1;
      // Net: a white grid fading into the dark behind the line.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.fillRect(gx + (dir < 0 ? -GOAL_DEPTH : 0), cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const ny = cy - GOAL_HALF + (GOAL_HALF * 2 / 4) * i;
        ctx.beginPath();
        ctx.moveTo(gx, ny);
        ctx.lineTo(gx + dir * GOAL_DEPTH, ny);
        ctx.stroke();
      }
      for (let i = 0; i <= 2; i++) {
        const nx = gx + dir * (GOAL_DEPTH / 2) * i;
        ctx.beginPath();
        ctx.moveTo(nx, cy - GOAL_HALF);
        ctx.lineTo(nx, cy + GOAL_HALF);
        ctx.stroke();
      }
      // Posts and crossbar, thick and white so the mouth reads at a glance.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL_HALF);
      ctx.lineTo(gx + dir * GOAL_DEPTH, cy - GOAL_HALF);
      ctx.lineTo(gx + dir * GOAL_DEPTH, cy + GOAL_HALF);
      ctx.lineTo(gx, cy + GOAL_HALF);
      ctx.stroke();
    }
  }

  // The aim line: from the ball carrier toward the mouse, so a player can
  // see where a pass or a shot will go before they commit to it.
  drawAim(ctx, match, input) {
    const owner = match.ball.owner;
    if (!owner || owner !== match.controlled || match.phase !== 'play' || match.paused) return;
    const aim = match.aimPoint(input);
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(owner.x, owner.y);
    ctx.lineTo(aim.x, aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.9)';
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(aim.x - 14, aim.y);
    ctx.lineTo(aim.x + 14, aim.y);
    ctx.moveTo(aim.x, aim.y - 14);
    ctx.lineTo(aim.x, aim.y + 14);
    ctx.stroke();
  }

  drawPlayers(ctx, match, time) {
    for (const player of match.allPlayers) {
      const team = player.teamDef;
      const kit = player.role === 'GK' ? team.gkKit : team.kit;
      // Drop shadow, so players sit on the grass instead of floating.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(player.x + 2, player.y + 11, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // The controlled player gets a yellow ring and a marker, so the eye
      // finds them instantly, even in a crowd of ten.
      if (player.controlled) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 21, 0, Math.PI * 2);
        ctx.stroke();
        const bob = Math.sin(time * 5) * 3;
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 30 + bob);
        ctx.lineTo(player.x - 7, player.y - 40 + bob);
        ctx.lineTo(player.x + 7, player.y - 40 + bob);
        ctx.closePath();
        ctx.fill();
      }

      // Shirt: a kit-coloured disc, a trim ring, the number in white.
      ctx.fillStyle = kit;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);

      // Facing tick: a short nose showing which way the player runs.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x + player.faceX * 15, player.y + player.faceY * 15);
      ctx.lineTo(player.x + player.faceX * 21, player.y + player.faceY * 21);
      ctx.stroke();

      // Stamina bar under the controlled player: green while fresh, red
      // when the sprint has emptied them.
      if (player.controlled) {
        const w = 40;
        const frac = Math.max(0, player.stamina / 100);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(player.x - w / 2, player.y + 24, w, 6);
        ctx.fillStyle = frac > 0.5 ? '#7ee787' : frac > 0.25 ? '#ffd23e' : '#ff5b4d';
        ctx.fillRect(player.x - w / 2, player.y + 24, w * frac, 6);
      }

      // Goal celebration: the scorers jump.
      if (match.phase === 'goal' && match.lastScorer !== null &&
          player.team === TEAMS[match.lastScorer].id && player.role !== 'GK') {
        const jump = Math.abs(Math.sin(time * 6 + player.index)) * 8;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 12 + jump * 0.4, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBall(ctx, match) {
    const ball = match.ball;
    const lift = ball.z;
    const scale = 1 + lift / 320;
    const drawY = ball.y - lift;
    // Shadow stays on the grass: the gap between ball and shadow is what
    // sells a shot rising, and where it will land.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 10 * (1 - Math.min(0.4, lift / 500)), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball: white with black patches, readable at speed.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, drawY, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, 9 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, drawY, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 6.4 * scale, drawY + Math.sin(a) * 6.4 * scale, 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    // Motion streak when the ball is flying, so pace reads in a still.
    if (ball.speed > 420) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / ball.speed) * 26, drawY - (ball.vy / ball.speed) * 26);
      ctx.lineTo(ball.x - (ball.vx / ball.speed) * 8, drawY - (ball.vy / ball.speed) * 8);
      ctx.stroke();
    }
  }

  drawConfetti(ctx, dt) {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const piece = this.confetti[i];
      piece.age += dt;
      if (piece.age >= piece.life) {
        this.confetti.splice(i, 1);
        continue;
      }
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vy += 420 * dt;
      piece.vx *= 0.99;
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.spin * piece.age);
      ctx.globalAlpha = 1 - piece.age / piece.life;
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
  }

  formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  // The scoreboard: a broadcast-style bar across the top — team names,
  // the score, and the clock, big enough to read when the screenshot is
  // shrunk to a contact sheet.
  drawScoreboard(ctx, match) {
    const barW = 560;
    const barH = 52;
    const barX = (CANVAS_W - barW) / 2;
    const barY = PITCH.y - STAND + 22;
    ctx.fillStyle = 'rgba(8, 12, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 10);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].kit;
    ctx.textAlign = 'right';
    ctx.fillText('FOXES', barX + 150, barY + barH / 2);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.textAlign = 'left';
    // The away name ends before the clock chip starts, so it never hides
    // behind it.
    ctx.fillText('GULLS', barX + barW - 235, barY + barH / 2);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, barX + barW / 2, barY + barH / 2 - 1);

    // The clock, in its own chip on the right of the bar.
    const clockW = 96;
    ctx.fillStyle = match.clock <= 30 && match.phase === 'play' ? '#ff5b4d' : '#ffd23e';
    ctx.beginPath();
    ctx.roundRect(barX + barW - clockW - 10, barY + 8, clockW, barH - 16, 7);
    ctx.fill();
    ctx.fillStyle = '#10131f';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(this.formatClock(match.clock), barX + barW - clockW / 2 - 10, barY + barH / 2 + 1);

    // A thin bar under the scoreboard showing how much match is left.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(barX, barY + barH + 5, barW, 4);
    ctx.fillStyle = '#7ee787';
    ctx.fillRect(barX, barY + barH + 5, barW * (1 - match.clock / 180), 4);

    // Bottom hint bar: the controls, so a first-time player can start.
    ctx.fillStyle = 'rgba(8, 12, 28, 0.8)';
    ctx.beginPath();
    ctx.roundRect(280, CANVAS_H - 34, CANVAS_W - 560, 26, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('WASD / arrows move   •   SHIFT sprint   •   SPACE / click pass   •   X / right-click shoot   •   Q switch   •   P pause', CANVAS_W / 2, CANVAS_H - 20);
  }

  drawOverlays(ctx, match, time) {
    if (match.phase === 'title') this.drawTitle(ctx, time);
    if (match.phase === 'goal') this.drawGoalBanner(ctx, match);
    if (match.paused && match.phase === 'play') this.drawPaused(ctx);
    if (match.phase === 'fulltime') this.drawFullTime(ctx, match);
    if (match.phase === 'kickoff' && match.phaseTimer > 0 && match.phaseTimer < 99) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '800 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KICK OFF', CANVAS_W / 2, PITCH.y + PITCH.h / 2 - 120);
    }
    if (match.messageTimer > 0 && match.message) {
      ctx.fillStyle = 'rgba(8, 12, 28, 0.85)';
      ctx.font = '700 18px system-ui, sans-serif';
      const w = ctx.measureText(match.message).width + 36;
      ctx.beginPath();
      ctx.roundRect((CANVAS_W - w) / 2, PITCH.y + PITCH.h - 58, w, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(match.message, CANVAS_W / 2, PITCH.y + PITCH.h - 40);
    }
  }

  drawTitle(ctx, time) {
    ctx.fillStyle = 'rgba(6, 9, 22, 0.72)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const pulse = 1 + Math.sin(time * 2.2) * 0.02;
    ctx.save();
    ctx.translate(CANVAS_W / 2, 250);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText('NEON KICKOFF', 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('Five-a-side football under the lights', 0, 48);
    ctx.restore();
    ctx.fillStyle = '#7ee0ff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('Ember Foxes  vs  Azure Gulls', CANVAS_W / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Three minutes. One ball. No mercy.', CANVAS_W / 2, 372);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 440);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move    SHIFT — sprint (drains stamina)    SPACE / click — pass    X / right-click — shoot    Q — switch player', CANVAS_W / 2, 500);
  }

  drawGoalBanner(ctx, match) {
    const pop = 1 + Math.sin(Math.min(1, (2.8 - match.phaseTimer) * 4)) * 0.06;
    ctx.save();
    ctx.translate(CANVAS_W / 2, 250);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8, 12, 28, 0.75)';
    ctx.beginPath();
    ctx.roundRect(-260, -58, 520, 116, 16);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.fillText('GOAL!', 0, -6);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(match.lastGoalText, 0, 38);
    ctx.restore();
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(6, 9, 22, 0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 10);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to resume — R restarts the match', CANVAS_W / 2, CANVAS_H / 2 + 34);
  }

  drawFullTime(ctx, match) {
    ctx.fillStyle = 'rgba(6, 9, 22, 0.78)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].name}  ${match.score[0]} – ${match.score[1]}  ${TEAMS[1].name}`, CANVAS_W / 2, 330);
    ctx.fillStyle = '#7ee787';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(match.winnerText, CANVAS_W / 2, 390);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(`Shots ${match.shotsTaken}   •   Passes ${match.passesMade}   •   Tackles ${match.tacklesMade}`, CANVAS_W / 2, 440);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('Press R for a rematch', CANVAS_W / 2, 500);
  }
}
