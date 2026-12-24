import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { barView, createBossBar, createFightFold } from '../boss-bar.js';
import { promptWords } from '../frame.js';

class El {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.className = ''; this.text = '';
    this.style = {setProperty(k,v) { this[k] = v; }}; const self = this;
    this.classList = {toggle(c,on) { const s = new Set(self.className.split(' ').filter(Boolean)); on ? s.add(c) : s.delete(c); self.className = [...s].join(' '); },contains:c => self.className.split(' ').includes(c)}; }
  set innerHTML(v) { throw Error('innerHTML '+v); }
  get textContent() { return this.text+this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this.writes = (this.writes ?? 0)+1; this.text = v; this.children = []; }
  append(...n) { this.children.push(...n); n.forEach(c => { c.parent = this; }); }
  replaceChildren(...n) { this.swaps = (this.swaps ?? 0)+1; this.children = []; this.append(...n); }
  setAttribute(k,v) { this.attrs[k] = v; }
  remove() { this.parent.children = this.parent.children.filter(c => c !== this); }
}
const page = (nodes = {}) => ({documentElement:new El('html'),body:new El('body'),createElement:t => new El(t),querySelectorAll:s => nodes[s] ?? []});

test('barView: one bar, several bars, the edges', () => {
  assert.deepEqual(barView({now:50,max:200}),{share:.25,left:1});
  assert.deepEqual(barView({now:900,max:900,bars:9}),{share:1,left:9});
  assert.equal(barView({now:800,max:900,bars:9}).left,8);
  const half = barView({now:850,max:900,bars:9});
  assert.equal(half.left,9);
  assert.ok(Math.abs(half.share-.5) < 1e-9);
  assert.deepEqual(barView({now:0,max:900,bars:9}),{share:0,left:0});
  assert.deepEqual(barView({now:5,max:0}),{share:0,left:0});
});

test('the bar shows what it is given, writes only what changed and goes away', () => {
  const doc = page(), bar = createBossBar({document:doc,ids:{bar:'bossbar',parts:'bheads'}}), {node} = bar, [name,parts,count,line,note] = node.children;
  assert.equal(node.id,'bossbar');
  assert.equal(parts.id,'bheads');
  assert.equal(bar.shown,false);
  const view = {name:'<b>首領</b>',share:.4,count:'×3',parts:[{id:'L',text:'左 40%',color:'#f00'},{id:'R',text:'右',off:true}],note:'注意',weak:true};
  bar.render(view);
  bar.render({...view,parts:view.parts.map(p => ({...p}))});
  assert.ok(bar.shown && node.classList.contains('weak'));
  assert.equal(name.textContent,'<b>首領</b>');
  assert.equal(name.writes,1);
  assert.equal(parts.swaps,1);
  assert.equal(parts.children[0].style.borderColor,'#f00');
  assert.equal(parts.children[1].className,'broken');
  assert.equal(count.textContent+note.textContent,'×3注意');
  assert.equal(line.children[0].style['--left'],'0.4000');
  bar.render({name:'x',share:2});
  assert.equal(line.children[0].style['--left'],'1.0000');
  assert.equal(note.textContent+count.textContent,'');
  bar.render(null);
  assert.equal(bar.shown,false);
  bar.dispose();
  assert.equal(doc.body.children.length,0);
});

test('folding marks what steps aside, and nothing of it stays behind', () => {
  const [panel,map] = [new El('aside'),new El('button')], doc = page({aside:[panel],'#map':[map]}), root = doc.documentElement;
  const fold = createFightFold({document:doc,fold:{field:['aside'],chief:['#map','#gone']}});
  root.className = 'mine';
  fold.set('field');
  assert.equal(root.className,'mine field-fight');
  assert.deepEqual([panel.dataset.fightFold,map.dataset.fightFold],['field','chief']);
  fold.set('chief');
  assert.equal(root.className,'mine chief-fight');
  fold.set(null);
  assert.equal(root.className,'mine');
  assert.deepEqual([panel.dataset,map.dataset],[{},{}]);
  assert.throws(() => fold.set('duel'));
});

test('the sheet folds on touch and narrow screens only, never over the shared touch HUD', () => {
  const css = readFileSync(new URL('../boss-bar.css',import.meta.url),'utf8'), wide = css.slice(0,css.indexOf('@media(pointer:coarse)'));
  assert.ok(!wide.includes('data-fight-fold'));
  assert.match(css,/\.field-fight:not\(\[data-hud=shared\]\) \[data-fight-fold=field\]/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/#[a-z][\w-]*[ ,{.:]/i);
});

test('the interact button names its key only where there are keys', () => {
  assert.equal(promptWords('F','打開木箱',false),'F · 打開木箱');
  assert.equal(promptWords('F','打開木箱',true),'打開木箱');
  assert.equal(promptWords('E','說話'),'E · 說話');
});
