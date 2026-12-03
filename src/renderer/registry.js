/**
 * Game registry: every activity's metadata + its mount function, grouped into categories.
 * Each module exports mount(root, ctx) → { destroy() }.
 */
import { todayKey } from './core/dom.js';
import { hashString } from './core/rng.js';

import { mount as chess } from './games/chess/index.js';
import { mount as checkers } from './games/strategy/checkers.js';
import { mount as tictactoe } from './games/strategy/tictactoe.js';
import { mount as connect4 } from './games/strategy/connect4.js';
import { mount as reversi } from './games/strategy/reversi.js';
import { mount as mancala } from './games/strategy/mancala.js';
import { mount as dotsboxes } from './games/strategy/dotsboxes.js';

import { mount as stardefender } from './games/action/stardefender.js';
import { mount as neondash } from './games/action/neondash.js';
import { mount as serpent } from './games/action/serpent.js';
import { mount as brickblitz } from './games/action/brickblitz.js';
import { mount as skyhopper } from './games/action/skyhopper.js';
import { mount as airhockey } from './games/action/airhockey.js';
import { mount as highway } from './games/action/highway.js';
import { mount as reflex } from './games/action/reflex.js';

import { mount as sudoku } from './games/puzzle/sudoku.js';
import { mount as minesweeper } from './games/puzzle/minesweeper.js';
import { mount as g2048 } from './games/puzzle/g2048.js';
import { mount as wordsearch } from './games/puzzle/wordsearch.js';
import { mount as anagrams } from './games/puzzle/anagrams.js';
import { mount as sequences } from './games/puzzle/sequences.js';
import { mount as lightsout } from './games/puzzle/lightsout.js';
import { mount as nonogram } from './games/puzzle/nonogram.js';
import { mount as memory } from './games/puzzle/memory.js';
import { mount as slider } from './games/puzzle/slider.js';
import { mount as patterns } from './games/puzzle/patterns.js';

import { riddles, lateral, decisions } from './games/brain/banks.js';
import { mount as logic } from './games/brain/logic.js';
import { mount as mysteries } from './games/brain/mysteries.js';
import { mount as mathreason } from './games/brain/mathreason.js';
import { mount as visual } from './games/brain/visual.js';
import { mount as problemlab } from './games/brain/problemlab.js';
import { mount as memorylab } from './games/brain/memorylab.js';

import { mount as draw } from './games/creative/draw.js';
import { mount as pixelart } from './games/creative/pixelart.js';
import { mount as story } from './games/creative/story.js';
import { mount as adventure } from './games/creative/adventure.js';
import { mount as sandbox } from './games/creative/sandbox.js';
import { mount as journal } from './games/creative/journal.js';
import { mount as sounds } from './games/creative/sounds.js';

export const CATEGORIES = [
  { id: 'action', name: 'Action', nav: 'bolt', emoji: '⚡', desc: 'Fast-paced arcade games that test your reflexes.' },
  { id: 'strategy', name: 'Strategy', nav: 'strategy', emoji: '♟️', desc: 'Outsmart clever AI opponents in classic board games.' },
  { id: 'puzzle', name: 'Puzzles', nav: 'puzzle', emoji: '🧩', desc: 'Logic, number and word puzzles with endless generated levels.' },
  { id: 'brain', name: 'Brain Training', nav: 'brain', emoji: '🧠', desc: 'Sharpen reasoning, memory and decision-making, with explanations for every answer.' },
  { id: 'creative', name: 'Creative & Relax', nav: 'creative', emoji: '🎨', desc: 'Draw, write, build and unwind.' },
];

const ARCADE_HELP = '<p><b>P</b> or <b>Esc</b> pauses. The game also pauses automatically when the window loses focus. Your best score is saved for each difficulty.</p>';

export const GAMES = [
  // ---------------------------------------------------------------- Action
  { id: 'stardefender', title: 'Star Defender', category: 'action', icon: '🚀', badge: 'HOT', mount: stardefender, tags: ['shooter', 'space', 'arcade', 'boss'],
    tagline: 'Wave-based space shooter', desc: 'Blast through endless alien waves, collect power-ups and take down a boss every fifth wave.',
    howTo: `<p>Move with <b>WASD</b> or the <b>arrow keys</b>, or hold the mouse button to fly towards the pointer. Your ship fires automatically. Press <b>Space</b> for a bomb that clears enemy bullets (one per wave).</p><p>Destroyed enemies sometimes drop power-ups: <b>S</b> spread shot, <b>R</b> rapid fire, ◈ shield and <b>+</b> repair. Every fifth wave is a boss fight.</p>${ARCADE_HELP}` },
  { id: 'neondash', title: 'Neon Dash', category: 'action', icon: '🏃', mount: neondash, tags: ['runner', 'endless', 'jump', 'arcade'],
    tagline: 'Endless synthwave runner', desc: 'Sprint through a neon city: jump barriers, slide under lasers and grab glowing orbs as the pace keeps rising.',
    howTo: `<p><b>Jump:</b> Space / W / ↑ or click (press again in mid-air to double-jump). <b>Slide:</b> hold S / ↓.</p><p>Orbs give bonus points. The speed rises the further you run.</p>${ARCADE_HELP}` },
  { id: 'serpent', title: 'Serpent', category: 'action', icon: '🐍', mount: serpent, tags: ['snake', 'classic', 'arcade'],
    tagline: 'Classic snake, modern feel', desc: 'Eat, grow and survive in three modes: Wrap, Classic walls and Maze. Golden apples are worth five times as much!',
    howTo: `<p>Steer with the <b>arrow keys</b> or <b>WASD</b>, or click to one side of the snake’s head to turn that way. Eat apples to grow; don’t bite your own tail. In Classic and Maze modes, walls are deadly. The snake speeds up as it grows.</p>${ARCADE_HELP}` },
  { id: 'brickblitz', title: 'Brick Blitz', category: 'action', icon: '🧱', mount: brickblitz, tags: ['breakout', 'bricks', 'paddle', 'arcade'],
    tagline: 'Brick-breaking frenzy', desc: 'Smash through six handcrafted levels with multi-ball, wide-paddle, slow-ball and extra-life power-ups.',
    howTo: `<p>Move the paddle with the <b>mouse</b> or <b>← →</b>. Press <b>Space</b> or click to launch the ball. Where the ball hits the paddle controls its angle. Catch falling power-ups and clear every brick to advance.</p>${ARCADE_HELP}` },
  { id: 'skyhopper', title: 'Sky Hopper', category: 'action', icon: '☁️', mount: skyhopper, tags: ['platformer', 'jump', 'endless', 'arcade'],
    tagline: 'Bounce to the clouds', desc: 'Leap from cloud to cloud on springs and moving platforms. How high can you climb?',
    howTo: `<p>Steer left and right with <b>← →</b>, <b>A D</b> or the mouse. You bounce automatically when you land on a platform. Green springs launch you extra high, blue platforms move, and brown crumbling clouds break when you land on them. Avoid ⚡ storm clouds! You can wrap around the screen edges.</p>${ARCADE_HELP}` },
  { id: 'airhockey', title: 'Air Hockey', category: 'action', icon: '🏒', mount: airhockey, tags: ['sports', 'versus', 'ai', 'physics'],
    tagline: 'Fast physics duel vs AI', desc: 'Hit the puck past a reactive AI goalkeeper. First to seven goals wins the match.',
    howTo: `<p>Move your mallet with the <b>mouse</b> (or WASD / arrows). You can only move in your half of the table. Hit the puck while moving to strike it harder. AI difficulty ranges from Rookie to Champion.</p>${ARCADE_HELP}` },
  { id: 'highway', title: 'Highway Rush', category: 'action', icon: '🏎️', mount: highway, tags: ['racing', 'cars', 'dodge', 'arcade'],
    tagline: 'Dodge traffic at full speed', desc: 'Weave through traffic, collect coins and fuel, and score bonus points for near misses.',
    howTo: `<p>Steer with <b>← →</b> / <b>A D</b> or the mouse. Hold <b>↑</b> to boost (more points, more danger) and <b>↓</b> to brake. Pick up ⛽ fuel before you run dry. Passing close to cars earns near-miss bonuses.</p>${ARCADE_HELP}` },
  { id: 'reflex', title: 'Reflex Rush', category: 'action', icon: '🎯', mount: reflex, tags: ['aim', 'reaction', 'clicking', 'speed'],
    tagline: '45-second aim trainer', desc: 'Click shrinking targets as fast as you can, build combos, and avoid the red decoys.',
    howTo: `<p>Click targets before they shrink away. Faster hits and longer combos score more. Golden targets add bonus time; red ✕ decoys cost points. Your accuracy and average reaction time are shown at the end.</p>${ARCADE_HELP}` },

  // ---------------------------------------------------------------- Strategy
  { id: 'chess', title: 'Chess', category: 'strategy', icon: '♞', badge: 'AI', mount: chess, tags: ['board', 'ai', 'classic'],
    tagline: 'Full rules · 5 AI levels', desc: 'Play the classic game against a built-in engine, from Beginner to Expert, with hints, undo and move history.',
    howTo: '<p>Click or drag a piece to move it; legal moves are highlighted. All rules are supported: castling, en passant, promotion (you choose the piece), check, checkmate, stalemate, threefold repetition, the fifty-move rule and insufficient material.</p><p>Choose your colour and AI level in the side panel. <b>Hint</b> asks the engine for a suggestion; <b>Undo</b> takes back your last move. Games are saved automatically, so you can come back later.</p>' },
  { id: 'checkers', title: 'Checkers', category: 'strategy', icon: '⛀', mount: checkers, tags: ['draughts', 'board', 'ai'],
    tagline: 'American rules vs AI', desc: 'Jump, capture and crown kings against an AI with four difficulty levels. Captures are mandatory!',
    howTo: '<p>Pieces move diagonally forward onto dark squares. Jump over an opponent’s piece to capture it; if a capture is available, you must take it, and multi-jumps continue automatically. Reach the far row to be crowned a king, which moves both ways. You win when the opponent has no pieces or no legal moves.</p>' },
  { id: 'tictactoe', title: 'Tic-Tac-Toe', category: 'strategy', icon: '❌', mount: tictactoe, tags: ['noughts', 'crosses', 'ai'],
    tagline: 'Can you beat the unbeatable?', desc: 'Three in a row against an AI that ranges from friendly to perfect (minimax).',
    howTo: '<p>Take turns placing marks. Get three in a row horizontally, vertically or diagonally to win. On <b>Unbeatable</b>, the AI plays perfectly, so a draw is the best you can do!</p>' },
  { id: 'connect4', title: 'Connect Four', category: 'strategy', icon: '🔴', mount: connect4, tags: ['board', 'ai', 'four in a row'],
    tagline: 'Drop discs, connect four', desc: 'Drop discs into the grid and connect four before the AI does. Four difficulty levels.',
    howTo: '<p>Click a column (or press 1–7) to drop a disc. Connect four of your discs horizontally, vertically or diagonally to win. Watch out for double threats!</p>' },
  { id: 'reversi', title: 'Reversi', category: 'strategy', icon: '⚫', mount: reversi, tags: ['othello', 'board', 'ai'],
    tagline: 'Flip to win', desc: 'Outflank and flip your opponent’s discs. Corners are king!',
    howTo: '<p>Place a disc so that it sandwiches one or more opponent discs in a straight line between your new disc and another of yours; those discs flip to your colour. Valid moves are marked. If you can’t move, you pass. The player with the most discs at the end wins.</p>' },
  { id: 'mancala', title: 'Mancala', category: 'strategy', icon: '🥥', mount: mancala, tags: ['kalah', 'board', 'ai', 'sowing'],
    tagline: 'Ancient sowing game', desc: 'Sow stones around the board, capture and earn extra turns in this ancient strategy game (Kalah rules).',
    howTo: '<p>Pick one of your pits; its stones are sown one per pit counter-clockwise, including your store but skipping the opponent’s. If the last stone lands in your store, you get another turn. If it lands in an empty pit on your side, you capture it plus the stones opposite. The game ends when one side is empty; most stones wins.</p>' },
  { id: 'dotsboxes', title: 'Dots & Boxes', category: 'strategy', icon: '🔲', mount: dotsboxes, tags: ['pencil', 'paper', 'ai'],
    tagline: 'Claim the most boxes', desc: 'Draw lines between dots. Complete a box to claim it and move again.',
    howTo: '<p>Click between two dots to draw a line. If your line completes a box, you claim it and must move again. Avoid drawing the third side of a box, because that hands it to your opponent. Most boxes wins.</p>' },

  // ---------------------------------------------------------------- Puzzle
  { id: 'sudoku', title: 'Sudoku', category: 'puzzle', icon: '🔢', mount: sudoku, daily: true, tags: ['numbers', 'logic', 'grid'],
    tagline: 'Five difficulty levels', desc: 'Freshly generated puzzles with a unique solution, plus notes, smart hints and conflict highlighting.',
    howTo: '<p>Fill every row, column and 3×3 box with the digits 1–9. Click a cell, then type a number or use the keypad. Press <b>N</b> to toggle pencil notes. A <b>hint</b> explains the next logical step (for example, a naked or hidden single).</p>' },
  { id: 'minesweeper', title: 'Minesweeper', category: 'puzzle', icon: '💣', mount: minesweeper, daily: true, tags: ['mines', 'logic', 'classic'],
    tagline: 'Clear the minefield', desc: 'The classic logic game. Your first click is always safe, and chording is supported.',
    howTo: '<p>Left-click reveals a cell; right-click (or long-press) places a flag. Numbers show how many mines touch that cell. Click a revealed number whose flags are all placed to “chord”, which reveals its other neighbours.</p>' },
  { id: 'g2048', title: '2048', category: 'puzzle', icon: '🟧', mount: g2048, tags: ['numbers', 'merge', 'sliding'], scoreFormat: (s) => s.toLocaleString(),
    tagline: 'Merge to 2048 and beyond', desc: 'Slide and merge matching tiles. Reach 2048, then keep going for a record score.',
    howTo: '<p>Use the arrow keys, WASD or swipe to slide all tiles. Two tiles with the same number merge into one. A new tile appears after every move. The game ends when no moves remain.</p>' },
  { id: 'wordsearch', title: 'Word Search', category: 'puzzle', icon: '🔤', mount: wordsearch, daily: true, tags: ['words', 'vocabulary'],
    tagline: 'Themed word hunts', desc: 'Find hidden words in themed grids, written in any direction.',
    howTo: '<p>Drag across letters in a straight line (horizontal, vertical or diagonal, forwards or backwards) to mark a word. Find every word in the list to win.</p>' },
  { id: 'anagrams', title: 'Word Builder', category: 'puzzle', icon: '🅰️', mount: anagrams, daily: true, tags: ['words', 'anagram', 'spelling'],
    tagline: 'Make words from letters', desc: 'Make as many words as you can from a set of letters, using an offline dictionary of 20,000 words.',
    howTo: '<p>Type words or click letters to build them, then press Enter. Longer words score more, and finding a word that uses every letter earns a bonus. Shuffle the letters for a fresh look.</p>' },
  { id: 'sequences', title: 'Number Sequences', category: 'puzzle', icon: '🔢', mount: sequences, daily: true, tags: ['math', 'patterns', 'numbers'],
    tagline: 'What comes next?', desc: 'Spot the rule behind generated number sequences: arithmetic, geometric, Fibonacci-style, squares and more.',
    howTo: '<p>Type the next number in the sequence. After each answer you’ll see the rule explained. Difficulty adapts as you go.</p>' },
  { id: 'lightsout', title: 'Lights Out', category: 'puzzle', icon: '💡', mount: lightsout, daily: true, tags: ['logic', 'toggle', 'grid'],
    tagline: 'Switch every light off', desc: 'Each press toggles a light and its neighbours. Turn them all off in as few moves as possible.',
    howTo: '<p>Clicking a cell toggles it and the cells directly above, below, left and right. The goal is to turn every light off. Every puzzle is guaranteed to be solvable.</p>' },
  { id: 'nonogram', title: 'Nonogram', category: 'puzzle', icon: '🖼️', mount: nonogram, daily: true, tags: ['picross', 'griddler', 'logic', 'picture'],
    tagline: 'Paint by numbers logic', desc: 'Use row and column clues to reveal a hidden picture.',
    howTo: '<p>The numbers show runs of filled cells in each row and column, in order. For example, “3 1” means a run of 3, a gap of at least one, then a run of 1. Left-click fills a cell; right-click marks it as empty (✕).</p>' },
  { id: 'memory', title: 'Memory Match', category: 'puzzle', icon: '🃏', mount: memory, tags: ['pairs', 'concentration', 'cards'],
    tagline: 'Find all the pairs', desc: 'Flip cards and match pairs with as few misses as possible.',
    howTo: '<p>Flip two cards at a time. If they match, they stay face up. Try to remember where each card is, and finish with as few misses as you can.</p>' },
  { id: 'slider', title: 'Sliding Puzzle', category: 'puzzle', icon: '🧊', mount: slider, tags: ['15 puzzle', 'tiles'],
    tagline: 'Classic 8, 15 and 24 puzzles', desc: 'Slide tiles into numeric order. The hint system finds the next step.',
    howTo: '<p>Click a tile next to the empty space (or use the arrow keys) to slide it. Arrange the tiles in order with the gap in the bottom-right corner.</p>' },
  { id: 'patterns', title: 'Pattern Hunt', category: 'puzzle', icon: '🔍', mount: patterns, daily: true, tags: ['visual', 'odd one out', 'speed'],
    tagline: 'Spot the odd one out', desc: 'Find the one tile that differs, against the clock, as the differences get subtler.',
    howTo: '<p>Every round, one tile differs from the rest in colour, shape or rotation. Click it before time runs out. The grids grow and the differences shrink as you progress.</p>' },

  // ---------------------------------------------------------------- Brain
  { id: 'logic', title: 'Logical Reasoning', category: 'brain', icon: '🧩', mount: logic, daily: true, tags: ['syllogism', 'deduction', 'test'],
    tagline: 'Deduction & syllogisms', desc: 'Syllogisms, ordering puzzles and classic logic traps, each with a full explanation.',
    howTo: '<p>Read each question carefully and pick the answer that <i>must</i> be true given the statements, not what is merely likely. An explanation follows every answer.</p>' },
  { id: 'riddles', title: 'Riddles', category: 'brain', icon: '❓', mount: riddles, daily: true, tags: ['teasers', 'wordplay'],
    tagline: 'Classic brain teasers', desc: 'Wordplay and riddles to stretch your thinking, with the explanation revealed after each one.',
    howTo: '<p>Pick the best answer. Many riddles rely on double meanings, so think beyond the obvious! You can press A–D or 1–4.</p>' },
  { id: 'lateral', title: 'Lateral Thinking', category: 'brain', icon: '💭', mount: lateral, daily: true, tags: ['creative', 'puzzles', 'assumptions'],
    tagline: 'Question your assumptions', desc: 'Strange situations with surprising, logical explanations.',
    howTo: '<p>Each scenario sounds impossible until you question a hidden assumption. Choose the explanation that makes sense of everything.</p>' },
  { id: 'mysteries', title: 'Detective Cases', category: 'brain', icon: '🕵️', mount: mysteries, tags: ['detective', 'deduction', 'story'],
    tagline: 'Solve the mystery', desc: 'Read the case file, study the clues and name the culprit.',
    howTo: '<p>Each case has a story, clues and suspect statements. Look for contradictions between the statements and the clues. Accuse the culprit to see the full solution.</p>' },
  { id: 'mathreason', title: 'Math Reasoning', category: 'brain', icon: '➗', mount: mathreason, daily: true, tags: ['arithmetic', 'word problems', 'mental math'],
    tagline: '90-second sprint & practice', desc: 'Generated word problems on percentages, ratios, speed, probability and algebra, with worked solutions.',
    howTo: '<p><b>Sprint:</b> answer as many as you can in 90 seconds; your mistakes are reviewed at the end. <b>Practice:</b> 10 problems, each followed by a step-by-step explanation. Keys A–D / 1–4 pick answers.</p>' },
  { id: 'visual', title: 'Visual Patterns', category: 'brain', icon: '🔷', mount: visual, daily: true, tags: ['matrix', 'iq', 'abstract reasoning'],
    tagline: 'Complete the matrix', desc: 'Matrix reasoning puzzles: find the rules for shape, number, colour, fill and rotation to fill the missing tile.',
    howTo: '<p>Study each row of the 3×3 grid. Each attribute follows a rule: it stays constant, progresses, or uses each of three values once. Pick the tile that satisfies every rule for the bottom-right cell.</p>' },
  { id: 'problemlab', title: 'Problem Lab', category: 'brain', icon: '🗼', mount: problemlab, daily: true, tags: ['hanoi', 'water jugs', 'river crossing', 'planning'],
    tagline: 'Hanoi, jugs & river crossing', desc: 'Classic planning puzzles. Solve them yourself, then see the optimal solution.',
    howTo: '<p><b>Tower of Hanoi:</b> move the tower to the right peg; a larger disc can never go on a smaller one. <b>Water Jugs:</b> measure an exact amount by filling, emptying and pouring. <b>River Crossing:</b> get everyone across without leaving a dangerous pair alone. At the end, you’ll see the optimal solution, found by search.</p>' },
  { id: 'memorylab', title: 'Memory Lab', category: 'brain', icon: '🧠', mount: memorylab, daily: true, tags: ['short-term memory', 'digit span', 'simon', 'corsi'],
    tagline: 'Test your short-term memory', desc: 'Digit Span, Echo (colour-and-tone sequences) and Corsi block tapping. How far can you go?',
    howTo: '<p>Each test grows by one item after every success. In Digit Span and Corsi, you have two lives per length. Your span is the longest sequence you recalled correctly.</p>' },
  { id: 'decisions', title: 'Decision Scenarios', category: 'brain', icon: '⚖️', mount: decisions, daily: true, tags: ['biases', 'rationality', 'choices'],
    tagline: 'Think like an economist', desc: 'Real-life dilemmas that reveal common thinking traps: sunk costs, anchoring, base rates and more.',
    howTo: '<p>Choose the most rational decision. Each explanation names the bias or principle involved, so you can recognise it in everyday life.</p>' },

  // ---------------------------------------------------------------- Creative
  { id: 'draw', title: 'Drawing Board', category: 'creative', icon: '🖌️', mount: draw, tags: ['paint', 'sketch', 'art'],
    tagline: 'Sketch and paint', desc: 'Brushes, markers, spray, shapes, fill and undo, with autosave and PNG export.',
    howTo: '<p>Pick a tool and colour, then draw on the canvas. Hold <b>Shift</b> for straight lines, perfect squares and circles. <b>[</b> and <b>]</b> change the brush size, and <b>Ctrl+Z</b> / <b>Ctrl+Y</b> undo and redo. Your drawing autosaves; <b>Save PNG</b> exports it.</p>' },
  { id: 'pixelart', title: 'Pixel Art', category: 'creative', icon: '👾', mount: pixelart, tags: ['sprites', 'retro', 'art'],
    tagline: 'Retro sprite studio', desc: 'Create pixel art on 16–32 px canvases with palettes, mirror mode, a gallery and PNG export.',
    howTo: '<p>Click or drag to paint pixels. <b>Mirror</b> paints symmetrically, and <b>Fill</b> floods an area. Save artworks to your local gallery or export them as crisp, upscaled PNG files.</p>' },
  { id: 'story', title: 'Story Generator', category: 'creative', icon: '📖', mount: story, tags: ['writing', 'ideas', 'random'],
    tagline: 'Random tales & prompts', desc: 'Generate short stories in five genres, plus writing prompts and story dice for your own tales.',
    howTo: '<p>Choose a genre and press <b>Generate</b> for a brand-new short story. Switch to <b>Prompt</b> or <b>Story dice</b> for creative-writing inspiration, and save anything you like to your journal.</p>' },
  { id: 'adventure', title: 'Text Adventure', category: 'creative', icon: '🗺️', mount: adventure, tags: ['interactive fiction', 'story', 'choices'],
    tagline: 'The Clockwork Lighthouse', desc: 'An interactive story with an inventory, puzzles and three different endings.',
    howTo: '<p>Read each scene and choose what to do (click, or press 1–9). Collect items; some choices need them. Your progress is saved, and there are three endings to discover.</p>' },
  { id: 'sandbox', title: 'Elemental Sandbox', category: 'creative', icon: '⏳', mount: sandbox, tags: ['physics', 'falling sand', 'simulation', 'toy'],
    tagline: 'Falling-sand physics toy', desc: 'Pour sand, water, oil, lava and fire and watch them interact. Grow plants, freeze water and start chain reactions.',
    howTo: '<p>Choose an element and click or drag to pour it. Right-click erases. Try: lava + water → stone and steam; fire + oil or wood → blazes; seeds on wet sand → plants; ice slowly freezes nearby water.</p>' },
  { id: 'journal', title: 'Journal', category: 'creative', icon: '📓', mount: journal, tags: ['diary', 'writing', 'mood', 'gratitude'],
    tagline: 'Private daily journal', desc: 'Reflect with daily prompts and mood tracking. Everything stays on your computer.',
    howTo: '<p>Write freely or use the daily prompt. Entries save automatically as you type. Tag your mood, search old entries and export everything as a Markdown file.</p>' },
  { id: 'sounds', title: 'Sound Studio', category: 'creative', icon: '🎧', mount: sounds, tags: ['ambient', 'music', 'relax', 'sleep', 'focus'],
    tagline: 'Soundscapes & music', desc: 'Mix rain, ocean, fire and forest ambience, play generative music, or listen to your own music folder.',
    howTo: '<p>Toggle sound layers and adjust their volumes, or pick a preset. Generative music plays endlessly without repeating. In <b>My music</b>, choose a folder of MP3/WAV/OGG/FLAC files to play them locally. The sleep timer fades everything out.</p>' },
];

export const gameById = (id) => GAMES.find((g) => g.id === id);

/** Daily challenge: one daily-capable activity per day, chosen deterministically from the date. */
export function dailyChallenge(day = todayKey()) {
  const pool = GAMES.filter((g) => g.daily);
  // avoid repeating yesterday's game
  const y = new Date(`${day}T12:00:00`); y.setDate(y.getDate() - 1);
  const prev = pool[Math.abs(hashString(`pick-${todayKey(y)}`)) % pool.length];
  let game = pool[Math.abs(hashString(`pick-${day}`)) % pool.length];
  if (game === prev) game = pool[(pool.indexOf(game) + 1) % pool.length];
  return { day, seed: `daily-${day}`, game, title: `Daily ${game.title}`, desc: `Today’s challenge: ${game.tagline}. Complete it to grow your daily streak!` };
}
