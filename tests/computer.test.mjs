// How well the computer plays.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openGame } from './browser.mjs';

let page;
before(async () => {
  page = await openGame();
  await page.skipSplash();
  await page.run(`
    window.emptyGrid = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    window.addDisc = (board, col, color) => {
      const row = board.findLastIndex(cells => !cells[col]);
      if (row < 0) throw new Error('The computer chose a full column');
      board[row][col] = color;
      return row;
    };
    // chooseMove always plays yellow, so swap the colours when it plays red.
    window.swap = board => board.map(cells => cells.map(cell => cell && other(cell)));
    // Points for level A over many games: 1 for a win, half for a draw.
    window.match = (a, b, games, openings = [[]]) => {
      let points = 0;
      for (let g = 0; g < games; g++) {
        const aIsYellow = g % 2 === 1;
        // Both levels play each opening from both sides.
        const opening = openings[Math.floor(g / 2) % openings.length];
        grid = emptyGrid();
        let result = 0.5;
        for (let m = 0; m < ROWS * COLS; m++) {
          const yellow = m % 2 === 1;
          const col = opening[m] ?? chooseMove(yellow ? grid : swap(grid), yellow === aIsYellow ? a : b);
          if (findWin(addDisc(grid, col, yellow ? 'yellow' : 'red'), col)) {
            result = yellow === aIsYellow ? 1 : 0;
            break;
          }
        }
        points += result;
      }
      return points / games;
    }; 0`);
});
after(async () => { await page.close(); assert.deepEqual(page.errors, []); });

const choose = (level, red, yellow) => page.run(`(() => {
  const board = emptyGrid();
  ${JSON.stringify(red)}.forEach(col => addDisc(board, col, 'red'));
  ${JSON.stringify(yellow)}.forEach(col => addDisc(board, col, 'yellow'));
  return chooseMove(board, LEVELS[${level}]);
})()`);

for (const level of [4, 5]) {
  test(`level ${level} blocks a threat and takes a win`, async () => {
    assert.equal(await choose(level, [0, 1, 2], []), 3);
    assert.equal(await choose(level, [0, 0, 1], [6, 6, 6]), 6);
  });
}

// These levels play partly at random. Level 4 wins by less, so it needs more games, or bad luck
// alone fails the test now and then.
for (const [level, games] of [[2, 100], [3, 100], [4, 400]]) {
  test(`level ${level} beats level ${level - 1}`, async t => {
    const points = await page.run(`match(LEVELS[${level}], LEVELS[${level - 1}], ${games})`);
    t.diagnostic(`${Math.round(points * 100)}% of the points`);
    assert.ok(points > 0.55, `only ${points}`);
  });
}

test('level 5 beats level 4', async t => {
  // Expert is limited by time, so a busy computer makes it weaker. Here it gets a fixed
  // depth, fixed first moves and no taste, so the result never varies.
  const openings = Array.from({ length: 14 }, (_, i) => [i % 7, (i * 3 + (i > 6)) % 7]);
  const points = await page.run(
    `match({ ...LEVELS[5], depth: 9, time: 1e9, taste: 0 }, { ...LEVELS[4], varied: false, time: 1e9 }, 28, ${JSON.stringify(openings)})`);
  t.diagnostic(`${Math.round(points * 100)}% of the points`);
  assert.ok(points > 0.6, `only ${points}`);
});

// Without the time limit, so a busy computer cannot be the reason that the games differ.
for (const [level, depth] of [[4, 6], [5, 8]]) test(`level ${level} does not always repeat the same game`, async () => {
  const games = await page.run(`Array.from({ length: 12 }, () => {
    grid = emptyGrid();
    const replies = [];
    for (const col of [3, 2, 4, 0]) {  // always the same moves for red
      addDisc(grid, col, 'red');
      const reply = chooseMove(grid, { ...LEVELS[${level}], depth: ${depth}, time: 1e9 });
      if (findWin(addDisc(grid, reply, 'yellow'), reply)) break;
      replies.push(reply);
    }
    return replies.join('');
  })`);
  assert.ok(new Set(games).size > 1, `always ${games[0]}`);
});

test('level 5 stops after about a second', async () => {
  const ms = await page.run('(() => { const start = performance.now(); chooseMove(emptyGrid(), LEVELS[5]); return performance.now() - start; })()');
  assert.ok(ms < 1500, `took ${Math.round(ms)} ms`);
});
