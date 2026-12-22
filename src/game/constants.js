export const CANVAS_W = 960;
export const CANVAS_H = 540;

// Layout Y-coordinates
export const TRACK_TOP = 30;
export const COACH_Y = 48;
export const COACH_H = 212;
export const COACH_BOTTOM = COACH_Y + COACH_H; // 260
export const PLATFORM_Y = 272;

// 3 Coach doors (x, width) relative to coach's left edge
export const COACH_W = 860;
export const COACH_STOP_X = (CANVAS_W - COACH_W) / 2; // 50
export const DOOR_WIDTH = 74;
export const DOOR_OFFSETS = [135, 393, 651];

// Player physics
export const PLAYER_BACK_RADIUS = 18;   // Wide hitbox (snags on doors/crowds)
export const PLAYER_FRONT_RADIUS = 12;  // Slim hitbox (slips through gaps)
export const SPEED_BACK = 215;
export const SPEED_FRONT = 175;
export const DASH_SPEED = 410;
export const DASH_DURATION = 0.2;
export const DASH_COOLDOWN = 0.65;
export const DASH_STAMINA_COST = 24;
export const STAMINA_REGEN = 12; // per second

// Phase durations (seconds)
export const APPROACH_DURATION = 3.2;
export const BOARDING_DURATION = 20.0;
export const DEPART_DURATION = 3.0;

export const DIFFICULTIES = {
    FIRST_CLASS: {
        id: 'FIRST_CLASS',
        label: 'First Class',
        badge: 'FC • 23s STOP',
        stopWindow: 23.0,
        exitSpawnInterval: 0.32,
        boardSpawnInterval: 0.58,
        scoreMultiplier: 1.0,
    },
    GENERAL: {
        id: 'GENERAL',
        label: 'General (Virar Fast)',
        badge: 'GEN • 18s STOP',
        stopWindow: 18.0,
        exitSpawnInterval: 0.19,
        boardSpawnInterval: 0.36,
        scoreMultiplier: 1.5,
    },
};