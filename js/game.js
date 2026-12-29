// The game itself: rules, scores and saving. It does not touch the page.

const ROWS = 6, COLS = 7;

// Settings of the current game. The choices on the home screen only count after "Play".
let settings = { mode: 'friend', level: '1', first: 'red' };

let grid;      // grid[row][col] is null, 'red' or 'yellow'. Row 0 is the top.
let player;    // whose turn it is
let winCells;  // the winning discs, or null
let lastMove;  // [row, col] of the newest disc, or null
let moves;     // the columns played so far, in order
let starter = 'red';  // who had the first turn in this game
let names = { red: '', yellow: '' };  // typed by the players, for two-player games
let sound = true;  // also turns vibration on and off
let timer;     // the computer's waiting move
let hint = null;  // the suggested column, 'thinking', or null
let hintsUsed;    // by each player in this game
const MAX_HINTS = 3;
// While looking back at a finished game: { shown: how many moves to show, forward: true after
// one step ahead }. Otherwise null. A replay changes only what is shown, never the game.
let replay = null;
// The loser's last move that could still have been better: { move: its place in "moves", better:
// the column }. 'thinking' while looking for it, false if there is none, null before looking.
let mistake = null;

// One score for two-player games and one for each computer level.
const scores = {};
for (const key of ['friend', 1, 2, 3, 4, 5]) scores[key] = { red: 0, yellow: 0, draw: 0 };
const currentScore = () => scores[vsComputer() ? settings.level : 'friend'];

// Results against each computer level. "Reset score" does not change these.
const emptyStats = () => ({ wins: 0, losses: 0, draws: 0, streak: 0, best: 0 });
const stats = {};
for (const level of [1, 2, 3, 4, 5]) stats[level] = emptyStats();

// In computer mode you are red and the computer is yellow.
const vsComputer = () => settings.mode === 'computer';
const isOver = () => Boolean(winCells) || moves.length === ROWS * COLS;
const isComputerTurn = () => vsComputer() && player === 'yellow' && !isOver();

const other = color => color === 'red' ? 'yellow' : 'red';

const emptyBoard = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));

function clearBoard() {
  stopThinking();
  hint = null;
  replay = null;
  mistake = null;
  hintsUsed = { red: 0, yellow: 0 };
  grid = emptyBoard();
  player = starter;
  winCells = null;
  lastMove = null;
  moves = [];
}

function newGame() {
  // "Take turns" swaps only after a finished game, so restarting keeps the same starter.
  if (settings.first !== 'alternate') starter = settings.first;
  else if (isOver()) starter = other(starter);
  clearBoard();
  update();
}

// Drop a disc for the current player. Returns false if the move is not allowed.
function place(col) {
  if (isOver()) return false;
  // Find the lowest empty space in this column.
  let row = ROWS - 1;
  while (row >= 0 && grid[row][col]) row--;
  if (row < 0) return false;

  grid[row][col] = player;
  lastMove = [row, col];
  moves.push(col);
  hint = null;
  winCells = findWin(row, col);
  if (!winCells) player = other(player);
  return true;
}

function play(col) {
  if (!place(col)) return;
  if (isOver()) countResult(winCells ? player : 'draw');
  update();
  if (winCells && !(vsComputer() && player === 'yellow')) celebrate();
  try { playSound(); } catch { /* The game still works without sound. */ }
}

// Has the game really started? Then replacing it asks first. Against the computer it is also a
// loss, or quitting would save a streak.
const FREE_MOVES = 4;  // discs on the board before that, from both sides together
const isUnderWay = () => !isOver() && moves.length >= FREE_MOVES;

// The result is the winner's color, or 'draw'.
function countResult(result) {
  currentScore()[result]++;
  if (!vsComputer()) return;
  const level = stats[settings.level];
  level[{ red: 'wins', yellow: 'losses', draw: 'draws' }[result]]++;
  level.streak = result === 'red' ? level.streak + 1 : 0;
  level.best = Math.max(level.best, level.streak);
}

// Save, show the board, and let the computer move if it is its turn.
function update() {
  stopThinking();
  save();
  draw();
  // Let your disc finish dropping before the computer thinks.
  if (isComputerTurn()) timer = setTimeout(() => think(settings.level, play), 450);
}

// Let Expert suggest a column to the player whose turn it is.
const canAskHint = () => !isOver() && !isComputerTurn() && hint === null && hintsUsed[player] < MAX_HINTS;

function askHint() {
  if (!canAskHint()) return;
  hint = 'thinking';
  draw();
  think(5, col => {
    hint = col;
    hintsUsed[player]++;  // a hint that was cancelled is not counted
    save();
    draw();
  });
}

// Look for the mistake that lost the game, to show it in the replay. After a draw there is none.
function askMistake() {
  if (mistake !== null || !winCells) return;
  mistake = 'thinking';
  findMistake(found => {
    mistake = found;
    draw();
  });
}
const isMistakeShown = () => Boolean(replay) && replay.shown === mistake?.move + 1;

// Look for a line of four or more through the disc just played.
function findWin(row, col) {
  const color = grid[row][col];
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [[row, col]];
    for (const dir of [1, -1]) {
      let r = row + dr * dir, c = col + dc * dir;
      while (grid[r]?.[c] === color) {
        line.push([r, c]);
        r += dr * dir;
        c += dc * dir;
      }
    }
    if (line.length >= 4) return line;
  }
  return null;
}

// What the screen shows: the game as it is now, or an earlier moment during a replay.
// "active" is the player to highlight.
function shownBoard() {
  if (!replay) return { grid, winCells, lastMove, active: isOver() && !winCells ? null : player };
  const past = pastBoard(replay.shown);
  if (replay.shown === moves.length) past.winCells = winCells;
  return past;
}

// The board as it was after this many moves.
function pastBoard(count) {
  const past = { grid: emptyBoard(), winCells: null, lastMove: null, active: null };
  moves.slice(0, count).forEach((col, i) => {
    const row = past.grid.findLastIndex(cells => !cells[col]);
    past.active = i % 2 === 0 ? starter : other(starter);
    past.grid[row][col] = past.active;
    past.lastMove = [row, col];
  });
  return past;
}

// ----- Saving in this browser -----

const SAVE_KEY = 'four-in-a-row';

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      ...settings, starter, moves, scores, stats, hintsUsed, names, sound, shade, ...items,
    }));
  } catch { /* Saving is blocked or full: the game still works. */ }
}

// Bring back the saved game. Anything missing or damaged is skipped.
function load() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { /* use a new game */ }
  saved = saved || {};

  if (['friend', 'computer'].includes(saved.mode)) settings.mode = saved.mode;
  if (LEVELS[saved.level]) settings.level = String(saved.level);
  if (['red', 'yellow', 'alternate'].includes(saved.first)) settings.first = saved.first;
  if (['red', 'yellow'].includes(saved.starter)) starter = saved.starter;
  if (saved.sound === false) sound = false;
  if (['light', 'dark'].includes(saved.shade)) shade = saved.shade;
  for (const color in names) if (typeof saved.names?.[color] === 'string') names[color] = saved.names[color].trim().slice(0, 12);
  if (Object.hasOwn(DISCS, saved.discs ?? '')) items.discs = saved.discs;
  if (Object.hasOwn(THEMES, saved.theme ?? '')) items.theme = saved.theme;
  for (const key in scores) for (const result in scores[key]) {
    const value = saved.scores?.[key]?.[result];
    if (Number.isInteger(value) && value >= 0) scores[key][result] = value;
  }

  // Saves from before there were statistics: start from the scores.
  for (const level in stats) {
    const { red: wins, yellow: losses, draw: draws } = scores[level];
    const old = saved.stats ? saved.stats[level] : { wins, losses, draws };
    for (const key in stats[level]) if (Number.isInteger(old?.[key]) && old[key] >= 0) stats[level][key] = old[key];
  }

  // Replay the saved moves to rebuild the board.
  clearBoard();
  if (Array.isArray(saved.moves)) {
    for (const col of saved.moves) {
      if (!Number.isInteger(col) || col < 0 || col >= COLS || !place(col)) break;
    }
  }
  for (const color of ['red', 'yellow']) {
    const used = saved.hintsUsed?.[color];
    if (Number.isInteger(used) && used >= 0) hintsUsed[color] = used;
  }
}
