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
      return