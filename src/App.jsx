import { useState } from 'react';
import GameCanvas from './components/GameCanvas';

export default function App() {
  const [hud, setHud] = useState({
    phase: 'WAITING',
    timeLeft: 20.0,
    stamina: 100,
    bagInFront: false,
  });

  return (
    <main className="app-shell">
      <header className="hud-board">
        <div className="indicator-title">
          <span className="train-badge">6:14 PM VIRAR FAST (12 CAR)</span>
          <span className="platform-sub">Dadar • Platform 1 • Peak Rush</span>
        </div>

        <div className="timer-block">
          <div className="timer-label">{hud.phase}</div>
          <div className={`timer-value ${hud.timeLeft <= 5 ? 'urgent' : ''}`}>
            {hud.timeLeft.toFixed(1)}s
          </div>
        </div>

        <div className="stamina-block">
          <div className="stamina-header">
            <span>Stamina</span>
            <span>{Math.round(hud.stamina)}%</span>
          </div>
          <div className="stamina-track">
            <div
              className={`stamina-fill ${hud.stamina < 30 ? 'low' : ''}`}
              style={{ width: `${hud.stamina}%` }}
            />
          </div>
        </div>
      </header>

      <section className="canvas-stage">
        <GameCanvas onHudUpdate={setHud} />
      </section>

      <footer className="controls-bar">
        <div className="control-group">
          <span>
            <span className="keycap">WASD</span>Move
          </span>
          <span>
            <span className="keycap">SPACE</span>Flip Backpack
          </span>
          <span>
            <span className="keycap">SHIFT</span>Micro-Dash
          </span>
        </div>

        <div className={`bag-pill ${hud.bagInFront ? 'front' : 'back'}`}>
          {hud.bagInFront ? 'BAG: FRONT (SLIM HITBOX)' : 'BAG: BACK (SNAG RISK)'}
        </div>
      </footer>
    </main>
  );
}