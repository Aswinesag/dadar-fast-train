# Dadar Fast Train Survival

> **Built for Larpathon (Dec 22, 2026)** — *"Turn Your Real Problem Into a Playable Game"*

A 60 FPS top-down arcade survival game that translates the daily chaos of boarding Mumbai's **6:14 PM Virar Fast (12-Car)** at **Dadar Platform 1** into playable mechanics. Built with React, Vite, HTML5 Canvas, and zero-asset procedural Web Audio.

**Live Playable Demo:** `[Add your Vercel URL here]`

---

## What It Is

**Dadar Fast Train Survival** drops you onto Dadar Platform 1 during peak evening rush hour. The 6:14 PM Virar Fast glides in, opens its three doors for a brief **18–23 second stop window**, sounds its horn, and departs. Your goal is to navigate surging exiting and boarding crowds without burning through your stamina, slip inside a coach, and claim a glowing gold **"4th Seat"**—or at least survive standing inside before the train pulls out.

At the end of each run, a **Commuter Rank** breakdown scores your performance based on outcome, time remaining, remaining stamina, and crowd bumps, and gives tactical feedback on what to adjust on the next train.

---

## The Problem It Solves (Real Life → Game Mechanics)

Boarding a fast local at Dadar during evening peak hours isn't about brute force—it's a timing, spacing, and spatial-awareness problem. Newcomers who push head-on into the doors with a backpack on get bounced back onto the platform. This game models what that pressure feels like and teaches the actual survival tactics Mumbai commuters use every day:

| Real-Life Commuter Problem | Playable Mechanic | How You Handle It |
| :--- | :--- | :--- |
| **Short 18–23s halt window** | Live countdown on a Western Railway indicator HUD; warning horn 3.5s before departure | Track the clock and commit to a doorway before the horn blows. |
| **Passengers surging out first** | **Red Exit Wave** floods out of all 3 doors for the first 6 seconds; head-on contact drains Stamina heavily and shoves you back with screen shake | Wait on the flank until the red wave clears instead of fighting it head-on. |
| **Backpack snagging on doors & people** | **Front-Pack Toggle (`SPACE`)** switches between a wide red hitbox (`18px`) and a slim green hitbox (`12px`) at a slight movement-speed tradeoff | Flip your bag to the front before entering tight doorways or dense orange boarding crowds. |
| **Closing gaps in the rush** | **Micro-Dash (`SHIFT`)** triggers a short burst of speed on a cooldown at the cost of Stamina | Save stamina for a quick dash through an open doorway toward a gold **4th Seat**. |
| **Coach crowd density** | **Coach Selection** (**First Class** vs. **General — Virar Fast**) scales halt duration, crowd spawn rate, and score multiplier | Practice timing in First Class (`23s`), then take on General (`18s`, `1.5x` score). |

---

## Controls

| Key | Action |
| :--- | :--- |
| `W` `A` `S` `D` or `Arrow Keys` | Move across Dadar Platform 1 and inside the coach |
| `SPACE` | Flip backpack between Back (faster, wider hitbox) and Front (slim hitbox, less snagging) |
| `SHIFT` | Micro-Dash burst (consumes Stamina) |

---

## Tech Stack & Architecture

- **Frontend & UI:** React 18 + Vite (zero UI framework overhead; custom CSS variables for the Mumbai station indicator HUD and modals)
- **Game Rendering & Physics:** HTML5 `<canvas>` running a decoupled `requestAnimationFrame` loop at 60 FPS. React state is synced from the canvas at ~15 Hz so HUD updates never bottleneck frame pacing.
- **Audio:** Procedural **Web Audio API** synthesizer (`src/game/sound.js`) generating the station chime, dual-tone Mumbai EMU train horn, backpack flip click, dash whoosh, crowd bump thuds, and win fanfare with zero external audio files.

### Project Structure

```text
dadar-fast-train/
├── index.html
├── package.json
└── src/
    ├── main.jsx
    ├── index.css              # Station indicator HUD, control bar & modal styles
    ├── App.jsx                # HUD state, Coach Difficulty modal & Commuter Rank screen
    ├── components/
    │   └── GameCanvas.jsx     # Decoupled 60 FPS loop, keyboard input & 15 Hz HUD sync
    └── game/
        ├── constants.js       # Canvas geometry, door offsets, hitbox radii & difficulty presets
        ├── engine.js          # Train state machine, crowd AI, collisions, screen shake & canvas renderer
        └── sound.js           # Procedural Web Audio API sound effects
```

---

## Local Setup

### Prerequisites
- Node.js 18+ and npm

### 1. Clone the repository
```bash
git clone https://github.com/Aswinesag/dadar-fast-train.git
cd dadar-fast-train
```

### 2. Install dependencies
```bash
npm install
```

### 3. Run the development server
```bash
npm run dev
```
Open the local URL printed by Vite (typically `http://localhost:5173`).

### 4. Production build & local preview
```bash
npm run build
npm run preview
```

---

## Deployment (Vercel)

This project uses standard Vite build defaults (`npm run build` outputting to `dist/`) and deploys to Vercel with zero extra configuration:

- **Via GitHub:** Import `Aswinesag/dadar-fast-train` at [vercel.com/new](https://vercel.com/new), confirm the **Vite** framework preset, and deploy.
- **Via Vercel CLI:**
  ```bash
  npm i -g vercel
  vercel --prod
  ```

---

## License

MIT