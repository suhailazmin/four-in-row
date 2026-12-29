// The computer player and its levels.

// depth: how many moves ahead the computer looks.
// random: how often it plays a random move instead of thinking.
// time: the most milliseconds it may think for.
// varied: picks at random between equally good moves, so one win cannot be copied every time.
// smart: remembers positions, and always sees a win or a needed block. Only for Expert.
// taste: how much it likes or dislikes some cells, at random in each game, so its games differ.
// More is more varied but weaker. Only with smart. A line of three is worth 25: see LINE_VALUE.
const LEVELS = {
  1: { depth: 1, random: 0.6, time: 1000 },
  2: { depth: 2, random: 0.25, time: 1000 },
  3: { depth: 4, random: 0.1, time: 1000 },
  4: { depth: 6, random: 0, time: 1000, varied: true },
  5: { depth: 42, random: 0, time: 1000, smart: true, taste: 3 },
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
const GOOD_THREAT = 40;  // extra worth of a threat on the right row: see judge()
const CENTER_FIRST = [3, 2, 4, 1, 5, 0, 6];

// Expert's memory: what it found out about positions it has already checked. The same
// position is often reached in a different order. Each position gets two random-looking
// numbers: one picks the slot, and both must match before the slot is trusted.
const SLOTS = 1 << 20;
const EXACT = 0, AT_LEAST = 1, AT_MOST = 2;
let memory;

function createMemory() {
  let seed = 12345;
  const next = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return n ^ (n >>> 14);
  };
  const numbers = () => Int32Array.from({ length: ROWS * COLS * 2 + 1 }, next);
  return {
    codeA: numbers(), codeB: numbers(),
    keyA: new Int32Array(SLOTS), keyB: new Int32Array(SLOTS),
    value: new Int32Array(SLOTS), depth: new Int8Array(SLOTS),
    kind: new Uint8Array(SLOTS), move: new Int8Array(SLOTS),
    taste: Array.from({ length: ROWS * COLS }, () => Math.random() * 2 - 1),
  };
}

// Pick a column for yellow. Works on its own copy of the board.
// With "skip", that column is left out, and the answer is -1 if every other column surely loses.
function chooseMove(grid, { depth: maxDepth, random, time, varied = false, smart = false, taste = 0 }, skip = -1) {
  const free = Array(COLS).fill(0);  // empty spaces left in each column
  const counts = [new Uint8Array(LINES.length), new Uint8Array(LINES.length)];  // yellow, red
  const deadline = performance.now() + time;
  let score = 0;  // good for yellow when positive
  let left = 0;   // empty spaces on the whole board
  let visited = 0;
  let keyA = 0, keyB = 0;  // the numbers of the current position
  // A new game gets a new taste. The memory goes too, because its values include the old taste.
  if (smart && grid.flat().filter(Boolean).length < 2) memory = null;
  if (smart) memory ??= createMemory();
  // Whole numbers, because the memory only holds those.
  const likes = smart ? memory.taste.map(like => Math.round(like * taste)) : null;

  const lineScore = i =>
    counts[1][i] === 0 ? LINE_VALUE[counts[0][i]] :
    counts[0][i] === 0 ? -LINE_VALUE[counts[1][i]] : 0;

  // Add (+1) or remove (-1) a disc. Returns true if it makes four in a row.
  function change(cell, side, step) {
    let won = false;
    if (smart) {
      keyA ^= memory.codeA[cell * 2 + side];
      keyB ^= memory.codeB[cell * 2 + side];
      score += (side === 0 ? step : -step) * likes[cell];
    }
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
    if (change(cell, side, 1)) value = WIN + left;  // faster wins score higher
    else if (left === 0) value = 0;
    else if (depth <= 1 && !smart) value = side === 0 ? score : -score;
    else value = -search(1 - side, depth - 1, -beta, -alpha);
    change(cell, side, -1);
    free[col]++;
    left++;
    return value;
  }

  function search(side, depth, alpha, beta) {
    if (++visited % 1024 === 0 && performance.now() > deadline) throw OUT_OF_TIME;
    if (smart) return smartSearch(side, depth, alpha, beta);
    let best = -Infinity;
    for (const col of CENTER_FIRST) {
      if (free[col] === 0) continue;
      best = Math.max(best, tryMove(col, side, depth, Math.max(alpha, best), beta));
      if (best >= beta) break;  // the other side would never allow this
    }
    return best;
  }

  // Would a disc in this column complete a line for this side?
  function wins(col, side) {
    if (free[col] === 0) return false;
    for (const i of linesAt[(free[col] - 1) * COLS + col]) if (counts[side][i] === 3) return true;
    return false;
  }

  // Late in the game the columns fill up in pairs, so each side ends up with either the odd
  // or the even rows. A line missing one disc is worth much more on a row you will get.
  function judge() {
    let total = score;
    for (let i = 0; i < LINES.length; i++) {
      const side = counts[0][i] === 3 && counts[1][i] === 0 ? 0 : counts[1][i] === 3 && counts[0][i] === 0 ? 1 : -1;
      if (side < 0) continue;
      const [r, c, dr, dc] = LINES[i];
      for (let n = 0; n < 4; n++) {
        const row = r + dr * n, col = c + dc * n;
        if (row >= free[col]) continue;
        const height = ROWS - row;  // 1 is the bottom row
        const good = (height % 2 === 1) === (side === firstSide);
        if (good) total += (side === 0 ? 1 : -1) * GOOD_THREAT;
      }
    }
    return total;
  }

  function smartSearch(side, depth, alpha, beta) {
    for (const col of CENTER_FIRST) if (wins(col, side)) return WIN + left - 1;
    // If the other side is about to win, blocking is the only move worth checking.
    const block = CENTER_FIRST.find(col => wins(col, 1 - side)) ?? -1;
    // Out of depth: judge the position, unless a forced block still has to be played out.
    if (depth <= 0 && block < 0) return side === 0 ? judge() : -judge();

    // Who plays next is part of the position too.
    const a = side ? keyA ^ memory.codeA[ROWS * COLS * 2] : keyA;
    const b = side ? keyB ^ memory.codeB[ROWS * COLS * 2] : keyB;
    const slot = a & (SLOTS - 1);
    let first = -1;
    if (memory.keyA[slot] === a && memory.keyB[slot] === b) {
      const value = memory.value[slot], kind = memory.kind[slot];
      // A certain win or loss stays true however far we look.
      const certain = (value >= WIN && kind !== AT_MOST) || (value <= -WIN && kind !== AT_LEAST);
      if (memory.depth[slot] >= depth || certain) {
        if (kind === EXACT || (kind === AT_LEAST && value >= beta) || (kind === AT_MOST && value <= alpha)) return value;
      }
      first = memory.move[slot];
    }

    let best = -Infinity, bestCol = -1;
    const check = col => {
      const value = tryMove(col, side, depth, Math.max(alpha, best), beta);
      if (value > best) { best = value; bestCol = col; }
      return best >= beta;  // the other side would never allow this
    };
    if (block >= 0) check(block);
    else if (first < 0 || !check(first)) {
      for (const col of CENTER_FIRST) if (col !== first && free[col] > 0 && check(col)) break;
    }

    memory.keyA[slot] = a;
    memory.keyB[slot] = b;
    memory.value[slot] = best;
    memory.depth[slot] = depth;
    memory.kind[slot] = best >= beta ? AT_LEAST : best <= alpha ? AT_MOST : EXACT;
    memory.move[slot] = bestCol;
    return best;
  }

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c]) change(r * COLS + c, grid[r][c] === 'yellow' ? 0 : 1, 1);
    else { free[c]++; left++; }
  }

  // Yellow plays now, so yellow also started if the number of empty spaces is even.
  const firstSide = left % 2 === 0 ? 0 : 1;

  let options = CENTER_FIRST.filter(c => free[c] > 0 && c !== skip);
  if (options.length === 0) return -1;
  if (Math.random() < random) return options[Math.floor(Math.random() * options.length)];

  // Look one move ahead, then two, and so on, until the level's limit or time runs out.
  let choice = options[0];
  let equal = [];  // moves exactly as good as the choice
  try {
    for (let depth = 1; depth <= Math.min(maxDepth, left); depth++) {
      let best = -Infinity, bestCol;
      const values = [];
      for (const col of options) {
        // "best - 1" also gives the true value of a move that is only as good as the best.
        const value = tryMove(col, 0, depth, varied ? best - 1 : best, Infinity);
        values[col] = value;
        if (value > best) { best = value; bestCol = col; }
      }
      if (skip >= 0 && best <= -WIN) return -1;
      choice = bestCol;
      equal = [];
      if (Math.abs(best) >= WIN) break;  // the result is already certain
      if (varied) equal = options.filter(col => values[col] === best);
      options = [choice, ...options.filter(c => c !== choice)];  // try the best one first
    }
  } catch (error) {
    if (error !== OUT_OF_TIME) throw error;
  }
  return equal.length > 0 ? equal[Math.floor(Math.random() * equal.length)] : choice;
}
const OUT_OF_TIME = Symbol('out of time');

// ----- Thinking in the background -----

let worker;                 // runs js/worker.js
let canUseWorker = true;    // false when the page is opened directly from a folder
let isThinking = false;

// Choose a column for the player whose turn it is, then call done(column).
// It can also look at another board, for the side that plays there. For "skip" see chooseMove.
function think(level, done, { from = grid, side = player, skip } = {}) {
  stopThinking();
  isThinking = true;
  // chooseMove always plays yellow, so swap the colours when it helps red.
  const board = from.map(row => row.map(cell => cell && side === 'red' ? other(cell) : cell));
  const finish = col => { isThinking = false; done(col); };

  const thinkHere = () => {
    canUseWorker = false;
    // This freezes the page. The short waits let it show "thinking" first, and make sure
    // that clicks made during the freeze are ignored, not played.
    timer = setTimeout(() => {
      const col = chooseMove(board, LEVELS[level], skip);
      timer = setTimeout(() => finish(col), 30);
    }, 30);
  };
  if (!canUseWorker) return thinkHere();
  try {
    worker ??= new Worker('js/worker.js');
    worker.onmessage = event => finish(event.data);
    worker.onerror = event => { event.preventDefault(); stopWorker(); thinkHere(); };
    worker.postMessage({ board, level, skip });
  } catch { thinkHere(); }
}

// Find the move that lost a finished game, then call done({ move, better }), or done(false).
// It goes back through the loser's moves. While every other column loses too, the game was already
// lost, so the mistake came earlier. It stops at the first move where another column was better.
function findMistake(done) {
  const loser = other(player);
  const check = move => {
    if (move < 0) return done(false);
    think(5, better => better < 0 ? check(move - 2) : done({ move, better }),
      { from: pastBoard(move).grid, side: loser, skip: moves[move] });
  };
  check(moves.length - 2);
}

function stopWorker() {
  if (!worker) return;
  worker.onmessage = worker.onerror = null;
  worker.terminate();
  worker = null;
}

// Forget the move being chosen. An idle worker is kept, with everything it remembers.
function stopThinking() {
  clearTimeout(timer);
  if (isThinking) stopWorker();
  isThinking = false;
}
