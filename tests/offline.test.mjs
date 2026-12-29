// Installing, updates and playing without internet.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openGame, wait } from './browser.mjs';

let page;
before(async () => {
  page = await openGame();
  await page.skipSplash();
  await page.run('navigator.serviceWorker.ready.then(() => 0)');
  await page.until('navigator.serviceWorker.controller !== null');
  await page.run('play(3); play(3)');
});
after(async () => { await page.close(); assert.deepEqual(page.errors, []); });

test('the app can be installed', async () => {
  const manifest = await page.send('Page.getAppManifest');
  assert.deepEqual(manifest.errors, []);
  // A busy browser sometimes cannot answer this at first, so ask a few times.
  let answer;
  for (let tries = 0; !answer; tries++) {
    try { answer = await page.send('Page.getInstallabilityErrors'); } catch (error) {
      if (tries === 4) throw error;
      await wait(500);
    }
  }
  assert.deepEqual(answer.installabilityErrors, []);
});

test('online, the newest version is used', async () => {
  page.server.extraHtml = '<script>window.isNew = true</script>';
  await page.reload();
  assert.equal(await page.run('window.isNew'), true);
});

test('when the internet is very slow, the saved copy opens', async () => {
  page.server.extraHtml = '';
  page.server.delay = 7000;
  await page.reload();
  assert.equal(await page.run('window.isNew'), true);
  page.server.delay = 0;
});

test('if one file fails to download, the whole old copy is used', async () => {
  page.server.extraHtml = '<script>window.isBroken = true</script>';
  page.server.missing = 'js/items.js';
  await page.reload();
  assert.equal(await page.run('window.isBroken'), undefined);
  assert.equal((await page.state()).moves, 2);
  page.server.extraHtml = '';
  page.server.missing = null;
});

test('every file the page uses is saved for offline play', async () => {
  const missing = await page.run(`caches.open('four-in-a-row').then(async cache => {
    const files = [...document.querySelectorAll('script[src], link[href]')].map(el => el.src || el.href);
    const saved = await Promise.all(files.map(file => cache.match(file)));
    return files.filter((file, i) => !saved[i]);
  })`);
  assert.deepEqual(missing, []);
});

test('offline, the game opens with the saved game and the computer plays', async () => {
  await page.server.stop();
  for (const address of ['', 'index.html?x=1']) {
    await page.load(page.server.url + address);
    assert.equal((await page.state()).moves, 2, address);
  }
  await page.skipSplash();
  await page.start({ mode: 'computer', level: '1' });
  await page.drop(3);
  await page.until('moves.length === 2');
  assert.equal(await page.run('canUseWorker'), true, 'the background worker is saved too');
  assert.equal(await page.run(`Promise.all(['icon-192', 'icon-512', 'apple-touch-icon']
    .map(name => fetch('icons/' + name + '.png').then(r => r.ok))).then(all => all.every(Boolean))`), true);
});
