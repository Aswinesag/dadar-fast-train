import { useState, useCallback } from 'react';
import GameCanvas from './components/GameCanvas';
import { DIFFICULTIES } from './game/constants';
import { unlockAudio } from './game/sound';

function computeRank(summary) {
  if (!summary) return { title: '', score: 0, tip: '' };
  const base =
    summary.result === 'FOURTH_SEAT'
      ? 1000
      : summary.result === 'STANDING_WIN'
        ? 550
        : 100;
  const bonus =
    Math.round(summary.timeRemaining * 30) +
    summary.stamina * 2 -
    summary.bumps * 15;
  const score = Math.max(0, Math.round((base + bonus) * summary.difficulty.scoreMultiplier));

  if (summary.result === 'FOURTH_SEAT') {
    return {
      title: 'VIRAR FAST VETERAN',
      score,
      tip: 'Clean flank entry + 4th Seat secured. Peak Mumbai commuter IQ.',
    };
  }
  if (summary.result === 'STANDING_WIN') {
    return {
      title: 'DADAR SURVIVOR',
      score,
      tip: summary.usedFrontPack
        ? 'You made it inside! Next run, dash earlier for the gold 4th Seat.'
        : 'You boarded, but press SPACE next time to flip your bag to the front.',
    };
  }
  return {
    title: 'PLATFORM 1 SPECTATOR',
    score,
    tip: 'Wait on the flank until the red exit wave clears, flip bag to front (SPACE), then dash (SHIFT).',
  };
}

export default function App() {
  const [difficulty, setDifficulty] = useState('GENERAL');
  const [screen, setScreen] = useState('START'); // START | PLAYING | ENDED
  const [runId, setRunId] = useState(0);
  const [summary, setSummary] = useState(null);
  const [hud, setHud] = useState({
    phase: 'READY',
    timeLeft: 18.0,
    stamina: 100,
    bagInFront: false,
  });

  const startRun = () => {
    unlockAudio();
    setSummary(null);
    setRunId((id) => id + 1);
    setScreen('PLAYING');
  };

  const handleGameEnd = useCallback((runSummary) => {
    setSummary(runSummary);
    setScreen('ENDED');
  }, []);

  const rank = computeRank(summary);

  return (
    <main className="app-shell">
      <header className="hud-board">
        <div className="indicator-title">
          <span className="train-badge">6:14 PM VIRAR FAST (12 CAR)</span>
          <span className="platform-sub">
            Dadar • Platform 1 • {DIFFICULTIES[difficulty].badge}
          </span>
        </div>

        <div className="timer-block">
          <div className="timer-label">{hud.phase}</div>
          <div className={`timer-value ${hud.timeLeft <= 5 && screen === 'PLAYING' ? 'urgent' : ''}`}>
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
        <GameCanvas
          difficulty={difficulty}
          runId={runId}
          active={screen === 'PLAYING'}
          onHudUpdate={setHud}
          onGameEnd={handleGameEnd}
        />

        {screen === 'START' && (
          <div className="modal-overlay">
            <div className="modal-card">
              <div className="modal-title">DADAR FAST TRAIN SURVIVAL</div>
              <p className="modal-sub">
                It's 6:14 PM on Dadar Platform 1. Let the <strong>red exit wave</strong> clear,
                press <strong>SPACE</strong> to flip your backpack to the front, and grab a gold{' '}
                <strong>4th Seat</strong> before the Virar Fast departs.
              </p>

              <div className="coach-grid">
                {Object.values(DIFFICULTIES).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`coach-btn ${difficulty === d.id ? 'selected' : ''}`}
                    onClick={() => setDifficulty(d.id)}
                  >
                    <span className="coach-name">{d.label}</span>
                    <span className="coach-meta">{d.badge}</span>
                  </button>
                ))}
              </div>

              <button type="button" className="primary-btn" onClick={startRun}>
                BOARD THE 6:14 VIRAR FAST
              </button>
            </div>
          </div>
        )}

        {screen === 'ENDED' && summary && (
          <div className="modal-overlay">
            <div className="modal-card">
              <div className="modal-title">{rank.title}</div>
              <p className="modal-sub">{rank.tip}</p>

              <div className="stats-row">
                <div>
                  <div className="stat-val">{rank.score}</div>
                  <div className="stat-lbl">Score</div>
                </div>
                <div>
                  <div className="stat-val">{summary.bumps}</div>
                  <div className="stat-lbl">Crowd Bumps</div>
                </div>
                <div>
                  <div className="stat-val">{summary.stamina}%</div>
                  <div className="stat-lbl">Stamina Left</div>
                </div>
              </div>

              <button type="button" className="primary-btn" onClick={startRun}>
                CATCH NEXT TRAIN
              </button>
              <button
                type="button"
                className="coach-btn"
                style={{ textAlign: 'center' }}
                onClick={() => setScreen('START')}
              >
                Switch Coach Difficulty
              </button>
            </div>
          </div>
        )}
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