import { useEffect, useRef } from 'react';
import { CANVAS_W, CANVAS_H } from '../game/constants';
import { createInitialState, updateGame, renderGame } from '../game/engine';
import { unlockAudio } from '../game/audio';

export default function GameCanvas({ onHudUpdate }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let state = createInitialState();
    const input = {
      keys: { up: false, down: false, left: false, right: false },
      toggleBagPressed: false,
      dashPressed: false,
    };

    const handleKeyDown = (e) => {
        const handleKeyDown = (e) => {
            unlockAudio();
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }
      }
      if (e.code === 'KeyW' || e.code === 'ArrowUp') input.keys.up = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') input.keys.down = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.keys.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') input.keys.right = true;

      if (e.code === 'Space' && !e.repeat) input.toggleBagPressed = true;
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
        input.dashPressed = true;
      }
      if (e.code === 'KeyR' && state.phase === 'ENDED') {
        state = createInitialState();
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') input.keys.up = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') input.keys.down = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') input.keys.right = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let rafId;

    const loop = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      updateGame(state, input, dt);
      renderGame(ctx, state);

      // Sync HUD to React at ~15Hz so React never slows down the 60FPS canvas
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.066 && onHudUpdate) {
        hudSyncAccum = 0;
        onHudUpdate({
          phase: state.phase,
          timeLeft: Math.max(0, state.phaseTimer),
          stamina: state.player.stamina,
          bagInFront: state.player.bagInFront,
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onHudUpdate]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_W}
      height={CANVAS_H}
      className="game-canvas"
    />
  );
}