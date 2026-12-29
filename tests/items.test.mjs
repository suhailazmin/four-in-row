// Choosing discs and themes.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { openGame } from './browser.mjs';

let page;
before(async () => { page = await openGame(); await page.skipSplash(); });
after(async () => { await page.close(); assert.deepEqual(page.errors, []); });

beforeEach(() => page.run("itemsEl.close(); document.body.style.fontFamily = ''"));

const isOpen = () => page.run('itemsEl.open');
const chosen = () => page.run('[items.discs, items.theme]');
const pick = (kind, key) => page.run(`document.querySelector('#items [value="${key}"][name="${kind}"]').click()`);
const pageColor = () => page.run('getComputedStyle(document.body).backgroundColor');

test('Confirm changes the discs, theme and names, and a refresh keeps them', async () => {
  await page.start();
  await page.drop(3);
  const oldColor = await pageColor();
  await page.click('#game .items-button');
  await pick('discs', 'space');
  await page.click('#theme-tab');
  await page.click('#theme-panel .item:nth-child(2)');
  assert.equal(await pageColor(), oldColor, 'nothing changes before Confirm');
  await page.click('#confirm-items');
  assert.equal(await isOpen(), false);
  await page.reload();
  assert.deepEqual(await chosen(), ['space', 'ocean']);
  assert.notEqual(await pageColor(), oldColor);
  const state = await page.state();
  assert.equal(state.moves, 1, 'the game goes on');
  assert.equal(state.status, "Moon's turn");
  assert.match(await page.run("boardEl.children[3].getAttribute('aria-label')"), /Sun$/);
});

test('Cancel, Escape and going Back change nothing', async () => {
  for (const leave of [
    () => page.click('#cancel-items'),
    () => page.press('Escape', 27),
    () => page.run('history.back()'),
  ]) {
    await page.click('#game .items-button');
    await pick('discs', 'fruit');
    await leave();
    await page.until('!itemsEl.open');
    assert.deepEqual(await chosen(), ['space', 'ocean']);
  }
});

test('it also opens from home, and keeps the choices made there', async () => {
  await page.until('!homeEl.hidden');
  await page.run("choices.first.value = 'yellow'");
  await page.click('#home .items-button');
  await pick('discs', 'classic');
  await page.click('#confirm-items');
  assert.equal(await page.run('choices.first.value'), 'yellow');
  assert.equal(await page.run("document.getElementById('first-yellow').textContent"), 'Yellow');
});

test('every set has two different pictures and names', async () => {
  const sets = await page.run('Object.values(DISCS)');
  assert.equal(sets.length, 15);
  assert.equal(await page.run('Object.keys(THEMES).length'), 15);
  for (const { name, red, yellow } of sets) {
    assert.notEqual(red[0], yellow[0], name);
    assert.notEqual(red[1], yellow[1], name);
  }
});

for (const font of ['', 'Verdana']) test(`no name is cut off on the score cards${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  for (const [width, height] of [[320, 568], [360, 640], [568, 320]]) {
    await page.size(width, height);
    await page.board({ mode: 'friend', level: '1', first: 'red' }, 'red', []);
    const cut = await page.run(`(() => {
      const before = items, cut = [];
      scores.friend = { red: 88, yellow: 88, draw: 0 };
      for (const discs in DISCS) {
        items = { ...before, discs };
        draw();
        if ([...document.querySelectorAll('.player span')].some(el => el.scrollWidth > el.clientWidth)) cut.push(discs);
      }
      items = before;
      draw();
      return cut;
    })()`);
    assert.deepEqual(cut, [], `${width}x${height}`);
  }
  await page.size(900, 760);
  await page.run("document.body.style.fontFamily = ''");
});

test('every picture can be drawn', async () => {
  const broken = await page.run(`Promise.all([
    ...Object.keys(DISCS).flatMap(key => [[key, discPicture(key, 'red')], [key, discPicture(key, 'yellow')]]),
    ...Object.entries(THEMES).filter(([, theme]) => theme.scene).map(([key, theme]) => [key, theme.scene]),
    ...Object.entries(ROOMS).flatMap(([key, room]) => room.split(', url').map((part, i) => [key, i ? 'url' + part : part])),
  ].map(([key, css]) => new Promise(done => {
    const image = new Image();
    image.onload = () => done(null);
    image.onerror = () => done(key);
    image.src = css.slice(5, css.lastIndexOf('"'));
  }))).then(all => all.filter(Boolean))`);
  assert.deepEqual(broken, []);
});

test('text is easy to read in every theme', async () => {
  // Contrast as defined by WCAG. 4.5 is the minimum for normal text.
  const check = classic => page.run(`(() => {
    const light = hex => {
      if (hex.length === 4) hex = '#' + [...hex.slice(1)].map(c => c + c).join('');
      const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
    // Classic takes its colours from the CSS: try it in light and in dark mode.
    const css = getComputedStyle(document.documentElement);
    const color = name => css.getPropertyValue('--' + name).trim();
    if (${classic}) return [['text', 'ink', 'page'], ['cards', 'ink', 'card'], ['Play button', 'on-accent', 'accent'],
      ['Continue button', 'on-accent', 'board']].map(([name, a, b]) => ['Classic ' + name, contrast(color(a), color(b))]);
    return Object.values(THEMES).filter(theme => theme.page).flatMap(theme => [
      [theme.name + ' text', contrast(theme.ink, theme.page)],
      [theme.name + ' cards', contrast(theme.ink, theme.card)],
      [theme.name + ' Play button and chosen tabs', contrast(theme.card, theme.accent)],
      [theme.name + ' Continue button', contrast('#fff', theme.board)],
      ...[...decodeURIComponent(theme.scene.slice(0, theme.scene.lastIndexOf('"'))).matchAll(/stop-color="(#\\w+)"/g)]
        .map(match => [theme.name + ' background ' + match[1], contrast(theme.ink, match[1])]),
    ]);
  })()`);
  await page.run("items = { discs: 'classic', theme: 'classic' }; applyItems()");
  const results = await check(false);
  for (const mode of ['light', 'dark']) {
    await page.device({ 'prefers-color-scheme': mode });
    await page.until(`document.documentElement.hasAttribute('data-dark') === ${mode === 'dark'}`);
    results.push(...await check(true));
  }
  await page.device({});
  for (const [name, contrast] of results) assert.ok(contrast >= 4.5, `${name}: ${contrast.toFixed(1)}`);
});

for (const font of ['', 'Verdana']) test(`the window fits, and Confirm is always reachable${font && ', in a wide font'}`, async () => {
  await page.run(`document.body.style.fontFamily = '${font}'`);
  for (const [width, height] of [[320, 568], [360, 640], [568, 320], [900, 760]]) {
    await page.size(width, height);
    for (const kind of ['discs', 'theme']) {
      await page.run(`itemsEl.open || openItems(); showTab('${kind}')`);
      const { box, button, wide } = await page.run(`({
        box: itemsEl.getBoundingClientRect().toJSON(),
        button: document.getElementById('confirm-items').getBoundingClientRect().toJSON(),
        wide: [...itemsEl.querySelectorAll('.panel:not([hidden]) .item')].some(item => item.scrollWidth > item.clientWidth),
      })`);
      const size = `${kind} ${width}x${height}`;
      assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, size);
      assert.ok(button.bottom <= box.bottom && button.height > 30, size);
      assert.equal(wide, false, `text cut off ${size}`);
    }
    await page.run('itemsEl.close()');
  }
  await page.run("document.body.style.fontFamily = ''");
});

test('the window opens at the current choice, even far down the list', async () => {
  await page.size(360, 640);
  await page.run("items = { discs: 'garden', theme: 'blossom' }; openItems()");
  for (const kind of ['discs', 'theme']) {
    await page.click(`#${kind}-tab`);
    assert.equal(await page.run(`(() => {
      const list = document.getElementById('${kind}-panel').getBoundingClientRect();
      const item = document.querySelector('#${kind}-panel .item:has(:checked)').getBoundingClientRect();
      return item.top >= list.top - 1 && item.bottom <= list.bottom + 1;
    })()`), true, kind);
  }
  await page.run('itemsEl.close()');
});

test('unknown items in a save are ignored', async () => {
  await page.run(`localStorage.setItem('four-in-a-row', '{"discs":"constructor","theme":7}')`);
  await page.reload();
  assert.deepEqual(await chosen(), ['classic', 'classic']);
});
