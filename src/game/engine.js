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
  DEPART_DURATION,
  DIFFICULTIES,
} from './constants';
import {
  playStationChime,
  playTrainHorn,
  playBagToggle,
  playDash,
  playCrowdBump,
  playWin,
} from './sound';

export function createInitialState(difficultyKey = 'GENERAL') {
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.GENERAL;
  return {
    difficulty: diff,
    phase: 'APPROACHING', // APPROACHING | BOARDING | DEPARTING | ENDED
    phaseTimer: APPROACH_DURATION,
    boardingElapsed: 0,
    trainX: CANVAS_W + 120,
    doorsOpen: false,
    hornPlayed: false,
    result: null, // null | 'FOURTH_SEAT' | 'STANDING_WIN' | 'MISSED'
    screenShake: 0,
    bumpAudioCooldown: 0,
    exitSpawnAccum: 0,
    boardSpawnAccum: 0,
    crowds: [],
    stats: {
      bumps: 0,
      usedFrontPack: false,
      timeRemaining: 0,
    },
    player: {
      x: CANVAS_W / 2,
      y: 435,
      vx: 0,
      vy: 0,
      facingY: -1,
      bagInFront: false,
      radius: PLAYER_BACK_RADIUS,
      stamina: 100,
      dashTimer: 0,
      dashCooldown: 0,
      insideCoach: false,
    },
    seats: [
      { offsetX: 255, y: COACH_Y + 46, r: 18 },
      { offsetX: 605, y: COACH_Y + 46, r: 18 },
    ],
    pulseTime: 0,
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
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

function spawnExitingCommuter(state) {
  const doorIndex = Math.floor(Math.random() * DOOR_OFFSETS.length);
  const doorCenterX = state.trainX + DOOR_OFFSETS[doorIndex] + DOOR_WIDTH / 2;
  const spread = (Math.random() - 0.5) * 34;

  state.crowds.push({
    type: 'EXIT',
    x: doorCenterX + spread,
    y: COACH_Y + 70 + Math.random() * 60,
    vx: (Math.random() - 0.5) * 35,
    vy: 145 + Math.random() * 55,
    r: 13,
    doorIndex,
  });
}

function spawnBoardingCommuter(state) {
  const doorIndex = Math.floor(Math.random() * DOOR_OFFSETS.length);
  const doorCenterX = state.trainX + DOOR_OFFSETS[doorIndex] + DOOR_WIDTH / 2;
  const flank = (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 55);

  state.crowds.push({
    type: 'BOARD',
    x: clamp(doorCenterX + flank, 25, CANVAS_W - 25),
    y: CANVAS_H - 18,
    vx: 0,
    vy: -(110 + Math.random() * 45),
    r: 13,
    doorIndex,
    targetX: doorCenterX + (Math.random() - 0.5) * 28,
  });
}

export function updateGame(state, input, dt) {
  state.pulseTime += dt;
  state.screenShake = Math.max(0, state.screenShake - dt * 28);
  state.bumpAudioCooldown = Math.max(0, state.bumpAudioCooldown - dt);

  // 1. Front-Pack Toggle (SPACE)
  if (input.toggleBagPressed) {
    state.player.bagInFront = !state.player.bagInFront;
    state.player.radius = state.player.bagInFront
      ? PLAYER_FRONT_RADIUS
      : PLAYER_BACK_RADIUS;
    if (state.player.bagInFront) {
      state.stats.usedFrontPack = true;
    }
    playBagToggle(state.player.bagInFront);
    input.toggleBagPressed = false;
  }

  if (state.phase === 'ENDED') return;

  // 2. Train Phase & Audio Cues
  state.phaseTimer -= dt;

  if (state.phase === 'APPROACHING') {
    const t = clamp(1 - state.phaseTimer / APPROACH_DURATION, 0, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    state.trainX = (CANVAS_W + 120) + (COACH_STOP_X - (CANVAS_W + 120)) * eased;
    state.doorsOpen = false;

    if (state.phaseTimer <= 0) {
      state.phase = 'BOARDING';
      state.phaseTimer = state.difficulty.stopWindow;
      state.boardingElapsed = 0;
      state.trainX = COACH_STOP_X;
      state.doorsOpen = true;
      playStationChime();
    }
  } else if (state.phase === 'BOARDING') {
    state.doorsOpen = true;
    state.boardingElapsed += dt;

    if (!state.hornPlayed && state.phaseTimer <= 3.5) {
      state.hornPlayed = true;
      playTrainHorn();
    }

    if (state.phaseTimer <= 0) {
      state.phase = 'DEPARTING';
      state.phaseTimer = DEPART_DURATION;
      state.doorsOpen = false;
      playTrainHorn();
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
    for (const c of state.crowds) {
      if (c.y < COACH_BOTTOM - 6) {
        c.x += deltaX;
      }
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

  // 3. Crowd Spawning & Movement (during BOARDING)
  if (state.phase === 'BOARDING') {
    if (state.boardingElapsed < 6.0) {
      state.exitSpawnAccum += dt;
      if (state.exitSpawnAccum >= state.difficulty.exitSpawnInterval) {
        state.exitSpawnAccum = 0;
        spawnExitingCommuter(state);
      }
    }

    if (state.boardingElapsed > 3.2 && state.phaseTimer > 2.0) {
      state.boardSpawnAccum += dt;
      if (state.boardSpawnAccum >= state.difficulty.boardSpawnInterval) {
        state.boardSpawnAccum = 0;
        spawnBoardingCommuter(state);
      }
    }
  }

  for (let i = state.crowds.length - 1; i >= 0; i--) {
    const c = state.crowds[i];
    if (c.type === 'EXIT') {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y > PLATFORM_Y + 25) {
        c.vx += (c.x < CANVAS_W / 2 ? -25 : 25) * dt;
      }
      if (c.y > CANVAS_H + 25) {
        state.crowds.splice(i, 1);
      }
    } else if (c.type === 'BOARD') {
      if (state.doorsOpen) {
        const dxToDoor = c.targetX - c.x;
        c.vx = clamp(dxToDoor * 2.2, -90, 90);
        c.x += c.vx * dt;
        c.y += c.vy * dt;

        if (c.y < COACH_Y + 95 + (i % 4) * 20) {
          c.vy = 0;
          c.vx *= 0.9;
        }
      }
    }
  }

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
    if (dy !== 0) p.facingY = Math.sign(dy);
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

  let nextX = p.x + dx * speed * dt;
  let nextY = p.y + dy * speed * dt;

  // 5. Crowd Collisions (Stamina Drain, Knockback & Screen Shake)
  for (const c of state.crowds) {
    const distX = nextX - c.x;
    const distY = nextY - c.y;
    const dist = Math.hypot(distX, distY);
    const minDist = p.radius + c.r;

    if (dist < minDist && dist > 0.001) {
      const overlap = minDist - dist;
      const nx = distX / dist;
      const ny = distY / dist;

      const snagMultiplier = p.bagInFront ? 1.0 : 1.45;
      nextX += nx * overlap * snagMultiplier;
      nextY += ny * overlap * snagMultiplier;

      if (c.type === 'EXIT') {
        p.stamina = Math.max(0, p.stamina - (p.bagInFront ? 28 : 48) * dt);
        nextY += 95 * dt;
        state.screenShake = Math.max(state.screenShake, 7);
        if (state.bumpAudioCooldown <= 0) {
          state.stats.bumps += 1;
          playCrowdBump(true);
          state.bumpAudioCooldown = 0.18;
        }
      } else {
        p.stamina = Math.max(0, p.stamina - (p.bagInFront ? 10 : 20) * dt);
        state.screenShake = Math.max(state.screenShake, 3);
        if (state.bumpAudioCooldown <= 0) {
          state.stats.bumps += 1;
          playCrowdBump(false);
          state.bumpAudioCooldown = 0.22;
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
        state.stats.timeRemaining = state.phaseTimer;
        state.phase = 'ENDED';
        playWin(true);
        break;
      }
    }
  }
}

export function renderGame(ctx, state) {
  ctx.save();

  if (state.screenShake > 0.2) {
    const sx = (Math.random() - 0.5) * state.screenShake * 2;
    const sy = (Math.random() - 0.5) * state.screenShake * 2;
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

  // 4. Crowd Agents (Red = Exiting, Orange = Boarding)
  for (const c of state.crowds) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = c.type === 'EXIT' ? '#ef4444' : '#f97316';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 5. Player + Backpack Visual
  const p = state.player;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.strokeStyle = p.bagInFront ? 'rgba(34, 197, 94, 0.8)' : 'rgba(239, 68, 68, 0.8)';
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

  // 6. Live Tactical Callout Banner (Exit Wave Warning)
  if (state.phase === 'BOARDING' && state.boardingElapsed < 5.5) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.fillRect(CANVAS_W / 2 - 190, PLATFORM_Y + 18, 380, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ EXIT WAVE SURGING — WAIT ON THE FLANK!', CANVAS_W / 2, PLATFORM_Y + 37);
  }

  ctx.restore();
}