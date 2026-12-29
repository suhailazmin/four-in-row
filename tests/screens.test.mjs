// Splash, home screen, layout, sound and accessibility.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { openGame, wait } from './browser.mjs';

let page;
before(async () => { page = await openGame(); await page.skipSplash(); });
after(async () => { await page.close(); assert.deepEqual(page.errors, []); });

// If a test stops with a window open, do not let that break the next ones.
beforeEach(() => page.run("askEl.close(); itemsEl.close(); statsEl.close(); helpEl.close(); document.body.style.fontFamily = ''"));

const hasSplash = () => page.run("!!document.getElementById('splash')");
const newVisit = () => page.load();
const VS_EXPERT = { mode: 'computer', level: '5', first: 'red' };

test('the splash shows on opening, leaves by itself, and not on refresh', async () => {
  await newVisit();
  assert.equal(await hasSplash(), true);
  await page.skipSplash();
  assert.equal((await page.state()).screen, 'home');
  await page.reload();
  assert.equal(await hasSplash(), false);
  await newVisit();
  await page.click('#splash');
  assert.equal(await hasSplash(), false);
});

test('it works when index.html is opened directly from a folder', async () => {
  await page.load(new URL('../index.html', import.meta.url).href);
  await page.skipSplash();
  await page.start();
  await page.drop(3);
  assert.equal((await page.state()).discs, 1);
  // Browsers block background workers here, so the computer must think the old way.
  await page.start({ mode: 'computer', level: '4' });
  await page.drop(3);
  await page.until('moves.length === 2');
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [3, 3, 2, 2, 4, 1, 5]);
  await page.click('#open-replay');
  await page.until('mistake?.move === 3');
  await newVisit();
  await page.skipSplash();
});

test('the page does not freeze while Expert thinks', async () => {
  await page.start(VS_EXPERT);
  await page.run(`window.longest = 0; window.last = performance.now();
    window.ticker = setInterval(() => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; }, 10); 0`);
  await page.drop(3);
  await page.until('moves.length === 2');
  const longest = await page.run('clearInterval(ticker), longest');
  assert.equal(await page.run('canUseWorker'), true);
  assert.ok(longest < 500, `frozen for ${Math.round(longest)} ms`);
});

test('a hint shows a good column for the player whose turn it is', async () => {
  const friend = { mode: 'friend', level: '1', first: 'red' };
  // Red must block column 4, then red can win there. Then the same for yellow.
  for (const [name, starter, columns, best] of [
    ['red wins', 'red', [0, 6, 1, 6, 2, 6], 3],
    ['yellow blocks', 'red', [0, 6, 1, 6, 2], 3],
    ['yellow wins', 'yellow', [0, 6, 1, 6, 2, 5], 3],
  ]) {
    await page.board(friend, starter, columns);
    await page.click('#hint');
    await page.until("typeof hint === 'number'");
    assert.equal(await page.run('hint'), best, name);
    assert.equal((await page.state()).status, `Hint: column ${best + 1}`);
    assert.equal(await page.run("[...boardEl.children].findIndex(column => column.classList.contains('hint'))"), best);
    assert.equal((await page.state()).moves, columns.length, 'a hint does not play');
  }
  await page.drop(5);
  assert.equal(await page.run("hint === null && !document.querySelector('.column.hint')"), true);
});

test('each player gets three hints per game, and a refresh does not give more', async () => {
  const label = () => page.run("'Hint ' + document.getElementById('hints-left').textContent");
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', []);
  assert.equal(await label(), 'Hint 3');
  // Close to the end the answers are quick, so use a nearly full board.
  await page.run('for (const col of [0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 2, 3, 2, 3, 3, 2, 2, 3, 2, 3, 3, 2, 4, 5, 4, 5]) place(col); update()');
  for (const left of [2, 1, 0]) {
    await page.click('#hint');
    await page.until("typeof hint === 'number'");
    assert.equal(await label(), `Hint ${left}`);
    if (left === 1) await page.reload(); else await page.run('hint = null; draw()');
    assert.equal(await label(), `Hint ${left}`);
  }
  await page.click('#hint');
  assert.equal(await page.run('hint'), null, 'no hints left');
  await page.drop(5);
  assert.equal(await label(), 'Hint 3', 'the other player has their own');
  await page.click('#restart');
  assert.equal(await label(), 'Hint 3');
});

for (const font of ['', 'Verdana']) test(`the statistics window shows every level, fits, and asks before clearing${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await page.run('stats[5] = { wins: 1888, losses: 944, draws: 0, streak: 188, best: 1888 }; stats[1] = emptyStats()');
  for (const [width, height] of [[320, 568], [568, 320], [900, 760]]) {
    await page.size(width, height);
    await page.click('#open-stats');
    const { rows, box, cut } = await page.run(`({
      rows: [...document.querySelectorAll('#stats-rows tr')].map(row => [...row.cells].map(cell => cell.textContent)),
      box: statsEl.getBoundingClientRect().toJSON(),
      cut: statsEl.querySelector('.scroll').scrollWidth > statsEl.querySelector('.scroll').clientWidth,
    })`);
    assert.equal(rows.length, 5);
    assert.deepEqual(rows[0], ['Beginner', '0', '–', '0', '0']);
    assert.deepEqual(rows[4], ['Expert', '2832', '67%', '188', '1888']);
    assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, `${width}x${height}`);
    assert.equal(cut, false, `cut off at ${width}x${height}`);
    await page.click('#close-stats');
  }
  await page.click('#open-stats');
  await page.run("document.getElementById('clear-stats').scrollIntoView()");
  page.answer = false;
  await page.click('#clear-stats');
  assert.equal(await page.run('stats[5].wins'), 1888);
  page.answer = true;
  await page.click('#clear-stats');
  assert.equal(await page.run('stats[5].wins'), 0);
  await page.click('#close-stats');
  await page.run("document.body.style.fontFamily = ''");
});

test('playing, or leaving, cancels a hint that is still being worked out', async () => {
  await page.start();
  await page.click('#hint');
  assert.equal((await page.state()).status, 'Looking for a hint…');
  await page.drop(0);
  await wait(1400);
  assert.equal((await page.state()).status, "Yellow's turn");
  await page.click('#hint');
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await page.click('#continue');
  assert.equal((await page.state()).status, "Yellow's turn");
});

test('there are no hints on the computer\'s turn or after the game', async () => {
  await page.start({ mode: 'computer', level: '1', first: 'yellow' });
  await page.click('#hint');
  assert.equal(await page.run('hint'), null);
  await page.until('moves.length === 1');
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
  await page.click('#hint');
  assert.equal(await page.run('hint'), null);
});

test('home choices do nothing until Play, and Continue keeps the old settings', async () => {
  await page.start(VS_EXPERT);
  await page.drop(3);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await wait(1800);
  let state = await page.state();
  assert.equal(state.moves, 1, 'the computer waits while you are on the home screen');
  assert.equal(state.canContinue, true);
  await page.run("choices.mode.value = 'friend'; setupEl.dispatchEvent(new Event('change'))");
  await page.click('#continue');
  await page.until('moves.length === 2');
  state = await page.state();
  assert.equal(state.mode, 'computer');
  assert.equal(state.screen, 'game');
});

test('refresh stays in the game, and Back goes home', async () => {
  await page.reload();
  assert.equal((await page.state()).screen, 'game');
  await page.run('history.back()');
  await page.until('!homeEl.hidden');
  await page.run('history.forward()');
  await page.until('homeEl.hidden');
});

test('every level can be chosen by its name', async () => {
  await page.board(VS_EXPERT, 'red', []);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  for (let level = 1; level <= 5; level++) {
    await page.click(`#level-choice label:nth-child(${level})`);
    const { chosen, shown, name } = await page.run(`({
      chosen: choices.level.value,
      shown: document.querySelector('#level-choice label:has(:checked)').innerText.trim(),
      name: levelName(${level}),
    })`);
    assert.equal(chosen, String(level));
    assert.equal(shown, name, 'the same name as in the game and in Stats');
  }
});

test('a finished game cannot be continued', async () => {
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  assert.equal((await page.state()).canContinue, false);
});

for (const font of ['', 'Verdana']) test(`"How to play" opens from home, fits, and closes without changing the game${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [3, 3]);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  const saved = await page.run('localStorage.getItem(SAVE_KEY)');
  for (const [width, height] of [[320, 568], [360, 640], [568, 320], [900, 760]]) {
    await page.size(width, height);
    await page.click('#open-help');
    const size = `${width}x${height}`;
    const { open, box, cut, reachable } = await page.run(`(() => {
      const scroll = helpEl.querySelector('.scroll');
      const result = { open: helpEl.open, box: helpEl.getBoundingClientRect().toJSON(), cut: scroll.scrollWidth > scroll.clientWidth };
      scroll.scrollTop = scroll.scrollHeight;  // the last line can be read too
      result.reachable = scroll.querySelector('ul:last-child').getBoundingClientRect().bottom <= result.box.bottom;
      return result;
    })()`);
    assert.deepEqual({ open, cut, reachable }, { open: true, cut: false, reachable: true }, size);
    assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, size);
    await page.click('#close-help');
    assert.equal(await page.run('helpEl.open'), false, size);
  }
  // Every small board shows four in a row, and Escape closes the window too.
  assert.deepEqual(await page.run("[...document.querySelectorAll('#examples div')].map(board => board.querySelectorAll('.red').length)"), [4, 4, 4]);
  await page.click('#open-help');
  await page.press('Escape', 27);
  await page.until('!helpEl.open');
  assert.equal(await page.run('document.activeElement.id'), 'open-help', 'keyboard players keep their place');
  assert.equal(await page.run('localStorage.getItem(SAVE_KEY)'), saved);
});

for (const font of ['', 'Verdana']) test(`the "Are you sure?" box fits, and only its own button means yes${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  const isOpen = () => page.run('askEl.open');
  page.answer = null;  // this test answers by itself
  try {
    for (const [width, height] of [[320, 568], [568, 320], [900, 760]]) {
      await page.size(width, height);
      await page.board({ mode: 'computer', level: '3', first: 'red' }, 'red', [0, 1, 2, 3]);
      await page.click('#restart');
      const { box, cut, focus } = await page.run(`({
        box: askEl.getBoundingClientRect().toJSON(),
        cut: [askEl, ...askEl.querySelectorAll('*')].some(el => el.scrollWidth > el.clientWidth),
        focus: document.activeElement.id,
      })`);
      assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, `${width}x${height}`);
      assert.equal(cut, false, `cut off at ${width}x${height}`);
      assert.equal(focus, 'ask-no', 'Enter by accident is safe');
      await page.press('5', 53);
      assert.equal((await page.state()).moves, 4, 'the board cannot be played');
      await page.press('Escape', 27);
      await page.until('!askEl.open');
      await wait(50);
      assert.equal((await page.state()).moves, 4, 'Escape means no');
      assert.equal(await page.run('document.activeElement.id'), 'restart', 'the focus returns');
    }
    // Going back closes the box, and keeps the game.
    await page.click('#restart');
    await page.run('history.back()');
    await page.until('!homeEl.hidden');
    assert.equal(await isOpen(), false);
    await wait(50);
    assert.equal((await page.state()).moves, 4);
  } finally {
    page.answer = true;
    await page.run("document.body.style.fontFamily = ''");
  }
});

test('"Play" becomes a quieter "New game" when there is a game to continue', async () => {
  const start = () => page.run(`(() => {
    const button = document.getElementById('start');
    const color = getComputedStyle(button).backgroundColor;
    return [button.innerText.trim(), button.querySelector('use').getAttribute('href'),
      color === getComputedStyle(document.querySelector('.tabs label:has(:checked)')).backgroundColor ? 'bold' : 'quiet'].join(' ');
  })()`);
  const goHome = async columns => {
    await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', columns);
    await page.click('#home-button');
    await page.until('!homeEl.hidden');
  };
  await goHome([3]);
  assert.equal(await start(), 'New game #i-again quiet');
  await page.reload();
  assert.equal(await start(), 'New game #i-again quiet', 'also after a refresh');
  for (const columns of [[], [0, 1, 0, 1, 0, 1, 0]]) {
    await goHome(columns);
    assert.equal(await start(), 'Play #i-play bold');
  }
});

for (const font of ['', 'Verdana']) test(`both screens fit without scrolling and names are not cut off${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  await page.run('for (const key in scores) scores[key] = { red: 88, yellow: 88, draw: 88 }');
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [375, 667], [390, 685], [460, 800],
    [568, 320], [640, 360], [844, 390], [900, 700], [1280, 720]]) {
    await page.size(width, height);
    for (const screen of ['home', 'game']) {
      await page.board({ mode: 'computer', level: '3', first: 'red' }, 'red', [3, 3]);
      await page.run(`show('${screen}')`);
      const { wide, tall, cut } = await page.run(`({
        wide: document.documentElement.scrollWidth - innerWidth,
        tall: document.documentElement.scrollHeight - innerHeight,
        cut: [...document.querySelectorAll('.player span, .tabs span, #buttons span, #more button')].some(text => text.scrollWidth > text.clientWidth || text.scrollWidth > text.parentElement.clientWidth)
          || [...document.querySelectorAll('.tabs')].some(tabs => tabs.scrollWidth > tabs.clientWidth),
      })`);
      assert.ok(wide <= 0, `${screen} ${width}x${height} is ${wide}px too wide`);
      assert.ok(tall <= 0, `${screen} ${width}x${height} is ${tall}px too tall`);
      assert.equal(cut, false, `names cut off at ${width}x${height}`);
    }
  }
  await page.size(900, 760);
  await page.run("document.body.style.fontFamily = ''");
});

for (const font of ['', 'Verdana']) test(`the replay controls fit, and the board keeps its place${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  for (const [width, height] of [[320, 568], [360, 640], [390, 664], [568, 320], [640, 360], [844, 390], [900, 760]]) {
    await page.size(width, height);
    await page.board({ mode: 'computer', level: '3', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
    const board = () => page.run('JSON.stringify(boardEl.getBoundingClientRect())');
    const before = await board();
    await page.click('#open-replay');
    await page.click('#replay-next');
    const size = `${width}x${height}`;
    for (const shown of ['a move', 'the mistake']) {
      if (shown === 'the mistake') {
        await page.until('mistake?.move === 5');
        await page.click('#show-mistake');
      }
      assert.equal(await board(), before, `the board moved at ${size}, ${shown}`);
      assert.deepEqual(await page.run(`({
      wide: document.documentElement.scrollWidth > innerWidth, tall: document.documentElement.scrollHeight > innerHeight,
      cut: [...document.querySelectorAll('#replay-controls, #replay-controls span, #status')].some(el => el.scrollWidth > el.clientWidth),
      slider: document.getElementById('replay-move').offsetWidth >= 70,
    })`), { wide: false, tall: false, cut: false, slider: true }, `${size}, ${shown}`);
    }
  }
  await page.size(900, 760);
});

test('players can type names, which are used everywhere and remembered', async () => {
  await page.start();
  await page.drop(3);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  const type = (color, text) => page.run(`(() => {
    const input = document.getElementById('name-${color}');
    input.focus();
    input.value = ${JSON.stringify(text)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await type('red', ' Ali ');
  await type('yellow', '<b>Sara</b>');
  await page.press('Enter', 13);
  assert.equal((await page.state()).screen, 'home', 'Enter does not start a new game');
  assert.equal(await page.run("document.getElementById('first-red').textContent"), 'Ali');
  await page.reload();
  assert.equal(await page.run("document.getElementById('name-red').value"), 'Ali');
  await page.click('#continue');
  assert.equal((await page.state()).status, "<b>Sara</b>'s turn");
  assert.equal(await page.run("document.getElementById('red-name').textContent"), 'Ali');
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
  assert.equal((await page.state()).status, 'Ali wins!');
  // Computer games do not use the names, and have no boxes for them.
  await page.board({ mode: 'computer', level: '1', first: 'red' }, 'red', []);
  assert.equal(await page.run("document.getElementById('red-name').textContent"), 'You');
  await page.run("show('home')");
  assert.equal(await page.run("document.getElementById('name-choice').hidden"), true);
  // Damaged names in a save are ignored, and empty ones show the disc name.
  await page.run(`localStorage.setItem('four-in-a-row', '{"names":{"red":7,"yellow":"  "}}')`);
  await page.reload();
  await page.start();
  assert.equal((await page.state()).status, "Orange's turn");
});

test('long names do not break the layout', async () => {
  for (const [width, height] of [[320, 568], [390, 664], [568, 320], [640, 360], [900, 760]]) {
    await page.size(width, height);
    await page.run("names = { red: 'WWWWWWWWWWWW', yellow: 'Mary Ann Lee' }");
    await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
    for (const [screen, columns] of [['game', [0, 1, 0, 1, 0, 1, 0]], ['home', [3]]]) {
      await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', columns);
      await page.run(`show('${screen}')`);
      assert.deepEqual(await page.run('[document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight]'),
        [true, true], `${screen} ${width}x${height}`);
    }
  }
  await page.run("names = { red: '', yellow: '' }");
});

test('the cat follows the game, and a win is celebrated', async () => {
  const cat = () => page.run("document.getElementById('cat').getAttribute('class')");
  const party = () => page.run("!!document.getElementById('confetti')");
  const look = () => page.run("document.getElementById('cat').style.getPropertyValue('--look')");
  const almost = [0, 1, 0, 1, 0, 1];
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', []);
  await page.drop(0);
  const left = await look();
  await page.drop(6);
  assert.notEqual(await look(), left, 'it looks at the newest disc');
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', almost);
  assert.equal(await cat(), '');
  await page.run('play(0)');
  assert.deepEqual([await cat(), await party()], ['happy', true]);
  await page.until("!document.getElementById('confetti')");
  await page.board(VS_EXPERT, 'yellow', almost);
  await page.run('play(0)');
  assert.deepEqual([await cat(), await party()], ['asleep', false], 'the computer won');
  await page.click('#restart');
  assert.equal(await cat(), '');
  // The cat lives only in the Classic room.
  await page.run("items = { ...items, theme: 'ocean' }; applyItems()");
  assert.equal(await page.run("getComputedStyle(document.getElementById('cat')).display"), 'none');
  await page.run("items = { ...items, theme: 'classic' }; applyItems()");
});

test('in a game on a tall phone, the cat sits on the board', async () => {
  const game = { mode: 'computer', level: '3', first: 'red' };
  const place = () => page.run(`(() => {
    const box = el => el.getBoundingClientRect();
    const cat = document.getElementById('cat'), body = box(cat.querySelector('.fur'));
    return {
      onBoard: gameEl.contains(cat) && Math.abs(body.bottom - box(boardEl).top) < 2,
      clear: box(cat.querySelector('.head')).top >= box(statusEl).bottom,
      fits: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
    };
  })()`);
  for (const font of ['', 'Verdana']) {
    await page.run(`document.body.style.fontFamily = '${font}'`);
    for (const [width, height] of [[320, 720], [375, 720], [400, 740], [390, 844], [430, 766], [520, 842]]) {
      await page.size(width, height);
      await page.board(game, 'red', [3, 3]);
      assert.deepEqual(await place(), { onBoard: true, clear: true, fits: true }, `${width}x${height} ${font}`);
    }
  }
  // At the top of its jump, it does not cover the message.
  await page.run("document.getElementById('cat').setAttribute('class', 'happy')");
  assert.equal(await page.run(`(() => {
    const jump = document.getAnimations().find(animation => animation.animationName === 'jump');
    jump.pause();
    jump.currentTime = 350 + 550 * .45;
    return document.querySelector('#cat .head').getBoundingClientRect().top >= statusEl.getBoundingClientRect().bottom;
  })()`), true);
  // It goes back to the room on the home screen, and stays there on other screens.
  await page.run("show('home')");
  assert.equal((await place()).onBoard, false);
  await page.run("show('game')");
  assert.equal((await place()).onBoard, true);
  for (const [width, height] of [[390, 664], [844, 390], [900, 760]]) {
    await page.size(width, height);
    await page.until("!gameEl.contains(document.getElementById('cat'))");
    assert.equal((await place()).fits, true, `${width}x${height}`);
  }
  // Other themes have no cat, so they keep no room for it.
  await page.size(390, 844);
  await page.until("gameEl.contains(document.getElementById('cat'))");
  await page.run("items = { ...items, theme: 'ocean' }; applyItems()");
  assert.equal((await place()).onBoard, false);
  await page.run("items = { ...items, theme: 'classic' }; applyItems()");
  assert.equal((await place()).onBoard, true);
  await page.size(900, 760);
});

test('discs have different symbols, and the landing space is previewed', async () => {
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [3, 3]);
  const image = color => page.run(`getComputedStyle(document.querySelector('.cell.${color}'), '::before').backgroundImage`);
  assert.match(await image('red'), /svg/);
  assert.match(await image('yellow'), /svg/);
  assert.notEqual(await image('red'), await image('yellow'));
  // With the keyboard, because some computers that run the tests have no mouse.
  await page.run('boardEl.children[2].focus()');
  await page.press('Tab', 9);
  assert.equal(await page.run(`getComputedStyle(
    document.querySelector('.column:nth-child(4) .cell:nth-child(4)'), '::before').opacity`), '0.4');
});

test('the newest disc is marked, also after a refresh and "Continue"', async () => {
  const marked = () => page.run(`[...document.querySelectorAll('.cell.newest')].map(cell =>
    [[...boardEl.children].indexOf(cell.parentNode), [...cell.parentNode.children].indexOf(cell)].join()).join(' ')`);
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', []);
  assert.equal(await marked(), '');
  await page.drop(3);
  assert.equal(await marked(), '3,5');
  await page.drop(3);
  assert.equal(await marked(), '3,4');
  assert.match(await page.run("getComputedStyle(document.querySelector('.cell.newest')).boxShadow"), /255, 255, 255/);
  await page.reload();
  assert.equal(await marked(), '3,4');
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await page.click('#continue');
  assert.equal(await marked(), '3,4');
  assert.equal(await page.run("document.querySelectorAll('.cell.new').length"), 0, 'it does not drop again');
});

test('the win message is not cut off at the bottom', async () => {
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
  assert.equal((await page.state()).status, 'Orange wins!');
  assert.equal(await page.run('getComputedStyle(statusEl).overflowY'), 'visible');
});

test('a finger can aim before dropping', async () => {
  const column = n => `.column:nth-child(${n + 1})`;
  const aimed = () => page.run("[...boardEl.children].flatMap((column, c) => column.classList.contains('aim') ? c : []).join()");
  const played = () => page.run('moves.join()');
  const friend = { mode: 'friend', level: '1', first: 'red' };
  await page.board(friend, 'red', []);

  // Slide from one column to another: only the last one gets a disc, and only when lifting.
  await page.finger('touchStart', column(1));
  assert.equal(await aimed(), '1');
  await page.finger('touchMove', column(4));
  assert.equal(await aimed(), '4');
  assert.equal(await page.run("getComputedStyle(document.querySelector('.column.aim .next'), '::before').opacity"), '0.6');
  assert.equal(await played(), '');
  await page.finger('touchEnd');
  assert.equal(await aimed(), '');
  assert.equal(await played(), '4');

  // A quick tap drops one disc, not two.
  await page.finger('touchStart', column(2));
  await page.finger('touchEnd');
  await wait(400);
  assert.equal(await played(), '4,2');

  // Sliding off the board cancels, and so does a second finger, even after one is lifted.
  await page.finger('touchStart', column(3));
  await page.finger('touchMove', '#status');
  assert.equal(await aimed(), '');
  await page.finger('touchEnd');
  await page.finger('touchStart', column(3));
  await page.finger('touchStart', column(3), column(5));
  await page.finger('touchEnd', column(3));
  await page.finger('touchMove', column(1));
  assert.equal(await aimed(), '');
  await page.finger('touchEnd');
  assert.equal(await played(), '4,2');

  // A full column cannot be chosen, but the finger can start there.
  await page.board(friend, 'red', [0, 0, 0, 0, 0, 0]);
  await page.finger('touchStart', column(0));
  assert.equal(await aimed(), '');
  await page.finger('touchMove', column(1));
  assert.equal(await aimed(), '1');
  await page.finger('touchEnd');
  assert.equal(await played(), '0,0,0,0,0,0,1');

  // Not on the computer's turn, and leaving the game cancels.
  await page.board({ ...friend, mode: 'computer' }, 'yellow', []);
  await page.run('stopThinking()');
  await page.finger('touchStart', column(3));
  assert.equal(await aimed(), '');
  await page.finger('touchEnd');
  assert.equal(await played(), '');
  await page.board(friend, 'red', []);
  await page.finger('touchStart', column(3));
  await page.run("show('home'); show('game')");
  await page.finger('touchEnd');
  assert.equal(await played(), '');
});

// Pretend the device changes to 'light' or 'dark', and wait until the page has heard about it.
// Do not look at darkDevice.matches here: that makes the browser skip its "change" event.
const setDevice = async mode => {
  await page.device({ 'prefers-color-scheme': mode });
  await page.run('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))).then(() => 0)');
};

test('dark mode follows the device', async () => {
  const color = () => page.run('getComputedStyle(document.body).backgroundColor');
  await setDevice('light');
  const light = await color();
  await setDevice('dark');
  assert.notEqual(await color(), light);
  await page.device({});
});

test('the sun and moon button switches light and dark, and is remembered', async () => {
  const look = () => page.run(`[getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).colorScheme,
    document.querySelector('meta[name="theme-color"]').content, document.getElementById('shade').getAttribute('aria-pressed')].join(' ')`);
  const LIGHT = 'rgb(248, 250, 252) light #f8fafc false', DARK = 'rgb(15, 23, 42) dark #0f172a true';
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [3]);
  await page.click('#home-button');  // not show('home'), or the Back history is wrong for later tests
  await page.until('!homeEl.hidden');
  await setDevice('light');
  assert.equal(await look(), LIGHT);
  await page.click('#shade');
  assert.equal(await look(), DARK);
  await page.reload();
  assert.equal(await look(), DARK, 'after a refresh');
  assert.equal(await page.run('moves.length'), 1, 'the game is kept');
  await setDevice('dark');
  await setDevice('light');
  assert.equal(await look(), DARK, 'the device does not change a choice');
  // Back to what the device uses: it follows the device again.
  await page.click('#shade');
  assert.equal(await look(), LIGHT);
  assert.equal(await page.run('shade'), '');
  await setDevice('dark');
  assert.equal(await look(), DARK);
  // Other themes have fixed colours, so there is nothing to switch.
  await page.run("items.theme = 'ocean'; applyItems()");
  assert.equal(await page.run("document.getElementById('shade').hidden"), true);
  await page.run("items.theme = 'classic'; applyItems()");
  // A damaged choice in a save is ignored.
  await page.run(`localStorage.setItem(SAVE_KEY, '{"shade":"pink"}')`);
  await page.reload();
  assert.equal(await page.run('shade'), '');
  await page.device({});
});

for (const font of ['', 'Verdana']) test(`the sun and moon button covers nothing on the home screen, to fit every size${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [460, 800], [568, 320], [640, 360], [844, 390], [900, 760], [1280, 720]]) {
    await page.size(width, height);
    for (const mode of ['friend', 'computer']) {
      await page.board({ mode, level: '1', first: 'red' }, 'red', [3, 3]);
      await page.click('#home-button');
      await page.until('!homeEl.hidden');
      assert.deepEqual(await page.run(`(() => {
        const a = document.getElementById('shade').getBoundingClientRect();
        return [...document.querySelectorAll('#home .logo, #home h1, #continue, .box, #more button')].filter(el => {
          const b = el.getBoundingClientRect();
          return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        }).map(el => el.id || el.className || el.tagName);
      })()`), [], `${width}x${height} ${mode}`);
    }
  }
  await page.size(900, 760);
});

test('sound plays for each result, and the button turns it off and is remembered', async () => {
  // Count the notes and vibrations instead of listening to them.
  const listen = () => page.run(`window.notes = 0; window.buzzes = 0;
    if (!window.realTone) {
      window.realTone = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () { notes++; return realTone.call(this); };
      navigator.vibrate = () => { buzzes++; return true; };
    }`);
  const friend = { mode: 'friend', level: '1', first: 'red' };
  const heard = async (settings, starter, columns) => {
    await page.board(settings, starter, columns.slice(0, -1));
    await page.run('clearTimeout(timer)');
    await listen();
    await page.run(`play(${columns.at(-1)})`);
    return page.run('[notes, buzzes]');
  };
  await page.start();
  assert.deepEqual(await heard(friend, 'red', [3]), [1, 1], 'a disc');
  assert.deepEqual(await heard(friend, 'red', [0, 1, 0, 1, 0, 1, 0]), [5, 1], 'a win');
  assert.deepEqual(await heard(VS_EXPERT, 'yellow', [0, 1, 0, 1, 0, 1, 0]), [4, 1], 'a loss');
  assert.equal(await page.run('audio.state'), 'running');

  const pressed = () => page.run("document.getElementById('sound').getAttribute('aria-pressed')");
  assert.equal(await pressed(), 'true');
  await page.click('#sound');
  assert.equal(await pressed(), 'false');
  assert.deepEqual(await heard(friend, 'red', [3]), [0, 0], 'muted');
  await page.reload();
  assert.equal((await page.state()).sound, false);
  await page.click('#sound');
});

test('the game still works if sound is broken', async () => {
  await page.start();
  await page.run("audio = undefined; AudioContext = function () { throw new Error('no sound'); }");
  await page.drop(3, 4);
  assert.equal((await page.state()).moves, 2);
  await page.reload();
});

test('keyboard players keep their place, and columns are described', async () => {
  await page.start({ mode: 'computer', level: '1' });
  await page.run('boardEl.children[2].focus()');
  await page.press('Enter', 13);
  await page.until('moves.length === 2');
  assert.equal(await page.run('[...boardEl.children].indexOf(document.activeElement)'), 2);
  assert.match(await page.run("boardEl.children[2].getAttribute('aria-label')"), /^Column 3, from bottom: Orange/);
  assert.equal(await page.run("document.getElementById('status').getAttribute('role')"), 'status');
});

test('keys 1 to 7 drop a disc, and the arrows move between columns', async () => {
  const friend = { mode: 'friend', level: '1', first: 'red' };
  const played = () => page.run("moves.join('')");
  const focused = () => page.run('[...boardEl.children].indexOf(document.activeElement)');
  const right = () => page.press('ArrowRight', 39), left = () => page.press('ArrowLeft', 37);

  await page.board(friend, 'red', []);
  await page.press('1', 49);
  await page.press('7', 55);
  await page.press('8', 56);
  await page.press('0', 48);
  assert.equal(await played(), '06');
  await page.run("dispatchEvent(new KeyboardEvent('keydown', { key: '2', repeat: true })); dispatchEvent(new KeyboardEvent('keydown', { key: '2', ctrlKey: true }))");
  assert.equal(await played(), '06', 'not when held down, or with Ctrl');

  // Column 5 is full, so the arrows skip it.
  await page.board(friend, 'red', [4, 4, 4, 4, 4, 4]);
  await page.run('document.activeElement.blur()');
  await right();
  assert.equal(await focused(), 3, 'starts in the middle');
  await right();
  assert.equal(await focused(), 5);
  await right();
  await right();
  assert.equal(await focused(), 6, 'stops at the edge');
  await left();
  await left();
  assert.equal(await focused(), 3);
  await page.press('Enter', 13);
  await page.press('5', 53);
  assert.equal(await played(), '4444443', 'a full column takes no more discs');

  // Not on the computer's turn, in a window, after the game, or on the home screen.
  await page.start(VS_EXPERT);
  await page.press('4', 52);
  await page.press('4', 52);
  assert.equal(await played(), '3');
  await page.until('moves.length === 2');
  await page.run('openItems()');
  await page.press('1', 49);
  await page.run('itemsEl.close()');
  assert.equal((await page.state()).moves, 2);
  await page.board(friend, 'red', [0, 1, 0, 1, 0, 1, 0]);
  await page.press('4', 52);
  await right();
  assert.equal((await page.state()).moves, 7);
  await page.board(friend, 'red', [3]);
  await page.click('#home-button');
  await page.until('!homeEl.hidden');
  await page.run("document.getElementById('name-red').focus()");
  await page.press('1', 49);
  assert.equal(await played(), '3');
});

test('screen readers hear where the computer played', async () => {
  const heard = () => page.run("document.getElementById('status').textContent");
  await page.start({ mode: 'computer', level: '1' });
  assert.equal(await heard(), 'Your turn');
  await page.press('4', 52);
  assert.equal(await heard(), 'Computer is thinking…');
  await page.until('moves.length === 2');
  const column = await page.run('moves[1] + 1');
  assert.equal(await heard(), `Computer played column ${column}. Your turn`);
  assert.ok(await page.run("document.getElementById('spoken').offsetWidth") <= 1, 'it is not shown on the screen');
  // Drawing the same thing again must not make screen readers repeat it.
  assert.equal(await page.run(`(() => {
    const watcher = new MutationObserver(() => {});
    watcher.observe(statusEl, { childList: true, subtree: true, characterData: true });
    draw();
    return watcher.takeRecords().length;
  })()`), 0);
  await page.board({ mode: 'computer', level: '1', first: 'yellow' }, 'yellow', [0, 1, 0, 1, 0, 1, 0]);
  assert.equal(await heard(), 'Computer played column 1. Computer wins!');
  await page.click('#open-replay');
  assert.equal(await heard(), 'Start of the game');
  await page.board({ mode: 'computer', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
  assert.equal(await heard(), 'You win!');
  await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', [3]);
  assert.equal(await heard(), "Yellow's turn");
});

test('a replay works with the keyboard, and keeps the focus', async () => {
  await page.board({ mode: 'computer', level: '1', first: 'red' }, 'red', [0, 1, 0, 1, 0, 1, 0]);
  await page.click('#open-replay');
  await page.press('ArrowRight', 39);
  await page.press('ArrowRight', 39);
  assert.equal((await page.state()).status, 'Move 2 of 7: Computer');
  assert.equal(await page.run("document.getElementById('replay-move').getAttribute('aria-valuetext')"),
    'Move 2 of 7: Computer, column 2');
  assert.match(await page.run("boardEl.children[1].getAttribute('aria-label')"), /^Column 2, from bottom: [^,]+$/);
  await page.click('#close-replay');
  assert.equal(await page.run('document.activeElement.id'), 'open-replay');
});

test('reduced motion turns every animation off', async () => {
  await page.device({ 'prefers-reduced-motion': 'reduce' });
  await newVisit();
  assert.equal(await page.run('document.getAnimations().length'), 0);
  await page.skipSplash();
  await page.start();
  await page.drop(0, 1, 0, 1, 0, 1, 0);
  assert.equal((await page.state()).winning, 4);
  assert.equal(await page.run("!!document.getElementById('confetti')"), false);
  assert.equal(await page.run('document.getAnimations().length'), 0);
  await page.click('#open-replay');
  await page.click('#replay-next');
  assert.equal(await page.run('document.getAnimations().length'), 0);
  await page.device({});
});
