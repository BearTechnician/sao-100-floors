// 「名字 [菁英]」：野外魔物偶爾出現的強化版。模型、動作與出招時間都和原本的一樣，只是大一點、顏色不同、耐打一點、掉落較好。
// 規則（一區一隻、擊倒後十分鐘內不再出現、不站在傳送點旁）和第 24 層相同；純邏輯，不依賴 three.js。
import { FOE_STATS } from './combat.js';
import { NODES } from './data.js';
import { KEYS } from './save.js';

export const ELITE = {
  suffix: ' [菁英]', hp: 1.5, atk: 1.2, exp: 2,
  size: 1.12,               // 模型、身體半徑、攻擊範圍與地上的預兆一起放大
  // 原本的顏色乘上這個：偏紅；蕈菇本來就紅，改成暗紫
  tint: { treefolk: [1.5, 0.72, 0.62], mushroom: [0.6, 0.55, 1.7], crab: [2.2, 0.7, 0.6], freshcrab: [2.2, 0.7, 0.6] },
  sure: 1, rare: 2.5,       // 最常見的掉落至少一份；稀有掉落的機率倍數
  chance: 0.08, most: 1,    // 每次出現時的機率；同一區同時最多幾隻
  cooldown: 600000,         // 擊倒後多久內這一區不再出現（毫秒，關掉網頁也繼續算）
  gate: 18, stroll: 12,     // 離傳送點至少這麼遠；也不會站在看得到剛傳送來的人的地方（警戒距離＋散步範圍）
  notice: 16,               // 走近這個距離就顯示名牌
};

const made = new Map();
/** 這一隻的數值：一般就是 FOE_STATS，菁英是放大過的一份 */
export function statsOf({ kind, elite }) {
  const S = FOE_STATS[kind];
  if (!elite) return S;
  if (!made.has(kind)) made.set(kind, { ...S, name: S.name + ELITE.suffix, hp: Math.round(S.hp * ELITE.hp), atk: Math.round(S.atk * ELITE.atk), reach: S.reach * ELITE.size });
  return made.get(kind);
}

/** 平面座標 (x, y) 夠不夠遠離每個傳送點 */
export const mayStand = (kind, x, y) => NODES.every((n) => Math.hypot(n.x - x, n.y - y) >= Math.max(ELITE.gate, FOE_STATS[kind].aggro + ELITE.stroll));

/** want：'none' 不出現；'all' 每一區都有一隻（看畫面與測試用） */
export function createElites({ store = null, now = () => Date.now(), random = Math.random, want = null } = {}) {
  const out = new Map(); // 區域 → 現在在場的那幾隻
  let until = {}; // 區域 → 等到什麼時候
  try { const o = JSON.parse(store?.getItem(KEYS.elites) || '{}'); if (o && typeof o === 'object') for (const [zone, t] of Object.entries(o)) if (Number.isFinite(t)) until[zone] = Math.min(t, now() + ELITE.cooldown); } // 時鐘被調回去時，最多也只等一輪
  catch { /* 壞掉就當作沒有 */ }
  const here = (zone) => out.get(zone) || out.set(zone, new Set()).get(zone);
  return {
    /** 魔物 f 出現時問一次：這次是不是菁英 */
    roll(f) {
      const set = here(f.zone); set.delete(f);
      if (want === 'none' || set.size >= ELITE.most || !mayStand(f.kind, f.hx, f.hy)) return false;
      if (now() < (until[f.zone] || 0) || (want !== 'all' && random() >= ELITE.chance)) return false;
      set.add(f); return true;
    },
    /** 菁英 f 被擊倒：這一區開始等 */
    fell(f) {
      if (!here(f.zone).delete(f)) return;
      until[f.zone] = now() + ELITE.cooldown;
      until = Object.fromEntries(Object.entries(until).filter(([, t]) => t > now()));
      store?.setItem(KEYS.elites, JSON.stringify(until));
    },
  };
}
