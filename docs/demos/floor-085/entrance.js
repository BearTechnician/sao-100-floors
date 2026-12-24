// 守層首領的進場特寫：接戰那一刻停住戰鬥，鏡頭從上方的頭往下拍到正面並靠近，黑邊下方叫出名號。
// 第一次播 2.4 秒；被打倒後再挑戰只播 0.6 秒；走出圓廳再進來不重播。點一下跳過，那一下不會變成攻擊。
// 時間、何時播、跳過與鏡頭算法是共用模組 docs/shared/burst/entrance.js；這裡只放本層的資料與接法。
import { createEntrance, listenForSkip } from '../../shared/burst/entrance.js';
import { prefersReducedMotion } from '../../shared/burst/burst-cinema.js';

const STEP = 1 / 60, BOSS = 'trihead';
export const ENTRANCES = {
  trihead: { name: '三頭漩渦', reading: '守層首領', color: '#58c8ff', length: 144, view: [
    [0, [2, 5, 24], [0, 13, 4]],
    [0.3, [2, 5, 23], [0, 12, 5]],
    [0.65, [1.5, 4.5, 21], [0, 9, 6]],
    [1, [1, 4, 19], [0, 8, 6]]] },
};

/** top(x, y) 是該點地面（含擋住鏡頭的岩壁）的高度；win 收按鍵與點擊，測試時可以不給 */
export function createBossEntrance({ fight, boss, state, top, win = null, calm = prefersReducedMotion() }) {
  const shot = createEntrance({ table: ENTRANCES, calm });
  let owed = 0, aim = 0;
  if (win) listenForSkip(shot, { win });
  // 特寫期間與跳過的那一下不出招；放開格擋照常
  for (const k of ['attack', 'skill', 'dodge']) { const run = fight[k].bind(fight); fight[k] = (...v) => (shot.deaf ? false : run(...v)); }
  { const run = fight.guard.bind(fight); fight.guard = (on) => { if (!on || !shot.deaf) run(on); }; }
  return fight.entrance = {
    get entering() { return shot.entering; },
    view: () => shot.view(),
    /** 接戰。回傳是否播特寫；播的話主角面向首領、鏡頭在他背後，手上的動作取消 */
    begin() {
      if (!shot.begin(BOSS)) return false;
      owed = 0; aim = Math.atan2(boss.x - state.x, boss.y - state.y);
      return true;
    },
    /** 主角被打倒：下一次播短的 */
    lost: () => shot.lost(BOSS),
    skip: () => shot.skip(),
    /** 當作已看過，不播（測試用） */
    known() { shot.begin(BOSS); shot.clear(); },
    /** 每幀；結束時交還戰鬥 */
    update(dt) {
      if (shot.entering) state.yaw = state.camYaw = aim;
      for (owed = Math.min(owed + dt, 0.1); owed >= STEP - 1e-9; owed -= STEP) if (shot.step()) { owed = 0; fight.opening(); }
    },
    aim(camera) {
      const g = boss.g.position, { eye, look } = shot.camera({ x: g.x, z: g.z, ground: g.y, yaw: boss.g.rotation.y }, camera.aspect);
      camera.position.set(eye.x, Math.max(eye.y, top(eye.x, -eye.z) + 0.6), eye.z);
      camera.lookAt(look.x, look.y, look.z);
    },
  };
}
