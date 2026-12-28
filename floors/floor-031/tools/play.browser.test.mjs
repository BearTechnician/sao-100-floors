// node floors/floor-031/tools/play.browser.test.mjs : plays the start of Floor 31 in a real browser, as a player does
// 在真的瀏覽器裡玩第 31 層的開頭：轉移門 → 林默 → 試劍會 → 旅店進出。不需安裝套件，用電腦上的 Edge 或 Chrome。
//
// Real: the page, the clicks and the keys (W, Shift, F, J). Helped: the way is worked out from the walking map, and the
// camera is turned by script instead of by dragging. No teleport, no healing. It says nothing about balance, looks or speed.
// Needs Node 22+, Edge or Chrome (or CHROME_PATH), and the internet: the page loads three.js from a CDN.
// The browser's folder is kept between runs, so its graphics code is ready: about half a minute instead of more than one.
// FRESH=1 starts like a first visit. SHOTS=<folder> keeps a picture of every step. One run at a time.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const browserPath = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].find((file) => file && existsSync(file));
if (!browserPath || typeof WebSocket === 'undefined') {
  console.log('SKIPPED, nothing was tested 已略過，沒有測試任何東西: needs Edge or Chrome (CHROME_PATH) and Node 22+');
  process.exit(0);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const site = createServer((request, response) => {
  const file = path.normalize(path.join(root, 'docs', decodeURIComponent(new URL(request.url, 'http://x').pathname)));
  if (!file.startsWith(path.join(root, 'docs')) || !existsSync(file) || !statSync(file).isFile()) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  response.end(readFileSync(file));
});
await new Promise((done) => site.listen(0, '127.0.0.1', done));

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const profile = path.join(tmpdir(), 'sao-floor31-play-test');   // holds only this test's browser; saved games never carry over, the port differs every time
if (process.env.FRESH) rmSync(profile, { recursive: true, force: true });
const browser = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=960,540', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let socket; let count = 0; const waiting = new Map(); const faults = [];

function send(method, params = {}) {
  const id = ++count;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((done, fail) => waiting.set(id, { done, fail }));
}
async function page(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}
async function until(expression, what, seconds = 10) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end && !faults.length; await wait(60)) if (await page(expression)) return;
  if (faults.length) throw new Error(`errors on the page while waiting for: ${what}\n${faults.join('\n')}`);
  throw new Error(`waited ${seconds} s for: ${what}`);
}
const KEYS = { KeyW: ['w', 87], KeyF: ['f', 70], KeyJ: ['j', 74], ShiftLeft: ['Shift', 16], Escape: ['Escape', 27] };
const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: KEYS[code][0], windowsVirtualKeyCode: KEYS[code][1] });
async function press(code) { await key('keyDown', code); await wait(60); await key('keyUp', code); }
// A click with the mouse in the middle of the element. Fails when something else lies on top of it.
async function click(selector) {
  const find = `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' });
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const top = document.elementFromPoint(x, y); return e === top || e.contains(top) ? { x, y } : null; })()`;
  await until(find, `a free ${selector} to click (missing, or something lies on top)`, 5);
  const spot = await page(find);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...spot, button: 'left', clickCount: 1 });
}
const game = (call) => page(`window.__FLOOR31_GAME__.${call}`);
const prompt = `(() => { const e = document.getElementById('use-prompt'); return e.checkVisibility() ? e.textContent : ''; })()`;

// Runs in the page: a way over the walking map from the player to (x, z), then the camera looks along it while W is held.
const ROUTE = `(x, z, reach) => {
  const g = window.__FLOOR31_GAME__; const { ground: now, camera } = g.debug; const ground = now(); const S = .25; const from = g.getPosition();
  const id = (p) => Math.round((p.x - from.x) / S) + ',' + Math.round((p.z - from.z) / S);
  const came = new Map([[id(from), null]]); let line = [{ x: from.x, y: from.y, z: from.z }]; let last = null;
  while (line.length && !last) { const next = [];
    for (const p of line) { if (Math.hypot(p.x - x, p.z - z) < reach * .6) { last = p; break; }
      for (const [a, b] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const to = { x: p.x, y: p.y, z: p.z }; ground.move(to, a, b);
        if (Math.hypot(to.x - p.x - a, to.z - p.z - b) > .05 || came.has(id(to))) continue; came.set(id(to), p); next.push(to); } }
    line = next; if (came.size > 600000) break; }
  if (!last) return false;
  const way = []; for (let p = last; p; p = came.get(id(p))) way.unshift(p);
  let at = 0; clearInterval(window.__steer);
  window.__steer = setInterval(() => { const p = g.getPosition();
    for (let i = at; i < Math.min(way.length, at + 16); i++) if (Math.hypot(way[i].x - p.x, way[i].z - p.z) < .7) at = i + 1;
    const to = way[Math.min(at, way.length - 1)]; camera.yaw = Math.atan2(p.x - to.x, p.z - to.z); }, 16);
  return true; }`;
async function walkTo({ x, z }, what, { run = true, seconds = 40, reach = 1.4 } = {}) {
  assert.ok(await page(`(${ROUTE})(${x}, ${z}, ${reach})`), `no way on foot to ${what}`);
  if (run) await key('keyDown', 'ShiftLeft');
  await key('keyDown', 'KeyW');
  try { await until(`(() => { const p = window.__FLOOR31_GAME__.getPosition(); return Math.hypot(p.x - ${x}, p.z - ${z}) < ${reach}; })()`, `walking to ${what}`, seconds); }
  finally { await key('keyUp', 'KeyW'); if (run) await key('keyUp', 'ShiftLeft'); await page('clearInterval(window.__steer)'); }
}

const watch = setTimeout(() => { console.error(`NOT OK: no end after 4 minutes, ${steps} steps played`); browser.kill(); process.exit(1); }, 240000);
let steps = 0;
async function step(name, act) {
  const start = Date.now(); await act(); steps++;
  if (process.env.SHOTS) writeFileSync(path.join(process.env.SHOTS, `play-${steps}.png`), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
  assert.deepEqual(faults, [], `errors on the page during: ${name}`);
  console.log(`  ok - ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)`);
}

try {
  const address = await new Promise((done, fail) => {
    let text = '';
    browser.stderr.on('data', (data) => { text += data; const found = text.match(/DevTools listening on (ws:\/\/\S+)/); if (found) done(found[1]); });
    browser.on('error', fail); browser.on('exit', () => fail(new Error(`the browser did not start\n${text}`)));
  });
  const tab = (await (await fetch(`http://127.0.0.1:${new URL(address).port}/json/list`)).json()).find((one) => one.type === 'page');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  const asked = new Map();
  socket.onmessage = ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data);
    if (id) { const one = waiting.get(id); waiting.delete(id); if (error) one.fail(new Error(error.message)); else one.done(result); return; }
    if (method === 'Runtime.exceptionThrown') faults.push(`error: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') faults.push(`console: ${params.args.map((a) => a.value ?? a.description).join(' ')}`);
    if (method === 'Network.requestWillBeSent') asked.set(params.requestId, params.request.url);
    if (method === 'Network.responseReceived' && params.response.status >= 400 && !params.response.url.endsWith('/favicon.ico')) faults.push(`${params.response.status} ${params.response.url}`);
    if (method === 'Network.loadingFailed' && !params.canceled) faults.push(`not loaded: ${asked.get(params.requestId)} ${params.errorText}`);
  };
  for (const domain of ['Page', 'Runtime', 'Network']) await send(`${domain}.enable`);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url: `http://127.0.0.1:${site.address().port}/demos/floor-031/index.html` });

  await step('LINK START puts the player at the teleport gate 從轉移門開始', async () => {
    await until('!!window.__FLOOR31_VIEWER__ && document.readyState === "complete"', 'the page', 90);
    await page('window.__FLOOR31_VIEWER__.ready.then(() => true)');
    await click('#link-start');
    await until(`!!document.querySelector('.sao-ls-skip')`, 'the login screen');
    await click('.sao-ls-skip');
    await until('!!window.__FLOOR31_GAME__ && !document.querySelector(".sao-ls-overlay")', 'the game', 90);
    const at = await game('getPosition()');
    assert.ok(Math.hypot(at.x, at.z - 41) < 9 && at.room === null, JSON.stringify(at));
    assert.ok(await page(`document.getElementById('load-error').hidden`), 'an error message is shown');
  });
  await step('no trial before one has met Lin Mo 沒見過林默，不能選結果', async () => {
    await press('KeyJ'); await until(`!!document.querySelector('dialog[open] [data-action="trial-honorable"]')`, 'the journal');
    await click('[data-action="trial-honorable"]'); await wait(150);
    const { outcome, morality } = await game('getState()'); assert.deepEqual([outcome, morality], [null, 0]);
    await press('Escape'); await until(`!document.querySelector('dialog[open]')`, 'the journal to close');
  });
  await step('the player runs to Lin Mo in the arena and talks 跑到演武場與林默交談', async () => {
    const { LIN_MO } = await page(`import('./world-engine.js').then(({ LIN_MO }) => ({ LIN_MO }))`);
    await walkTo(LIN_MO, 'Lin Mo', { reach: 2 });
    await until(`${prompt}.includes('林默')`, 'the prompt to talk to Lin Mo');
    await press('KeyF');
    await until(`[...document.querySelectorAll('.visible')].some((e) => e.textContent.startsWith('林默：'))`, 'his words on the screen');
  });
  await step('the honourable trial gives karma +20 and the side of Order 正大光明：善惡值 +20、秩序', async () => {
    await press('KeyJ'); await until(`!!document.querySelector('dialog[open] [data-action="trial-honorable"]')`, 'the journal');
    await click('[data-action="trial-honorable"]');
    await until(`document.querySelector('dialog[open]').textContent.includes('已完成')`, 'the journal to say it is done');
    await click('[data-action="trial-dirty"]'); await wait(150);   // a second choice changes nothing
    const { outcome, morality, faction } = await game('getState()'); assert.deepEqual([outcome, morality, faction], ['honorable', 20, 'Order']);
    await press('Escape'); await until(`!document.querySelector('dialog[open]')`, 'the journal to close');
  });
  await step('into the inn and out again through its door 走進旅店再出來', async () => {
    const door = await page(`(() => { const { spot } = window.__FLOOR31_GAME__.debug.doors.find((d) => d.room === 'greystone-inn'); return { x: spot.x, z: spot.z }; })()`);
    await walkTo(door, 'the inn', { reach: 0.9 });
    await until(`${prompt}.includes('進入')`, 'the prompt to enter');
    await press('KeyF'); await until(`window.__FLOOR31_GAME__.getPosition().room === 'greystone-inn'`, 'the room of the inn', 20);
    await until(`${prompt}.includes('離開')`, 'the prompt to leave');
    await press('KeyF'); await until('window.__FLOOR31_GAME__.getPosition().room === null', 'the street', 20);
    const at = await game('getPosition()'); assert.ok(Math.hypot(at.x - door.x, at.z - door.z) < 1.5, `came out somewhere else: ${JSON.stringify(at)}`);
  });
  console.log(`${steps} steps played`);
} catch (error) {
  console.error(`NOT OK after ${steps} steps:`, error.message); process.exitCode = 1;
  if (process.env.SHOTS && socket?.readyState === 1) writeFileSync(path.join(process.env.SHOTS, 'play-failed.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
} finally {
  if (socket?.readyState === 1) await Promise.race([send('Browser.close').catch(() => {}), wait(2000)]);
  browser.removeAllListeners('exit'); browser.kill(); site.closeAllConnections(); site.close(); clearTimeout(watch);
}
