/** Achievement definitions and evaluation. */
import { stats, daily, journal, achievementsRepo, emit } from './repo.js';
import { toast } from './ui.js';
import { sfx } from './sound.js';

const STRATEGY = ['chess', 'checkers', 'tictactoe', 'connect4', 'reversi', 'mancala', 'dotsboxes'];
const PUZZLES = ['sudoku', 'minesweeper', 'g2048', 'wordsearch', 'anagrams', 'sequences', 'lightsout', 'nonogram', 'memory', 'slider', 'patterns'];
const ACTION = ['stardefender', 'neondash', 'serpent', 'brickblitz', 'skyhopper', 'airhockey', 'highway', 'reflex'];
const BRAIN = ['lateral', 'riddles', 'mathreason', 'mysteries', 'decisions', 'logic', 'visual', 'problemlab', 'memorylab'];

const s = (id) => stats.get(id);
const wins = (id) => s(id).wins;
const comps = (id) => s(id).completions;
const sum = (ids, f) => ids.reduce((a, id) => a + f(id), 0);

/** Each: id, name, desc, icon, tier (bronze/silver/gold), check(evt) => bool */
export const ACHIEVEMENTS = [
  { id: 'first_steps', name: 'First Steps', desc: 'Finish your first activity', icon: '👣', check: () => stats.totals().plays >= 1 },
  { id: 'regular', name: 'Regular', desc: 'Finish 25 activities', icon: '🎯', check: () => stats.totals().plays >= 25 },
  { id: 'dedicated', name: 'Dedicated', desc: 'Finish 100 activities', icon: '🏅', tier: 'silver', check: () => stats.totals().plays >= 100 },
  { id: 'legend', name: 'Living Legend', desc: 'Finish 500 activities', icon: '👑', tier: 'gold', check: () => stats.totals().plays >= 500 },
  { id: 'explorer', name: 'Explorer', desc: 'Try 5 different activities', icon: '🧭', check: () => stats.totals().distinct_games >= 5 },
  { id: 'globetrotter', name: 'Globetrotter', desc: 'Try 15 different activities', icon: '🗺️', tier: 'silver', check: () => stats.totals().distinct_games >= 15 },
  { id: 'completionist', name: 'Completionist', desc: 'Try 30 different activities', icon: '🌌', tier: 'gold', check: () => stats.totals().distinct_games >= 30 },
  { id: 'hour', name: 'Time Well Spent', desc: 'Spend 1 hour in MindHaven', icon: '⏳', check: () => stats.totals().time >= 3600 },
  { id: 'ten_hours', name: 'Haven Resident', desc: 'Spend 10 hours in MindHaven', icon: '🏡', tier: 'gold', check: () => stats.totals().time >= 36000 },

  { id: 'arcade_5', name: 'Arcade Rat', desc: 'Play 5 rounds of action games', icon: '🕹️', check: () => sum(ACTION, (id) => s(id).plays) >= 5 },
  { id: 'arcade_all', name: 'Arcade Tourist', desc: 'Play every action game', icon: '🎰', tier: 'silver', check: () => ACTION.every((id) => s(id).plays > 0) },
  { id: 'star_wave10', name: 'Ace Pilot', desc: 'Reach wave 10 in Star Defender', icon: '🚀', tier: 'silver', check: () => stats.maxDetail('stardefender', 'wave') >= 10 },
  { id: 'dash_1000', name: 'Marathon Runner', desc: 'Run 1,000 m in Neon Dash', icon: '🏃', tier: 'silver', check: () => stats.maxDetail('neondash', 'distance') >= 1000 },
  { id: 'serpent_30', name: 'Anaconda', desc: 'Grow your serpent to length 30', icon: '🐍', tier: 'silver', check: () => stats.maxDetail('serpent', 'length') >= 30 },
  { id: 'brick_4', name: 'Wrecking Ball', desc: 'Reach level 4 in Brick Blitz', icon: '🧱', check: () => stats.maxDetail('brickblitz', 'stage') >= 4 },
  { id: 'hockey_champ', name: 'Ice Cold', desc: 'Beat the Champion air hockey AI', icon: '🏒', tier: 'gold', check: () => hasWinAtLevel('airhockey', 3) },
  { id: 'highway_3k', name: 'Road Warrior', desc: 'Drive 3,000 m in Highway Rush', icon: '🏎️', tier: 'silver', check: () => stats.maxDetail('highway', 'distance') >= 3000 },
  { id: 'reflex_sharp', name: 'Sharpshooter', desc: 'Score 40+ hits with 90% accuracy in Reflex Rush', icon: '🎯', tier: 'gold', check: () => hasDetail('reflex', (d) => d.hits >= 40 && d.accuracy >= 90) },
  { id: 'sky_high', name: 'Cloud Nine', desc: 'Climb 1,500 m in Sky Hopper', icon: '☁️', tier: 'silver', check: () => stats.maxDetail('skyhopper', 'height') >= 1500 },

  { id: 'chess_win', name: 'Checkmate!', desc: 'Beat the chess AI', icon: '♞', check: () => wins('chess') >= 1 },
  { id: 'chess_adv', name: 'Club Champion', desc: 'Beat the chess AI on Advanced or higher', icon: '♜', tier: 'silver', check: () => hasWinAtLevel('chess', 4) },
  { id: 'chess_expert', name: 'Grandmaster Mind', desc: 'Beat the chess AI on Expert', icon: '♛', tier: 'gold', check: () => hasWinAtLevel('chess', 5) },
  { id: 'checkers_win', name: 'King Me', desc: 'Win a game of checkers', icon: '⛀', check: () => wins('checkers') >= 1 },
  { id: 'ttt_draw', name: 'Stalemate Artist', desc: 'Draw against the unbeatable tic-tac-toe AI', icon: '⭕', check: () => hasResultAtLevel('tictactoe', 'draw', 3) },
  { id: 'c4_win', name: 'Four in a Row', desc: 'Win a game of Connect Four', icon: '🔴', check: () => wins('connect4') >= 1 },
  { id: 'reversi_win', name: 'Flip Master', desc: 'Win a game of Reversi', icon: '⚫', check: () => wins('reversi') >= 1 },
  { id: 'mancala_win', name: 'Seed Sower', desc: 'Win a game of Mancala', icon: '🫘', check: () => wins('mancala') >= 1 },
  { id: 'dots_win', name: 'Box Builder', desc: 'Win a game of Dots & Boxes', icon: '🔲', check: () => wins('dotsboxes') >= 1 },
  { id: 'strategist', name: 'Master Strategist', desc: 'Win 25 strategy games', icon: '🧠', tier: 'gold', check: () => sum(STRATEGY, wins) >= 25 },

  { id: 'sudoku_1', name: 'Number Cruncher', desc: 'Solve a Sudoku', icon: '🔢', check: () => comps('sudoku') >= 1 },
  { id: 'sudoku_hard', name: 'Sudoku Sensei', desc: 'Solve a Hard or Expert Sudoku', icon: '🥋', tier: 'silver', check: () => hasWinAtLevel('sudoku', 3) },
  { id: 'sudoku_pure', name: 'No Help Needed', desc: 'Solve a Sudoku without hints or mistakes', icon: '✨', tier: 'silver', check: () => hasDetail('sudoku', (d) => d.hints === 0 && d.mistakes === 0) },
  { id: 'mines_1', name: 'Defuser', desc: 'Clear a Minesweeper board', icon: '💣', check: () => comps('minesweeper') >= 1 },
  { id: 'mines_expert', name: 'Bomb Squad', desc: 'Clear an Expert Minesweeper board', icon: '🎖️', tier: 'gold', check: () => hasWinAtLevel('minesweeper', 3) },
  { id: 't1024', name: 'Getting There', desc: 'Reach the 1024 tile in 2048', icon: '🟧', check: () => stats.maxDetail('g2048', 'maxTile') >= 1024 },
  { id: 't2048', name: '2048!', desc: 'Reach the 2048 tile', icon: '🟨', tier: 'gold', check: () => stats.maxDetail('g2048', 'maxTile') >= 2048 },
  { id: 'wordsmith', name: 'Wordsmith', desc: 'Complete 5 word puzzles', icon: '📚', check: () => comps('wordsearch') + comps('anagrams') >= 5 },
  { id: 'memory_perfect', name: 'Photographic', desc: 'Finish Memory Match with a near-perfect run', icon: '📸', tier: 'silver', check: () => hasDetail('memory', (d) => d.misses <= 2) },
  { id: 'puzzler', name: 'Puzzler', desc: 'Complete 25 puzzles', icon: '🧩', tier: 'silver', check: () => sum(PUZZLES, comps) >= 25 },
  { id: 'nonogram_5', name: 'Pixel Detective', desc: 'Solve 5 nonograms', icon: '🖼️', check: () => comps('nonogram') >= 5 },

  { id: 'brain_10', name: 'Mind Gym', desc: 'Complete 10 brain-training sessions', icon: '🏋️', check: () => sum(BRAIN, comps) >= 10 },
  { id: 'brain_perfect', name: 'Flawless Logic', desc: 'Score 100% in a brain-training quiz', icon: '💎', tier: 'silver', check: () => BRAIN.some((id) => hasDetail(id, (d) => d.total >= 5 && d.correct === d.total)) },
  { id: 'detective', name: 'Master Detective', desc: 'Solve 5 mysteries correctly', icon: '🕵️', tier: 'silver', check: () => stats.countResults(['mysteries'], ['win', 'complete']) >= 5 },
  { id: 'memory_9', name: 'Memory Palace', desc: 'Reach a span of 9 in Memory Lab', icon: '🏛️', tier: 'gold', check: () => stats.maxDetail('memorylab', 'span') >= 9 },
  { id: 'mathlete', name: 'Mathlete', desc: 'Score 15+ in a Math Reasoning sprint', icon: '➗', tier: 'silver', check: () => (s('mathreason').best_score || 0) >= 15 },

  { id: 'daily_1', name: 'Daily Dose', desc: 'Complete a daily challenge', icon: '📅', check: () => daily.total() >= 1 },
  { id: 'streak_3', name: 'On a Roll', desc: '3-day daily challenge streak', icon: '🔥', check: () => daily.bestStreak() >= 3 },
  { id: 'streak_7', name: 'Week Warrior', desc: '7-day daily challenge streak', icon: '⚡', tier: 'silver', check: () => daily.bestStreak() >= 7 },
  { id: 'streak_30', name: 'Unstoppable', desc: '30-day daily challenge streak', icon: '🌟', tier: 'gold', check: () => daily.bestStreak() >= 30 },

  { id: 'artist', name: 'Artist', desc: 'Export a drawing or pixel art', icon: '🎨', check: () => comps('draw') + comps('pixelart') >= 1 },
  { id: 'author', name: 'Dear Diary', desc: 'Write 5 journal entries', icon: '📓', check: () => journal.count() >= 5 },
  { id: 'adventurer', name: 'Adventurer', desc: 'Reach an ending in the text adventure', icon: '🗝️', check: () => comps('adventure') >= 1 },
  { id: 'storyteller', name: 'Storyteller', desc: 'Generate 10 stories', icon: '📜', check: () => s('story').plays >= 10 },
  { id: 'zen', name: 'Zen Mode', desc: 'Relax with ambient sounds for 15 minutes', icon: '🧘', check: () => s('sounds').total_time >= 900 },
  { id: 'sandbox', name: 'World Builder', desc: 'Spend 5 minutes in the sandbox', icon: '⏳', check: () => s('sandbox').total_time >= 300 },

  { id: 'night_owl', name: 'Night Owl', desc: 'Finish an activity between midnight and 4 AM', icon: '🦉', check: (e) => e?.type === 'recorded' && new Date().getHours() < 4 },
  { id: 'early_bird', name: 'Early Bird', desc: 'Finish an activity between 5 and 7 AM', icon: '🐤', check: (e) => e?.type === 'recorded' && [5, 6].includes(new Date().getHours()) },
];

function sessionsOf(id) { return stats.sessions(5000, id); }
function hasDetail(id, pred) {
  return sessionsOf(id).some((r) => { try { return pred(JSON.parse(r.detail || '{}'), r); } catch { return false; } });
}
function hasWinAtLevel(id, lvl) {
  return hasDetail(id, (d, r) => (r.result === 'win' || r.result === 'complete') && (d.levelId ?? 0) >= lvl);
}
function hasResultAtLevel(id, result, lvl) {
  return hasDetail(id, (d, r) => r.result === result && (d.levelId ?? 0) >= lvl);
}

let checking = false;
export function checkAchievements(evt) {
  if (checking) return [];
  checking = true;
  const newly = [];
  try {
    const unlocked = achievementsRepo.unlocked();
    for (const a of ACHIEVEMENTS) {
      if (unlocked[a.id]) continue;
      let ok = false;
      try { ok = a.check(evt); } catch (err) { console.warn('achievement check failed', a.id, err); }
      if (ok && achievementsRepo.unlock(a.id)) newly.push(a);
    }
  } finally { checking = false; }
  newly.forEach((a, i) => setTimeout(() => {
    sfx.play('achievement');
    toast(a.desc, { icon: a.icon, title: `Achievement unlocked: ${a.name}`, kind: 'achievement', timeout: 4200 });
  }, 600 + i * 900));
  if (newly.length) emit('achievements', { newly });
  return newly;
}
