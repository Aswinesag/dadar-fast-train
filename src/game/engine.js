import {
  CANVAS_W,
  CANVAS_H,
  TRACK_TOP,
  COACH_Y,
  COACH_H,
  COACH_BOTTOM,
  PLATFORM_Y,
  COACH_W,
  COACH_STOP_X,
  DOOR_WIDTH,
  DOOR_OFFSETS,
  PLAYER_BACK_RADIUS,
  PLAYER_FRONT_RADIUS,
  SPEED_BACK,
  SPEED_FRONT,
  DASH_SPEED,
  DASH_DURATION,
  DASH_COOLDOWN,
  DASH_STAMINA_COST,
  STAMINA_REGEN,
  APPROACH_DURATION,
  BOARDING_DURATION,
  DEPART_DURATION,
} from './constants';
import {
  playBagToggle,
  playDash,
  playBump,
  playStationChime,
  playTrainHorn,
  playWin,
} from './audio';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function spawnInitialCrowd() {
  const npcs = [];

  // 1. Exiting Red Wave: packed inside the coach, aimed at the 3 doors
  DOOR_OFFSETS.forEach((offset, doorIdx) => {
    const doorCenterX = COACH_STOP_X + offset + DOOR_WIDTH / 2;
    for (let i = 0; i < 6; i++) {
      npcs.push({
        type: 'EXITING',
        doorIdx,
        x: doorCenterX + randRange(-26, 26),
        y: COACH_Y + 95 + i * 22 + randRange(-6, 6),
        vx: 0,
        vy: 0,
        radius: 13,
        speed: randRange(125, 165),
        delay: i * 0.42 + randRange(0, 0.2),
        exited: false,
        disperseDir: Math.random() < 0.5 ? -1 : 1,
      });
    }
  });

  // 2. Boarding Orange Pushers: waiting on the platform flanks near doors
  DOOR_OFFSETS.forEach((offset, doorIdx) => {
    const doorCenterX = COACH_STOP_X + offset + DOOR_WIDTH / 2;
    for (let i = 0; i < 5; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      npcs.push({
        type: 'BOARDING',
        doorIdx,
        x: doorCenterX + side * randRange(40, 88),
        y: PLATFORM_Y + randRange(45, 165),
        vx: 0,
        vy: 0,
        radius: 13,
        speed: randRange(95, 130),
        delay: 2.6 + i * 0.55 + randRange(0, 0.35), // Surge after red wave starts clearing
        boarded: false,
        targetX: COACH_STOP_X + randRange(60, COACH_W - 60),
        targetY: COACH_Y + randRange(80, 175),
      });
    }
  });

  return npcs;
}

export function createInitialState() {
  return {
    phase: 'APPROACHING', // APPROACHING | BOARDING | DEPARTING | ENDED
    phaseTimer: APPROACH_DURATION,
    boardingElapsed: 0,
    trainX: CANVAS_W + 120,
    doorsOpen: false,
    hornPlayed: false,
    result: null, // null | 'FOURTH_SEAT' | 'STANDING_WIN' | 'MISSED'
    shakeTimer: 0,
    shakeIntensity: 0,
    bumpCooldown: 0,
    player: {
      x: CANVAS_W / 2,
      y: 445,
      vx: 0,
      vy: 0,
      bagInFront: false,
      radius: PLAYER_BACK_RADIUS,
      stamina: 100,
      dashTimer: 0,
      dashCooldown: 0,
      insideCoach: false,
      knockbackX: 0,
      knockbackY: 0,
    },
    npcs: spawnInitialCrowd(),
    seats: [
      { offsetX: 255, y: COACH_Y + 46, r: 18 },
      { offsetX: 605, y: COACH_Y + 46, r: 18 },
    ],
    pulseTime: 0,
  };
}

function isAlignedWithDoor(px, radius, trainX) {
  for (const offset of DOOR_OFFSETS) {
    const doorLeft = trainX + offset;
    const doorRight = doorLeft + DOOR_WIDTH;
    if (px - radius >= doorLeft + 2 && px + radius <= doorRight - 2) {
      return true;
    }
  }
  return false;
}

function triggerShake(state, intensity, duration = 0.16) {
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
  state.shakeTimer = Math.max(state.shakeTimer, duration);
}

function updateCrowd(state, dt) {
  if (state.phase !== 'BOARDING') return;

  for (const npc of state.npcs) {
    if (state.boardingElapsed < npc.delay) continue;

    const doorCenterX = state.trainX + DOOR_OFFSETS[npc.doorIdx] + DOOR_WIDTH / 2;

    if (npc.type === 'EXITING') {
      if (!npc.exited) {
        // Funnel toward doorway, then surge onto platform
        const tx = doorCenterX + npc.disperseDir * 8;
        const ty = PLATFORM_Y + 75;
        const dx = tx - npc.x;
        const dy = ty - npc.y;
        const dist = Math.hypot(dx, dy) || 1;
        npc.vx = (dx / dist) * npc.speed;
        npc.vy = (dy / dist) * npc.speed;
        if (npc.y > PLATFORM_Y + 60) npc.exited = true;
      } else {
        // Disperse across platform after exiting
        npc.vx = npc.disperseDir * npc.speed * 0.75;
        npc.vy = npc.speed * 0.55;
      }
      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
    } else if (npc.type === 'BOARDING') {
      let tx = doorCenterX;
      let ty = COACH_BOTTOM - 22;

      if (npc.y < COACH_BOTTOM - 10) {
        npc.boarded = true;
      }

      if (npc.boarded) {
        tx = npc.targetX;
        ty = npc.targetY;
      }

      const dx = tx - npc.x;
      const dy = ty - npc.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        npc.vx = (dx / dist) * npc.speed;
        npc.vy = (dy / dist) * npc.speed;
        npc.x += npc.vx * dt;
        npc.y += npc.vy * dt;
      } else {
        npc.vx = 0;
        npc.vy = 0;
      }
    }
  }
}

export function updateGame(state, input, dt) {
  state.pulseTime += dt;
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);

  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.shakeTimer === 0) state.shakeIntensity = 0;
  }

  // 1. Front-Pack toggle (SPACE)
  if (input.toggleBagPressed) {
    state.player.bagInFront = !state.player.bagInFront;
    state.player.radius = state.player.bagInFront
      ? PLAYER_FRONT_RADIUS
      : PLAYER_BACK_RADIUS;
    playBagToggle(state.player.bagInFront);
    input.toggleBagPressed = false;
  }

  if (state.phase === 'ENDED') return;

  // 2. Train Phase & Position
  state.phaseTimer -= dt;

  if (state.phase === 'APPROACHING') {
    const t = clamp(1 - state.phaseTimer / APPROACH_DURATION, 0, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    state.trainX = (CANVAS_W + 120) + (COACH_STOP_X - (CANVAS_W + 120)) * eased;
    state.doorsOpen = false;

    if (state.phaseTimer <= 0) {
      state.phase = 'BOARDING';
      state.phaseTimer = BOARDING_DURATION;
      state.trainX = COACH_STOP_X;
      state.doorsOpen = true;
      playStationChime();
    }
  } else if (state.phase === 'BOARDING') {
    state.doorsOpen = true;
    state.boardingElapsed += dt;

    // Blow Mumbai local horn 3.5s before departure
    if (state.phaseTimer <= 3.5 && !state.hornPlayed) {
      state.hornPlayed = true;
      playTrainHorn();
      triggerShake(state, 4, 0.4);
    }

    if (state.phaseTimer <= 0) {
      state.phase = 'DEPARTING';
      state.phaseTimer = DEPART_DURATION;
      state.doorsOpen = false;
    }
  } else if (state.phase === 'DEPARTING') {
    const t = clamp(1 - state.phaseTimer / DEPART_DURATION, 0, 1);
    const eased = t * t * t;
    const prevTrainX = state.trainX;
    state.trainX = COACH_STOP_X - (COACH_W + 220) * eased;
    const deltaX = state.trainX - prevTrainX;

    if (state.player.insideCoach) {
      state.player.x += deltaX;
    }
    // Carry boarded NPCs with the train
    for (const npc of state.npcs) {
      if (npc.y < COACH_BOTTOM - 6) npc.x += deltaX;
    }

    if (state.phaseTimer <= 0) {
      state.phase = 'ENDED';
      if (!state.result) {
        state.result = state.player.insideCoach ? 'STANDING_WIN' : 'MISSED';
        if (state.result === 'STANDING_WIN') playWin(false);
      }
      return;
    }
  }

  // 3. Update Crowd AI
  updateCrowd(state, dt);

  // 4. Player Movement & Micro-Dash
  const p = state.player;
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);

  let dx = 0;
  let dy = 0;
  if (input.keys.up) dy -= 1;
  if (input.keys.down) dy += 1;
  if (input.keys.left) dx -= 1;
  if (input.keys.right) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
  }

  if (
    input.dashPressed &&
    p.dashCooldown <= 0 &&
    p.stamina >= DASH_STAMINA_COST &&
    (dx !== 0 || dy !== 0)
  ) {
    p.dashTimer = DASH_DURATION;
    p.dashCooldown = DASH_COOLDOWN;
    p.stamina = Math.max(0, p.stamina - DASH_STAMINA_COST);
    playDash();
  }
  input.dashPressed = false;

  let speed = p.bagInFront ? SPEED_FRONT : SPEED_BACK;
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    speed = DASH_SPEED;
  } else {
    p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  }

  if (state.phase === 'DEPARTING') {
    dx = 0;
    dy = 0;
  }

  // Apply knockback decay
  p.knockbackX *= Math.pow(0.002, dt);
  p.knockbackY *= Math.pow(0.002, dt);

  let nextX = p.x + (dx * speed + p.knockbackX) * dt;
  let nextY = p.y + (dy * speed + p.knockbackY) * dt;

  // 5. Crowd Collisions (Stamina Drain + Knockback + Screen Shake)
  if (state.phase === 'BOARDING') {
    for (const npc of state.npcs) {
      // Skip NPCs still hidden inside approaching train or off-screen
      if (npc.y > CANVAS_H + 30 || npc.x < -30 || npc.x > CANVAS_W + 30) continue;

      const diffX = nextX - npc.x;
      const diffY = nextY - npc.y;
      const dist = Math.hypot(diffX, diffY) || 0.001;
      const minDist = p.radius + npc.radius;

      if (dist < minDist) {
        const overlap = minDist - dist;
        const nx = diffX / dist;
        const ny = diffY / dist;

        // Separate player from NPC
        nextX += nx * overlap;
        nextY += ny * overlap;

        if (state.bumpCooldown <= 0) {
          const isExitingWave = npc.type === 'EXITING';
          // Wide backpack takes extra stamina penalty when snagging
          const bagPenalty = p.bagInFront ? 1.0 : 1.35;
          const drain = (isExitingWave ? 16 : 6) * bagPenalty;
          p.stamina = Math.max(0, p.stamina - drain);

          const pushForce = isExitingWave ? 260 : 120;
          p.knockbackX = nx * pushForce;
          p.knockbackY = ny * pushForce + (isExitingWave ? 90 : 0);

          triggerShake(state, isExitingWave ? 7 : 3, 0.16);
          playBump(isExitingWave);
          state.bumpCooldown = 0.22;
        }
      }
    }
  }

  // 6. Platform & Coach Wall / Doorframe Collisions
  const wallY = COACH_BOTTOM;
  const wasInside = p.y < wallY;

  if (wasInside) {
    p.x = clamp(nextX, state.trainX + 18 + p.radius, state.trainX + COACH_W - 18 - p.radius);
  } else {
    p.x = clamp(nextX, p.radius + 10, CANVAS_W - p.radius - 10);
  }

  const canPassDoor = state.doorsOpen && isAlignedWithDoor(p.x, p.radius, state.trainX);

  if (wasInside) {
    const minY = COACH_Y + 24 + p.radius;
    const maxY = canPassDoor ? CANVAS_H - p.radius - 10 : wallY - p.radius - 4;
    p.y = clamp(nextY, minY, maxY);
  } else {
    const minY = canPassDoor ? COACH_Y + 24 + p.radius : PLATFORM_Y + p.radius;
    const maxY = CANVAS_H - p.radius - 10;
    p.y = clamp(nextY, minY, maxY);
  }

  p.insideCoach = p.y < wallY - 6;

  // 7. Check "4th Seat" Win Condition
  if (p.insideCoach && state.phase === 'BOARDING') {
    for (const seat of state.seats) {
      const sx = state.trainX + seat.offsetX;
      const dist = Math.hypot(p.x - sx, p.y - seat.y);
      if (dist < p.radius + seat.r) {
        state.result = 'FOURTH_SEAT';
        state.phase = 'ENDED';
        playWin(true);
        break;
      }
    }
  }
}

export function renderGame(ctx, state) {
  ctx.save();

  // Apply screen shake offset
  if (state.shakeTimer > 0 && state.shakeIntensity > 0) {
    const sx = (Math.random() - 0.5) * state.shakeIntensity * 2;
    const sy = (Math.random() - 0.5) * state.shakeIntensity * 2;
    ctx.translate(sx, sy);
  }

  ctx.clearRect(-20, -20, CANVAS_W + 40, CANVAS_H + 40);

  // 1. Track Bed
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, CANVAS_W, PLATFORM_Y);

  ctx.fillStyle = '#252a36';
  for (let x = 0; x < CANVAS_W; x += 36) {
    ctx.fillRect(x, TRACK_TOP + 20, 12, COACH_H - 10);
  }
  ctx.strokeStyle = '#4b5563';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, COACH_Y + 40);
  ctx.lineTo(CANVAS_W, COACH_Y + 40);
  ctx.moveTo(0, COACH_BOTTOM - 35);
  ctx.lineTo(CANVAS_W, COACH_BOTTOM - 35);
  ctx.stroke();

  // 2. Dadar Platform 1 Floor
  ctx.fillStyle = '#262b36';
  ctx.fillRect(0, PLATFORM_Y, CANVAS_W, CANVAS_H - PLATFORM_Y);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, PLATFORM_Y, CANVAS_W, 8);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DADAR  •  PF 1  •  FAST', CANVAS_W / 2, 415);

  // 3. Local Train Coach
  const tx = state.trainX;
  ctx.fillStyle = '#334155';
  ctx.fillRect(tx, COACH_Y, COACH_W, COACH_H);

  ctx.fillStyle = '#7e22ce';
  ctx.fillRect(tx, COACH_Y, COACH_W, 18);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(tx, COACH_Y + 18, COACH_W, 6);

  ctx.fillStyle = '#475569';
  ctx.fillRect(tx, COACH_Y, 16, COACH_H);
  ctx.fillRect(tx + COACH_W - 16, COACH_Y, 16, COACH_H);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(tx + 30, COACH_Y + 30, 180, 32);
  ctx.fillRect(tx + 300, COACH_Y + 30, 260, 32);
  ctx.fillRect(tx + 650, COACH_Y + 30, 180, 32);

  // Glowing Gold "4th Seat" spots
  const glow = 0.65 + 0.35 * Math.sin(state.pulseTime * 5);
  for (const seat of state.seats) {
    const sx = tx + seat.offsetX;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, seat.y, seat.r + 5 * glow, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.25 * glow})`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, seat.y, seat.r, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('4TH', sx, seat.y + 4);
    ctx.restore();
  }

  // Bottom wall with 3 Doorways
  ctx.fillStyle = '#94a3b8';
  let cursor = 0;
  for (const offset of DOOR_OFFSETS) {
    ctx.fillRect(tx + cursor, COACH_BOTTOM - 10, offset - cursor, 10);
    if (state.doorsOpen) {
      ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
      ctx.fillRect(tx + offset, COACH_BOTTOM - 10, DOOR_WIDTH, 16);
      ctx.fillStyle = '#94a3b8';
    } else {
      ctx.fillStyle = '#475569';
      ctx.fillRect(tx + offset, COACH_BOTTOM - 8, DOOR_WIDTH, 6);
      ctx.fillStyle = '#94a3b8';
    }
    cursor = offset + DOOR_WIDTH;
  }
  ctx.fillRect(tx + cursor, COACH_BOTTOM - 10, COACH_W - cursor, 10);

  // 4. Render Crowd NPCs (Red = Exiting, Orange = Boarding)
  for (const npc of state.npcs) {
    // Only render exiting NPCs once the train has stopped
    if (npc.type === 'EXITING' && state.phase === 'APPROACHING') continue;
    if (npc.y > CANVAS_H + 20 || npc.x < -20 || npc.x > CANVAS_W + 20) continue;

    ctx.save();
    ctx.beginPath();
    ctx.arc(npc.x, npc.y, npc.radius, 0, Math.PI * 2);
    ctx.fillStyle = npc.type === 'EXITING' ? '#ef4444' : '#f97316';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small directional chevron inside NPC
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(npc.type === 'EXITING' ? 'v' : '^', npc.x, npc.y + 4);
    ctx.restore();
  }

  // 5. Player + Backpack Visual
  const p = state.player;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.strokeStyle = p.bagInFront ? 'rgba(34, 197, 94, 0.75)' : 'rgba(239, 68, 68, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = p.bagInFront ? '#16a34a' : '#dc2626';
  const bagOffsetY = p.bagInFront ? -11 : 10;
  ctx.fillRect(p.x - 10, p.y + bagOffsetY - 4, 20, 8);

  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.fillStyle = p.dashTimer > 0 ? '#38bdf8' : '#f8fafc';
  ctx.fill();
  ctx.restore();

  // 6. Contextual Tactical Callout (First 4s of Boarding)
  if (state.phase === 'BOARDING' && state.boardingElapsed < 4.0) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WAIT ON FLANK! LET RED EXIT WAVE CLEAR!', CANVAS_W / 2, PLATFORM_Y + 34);
  } else if (state.phase === 'BOARDING' && state.phaseTimer <= 3.5) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HORN BLOWN! TRAIN DEPARTING — GET INSIDE!', CANVAS_W / 2, PLATFORM_Y + 34);
  }

  // 7. End-of-Run Banner
  if (state.phase === 'ENDED') {
    ctx.fillStyle = 'rgba(15, 17, 21, 0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.textAlign = 'center';
    if (state.result === 'FOURTH_SEAT') {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 34px monospace';
      ctx.fillText('4TH SEAT SECURED! LEGENDARY!', CANVAS_W / 2, CANVAS_H / 2 - 15);
    } else if (state.result === 'STANDING_WIN') {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 34px monospace';
      ctx.fillText('BOARDED! SURVIVED STANDING', CANVAS_W / 2, CANVAS_H / 2 - 15);
    } else {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 34px monospace';
      ctx.fillText('MISSED THE 6:14 VIRAR FAST', CANVAS_W / 2, CANVAS_H / 2 - 15);
    }

    ctx.fillStyle = '#e5e7eb';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press R to retry', CANVAS_W / 2, CANVAS_H / 2 + 25);
  }

  ctx.restore();
}