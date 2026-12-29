// Rules, scores and saved games.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openGame, wait } from './browser.mjs';

let page;
before(async () => { page = await openGame(); await page.skipSplash(); });
after(async () => { await page.close(); assert.deepEqual(page.errors, []); });

const RED_WINS = [0, 1, 0, 1, 0, 1, 0];

test('turns switch, and a win is scored once, even after a refresh', async () => {
  await page.start();
  await page.drop(0);
  assert.equal((await page.state()).status, "Yellow's turn");
  await page.drop(...RED_WINS.slice(1));
  await page.reload();
  const state = await page.state();
  assert.equal(state.status, 'Orange wins!');
  assert.equal(state.winning, 4);
  assert.equal(state.score, '1-0-0');
  assert.equal(state.button, 'Play again');
});

test('every direction can win', async () => {
  for (const [name, columns] of Object.entries({
    across: [0, 0, 1, 1, 2, 2, 3],
    down: RED_WINS,
    'diagonal up': [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3],
    'diagonal down': [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3],
  })) {
    await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', columns);
    const state = await page.state();
    assert.equal(state.moves, columns.length, name);
    assert.equal(state.status, 'Orange wins!', name);
  }
});

test('three in a row is not a win, and a full column takes no more discs', async () => {
  await page.start();
  await page.drop(0, 0, 1, 1, 2);
  assert.equal((await page.state()).winning, 0);
  await page.start();
  await page.drop(6, 6, 6, 6, 6, 6, 6);
  assert.equal((await page.state()).moves, 6);
});

test('a full board is a draw', async () => {
  await page.start();
  const before = (await page.state()).score;
  assert.equal(before, '1-0-0');
  const columns = [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 2, 3, 2, 3, 3, 2, 2, 3, 2, 3, 3, 2,
    4, 5, 4, 5, 5, 4, 4, 5, 4, 5, 5, 4, 6, 6, 6, 6, 6, 6];
  await page.run(`${JSON.stringify(columns)}.forEach(play)`);
  await page.reload();
  const state = await page.state();
  assert.equal(state.moves, 42);
  assert.equal(state.status, "It's a draw!");
  assert.equal(state.score, '1-0-1');
});

test('"Take turns" swaps only after a finished game', async () => {
  await page.board({ mode: 'friend', level: '1', first: 'alternate' }, 'red', RED_WINS);
  await page.click('#restart');
  assert.equal((await page.state()).player, 'yellow');
  await page.drop(2);
  await page.click('#restart');
  assert.equal((await page.state()).player, 'yellow');
});

test('the computer replies once and ignores clicks while it thinks', async () => {
  await page.start({ mode: 'computer', level: '5' });
  await page.drop(3, 3);
  await wait(500);
  await page.drop(3);
  await page.until('moves.length >= 2');
  await wait(300);
  const state = await page.state();
  assert.equal(state.moves, 2);
  assert.equal(state.status, 'Your turn');
});

test('the computer can go first, and still moves after a refresh', async () => {
  await page.start({ mode: 'computer', level: '5', first: 'yellow' });
  await page.reload();
  await page.until('moves.length === 1');
  await wait(600);
  assert.equal((await page.state()).moves, 1);
});

test('"New game" cancels the computer\'s move', async () => {
  await page.start({ mode: 'computer', level: '5' });
  await page.drop(3);
  await page.click('#restart');
  await wait(1800);
  assert.equal((await page.state()).moves, 0);
});

// "Reset score" is in the statistics window, which opens from the home screen.
async function resetScore() {
  if (await page.run('homeEl.hidden')) await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await page.click('#open-stats');
  await page.run("document.getElementById('reset-score').scrollIntoView()");
  await page.click('#reset-score');
  const shown = await page.run("document.getElementById('stats-score').querySelector('p').innerText.replace(/\\s+/g, ' ')");
  await page.click('#close-stats');
  await page.run("history.pushState({ screen: 'game' }, ''); show('game')");
  return shown;
}

test('each level has its own score, and Reset asks first', async () => {
  const level = n => page.board({ mode: 'computer', level: n, first: 'red' }, 'red', []);
  await page.run("scores[1].red = 3; scores[2].yellow = 4; scores.friend.red = 1");
  await level('2');
  assert.equal((await page.state()).score, '0-4-0');
  await level('1');
  page.questions.length = 0;
  page.answer = false;
  assert.equal(await resetScore(), 'Score: Computer · Beginner You 3, Computer 0, draws 0');
  assert.equal((await page.state()).score, '3-0-0');
  assert.match(page.questions.at(-1), /Computer · Beginner/);
  page.answer = true;
  assert.equal(await resetScore(), 'Score: Computer · Beginner You 0, Computer 0, draws 0');
  await page.reload();
  assert.equal((await page.state()).score, '0-0-0');
  assert.equal(page.questions.length, 2);
  await resetScore();
  assert.equal(page.questions.length, 2, 'nothing to reset, so no question');
  await level('2');
  assert.equal((await page.state()).score, '0-4-0');
});

test('statistics count wins, losses, draws and streaks, for computer games only', async () => {
  const level3 = { mode: 'computer', level: '3', first: 'red' };
  const finish = async (settings, starter, columns) => {
    await page.board(settings, starter, columns.slice(0, -1));
    await page.run(`stopThinking(); play(${columns.at(-1)})`);
  };
  const DRAW = [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 2, 3, 2, 3, 3, 2, 2, 3, 2, 3, 3, 2,
    4, 5, 4, 5, 5, 4, 4, 5, 4, 5, 5, 4, 6, 6, 6, 6, 6, 6];
  await finish(level3, 'red', RED_WINS);
  await finish(level3, 'red', RED_WINS);
  assert.deepEqual(await page.run('stats[3]'), { wins: 2, losses: 0, draws: 0, streak: 2, best: 2 });
  await finish(level3, 'yellow', RED_WINS);
  await finish(level3, 'red', RED_WINS);
  await finish(level3, 'red', DRAW);
  await finish({ mode: 'friend', level: '3', first: 'red' }, 'red', RED_WINS);
  const expected = { wins: 3, losses: 1, draws: 1, streak: 0, best: 2 };
  assert.deepEqual(await page.run('stats[3]'), expected);
  await page.board(level3, 'red', []);
  await resetScore();
  await page.reload();
  assert.equal((await page.state()).score, '0-0-0');
  assert.deepEqual(await page.run('stats[3]'), expected, 'kept after Reset and a refresh');
});

test('a finished game can be replayed, and the replay changes nothing', async () => {
  // Yellow starts, so the colours must follow who really had the first turn.
  await page.board({ mode: 'friend', level: '1', first: 'yellow' }, 'yellow', RED_WINS.slice(0, -1));
  assert.equal(await page.run("document.getElementById('open-replay').hidden"), true, 'not during a game');
  await page.drop(0);
  const board = () => page.run("[...boardEl.children].map(column => [...column.children].map(cell => cell.classList.contains('red') ? 'r' : cell.classList.contains('yellow') ? 'y' : '.').join('')).join(' ')");
  const saved = () => page.run("localStorage.getItem('four-in-a-row')");
  const [endState, endBoard, endSave] = [await page.state(), await board(), await saved()];
  assert.equal(endState.status, 'Yellow wins!');

  await page.click('#open-replay');
  assert.equal((await page.state()).discs, 0);
  await page.click('#replay-back');
  assert.equal((await page.state()).status, 'Start of the game', 'nothing before the start');
  await page.click('#replay-next');
  await page.click('#replay-next');
  assert.equal((await page.state()).status, 'Move 2 of 7: Orange');
  assert.equal((await board()).split(' ').slice(0, 2).join(' '), '.....y .....r');
  assert.equal(await page.run("document.querySelectorAll('.cell.new').length"), 1, 'the disc drops in');
  await page.click('#replay-back');
  assert.equal((await page.state()).discs, 1);
  assert.equal(await page.run("document.querySelectorAll('.cell.new').length"), 0, 'going back drops nothing');
  await page.drop(4);
  assert.equal((await page.state()).moves, 7, 'the board cannot be played');
  for (let i = 0; i < 8; i++) await page.click('#replay-next');
  assert.equal((await page.state()).status, 'Move 7 of 7: Yellow');
  assert.equal((await page.state()).winning, 4);
  await page.click('#replay-back');
  await page.click('#close-replay');
  assert.deepEqual(await page.state(), endState);
  assert.equal(await board(), endBoard);

  // Leaving in the middle of a replay is safe too.
  await page.click('#open-replay');
  await page.click('#sound');
  await page.click('#sound');
  assert.equal(await saved(), endSave);
  await page.reload();
  assert.deepEqual(await page.state(), endState);
  await page.click('#open-replay');
  await page.start();
  assert.equal((await page.state()).status, "Orange's turn");
  assert.equal(await page.run("document.getElementById('hint').hidden"), false);
  await page.run('for (const key in scores) scores[key] = { red: 0, yellow: 0, draw: 0 }; save()');
});

test('the replay shows the mistake that lost the game', async () => {
  const button = () => page.run(`(() => {
    const el = document.getElementById('show-mistake');
    return el.hidden ? 'hidden' : el.getAttribute('aria-disabled') === 'true' ? 'waiting' : 'ready';
  })()`);
  // The columns, the number of the losing move, and the columns that were better.
  for (const [name, starter, columns, move, better] of [
    ['a win was not blocked', 'red', [0, 1, 0, 1, 0, 1, 0], 6, [1]],
    ['three in the middle with both ends open', 'red', [3, 3, 2, 2, 4, 1, 5], 4, [2, 5]],
    ['the same, with the colours swapped', 'yellow', [3, 3, 2, 2, 4, 1, 5], 4, [2, 5]],
  ]) {
    await page.board({ mode: 'friend', level: '1', first: starter }, starter, columns);
    const saved = await page.run('localStorage.getItem(SAVE_KEY)');
    const before = await page.state();
    await page.click('#open-replay');
    await page.until("document.getElementById('show-mistake').getAttribute('aria-disabled') === 'false'");
    await page.click('#show-mistake');
    const { status, discs } = await page.state();
    assert.equal(discs, move, name);
    const column = Number(status.match(/^Column (\d) was better$/)?.[1]);
    assert.ok(better.includes(column), `${name}: ${status}`);
    assert.deepEqual(await page.run("[...document.querySelectorAll('.column.hint')].map(el => [...boardEl.children].indexOf(el) + 1)"), [column], name);
    assert.equal(await page.run("statusEl.textContent"), `Mistake! ${status}`, 'for screen readers');
    await page.click('#replay-next');
    assert.equal(await page.run("document.querySelectorAll('.column.hint').length"), 0, 'only at the mistake');
    await page.click('#close-replay');
    assert.deepEqual(await page.state(), before);
    assert.equal(await page.run('localStorage.getItem(SAVE_KEY)'), saved);
  }

  // A mistake on the very first move can be opened too.
  await page.click('#open-replay');
  await page.run('mistake = { move: 0, better: 3 }; draw()');
  assert.equal(await button(), 'ready');
  await page.click('#show-mistake');
  assert.equal((await page.state()).discs, 1);

  // Leaving while it is still looking: nothing arrives late, and the next replay looks again.
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [3, 3, 2, 2, 4, 1, 5]);
  await page.run("document.getElementById('open-replay').click(); show('home'); show('game')");
  assert.equal(await page.run('mistake'), null);
  await page.click('#open-replay');
  await page.until('mistake?.move === 3');
  await page.run('newGame()');
  assert.equal(await page.run('mistake'), null);

  // Nobody lost a draw.
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0,
    2, 3, 2, 3, 3, 2, 2, 3, 2, 3, 3, 2, 4, 5, 4, 5, 5, 4, 4, 5, 4, 5, 5, 4, 6, 6, 6, 6, 6, 6]);
  await page.click('#open-replay');
  assert.equal(await button(), 'hidden');
});

test('giving up a computer game counts as a loss, but asks first', async () => {
  const level2 = { mode: 'computer', level: '2', first: 'red' };
  const setUp = async (settings, columns) => {
    await page.board(settings, 'red', columns);
    await page.run('stats[2] = { wins: 3, losses: 0, draws: 0, streak: 3, best: 3 }; scores[2] = { red: 3, yellow: 0, draw: 0 }; draw()');
    page.questions.length = 0;
  };
  const lost = { wins: 3, losses: 1, draws: 0, streak: 0, best: 3 };

  await setUp(level2, [0, 1, 2, 3]);
  page.answer = false;
  await page.click('#restart');
  assert.match(page.questions[0], /Novice.*counts as a loss/);
  assert.equal((await page.state()).moves, 4, 'keep playing');
  assert.equal(await page.run('stats[2].streak'), 3);
  page.answer = true;
  await page.click('#restart');
  assert.equal((await page.state()).moves, 0);
  assert.equal((await page.state()).score, '3-1-0');
  await page.reload();
  assert.deepEqual(await page.run('stats[2]'), lost, 'kept after a refresh');

  // "Play" on the home screen, with another level chosen: the loss belongs to the old level.
  await setUp(level2, [0, 1, 2, 3]);
  const level3 = await page.run('stats[3]');
  await page.start({ mode: 'computer', level: '3' });
  assert.equal(page.questions.length, 1);
  assert.deepEqual(await page.run('stats[2]'), lost);
  assert.deepEqual(await page.run('stats[3]'), level3);

  // No question at the very start, or after the game.
  for (const [settings, columns] of [[level2, [0, 1]], [level2, RED_WINS]]) {
    await setUp(settings, columns);
    await page.click('#restart');
    assert.equal((await page.state()).moves, 0);
    assert.equal(page.questions.length, 0);
    assert.equal(await page.run('stats[2].streak'), 3);
  }
  await page.run('for (const key in scores) scores[key] = { red: 0, yellow: 0, draw: 0 }; save()');
});

test('a loss is counted once if the computer wins while the game asks', async () => {
  await page.board({ mode: 'computer', level: '2', first: 'red' }, 'red', [6, 0, 6, 0, 5, 0, 5]);
  await page.run('stopThinking(); stats[2] = emptyStats(); scores[2] = { red: 0, yellow: 0, draw: 0 }');
  page.answer = null;
  await page.click('#restart');
  await page.run('play(0)');  // the computer's fourth in a row
  page.answer = true;
  assert.equal((await page.state()).status, 'Computer wins!');
  await page.click('#ask-yes');
  await page.until('moves.length === 0');
  assert.deepEqual(await page.run('stats[2]'), { wins: 0, losses: 1, draws: 0, streak: 0, best: 0 });
  await page.run('for (const key in scores) scores[key] = { red: 0, yellow: 0, draw: 0 }; save()');
});

test('an unfinished two-player game is not replaced without asking', async () => {
  const friend = { mode: 'friend', level: '2', first: 'red' };
  const score = () => page.run('JSON.stringify([scores, stats])');
  const before = await score();
  await page.board(friend, 'red', [0, 1, 2, 3]);
  page.questions.length = 0;
  page.answer = false;
  await page.click('#restart');
  assert.match(page.questions[0], /two-player game will be lost/);
  assert.equal((await page.state()).moves, 4, 'keep playing');
  // "Play" on the home screen asks too.
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await page.click('#start');
  assert.equal(page.questions.length, 2);
  assert.equal((await page.state()).screen, 'home');
  assert.equal((await page.state()).moves, 4);
  page.answer = true;
  await page.click('#start');
  await page.until('!gameEl.hidden');
  assert.equal((await page.state()).moves, 0);
  assert.equal(await score(), before, 'nobody wins or loses');

  // No question at the very start, or after the game.
  page.questions.length = 0;
  for (const columns of [[0, 1, 2], RED_WINS]) {
    await page.board(friend, 'red', columns);
    await page.click('#restart');
    assert.equal((await page.state()).moves, 0);
  }
  assert.equal(page.questions.length, 0);
});

test('a save from the first version still loads', async () => {
  await page.run(`localStorage.setItem('four-in-a-row', JSON.stringify({
    mode: 'computer', level: '4', first: 'yellow', starter: 'yellow', moves: [3, 3],
    scores: { friend: { red: 2, yellow: 1, draw: 0 }, 4: { red: 0, yellow: 7, draw: 0 } } }))`);
  await page.reload();
  await page.until('moves.length === 3');
  const state = await page.state();
  assert.equal(state.level, '4');
  assert.equal(state.score, '0-7-0');
  assert.equal(state.sound, true);
  assert.deepEqual(await page.run('stats[4]'), { wins: 0, losses: 7, draws: 0, streak: 0, best: 0 },
    'statistics start from the old scores');
  assert.deepEqual(await page.run('hintsUsed'), { red: 0, yellow: 0 });
});

test('damaged saves start a new game', async () => {
  for (const save of ['{oops', 'null', '5',
    '{"mode":"x","level":"9","moves":[99,"a"],"scores":{"friend":{"red":-4}},"sound":"x","stats":{"1":{"wins":-2,"best":"x"},"2":null},"hintsUsed":7}']) {
    await page.run(`localStorage.setItem('four-in-a-row', ${JSON.stringify(save)})`);
    await page.reload();
    const state = await page.state();
    assert.equal(state.moves, 0, save);
    assert.equal(state.status, "Orange's turn", save);
    assert.equal(state.score, '0-0-0', save);
    assert.equal(await page.run('Object.values(stats).every(level => Object.values(level).every(n => n === 0))'), true, save);
  }
});
