import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKINS, KEY, skinKey, DEFAULT_ACCENT, isSkin, inkOn, firstSkin, createUiSkin } from '../skin.js';
import { glyph, glyphNames } from '../glyphs.js';

const css = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// Just enough of a page: <html>, its links, and the buttons the switch writes.
function page({ fail = false, links = [], saved = {}, search = '' } = {}) {
  const heard = {}, style = {}, all = [...links];
  const on = (o) => (type, fn) => { (heard[o + type] ??= new Set()).add(fn); };
  const off = (o) => (type, fn) => heard[o + type]?.delete(fn);
  const doc = {
    documentElement: { dataset: {}, style: { setProperty: (k, v) => { style[k] = v; }, getPropertyValue: (k) => style[k] ?? '', removeProperty: (k) => { delete style[k]; } } },
    head: { append(l) { all.push(l); queueMicrotask(() => ((typeof fail === 'string' ? l.href.endsWith(fail) : fail) ? l.onerror() : l.onload())); } },
    createElement: () => ({ dataset: {}, remove() { all.splice(all.indexOf(this), 1); } }),
    querySelectorAll: (q) => (q.startsWith('link') ? all : q === '[data-ui-skin-set]' ? doc.buttons : q === '[data-ui-skin-next]' ? [doc.orb] : []),
    orb: { dataset: {}, setAttribute(k, v) { this[k] = v; }, closest() { return this; } },
    buttons: SKINS.map((s) => ({ dataset: { uiSkinSet: s.id }, set: '', setAttribute(k, v) { this.set = v; }, closest() { return this; } })),
    addEventListener: on('doc:'), removeEventListener: off('doc:'),
    defaultView: { location: { search }, addEventListener: on('win:'), removeEventListener: off('win:') }
  };
  const storage = { data: { ...saved }, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; } };
  return { document: doc, storage, style, all, tell: (what, e) => { for (const fn of heard[what] ?? []) fn(e); }, left: () => Object.values(heard).reduce((n, s) => n + s.size, 0) };
}

test('opens with the address bar, then the saved pick, then the floor default', () => {
  assert.equal(firstSkin({ search: '?skin=holo', saved: 'white' }), 'holo');
  assert.equal(firstSkin({ search: '?skin=nope', saved: 'holo' }), 'holo');
  assert.equal(firstSkin({ saved: 'gone', fallback: 'holo' }), 'holo');
  assert.equal(firstSkin({ fallback: 'gone' }), 'white');
});

test('lettering stays readable on light and dark accents', () => {
  for (const c of ['#f7a51c', '#4fd2f7', '#fff', 'ffd27a']) assert.notEqual(inkOn(c), '#ffffff');
  for (const c of ['#7a1020', '#143a8c', '#000']) assert.equal(inkOn(c), '#ffffff');
  assert.notEqual(inkOn('not a colour'), undefined);
});

test('turns on after its sheets load, steps the menu sheet aside, and switches', async () => {
  const menu = { href: 'https://x/shared/aincrad-ui/menu.css?v=1', disabled: false }, seen = [];
  const p = page({ links: [menu] });
  const skin = createUiSkin({ ...p, accent: { white: '#f7a51c', holo: '#4fd2f7' }, onChange: (id) => seen.push(id) });
  assert.equal(p.document.documentElement.dataset.uiSkin, undefined);
  assert.equal(await skin.ready, true);
  assert.equal(p.document.documentElement.dataset.uiSkin, 'white');
  assert.equal(p.document.documentElement.dataset.uiPanel, 'sheet');
  assert.equal(p.style['--us-accent'], '#f7a51c');
  assert.equal(menu.disabled, true);
  assert.equal(skin.use('holo'), true);
  assert.equal(p.style['--us-accent'], '#4fd2f7');
  assert.equal(p.storage.data[skinKey('page')], 'holo');
  assert.deepEqual(p.document.buttons.map((b) => b.set), ['false', 'true']);
  assert.equal(skin.use('holo'), false);
  assert.equal(skin.use('gone'), false);
  p.tell('doc:click', { target: p.document.buttons[0] });
  assert.equal(skin.id, 'white');
  assert.match(p.document.orb['aria-label'], /白色浮列/);
  p.tell('doc:click', { target: p.document.orb });
  assert.equal(skin.id, 'holo');
  skin.setLang('en');
  assert.match(p.document.orb.title, /Hologram/);
  assert.deepEqual(seen, ['holo', 'white', 'holo']);
});

test('a pick made in another tab arrives here; other keys do not matter', async () => {
  const p = page();
  const skin = createUiSkin(p); await skin.ready;
  p.tell('win:storage', { key: 'else', newValue: 'holo' }); assert.equal(skin.id, 'white');
  p.tell('win:storage', { key: skinKey('page'), newValue: 'holo' }); assert.equal(skin.id, 'holo');
});

test('each floor keeps its own pick, and two pages of one floor share it', async () => {
  const shared = page().storage;
  const at = (path, floor) => { const p = page(); p.document.defaultView.location.pathname = path; return { p, skin: createUiSkin({ ...p, storage: shared, floor }) }; };
  const f15 = at('/sao-100-floors/demos/floor-015/index.html'), f24 = at('/sao-100-floors/demos/floor-024/');
  await f15.skin.ready; await f24.skin.ready;
  f15.skin.use('holo');
  assert.deepEqual(shared.data, { [`${KEY}.015`]: 'holo' });
  f24.p.tell('win:storage', { key: skinKey(15), newValue: 'holo' });
  assert.equal(f24.skin.id, 'white');
  assert.equal(at('/sao-100-floors/demos/floor-024/').skin.id, 'white');
  assert.equal(at('/sao-100-floors/demos/floor-015/boss.html').skin.id, 'holo');
  assert.equal(at('/elsewhere/', '15').skin.id, 'holo');
  assert.equal(skinKey(7), skinKey('007'));
});

test('picking the skin shown by ?skin= keeps it for next time', async () => {
  const p = page({ search: '?skin=holo' });
  const skin = createUiSkin(p); await skin.ready;
  assert.equal(p.storage.data[skinKey('page')], undefined);
  skin.use('holo');
  assert.equal(p.storage.data[skinKey('page')], 'holo');
});

test('a sheet that does not load leaves the page as it was', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const menu = { href: 'https://x/shared/aincrad-ui/menu.css', disabled: false }, p = page({ fail: true, links: [menu] });
  const skin = createUiSkin(p);
  assert.equal(await skin.ready, false);
  assert.equal(skin.on, false);
  assert.equal(p.document.documentElement.dataset.uiSkin, undefined);
  assert.equal(menu.disabled, false);
  assert.equal(p.all.length, 1);
  assert.equal(console.warn.mock.callCount(), 1);
});

test('without holo.css the white look still works and is the only one', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const own = (name, sheet) => ({ href: new URL(`../${name}`, import.meta.url).href, sheet, disabled: false });
  for (const p of [page({ fail: 'holo.css', search: '?skin=holo' }), page({ links: [own('skin.css', {}), own('holo.css', null)], search: '?skin=holo' })]) {
    const skin = createUiSkin(p);
    assert.equal(await skin.ready, true);
    assert.equal(skin.id, 'white');
    assert.equal(p.document.documentElement.dataset.uiSkin, 'white');
    assert.equal(skin.next(), false);
    p.tell('win:storage', { key: skinKey('page'), newValue: 'holo' });
    assert.equal(skin.id, 'white');
    assert.equal(p.storage.data[skinKey('page')], undefined);
  }
  assert.equal(console.warn.mock.callCount(), 2);
});

test('dispose gives everything back, also before the sheets have loaded', async () => {
  const menu = { href: 'https://x/shared/aincrad-ui/menu.css', disabled: false }, p = page({ links: [menu] });
  const skin = createUiSkin(p); await skin.ready;
  skin.dispose(); skin.dispose();
  assert.deepEqual([menu.disabled, p.all.length, p.left(), p.style['--us-accent'], p.document.documentElement.dataset.uiSkin], [false, 1, 0, undefined, undefined]);
  assert.equal(skin.use('holo'), false);
  const early = page(), other = createUiSkin(early); other.dispose();
  assert.equal(await other.ready, false);
  assert.equal(early.document.documentElement.dataset.uiSkin, undefined);
});

test('works without storage and when storage throws', async () => {
  const none = createUiSkin({ ...page(), storage: null }); await none.ready;
  assert.equal(none.next(), true);
  const locked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  const skin = createUiSkin({ ...page(), storage: locked }); await skin.ready;
  assert.equal(skin.next(), true); assert.equal(skin.id, 'holo');
});

test('the switch names both skins in both languages and marks the one on', () => {
  const skin = createUiSkin({ ...page(), fallback: 'holo' });
  assert.match(skin.control(), /介面風格/); assert.match(skin.control(), /data-ui-skin-set="holo" aria-pressed="true"/);
  assert.doesNotMatch(skin.control(), /ac-choice/, 'the shared syncSettings() would take it for the quality setting');
  skin.setLang('en');
  assert.match(skin.control(), /Interface style/); for (const s of SKINS) assert.ok(skin.control().includes(s.name[1]));
});

test('the sheets touch nothing outside the module and the shared interface', () => {
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const f of ['skin.css', 'holo.css']) {
    const text = strip(css(f));
    assert.equal((text.match(/{/g) || []).length, (text.match(/}/g) || []).length, `${f}: braces`);
    // selectors only: what stands before each innermost {
    for (const [, sel] of text.matchAll(/(?:^|[{}])\s*([^{}@]+){(?=[^{}]*})/g)) {
      if (/^(from|to|\d+%[\d%, ]*)\s*$/.test(sel.trim())) continue;
      assert.match(sel, /\[data-ui-|\.us-|\.glyph/, `${f}: ${sel.trim().slice(0, 90)}`);
    }
  }
  // both skins define the same names
  const names = (s, block) => new Set([...strip(css(s)).split(block)[1].split('}')[0].matchAll(/(--us-[\w-]+):/g)].map((m) => m[1]));
  const white = names('skin.css', '[data-ui-skin="white"] {'), holo = names('holo.css', '[data-ui-skin="holo"] {');
  for (const n of white) assert.ok(holo.has(n), `holo lacks ${n}`);
  const every = new Set([...(css('skin.css') + css('holo.css')).matchAll(/(--us-[\w-]+):/g)].map((m) => m[1]).concat('--us-accent', '--us-on-accent'));
  for (const [, n, rest] of (css('skin.css') + css('holo.css')).matchAll(/var\((--us-[\w-]+)(,)?/g)) assert.ok(rest || every.has(n), `${n} is used but never set`);
});

test('every pictogram draws', () => { for (const n of glyphNames) assert.match(glyph(n), /<path/); assert.equal(glyph('none'), glyph('burst')); assert.ok(isSkin('white') && DEFAULT_ACCENT); });
