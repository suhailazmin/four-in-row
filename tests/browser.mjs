// Opens the real game in a hidden Chrome or Edge, so the tests can click and look at it.
// Uses only what comes with Node. Every run gets its own empty browser profile.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];
const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

// Stop the browser from doing its own work (updates, sync) or slowing the page down.
const QUIET = ['--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', '--disable-extensions', '--disable-default-apps',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding', '--metrics-recording-only', '--mute-audio'];

export const wait = ms => new Promise(done => setTimeout(done, ms));

// A small web server for the project. Tests can change the page, slow it down or stop it.
async function startServer() {
  const server = { extraHtml: '', delay: 0, missing: null };
  const http = createServer(async (request, response) => {
    await wait(server.delay);
    const file = request.url.split('?')[0].slice(1) || 'index.html';
    try {
      if (file === server.missing) throw new Error('missing on purpose');
      let body = readFileSync(join(ROOT, file));
      if (file === 'index.html') body += server.extraHtml;
      // Like GitHub Pages: each version has a tag, and unchanged files are not sent again.
      const etag = `"${createHash('sha1').update(body).digest('hex')}"`;
      const headers = { etag, 'content-type': TYPES[extname(file)] || 'text/plain' };
      if (request.headers['if-none-match'] === etag) response.writeHead(304, headers).end();
      else response.writeHead(200, headers).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(done => http.listen(0, '127.0.0.1', done));
  server.url = `http://127.0.0.1:${http.address().port}/`;
  server.stop = () => new Promise(done => { http.close(done); http.closeAllConnections(); });
  return server;
}

export async function openGame() {
  const program = BROWSERS.find(path => path && existsSync(path));
  if (!program) throw new Error('Chrome or Edge was not found. Set BROWSER_PATH to its full path.');
  const server = await startServer();
  const profile = mkdtempSync(join(tmpdir(), 'four-in-a-row-test-'));
  const browser = spawn(program, ['--headless', '--disable-gpu', ...QUIET,
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); i++) {
    if (i > 300) throw new Error('The browser did not start.');
    await wait(50);
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise(done => { socket.onopen = done; });

  let lastId = 0;
  const waiting = new Map();
  const send = (method, params = {}) => new Promise((done, fail) => {
    const id = ++lastId;
    const limit = setTimeout(() => {
      waiting.delete(id);
      fail(new Error(`The browser did not answer: ${method} ${params.expression ?? ''}`));
    }, 60000);
    waiting.set(id, { done, fail, limit });
    socket.send(JSON.stringify({ id, method, params }));
  });

  const page = {
    server, send,
    errors: [],          // errors the page reported
    questions: [],       // text of every "Are you sure?" box
    answer: true,        // what to reply to them. With null, the box stays open

    async run(code) {
      const { result, exceptionDetails } = await send('Runtime.evaluate',
        { expression: code, awaitPromise: true, returnByValue: true });
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
      }
      return result.value;
    },
    // Wait until some code in the page is true.
    async until(code, ms = 8000) {
      for (const end = Date.now() + ms; Date.now() < end; await wait(25)) {
        if (await page.run(code).catch(() => false)) return;
      }
      throw new Error(`Waited too long for: ${code}`);
    },
    async load(url = server.url) {
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url });
      await ready();
    },
    async reload() {
      await page.run('window.isOldPage = true');
      await send('Page.reload');
      await page.until('!window.isOldPage');
      await ready();
    },
    skipSplash: () => page.until("!document.getElementById('splash')"),
    size: (width, height) => send('Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: 1, mobile: false }),
    // Pretend the device has a setting, such as { 'prefers-color-scheme': 'dark' }.
    device: options => send('Emulation.setEmulatedMedia',
      { features: Object.entries(options).map(([name, value]) => ({ name, value })) }),
    async mouse(selector, ...types) {
      const [x, y] = await page.run(`(() => {
        const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      })()`);
      for (const type of types) {
        await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      }
    },
    // One finger on the screen: 'touchStart', 'touchMove' or 'touchEnd', at the middle of an element.
    async finger(type, selector, ...others) {
      const touchPoints = [];
      for (const [id, name] of [selector, ...others].filter(Boolean).entries()) {
        const [x, y] = await page.run(`(() => {
          const box = document.querySelector(${JSON.stringify(name)}).getBoundingClientRect();
          return [box.x + box.width / 2, box.y + box.height / 2];
        })()`);
        touchPoints.push({ x, y, id });
      }
      await send('Input.dispatchTouchEvent', { type, touchPoints });
    },
    // If the click opens an "Are you sure?" box, it is answered too, unless page.answer is null.
    async click(selector) {
      await page.mouse(selector, 'mousePressed', 'mouseReleased');
      if (page.answer === null || !await page.run("!!document.getElementById('ask')?.open")) return;
      page.questions.push(await page.run("document.getElementById('ask').querySelector('form').innerText.replace(/\\s+/g, ' ')"));
      await page.mouse(page.answer ? '#ask-yes' : '#ask-no', 'mousePressed', 'mouseReleased');
      await page.until("!document.getElementById('ask').open");
      await wait(50);  // the game acts on the answer just after the box closes
    },
    async press(key, code) {
      const text = key === 'Enter' ? '\r' : undefined;
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, text });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code });
    },
    async drop(...columns) {
      for (const column of columns) await page.click(`.column:nth-child(${column + 1})`);
    },
    // Start a new game from the home screen, like a player would.
    async start({ mode = 'friend', level = '1', first = 'red' } = {}) {
      if (await page.run('homeEl.hidden')) {
        await page.click('#home-button');
        await page.until('!homeEl.hidden');
      }
      await page.run(`choices.mode.value = '${mode}'; choices.level.value = '${level}';
        choices.first.value = '${first}'; setupEl.dispatchEvent(new Event('change'))`);
      await page.click('#start');
      await page.until('!gameEl.hidden');
    },
    // Set up a board directly: settings, who starts, and the columns played.
    board: (settings, starter, columns) => page.run(`settings = ${JSON.stringify(settings)};
      starter = '${starter}'; clearBoard(); ${JSON.stringify(columns)}.forEach(place);
      if (history.state.screen !== 'game') history.pushState({ screen: 'game' }, '');
      show('game')`),
    state: () => page.run(`(() => {
      const text = id => document.getElementById(id).textContent;
      return {
        ...settings, starter, player, sound, moves: moves.length,
        screen: homeEl.hidden ? 'game' : 'home',
        status: text('status-text'), button: text('restart-label'),
        score: [text('red-score'), text('yellow-score'), text('draw-score')].join('-'),
        discs: document.querySelectorAll('.cell.red, .cell.yellow').length,
        winning: document.querySelectorAll('.cell.win').length,
        canContinue: !document.getElementById('continue').hidden,
      };
    })()`),
    async close() {
      send('Browser.close').catch(() => {});
      const closed = await Promise.race([new Promise(done => browser.once('exit', () => done(true))), wait(5000)]);
      if (!closed) browser.kill();
      socket.close();
      await server.stop();
      // Windows can keep files locked for a moment after the browser closes.
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* temp folder */ }
    },
  };

  async function ready() {
    await send('Page.bringToFront');  // hidden pages get slow timers
    await page.until("location.href !== 'about:blank' && document.readyState === 'complete'", 40000);
  }

  socket.onmessage = event => {
    const { id, result, error, method, params } = JSON.parse(event.data);
    if (method === 'Runtime.exceptionThrown') page.errors.push(params.exceptionDetails.exception?.description);
    if (method === 'Page.javascriptDialogOpening') {
      page.errors.push(`The browser's own pop-up was used: ${params.message}`);
      send('Page.handleJavaScriptDialog', { accept: page.answer });
    }
    if (!waiting.has(id)) return;
    const { done, fail, limit } = waiting.get(id);
    clearTimeout(limit);
    waiting.delete(id);
    if (error) fail(new Error(error.message)); else done(result);
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await page.size(900, 760);
  await page.load();
  return page;
}
