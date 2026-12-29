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
let sound = true;  // also turns vibration on and off
let timer;     // the computer's waiting move
let hint = null;  // the suggested column, 'thinking', or null

// One score for two-player games and one for each computer level.
const scores = {};
for (const key of ['friend', 1, 2, 3, 4, 5]) scores[key] = { red: 0, yellow: 0, draw: 0 };
const currentScore = () => scores[vsComputer() ? settings.level : 'friend'];

// In computer mode you are red and the computer is yellow.
const vsComputer = () => settings.mode === 'computer';
const isOver = () => Boolean(winCells) || moves.length === ROWS * COLS;
const isComputerTurn = () => vsComputer() && player === 'yellow' && !isOver();

const other = color => color === 'red' ? 'yellow' : 'red';

function clearBoard() {
  stopThinking();
  hint = null;
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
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
  if (isOver()) currentScore()[winCells ? player : 'draw']++;
  update();
  try { playSound(); } catch { /* The game still works without sound. */ }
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
function askHint() {
  if (isOver() || isComputerTurn() || hint !== null) return;
  hint = 'thinking';
  draw();
  think(5, col => { hint = col; draw(); });
}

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

// ----- Saving in this browser -----

const SAVE_KEY = 'four-in-a-row';

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      ...settings, starter, moves, scores, sound, ...items,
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
  if (Object.hasOwn(DISCS, saved.discs ?? '')) items.discs = saved.discs;
  if (Object.hasOwn(THEMES, saved.theme ?? '')) items.theme = saved.theme;
  for (const key in scores) for (const result in scores[key]) {
    const value = saved.scores?.[key]?.[result];
    if (Number.isInteger(value) && value >= 0) scores[key][result] = value;
  }

  // Replay the saved moves to rebuild the board.
  clearBoard();
  if (Array.isArray(saved.moves)) {
    for (const col of saved.moves) {
      if (!Number.isInteger(col) || col < 0 || col >= COLS || !place(col)) break;
    }
  }
}
