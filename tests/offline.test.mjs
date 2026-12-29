// Installing, updates and playing without internet.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { openGame } from './browser.mjs';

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
  const { installabilityErrors } = await page.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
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
  assert.equal(await page.run(`Promise.all(['icon-192', 'icon-512', 'apple-touch-icon']
    .map(name => fetch('icons/' + name + '.png').then(r => r.ok))).then(all => all.every(Boolean))`), true);
});
