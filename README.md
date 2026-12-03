# MindHaven

**An offline entertainment and brain-training hub for Windows.**

MindHaven has 42 activities in five categories:

- Action arcade games
- Strategy games against built-in AI
- Generated puzzles
- Brain training that explains every answer
- Creative and relaxing tools

It never connects to the internet: no accounts, no ads and no telemetry. All your progress stays on your computer.

---

## Downloads

| File | Use it when… |
|---|---|
| `MindHaven-Setup-1.0.0.exe` | You want a normal install: Start-menu and desktop shortcuts, plus an entry in *Apps & features*. No admin rights are needed, because it installs per-user into `%LOCALAPPDATA%\Programs\MindHaven`. |
| `MindHaven-Portable-1.0.0.exe` | You want a single file that runs without installing, for example from a USB stick. |

Both are 64-bit and need Windows 10 or 11.

> **Windows SmartScreen:** the executables are not code-signed, so on first launch Windows may show *"Windows protected your PC"*. Click **More info → Run anyway**.

### Uninstalling

Use *Settings → Apps → MindHaven → Uninstall*, or the *Uninstall MindHaven* program in the install folder. The uninstaller asks whether to also delete your saved progress (the default is **No**, so you keep it).

---

## What's inside

### ⚡ Action (8)

| Activity | What it is |
|---|---|
| 🚀 **Star Defender** | Blast through endless alien waves, collect power-ups and take down a boss every fifth wave. |
| 🏃 **Neon Dash** | Sprint through a neon city: jump barriers, slide under lasers and grab glowing orbs as the pace keeps rising. |
| 🐍 **Serpent** | Eat, grow and survive in three modes: Wrap, Classic walls and Maze. Golden apples are worth five times as much! |
| 🧱 **Brick Blitz** | Smash through six handcrafted levels with multi-ball, wide-paddle, slow-ball and extra-life power-ups. |
| ☁️ **Sky Hopper** | Leap from cloud to cloud on springs and moving platforms. How high can you climb? |
| 🏒 **Air Hockey** | Hit the puck past a reactive AI goalkeeper. First to seven goals wins the match. |
| 🏎️ **Highway Rush** | Weave through traffic, collect coins and fuel, and score bonus points for near misses. |
| 🎯 **Reflex Rush** | Click shrinking targets as fast as you can, build combos, and avoid the red decoys. |

### ♟️ Strategy (7)

| Activity | What it is |
|---|---|
| ♞ **Chess** | Play the classic game against a built-in engine, from Beginner to Expert, with hints, undo and move history. |
| ⛀ **Checkers** | Jump, capture and crown kings against an AI with four difficulty levels. Captures are mandatory! |
| ❌ **Tic-Tac-Toe** | Three in a row against an AI that ranges from friendly to perfect (minimax). |
| 🔴 **Connect Four** | Drop discs into the grid and connect four before the AI does. Four difficulty levels. |
| ⚫ **Reversi** | Outflank and flip your opponent’s discs. Corners are king! |
| 🥥 **Mancala** | Sow stones around the board, capture and earn extra turns in this ancient strategy game (Kalah rules). |
| 🔲 **Dots & Boxes** | Draw lines between dots. Complete a box to claim it and move again. |

### 🧩 Puzzles (11)

| Activity | What it is |
|---|---|
| 🔢 **Sudoku** | Freshly generated puzzles with a unique solution, plus notes, smart hints and conflict highlighting. |
| 💣 **Minesweeper** | The classic logic game. Your first click is always safe, and chording is supported. |
| 🟧 **2048** | Slide and merge matching tiles. Reach 2048, then keep going for a record score. |
| 🔤 **Word Search** | Find hidden words in themed grids, written in any direction. |
| 🅰️ **Word Builder** | Make as many words as you can from a set of letters, using an offline dictionary of 20,000 words. |
| 🔢 **Number Sequences** | Spot the rule behind generated number sequences: arithmetic, geometric, Fibonacci-style, squares and more. |
| 💡 **Lights Out** | Each press toggles a light and its neighbours. Turn them all off in as few moves as possible. |
| 🖼️ **Nonogram** | Use row and column clues to reveal a hidden picture. |
| 🃏 **Memory Match** | Flip cards and match pairs with as few misses as possible. |
| 🧊 **Sliding Puzzle** | Slide tiles into numeric order. The hint system finds the next step. |
| 🔍 **Pattern Hunt** | Find the one tile that differs, against the clock, as the differences get subtler. |

### 🧠 Brain Training (9)

| Activity | What it is |
|---|---|
| 🧩 **Logical Reasoning** | Syllogisms, ordering puzzles and classic logic traps, each with a full explanation. |
| ❓ **Riddles** | Wordplay and riddles to stretch your thinking, with the explanation revealed after each one. |
| 💭 **Lateral Thinking** | Strange situations with surprising, logical explanations. |
| 🕵️ **Detective Cases** | Read the case file, study the clues and name the culprit. |
| ➗ **Math Reasoning** | Generated word problems on percentages, ratios, speed, probability and algebra, with worked solutions. |
| 🔷 **Visual Patterns** | Matrix reasoning puzzles: find the rules for shape, number, colour, fill and rotation to fill the missing tile. |
| 🗼 **Problem Lab** | Classic planning puzzles. Solve them yourself, then see the optimal solution. |
| 🧠 **Memory Lab** | Digit Span, Echo (colour-and-tone sequences) and Corsi block tapping. How far can you go? |
| ⚖️ **Decision Scenarios** | Real-life dilemmas that reveal common thinking traps: sunk costs, anchoring, base rates and more. |

### 🎨 Creative & Relax (7)

| Activity | What it is |
|---|---|
| 🖌️ **Drawing Board** | Brushes, markers, spray, shapes, fill and undo, with autosave and PNG export. |
| 👾 **Pixel Art** | Create pixel art on 16–32 px canvases with palettes, mirror mode, a gallery and PNG export. |
| 📖 **Story Generator** | Generate short stories in five genres, plus writing prompts and story dice for your own tales. |
| 🗺️ **Text Adventure** | An interactive story with an inventory, puzzles and three different endings. |
| ⏳ **Elemental Sandbox** | Pour sand, water, oil, lava and fire and watch them interact. Grow plants, freeze water and start chain reactions. |
| 📓 **Journal** | Reflect with daily prompts and mood tracking. Everything stays on your computer. |
| 🎧 **Sound Studio** | Mix rain, ocean, fire and forest ambience, play generative music, or listen to your own music folder. |

### AI and adaptive difficulty (all offline)

**Chess engine**
- Written in JavaScript: 0x88 board, alpha-beta/PVS search, transposition table, null-move pruning, late-move reductions, quiescence search and a tapered evaluation.
- Runs in a Web Worker, so the UI never freezes.
- Five levels from *Beginner* (deliberate inaccuracies) to *Expert* (a full-strength search).
- Supports every rule: castling, en passant, promotion, checkmate, stalemate, threefold repetition, the fifty-move rule and insufficient material.

**Board-game AIs**
- Minimax with alpha-beta pruning: perfect play in Tic-Tac-Toe, and depth-limited search with heuristics in Connect Four, Reversi, Checkers and Mancala. Each game has several difficulty levels.
- Air Hockey has a reactive AI opponent with three skill levels.

**Adaptive difficulty**
- Each activity keeps an Elo-style rating that rises and falls with your results. It sets the recommended starting difficulty.
- Quizzes adjust their difficulty question by question.

**Endless generated content**
- Sudoku with a guaranteed unique solution, Minesweeper, Lights Out (always solvable), word searches and number sequences.
- Matrix-reasoning puzzles, math word problems, logic questions, stories and more.

**Intelligent hints**
- Sudoku explains the next logical step, such as a naked or hidden single.
- The chess engine suggests moves, and the sliding puzzle runs a solver.
- Water Jugs shows the next optimal move, found by breadth-first search.

**Explanations everywhere**
- Every brain-training answer comes with an explanation.
- Problem Lab shows the optimal solution once you finish.

### App features

- **Dashboard:**
  - A welcome message and a featured activity.
  - A **daily challenge** with a streak tracker.
  - Your progress summary, favorites, recommendations, and recently played activities.
- **Library:** sidebar navigation by category, game cards, instant search (**Ctrl+K**), sorting, favorites (⭐) and a 🎲 random pick.
- **Progress tracking:**
  - Playtime per activity and per day, and games completed.
  - Chess wins, losses and draws, puzzle completion rates, best scores and times, and daily streaks.
- **57 achievements** in bronze, silver and gold tiers.
- **Design:** dark and light themes, five accent colours, smooth animations (can be turned off), a responsive layout, synthesised sound effects, and optional generative background music.
- **Help:** a *How to play* guide in every activity (the ❔ button).

---

## Offline guarantee

MindHaven was designed to work with **no network at all**, and it enforces that in three independent layers:

1. **Main process network block.** Every request from the app's session is cancelled unless it targets the app's own bundled files (`app://`) or local `data:`/`blob:` URLs. This applies to `http`, `https`, `ws` and everything else (`src/main/main.cjs → blockNetwork()`).
2. **Content Security Policy.** The page may only load scripts, styles, images, media and connections from itself (`connect-src 'self'`).
3. **No navigation or pop-ups.** New windows are denied, navigation away from the app is blocked, and permission requests (camera, microphone, geolocation, notifications…) are refused.

All content ships inside the app:
- The chess engine.
- A 20,000-word dictionary.
- All riddles, mysteries and puzzles.
- The SQLite engine (WebAssembly).

All audio, including the sound effects, ambient soundscapes and music, is synthesised live with the Web Audio API, so there are no audio files to download.

**Verified:** the real Electron app was launched and asked to fetch `https://example.com`, `http://1.1.1.1` and a remote image. The renderer blocked all of them, and requests made directly from the main process were rejected with `net::ERR_BLOCKED_BY_CLIENT`. Local app files still loaded normally.

The app runs no background services, starts nothing at login, and stops completely when you close the window.

---

## Your data

Everything is stored in one SQLite database: `%APPDATA%\MindHaven\mindhaven.sqlite`.
- Writes are atomic, and a `.bak` backup is kept.
- **Settings → Data folder → Open folder** shows the folder, and the reset button below it erases all progress.

The database holds settings, stats, sessions, achievements, favorites, journal entries and game saves. Chess games, Sudoku, the text adventure and the drawing board resume where you left off.

Drawings, pixel art, stories and journal exports are saved wherever you choose, through a standard *Save as* dialog. In **Sound Studio → My music**, you can play MP3, WAV, OGG, FLAC or M4A files from any folder. They are read from disk and never copied or uploaded.

---

## Building from source

Requirements: **Node.js 20+** and npm.

```bash
npm install
```

```bash
npm start
```

`npm start` builds the renderer and runs the app in development mode.

```bash
npm test
```

`npm test` runs the unit tests. They cover chess perft and mate search, Sudoku uniqueness, the board-game AIs, and the puzzle generators and solvers.

### Packaging for Windows

On **Windows**:

```bash
npm run dist
```

This writes `dist/MindHaven-Setup-<version>.exe` and `dist/MindHaven-Portable-<version>.exe`.

On **Linux/macOS** without Wine:

```bash
npm run dist:linux-host
```

This produces the same two files. `scripts/package-win.mjs`:
- packages the app with electron-builder;
- embeds the icon and version info into `MindHaven.exe` with a pure-JavaScript resource editor;
- compiles the installer with the native NSIS compiler (`scripts/installer/mindhaven.nsi`).

---

## Architecture

```
src/
  main/                Electron main process (window, offline enforcement, file dialogs, SQLite persistence)
    main.cjs
    preload.cjs        safe, minimal bridge exposed as window.mindhaven
  renderer/
    app.js             shell: sidebar, router, dashboard, library, stats, achievements, settings
    registry.js        every activity's metadata + mount function; daily-challenge selection
    core/              shared modules
      db.js            sql.js (SQLite/WASM) database, persisted through the main process
      repo.js          settings, stats, sessions, favorites, journal, daily challenges
      host.js          game host: header, playtime tracking, results dialog, adaptive rating
      quiz.js          reusable quiz engine (explanations, adaptive levels, timers)
      arcade.js        reusable canvas arcade engine (HiDPI, input, particles, pause, scores)
      sound.js         synthesised SFX, ambient soundscapes, generative music
      achievements.js  achievement definitions and checks
      ui.js, dom.js, rng.js, icons.js, files.js
    games/
      action/          8 arcade games
      strategy/        chess (engine.js + worker.js + UI) and 6 board games
      puzzle/          11 puzzle games
      brain/           9 brain-training activities
      creative/        7 creative tools
    data/              riddles, lateral puzzles, mysteries, decisions, logic, word themes, dictionary
    styles/            design system (app.css) + per-game styles (games.css)
scripts/               build, packaging, installer script, dev server
tests/                 node:test unit tests
assets/                app icon (SVG source, PNG, multi-size ICO)
```

Each activity is a self-contained module exporting `mount(root, ctx)`, which returns `{ destroy() }`.

The host passes a `ctx` with these helpers:

| Helper | Purpose |
|---|---|
| `ctx.finish()` | Record a result and show the results dialog. |
| `ctx.store` | Per-game saved data. |
| `ctx.adaptive()` | The recommended difficulty. |
| `ctx.daily` | The seeded daily challenge, when there is one. |
| `ctx.sfx()` | Sound effects. |

To add a game, write one module and add one entry in `registry.js`. To remove a game, delete its entry from `GAMES` in `registry.js`.

**Tech stack:**
- Electron 45
- Vanilla JavaScript ES modules, bundled with esbuild
- sql.js (SQLite compiled to WebAssembly)
- Web Audio API and Canvas 2D

There are no runtime dependencies beyond these, and no frameworks.

---

## Keyboard shortcuts

| Where | Keys |
|---|---|
| Anywhere | **Ctrl+K** search · **Esc** close dialogs |
| Arcade games | **P / Esc** pause · arrows/WASD to move (see each game's controls panel) |
| Quizzes | **A–D** or **1–4** to answer · **Enter** for next |
| Sudoku | **1–9** fill · **N** notes · **H** hint · arrows to move |
| Drawing Board | **B/M/S/E/L/R/O/F/I** tools · **[ ]** brush size · **Ctrl+Z / Ctrl+Y** |
| Text Adventure | **1–9** choose |

---

## License

MIT. Bundled third-party components keep their own licenses: Electron/Chromium (see `LICENSES.chromium.html` in the install folder) and sql.js (MIT).
