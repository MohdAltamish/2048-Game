# 2048 Fusion

A modern, tactile take on the classic number-merging puzzle — featuring **5 distinct game modes**, **tactical power-ups**, a **shared seeded Daily Challenge**, **cloud-synced leaderboards**, and a **streamlined instant-play `/poki` interface** built for web gaming portals.

Built by **[Mohd Altamish](https://www.linkedin.com/in/mohd-altamish/)** under **[Zoryx Studios](https://zoryx-studios.vercel.app/)**.

---

## Highlights

- **5 Game Modes**
  - **4×4 Classic** — Traditional 16-cell board with a 2048 goal (plus endless play after winning).
  - **3×3 Sprint** — Fast, tight 9-cell tactical puzzle targeting 512.
  - **5×5 Marathon** — Expanded 25-cell board built for 4096+ high-score runs.
  - **Time Attack (3:00)** — High-speed 3-minute score rush against the clock.
  - **Daily Challenge** — Deterministic Mulberry32-seeded 4×4 board so every player gets the exact same tile sequence each day, with a 180-move limit and streak tracking.
- **Tactical Power-Ups**
  - **Undo** — Step back one move (restores board, score, move count, and RNG state).
  - **Swap** — Exchange the positions of any two tiles on the board.
  - **Clear** — Remove a lowest-value tile to open space in tight endgames.
- **Dual Experience (Full App + `/poki`)**
  - **Standalone Web App (`/`, `/play`, `/stats`)** — Mode picker, full stats breakdown, personal run history, optional Google Sign-In, cloud sync, and filterable global leaderboard.
  - **Streamlined Portal UI (`/poki`)** — Boots straight into the playable board with zero login required:
    - **Desktop (`≥ 1024px`):** 3-column layout with brand/scores/modes on the left, oversized pixel-aligned ceramic tile board in the center, and live leaderboard + collapsible **How to Play** on the right.
    - **Mobile (`< 1024px`):** Compact vertical stack with mode pills, quick icon controls, full-width touch board, and toggleable leaderboard drawer.
- **Polish & Accessibility**
  - Light & dark theme toggle with warm, tactile surface tokens and bevel-lit ceramic tiles.
  - Optional Web Audio sound effects with instant mute toggle.
  - Works with keyboard (`Arrow Keys`, `WASD`), touch swipes, and mouse clicks.
  - Built-in **[Privacy Policy](/privacy)** page with all-ages, chat-free safety design.

---

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Home & mode selection with Daily Challenge spotlight |
| `/play?mode=<id>` | Full gameplay board (`classic`, `sprint`, `marathon`, `time_attack`, `daily`) |
| `/stats` | Personal stats, run history, optional Google Sign-In, and global leaderboard |
| `/poki` | Clean, instant-play web portal UI with zero login and live local/cloud leaderboard |
| `/privacy` | Privacy policy for guest `localStorage` and optional cloud sync |

---

## Controls & Shortcuts

| Input | Action |
| --- | --- |
| `Arrow Keys` / `W A S D` | Slide and merge tiles |
| `Swipe` (touch) | Slide and merge tiles on mobile/tablet |
| `R` | Restart current mode |
| `Ctrl + Z` / `Cmd + Z` | Undo last move (when charges remain) |
| `Esc` | Cancel active power-up selection |

---

## Tech Stack

- **Framework:** [Next.js 15](https://nextjs.org/) (App Router) & [React 19](https://react.dev/)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 with custom semantic light/dark design tokens
- **Animation:** [Motion](https://motion.dev/) (`motion/react`)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Backend (Optional Cloud Sync & Leaderboard):** Firebase Authentication (Google Sign-In) & Cloud Firestore

---

## Project Structure

```text
app/
  layout.tsx            # Metadata, fonts (Plus Jakarta Sans, Geist), GameProvider & AppShell
  globals.css           # Tailwind v4 theme & light/dark surface/tile color tokens
  page.tsx              # Home / Mode Select
  play/page.tsx         # Standard gameplay route
  stats/page.tsx        # Stats, history & full global leaderboard
  poki/page.tsx         # Streamlined instant-play interface for Poki
  privacy/page.tsx      # Privacy Policy page
components/
  AppShell.tsx          # Shared navigation shell & footer (hidden on /poki)
  GameProvider.tsx      # Global state, localStorage persistence, Firebase Auth & sync
  HomeView.tsx          # Mode cards & Daily Challenge banner
  GameplayView.tsx      # Full gameplay board UI
  PokiGameView.tsx      # Responsive 3-col PC / vertical mobile Poki UI
  StatsView.tsx         # Personal stats & recent run records
  LeaderboardPanel.tsx  # Filterable, searchable global leaderboard
lib/
  game-engine.ts        # Pure TypeScript board engine + seeded Mulberry32 PRNG
  types.ts              # Game mode configs & TypeScript interfaces
  firebase.ts           # Firebase initialization (explicit named Firestore DB)
  cloud-sync.ts         # Firestore reads/writes for players, users & runs
  firestore-errors.ts   # Structured Firestore error reporting
  sound.ts              # Web Audio tactile sound effects
firestore.rules         # Hardened Cloud Firestore security rules
```

---

## Running Locally

### Prerequisites

- **Node.js 20+** (20, 22, or 24 recommended)
- **npm**

### Setup

```bash
git clone https://github.com/MohdAltamish/2048-Game.git
cd 2048-Game
npm install
npm run dev
```

Open:
- Full app: [http://localhost:3000](http://localhost:3000)
- Poki interface: [http://localhost:3000/poki](http://localhost:3000/poki)
- Privacy policy: [http://localhost:3000/privacy](http://localhost:3000/privacy)

### Production Build

```bash
npm run build
npm start
```

> **Tip:** If an older project's Service Worker is cached on `localhost:3000`, open `chrome://serviceworker-internals` and unregister `localhost:3000`, or preview on `http://127.0.0.1:3000/poki`.

---

## Data & Security Model

Guest players work 100% offline with zero login — progress, scores, theme, sound, and display name live in `localStorage` (`2048-studio-state-v1`).

When a player opts into Google Sign-In, data is persisted in Cloud Firestore (`ai-studio-043f9edb-e0aa-4fb7-9bab-aaf3d3101dff`):

| Collection | Access | Purpose |
| --- | --- | --- |
| `players/{uid}` | Public read (bounded `limit <= 100`), owner write | Non-PII leaderboard profiles & per-mode best scores/tiles |
| `users/{uid}` | Owner only | Account preferences (`email`, `soundEnabled`, `theme`, `lastDailyDate`) |
| `users/{uid}/runs/{runId}` | Owner only | Completed run history (`mode`, `score`, `maxTile`, `moves`, `won`, `durationSec`) |

Security rules are defined in [`firestore.rules`](firestore.rules) with strict field validation and default deny.

---

## Deploying to Vercel

1. Import [`MohdAltamish/2048-Game`](https://github.com/MohdAltamish/2048-Game) at [vercel.com/new](https://vercel.com/new).
2. Keep default Next.js build settings — **no environment variables are required**.
3. After deployment, add your live `*.vercel.app` hostname under **Firebase Console → Authentication → Settings → Authorized domains** to enable Google Sign-In on production.
4. For portal submissions (e.g. Poki), share `https://<your-domain>/poki` as the direct, login-free playable build URL.

---

## Author & Links

- **Studio:** [Zoryx Studios](https://zoryx-studios.vercel.app/) · [LinkedIn](https://www.linkedin.com/company/zoryx-studios)
- **Owner:** Mohd Altamish · [LinkedIn](https://www.linkedin.com/in/mohd-altamish/) · [GitHub](https://github.com/MohdAltamish)
- **Privacy & Support:** [altamishofficial@gmail.com](mailto:altamishofficial@gmail.com)
