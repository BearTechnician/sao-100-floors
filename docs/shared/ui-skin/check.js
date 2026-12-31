// ai_assisted: true · human_reviewed: false
// For floor authors, not for players (S54): puts a skin on the page that is open, without changing a file, and lists text
// that is hard to read and the floor's ID rules that beat the skin. In the browser console, on the floor's own page:
//   const s = await import('../../shared/ui-skin/check.js'); await s.tryPage('holo', '#f7a51c')
import { createUiSkin, DEFAULT_ACCENT } from './skin.js';

/** 'rgb(1 2 3 / .5)' or 'color(srgb .1 .2 .3 / .5)' as [r, g, b, alpha] with 0-255 and 0-1; null for anything else. */
export function parseColour(text) {
  const m = /^(rgba?|color)\((srgb )?([^)]+)\)$/.exec(String(text).trim());
  if (!m || (m[1] === 'color' && !m[2])) return null;
  const [r, g, b, a = 1] = m[3].split(/[\s,/]+/).filter(Boolean).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : Number(v)));
  const by = m[1] === 'color' ? 255 : 1;
  return [r, g, b].every(Number.isFinite) ? [r * by, g * by, b * by, a] : null;
}
const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
const light = (c) => [0, 1, 2].reduce((sum, i) => {
  const v = c[i] / 255;
  return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
}, 0);
/** Contrast of a text colour on a stack of grounds, nearest first, over the worse of a white and a black scene. */
export function worstContrast(text, grounds) {
  return Math.min(...[255, 0].map((scene) => {
    const ground = grounds.reduceRight((under, top) => over(top, under), [scene, scene, scene, 1]);
    const [a, b] = [light(over(text, ground)), light(ground)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  }));
}

/** Whether a gradient or picture fills the element. Layers of a small fixed size are corner marks and do not count. */
export function filled({ backgroundImage, backgroundSize }) {
  let depth = 0;
  const layers = [...backgroundImage].reduce((all, ch) => {
    depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    if (ch === ',' && !depth) all.push(''); else all[all.length - 1] += ch;
    return all;
  }, ['']), sizes = backgroundSize.split(',');
  return layers.some((l, i) => l.trim() !== 'none' && !/^\s*[\d.]+px [\d.]+px\s*$/.test(sizes[i % sizes.length]));
}

/** Looks at the text that can be seen now. Open each page of the menu and call it again. */
export function checkPage({ root, min = 4.5, max = 40 } = {}) {
  const doc = document;
  root ??= doc.querySelector('dialog[open]') ?? doc.body;
  const text = [], rules = [], unsure = new Set();
  const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + [...el.classList].slice(0, 3).map((c) => `.${c}`).join('');
  for (const el of root.querySelectorAll('*')) {
    const words = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim();
    if (!words || !el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
    const look = getComputedStyle(el), colour = parseColour(look.color), grounds = [];
    let picture = false;
    for (let at = el; at; at = at.parentElement) {
      const s = getComputedStyle(at), c = parseColour(s.backgroundColor);
      if (filled(s)) { picture = grounds.reduce((bare, g) => bare * (1 - g[3]), 1) > 0.5; break; } // under a pane it counts as scene
      if (c?.[3]) grounds.push(c);
      if (c?.[3] === 1 || at === root) break;
    }
    if (!colour || picture) { unsure.add(name(el)); continue; } // on a gradient or a picture: look for yourself
    if (!grounds.length && look.textShadow !== 'none') continue; // straight on the scene, held by its shadow
    const contrast = worstContrast(colour, grounds);
    if (contrast < min) text.push({ element: name(el), text: words.slice(0, 24), contrast: +contrast.toFixed(1), color: look.color });
  }
  const paints = /^(color|background|border|box-shadow|clip-path|border-radius|font)/;
  const walk = (list, sheet) => {
    for (const r of list) {
      if (r.cssRules?.length && !r.selectorText) { if (!r.media || matchMedia(r.media.mediaText).matches) walk(r.cssRules, sheet); continue; }
      if (!r.selectorText?.includes('#') || sheet.includes('/ui-skin/')) continue;
      let hit = false;
      try { hit = root.matches(r.selectorText) || !!root.querySelector(r.selectorText); } catch { /* a selector this browser cannot ask for */ }
      const sets = hit ? [...new Set([...r.style].filter((p) => paints.test(p)).map((p) => p.split('-')[0]))] : [];
      if (sets.length) rules.push({ rule: r.selectorText.slice(0, 80), sets: sets.join(' '), sheet: sheet.split('/').slice(-2).join('/') });
    }
  };
  for (const s of doc.styleSheets) { try { walk(s.cssRules, s.href ?? '<style>'); } catch { /* another site's sheet */ } }
  text.sort((a, b) => a.contrast - b.contrast);
  console.info(`ui-skin check: ${text.length} hard to read, ${rules.length} ID rules in the way, ${unsure.size} on a gradient or picture (look yourself).`);
  if (text.length) console.table(text.slice(0, max));
  if (rules.length) console.table(rules.slice(0, max));
  return { text, rules, unsure: [...unsure] };
}

/** Puts a look on this page for now (nothing is stored; reload to be rid of it) and checks it. */
export async function tryPage(id = 'holo', accent = DEFAULT_ACCENT, { bridge = false } = {}) {
  globalThis.uiSkinTrial?.dispose();
  const skin = globalThis.uiSkinTrial = createUiSkin({ accent, fallback: id, storage: null, search: '' });
  if (!await skin.ready) return null;
  if (bridge && !document.querySelector('link[data-us-bridge]')) await new Promise((done) => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./bridge.css', import.meta.url).href, onload: done, onerror: done });
    link.dataset.usBridge = '';
    document.head.append(link);
  });
  await new Promise((done) => setTimeout(done, 350)); // colours ease over
  return checkPage();
}
