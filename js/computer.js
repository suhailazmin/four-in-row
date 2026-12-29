// The computer player and its levels.

// depth: how many moves ahead the computer looks.
// random: how often it plays a random move instead of thinking.
// time: the most milliseconds it may think for.
const LEVELS = {
  1: { depth: 1, random: 0.6, time: 1000 },
  2: { depth: 2, random: 0.25, time: 1000 },
  3: { depth: 4, random: 0.1, time: 1000 },
  4: { depth: 6, random: 0, time: 1000 },
  5: { depth: 42, random: 0, time: 1000 },
};

// ----- Computer player -----

// Every possible line of four, and which of those lines pass through each cell.
// Cells are numbered row * COLS + col.
const LINES = [];
const linesAt = Array.from({ length: ROWS * COLS }, () => []);
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const endR = r + dr * 3, endC = c + dc * 3;
    if (endR >= ROWS || endC < 0 || endC >= COLS) continue;
    for (let i = 0; i < 4; i++) linesAt[(r + dr * i) * COLS + c + dc * i].push(LINES.length);
    LINES.push([r, c, dr, dc]);
  }
}

const WIN = 100000;
const LINE_VALUE = [0, 1, 5, 25, 0];  // worth of an open line holding 0-4 discs
const CENTER_FIRST = [3, 2, 4, 1, 5, 0, 6];

// Pick a column for yellow. Works on its own copy of the board.
function chooseMove(grid, { depth: maxDepth, random, time }) {
  const free = Array(COLS).fill(0);  // empty spaces left in each column
  const counts = [new Uint8Array(LINES.length), new Uint8Array(LINES.length)];  // yellow, red
  const deadline = performance.now() + time;
  let score = 0;  // good for yellow when positive
  let left = 0;   // empty spaces on the whole board
  let visited = 0;

  const lineScore = i =>
    counts[1][i] === 0 ? LINE_VALUE[counts[0][i]] :
    counts[0][i] === 0 ? -LINE_VALUE[counts[1][i]] : 0;

  // Add (+1) or remove (-1) a disc. Returns true if it makes four in a row.
  function change(cell, side, step) {
    let won = false;
    for (const i of linesAt[cell]) {
      score -= lineScore(i);
      counts[side][i] += step;
      score += lineScore(i);
      if (counts[side][i] === 4) won = true;
    }
    return won;
  }

  // Score a move for the side playing it, assuming both sides then play their best.
  function tryMove(col, side, depth, alpha, beta) {
    const cell = --free[col] * COLS + col;
    left--;
    let value;
    if (change(cell, side, 1)) value = WIN + depth;  // faster wins score higher
    else if (left === 0) value = 0;
    else if (depth <= 1) value = side === 0 ? score : -score;
    else value = -search(1 - side, depth - 1, -beta, -alpha);
    change(cell, side, -1);
    free[col]++;
    left++;
    return value;
  }

  function search(side, depth, alpha, beta) {
    if (++visited % 1024 === 0 && performance.now() > deadline) throw OUT_OF_TIME;
    let best = -Infinity;
    for (const col of CENTER_FIRST) {
      if (free[col] === 0) continue;
      best = Math.max(best, tryMove(col, side, depth, Math.max(alpha, best), beta));
      if (best >= beta) break;  // the other side would never allow this
    }
    return best;
  }

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c]) change(r * COLS + c, grid[r][c] === 'yellow' ? 0 : 1, 1);
    else { free[c]++; left++; }
  }

  let options = CENTER_FIRST.filter(c => free[c] > 0);
  if (Math.random() < random) return options[Math.floor(Math.random() * options.length)];

  // Look one move ahead, then two, and so on, until the level's limit or time runs out.
  let choice = options[0];
  try {
    for (let depth = 1; depth <= Math.min(maxDepth, left); depth++) {
      let best = -Infinity, bestCol;
      for (const col of options) {
        const value = tryMove(col, 0, depth, best, Infinity);
        if (value > best) { best = value; bestCol = col; }
      }
      choice = bestCol;
      if (Math.abs(best) >= WIN) break;  // the result is already certain
      options = [choice, ...options.filter(c => c !== choice)];  // try the best one first
    }
  } catch (error) {
    if (error !== OUT_OF_TIME) throw error;
  }
  return choice;
}
const OUT_OF_TIME = Symbol('out of time');
