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

export function createInitialState() {
    return {
        phase: 'APPROACHING', // APPROACHING | BOARDING | DEPARTING | ENDED
        phaseTimer: APPROACH_DURATION,
        trainX: CANVAS_W + 120,
        doorsOpen: false,
        result: null, // null | 'FOURTH_SEAT' | 'STANDING_WIN' | 'MISSED'
        player: {
            x: CANVAS_W / 2,
            y: 430,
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
        // Glowing gold "4th Seat" spots relative to coachX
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
        // Player's full hitbox must fit inside the doorframe
        if (px - radius >= doorLeft + 2 && px + radius <= doorRight - 2) {
            return true;
        }
    }
    return false;
}

export function updateGame(state, input, dt) {
    state.pulseTime += dt;

    // 1. Handle Front-Pack toggle (SPACE)
    if (input.toggleBagPressed) {
        state.player.bagInFront = !state.player.bagInFront;
        state.player.radius = state.player.bagInFront
        ? PLAYER_FRONT_RADIUS
        : PLAYER_BACK_RADIUS;
        input.toggleBagPressed = false;
    }

    if (state.phase === 'ENDED') return;

    // 2. Update Train Phase & Position
    state.phaseTimer -= dt;

    if (state.phase === 'APPROACHING') {
        const t = clamp(1 - state.phaseTimer / APPROACH_DURATION, 0, 1);
        // Ease-out cubic braking into Dadar Platform 1
        const eased = 1 - Math.pow(1 - t, 3);
        state.trainX = (CANVAS_W + 120) + (COACH_STOP_X - (CANVAS_W + 120)) * eased;
        state.doorsOpen = false;

    if (state.phaseTimer <= 0) {
        state.phase = 'BOARDING';
        state.phaseTimer = BOARDING_DURATION;
        state.trainX = COACH_STOP_X;
        state.doorsOpen = true;
    }
    } else if (state.phase === 'BOARDING') {
        state.doorsOpen = true;
        if (state.phaseTimer <= 0) {
            state.phase = 'DEPARTING';
            state.phaseTimer = DEPART_DURATION;
            state.doorsOpen = false;
        }
    } else if (state.phase === 'DEPARTING') {
        const t = clamp(1 - state.phaseTimer / DEPART_DURATION, 0, 1);
        const eased = t * t * t; // Ease-in acceleration
        const prevTrainX = state.trainX;
        state.trainX = COACH_STOP_X - (COACH_W + 220) * eased;

        // Carry player with the train if they made it inside
        if (state.player.insideCoach) {
            state.player.x += state.trainX - prevTrainX;
        }

        if (state.phaseTimer <= 0) {
            state.phase = 'ENDED';
            if (!state.result) {
                state.result = state.player.insideCoach ? 'STANDING_WIN' : 'MISSED';
            }
            return;
        }
    }

    // 3. Player Movement & Micro-Dash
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
    }
    input.dashPressed = false;

    let speed = p.bagInFront ? SPEED_FRONT : SPEED_BACK;
    if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        speed = DASH_SPEED;
    } else {
        p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
    }

    // Freeze player control once train is departing
    if (state.phase === 'DEPARTING') {
        dx = 0;
        dy = 0;
    }

    const nextX = p.x + dx * speed * dt;
    const nextY = p.y + dy * speed * dt;

    // 4. Platform & Coach Wall / Doorframe Collisions
    const wallY = COACH_BOTTOM;
    const wasInside = p.y < wallY;

    // Horizontal bounds
    if (wasInside) {
        p.x = clamp(nextX, state.trainX + 18 + p.radius, state.trainX + COACH_W - 18 - p.radius);
    } else {
        p.x = clamp(nextX, p.radius + 10, CANVAS_W - p.radius - 10);
    }

    // Vertical bounds & doorway check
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

    // 5. Check "4th Seat" Win Condition
    if (p.insideCoach && state.phase === 'BOARDING') {
        for (const seat of state.seats) {
            const sx = state.trainX + seat.offsetX;
            const dist = Math.hypot(p.x - sx, p.y - seat.y);
            if (dist < p.radius + seat.r) {
                state.result = 'FOURTH_SEAT';
                state.phase = 'ENDED';
                break;
            }
        }
    }
}

export function renderGame(ctx, state) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Track Bed
    ctx.fillStyle = '#14171f';
    ctx.fillRect(0, 0, CANVAS_W, PLATFORM_Y);

    // Rails & sleepers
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

    // Yellow tactile safety line
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, PLATFORM_Y, CANVAS_W, 8);

    // Platform stenciled markings
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DADAR  •  PF 1  •  FAST', CANVAS_W / 2, 415);

    // 3. Local Train Coach
    const tx = state.trainX;

    // Coach interior floor
    ctx.fillStyle = '#334155';
    ctx.fillRect(tx, COACH_Y, COACH_W, COACH_H);

    // Coach top wall (WR purple/white stripe vibe)
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(tx, COACH_Y, COACH_W, 18);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(tx, COACH_Y + 18, COACH_W, 6);

    // Side walls
    ctx.fillStyle = '#475569';
    ctx.fillRect(tx, COACH_Y, 16, COACH_H);
    ctx.fillRect(tx + COACH_W - 16, COACH_Y, 16, COACH_H);

    // Interior seating benches (visual guides)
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
        // Solid wall segment before door
        ctx.fillRect(tx + cursor, COACH_BOTTOM - 10, offset - cursor, 10);

        // Door threshold highlight when open
        if (state.doorsOpen) {
            ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
            ctx.fillRect(tx + offset, COACH_BOTTOM - 10, DOOR_WIDTH, 16);
            ctx.fillStyle = '#94a3b8';
        } else {
            // Closed door bar
            ctx.fillStyle = '#475569';
            ctx.fillRect(tx + offset, COACH_BOTTOM - 8, DOOR_WIDTH, 6);
            ctx.fillStyle = '#94a3b8';
        }
        cursor = offset + DOOR_WIDTH;
    }
    ctx.fillRect(tx + cursor, COACH_BOTTOM - 10, COACH_W - cursor, 10);

    // 4. Player + Backpack Visual
    const p = state.player;
    ctx.save();

    // Hitbox ring indicator (shows slim vs wide clearly)
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.strokeStyle = p.bagInFront ? 'rgba(34, 197, 94, 0.7)' : 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Backpack rectangle (behind or in front)
    ctx.fillStyle = p.bagInFront ? '#16a34a' : '#dc2626';
    const bagOffsetY = p.bagInFront ? -11 : 10;
    ctx.fillRect(p.x - 10, p.y + bagOffsetY - 4, 20, 8);

    // Player body
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = p.dashTimer > 0 ? '#38bdf8' : '#f8fafc';
    ctx.fill();
    ctx.restore();

    // 5. Stage 2 End-of-Run Banner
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
}