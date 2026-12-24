"""第 85 層的「玩家」：只用真的鍵盤、滑鼠與觸控來玩，測試掛鉤只拿來看（座標、任務步驟、血量）。
給 browser_floor_085_play.py 使用。"""
import math
import time

# 找路：從所在位置到目標的 1.5 公尺格 A*，用遊戲自己的「能不能走」判斷。只算路，不移動角色。
PATH = """async ([tx, ty, near]) => {
  const D = await import(new URL('./data.js', location.href)), G = await import(new URL('./ground.js', location.href));
  const f = __f085, S = 1.5, sx = f.state.x, sy = f.state.y, id = (i, j) => (i + 5000) * 10000 + j + 5000;
  const at = (i, j) => [sx + i * S, sy + j * S], seen = new Map(), ok = (x, y) => D.walkable(x, y) && !f.collider.blocked(x, y, 0.55);
  const foes = f.foes.list.filter((q) => q.st !== 'dead').map((q) => [q.x, q.y]);
  const heap = [], push = (n) => { let k = heap.push(n) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p].f <= heap[k].f) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let k = 0; ;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c].f < heap[m].f) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return r; };
  push({ i: 0, j: 0, g: 0, f: Math.hypot(tx - sx, ty - sy), p: null }); let best = null, n = 0;
  while (heap.length && n++ < 260000) {
    const c = pop(), k = id(c.i, c.j); if (seen.has(k)) continue; seen.set(k, c);
    const [x, y] = at(c.i, c.j), d = Math.hypot(tx - x, ty - y); if (!best || d < best.d) best = { c, d };
    if (d <= near) break;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const i = c.i + a, j = c.j + b; if (seen.has(id(i, j))) continue;
      const [u, v] = at(i, j); if (!ok(u, v) || !G.canClimb(x, y, u, v) || !ok((x + u) / 2, (y + v) / 2)) continue;
      const w = Math.hypot(a, b) * S, off = Math.min(12, D.routeDist(u, v)) / 12;
      let fear = 0; for (const [p, q] of foes) { const e = Math.hypot(p - u, q - v); if (e < 13) fear += (13 - e) * 0.5; }
      const g = c.g + w * (1 + off * 0.25 + fear); push({ i, j, g, f: g + Math.hypot(tx - u, ty - v), p: c });
    }
  }
  const out = []; for (let c = best.c; c; c = c.p) out.push(at(c.i, c.j)); return { path: out.reverse(), left: best.d };
}"""
LOOK = """() => { const f = __f085, s = f.state, pc = f.fight.pc; return { x: s.x, y: s.y, cam: s.camYaw, yaw: s.yaw, hp: pc.hp, dead: pc.dead, near: f.story.near,
  open: f.story.open, step: f.quest.step.id, node: s.lastNode, time: f.gameTime, choice: !!f.story.choice,
  foes: f.foes.list.filter((q) => q.st !== 'dead' && Math.hypot(q.x - s.x, q.y - s.y) < 16).map((q) => [q.x, q.y, q.st, q.kind, q.elite]) }; }"""


class Player:
    def __init__(self, page, touch=False):
        self.p, self.touch, self.held = page, touch, set()
        self.cdp = page.context.new_cdp_session(page) if touch else None
        self.fingers = {}

    def see(self):
        return self.p.evaluate(LOOK)

    # ── 手指與鍵盤 ──
    def _touch(self, kind):
        self.cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"id": i, "x": x, "y": y} for i, (x, y) in self.fingers.items()]})

    def finger(self, i, at):
        new = i not in self.fingers
        if at is None:
            if not new:
                del self.fingers[i]
                self._touch("touchEnd")
            return
        self.fingers[i] = at
        self._touch("touchStart" if new else "touchMove")

    def tap(self, selector):
        r = self.p.locator(selector).first.bounding_box()
        assert r, f"沒有可以點的 {selector}"
        x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
        if self.touch:
            self.finger(5, (x, y))
            self.p.wait_for_timeout(50)
            self.finger(5, None)
        else:
            self.p.mouse.click(x, y)

    def press_button(self, selector):
        """清單裡的按鈕：先捲到看得見再點"""
        self.p.locator(selector).first.scroll_into_view_if_needed(timeout=3000)
        self.tap(selector)

    def key(self, code, hold=0):
        self.p.keyboard.down(code)
        self.p.wait_for_timeout(hold or 40)
        self.p.keyboard.up(code)

    def hold(self, *codes):
        for c in self.held - set(codes):
            self.p.keyboard.up(c)
        for c in set(codes) - self.held:
            self.p.keyboard.down(c)
        self.held = set(codes)

    def turn(self, by):
        """拖曳畫面轉鏡頭；by：弧度"""
        w = self.p.viewport_size
        dx = max(-w["width"] * 0.3, min(w["width"] * 0.3, by / 0.006))
        x, y = w["width"] * 0.5, w["height"] * (0.3 if self.touch and w["height"] < w["width"] else 0.5)
        if self.touch:
            for k in (0, 0.5, 1):
                self.finger(3, (x + dx * k, y))
            self.finger(3, None)
        else:
            self.p.mouse.move(x, y)
            self.p.mouse.down()
            self.p.mouse.move(x + dx, y, steps=3)
            self.p.mouse.up()

    def steer(self, rel):
        """往鏡頭的 rel 方向（弧度，0 是前方）跑；None 是停"""
        if self.touch:
            if rel is None:
                return self.finger(1, None)
            r = self.p.locator("#stick").bounding_box()
            cx, cy = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2
            if 1 not in self.fingers:
                self.finger(1, (cx, cy))
            return self.finger(1, (cx + math.sin(rel) * 52, cy - math.cos(rel) * 52))
        if rel is None:
            return self.hold()
        k = round(rel / (math.pi / 4)) % 8
        self.hold("ShiftLeft", *[["KeyW"], ["KeyW", "KeyD"], ["KeyD"], ["KeyD", "KeyS"], ["KeyS"], ["KeyS", "KeyA"], ["KeyA"], ["KeyA", "KeyW"]][k])

    # ── 走路 ──
    def walk(self, x, y, near=1.5, limit=240, until=None, fight=True, tick=None):
        """用跑的到 (x, y)。until(look) 成立就停。回傳花了幾秒（遊戲時間）"""
        t0 = self.see()["time"]
        end, path, i, stuck, last = time.time() + limit, None, 0, 0, None
        shown = t0
        while time.time() < end:
            s = self.see()
            if tick and s["time"] - shown > 8:
                shown = s["time"]
                tick(s)
            if s["dead"] or (until and until(s)):
                break
            if math.hypot(x - s["x"], y - s["y"]) <= near:
                break
            if fight and any(f[2] != "idle" and math.hypot(f[0] - s["x"], f[1] - s["y"]) < 9 for f in s["foes"]):
                self.steer(None)
                self.fight(near=16)
                path = None
                continue
            if last and math.hypot(s["x"] - last[0], s["y"] - last[1]) < 0.05:
                stuck += 1
            else:
                stuck = 0
            last = (s["x"], s["y"])
            if path is None or stuck > 6:
                r = self.p.evaluate(PATH, [x, y, near])
                assert len(r["path"]) > 1 or r["left"] <= near + 1, f"走不到 {x:.0f},{y:.0f}：人在 {s['x']:.0f},{s['y']:.0f}，最近只能到 {r['left']:.1f} 公尺"
                path, i, stuck = r["path"], 0, 0
                if r["left"] > near + 1:
                    raise AssertionError(f"走不到 {x:.0f},{y:.0f}，還差 {r['left']:.1f} 公尺")
            while i < len(path) - 1 and math.hypot(path[i][0] - s["x"], path[i][1] - s["y"]) < 2.6:
                i += 1
            to = path[i] if i < len(path) - 1 else (x, y)
            rel = math.atan2(math.sin(math.atan2(to[0] - s["x"], to[1] - s["y"]) - s["cam"]), math.cos(math.atan2(to[0] - s["x"], to[1] - s["y"]) - s["cam"]))
            if abs(rel) > 0.2 and (not self.touch or abs(rel) > 0.7):
                self.turn(rel)
                rel = 0 if not self.touch else rel
            self.steer(rel)
            self.p.wait_for_timeout(60)
        self.steer(None)
        return self.see()["time"] - t0

    def go(self, spot, **kw):
        """走到互動點，直到畫面出現它的提示"""
        spot_at = "async (id) => { const { SPOTS } = await import(new URL('./quest.js', location.href)); return [SPOTS[id].x, SPOTS[id].y]; }"
        t, near = 0, kw.pop("near", 1.6)
        for _ in range(12):  # 孩子會繞圈跑，追到為止
            t += self.walk(*self.p.evaluate(spot_at, spot), near=near, until=lambda s: s["near"] == spot, **kw)
            self.p.wait_for_timeout(120)
            if self.see()["near"] == spot:
                return t
        raise AssertionError(f"走到 {spot} 旁邊了，畫面卻沒有出現它的提示（現在是 {self.see()['near']}）")

    # ── 說話 ──
    def use(self):
        self.tap("#inspect") if self.touch else self.key("KeyE")

    def talk(self, choices=(), shot=None, read=0.25, most=20):
        """按互動，把話看完；choices 依序選。回傳看過的 [誰, 說什麼]"""
        self.p.wait_for_timeout(120)
        self.use()
        self.p.wait_for_function("__f085.story.open", timeout=4000)
        said, choices = [], list(choices)
        for _ in range(most):
            if not self.p.evaluate("__f085.story.open"):
                break
            said.append(self.p.evaluate("[document.getElementById('dwho').textContent, document.getElementById('dtext').textContent]"))
            if shot:
                shot(len(said))
            self.p.wait_for_timeout(int(read * 1000))
            if self.p.evaluate("!!__f085.story.choice"):
                pick = choices.pop(0)
                self.tap(f'#dchoices [data-choice="{pick}"]') if self.touch else self.key(f"Digit{pick + 1}")
            else:
                self.tap("#dnext") if self.touch else self.key("KeyE")
            self.p.wait_for_timeout(60)
        assert not self.p.evaluate("__f085.story.open"), "對話沒有結束"
        self.p.wait_for_timeout(80)
        return said

    # ── 戰鬥 ──
    def fight(self, near=16, limit=60, dodge=True):
        """打到附近沒有魔物；看到腳下的預警就翻滾"""
        end = time.time() + limit
        while time.time() < end:
            s = self.see()
            foes = sorted((math.hypot(f[0] - s["x"], f[1] - s["y"]), f) for f in s["foes"] if f[2] != "return")
            if s["dead"] or not foes or foes[0][0] > near:
                break
            d, f = foes[0]
            rel = math.atan2(f[0] - s["x"], f[1] - s["y"]) - s["cam"]
            rel = math.atan2(math.sin(rel), math.cos(rel))
            if d > 2.6:
                if abs(rel) > 0.35:
                    self.turn(rel)
                self.steer(0 if not self.touch else rel)
                self.p.wait_for_timeout(60)
                continue
            self.steer(None)
            if dodge and self.p.evaluate("__f085.fight.foeRings.some((r) => r.g.visible)"):
                self.act("dodge")
                self.p.wait_for_timeout(250)
            else:
                self.act("attack")
                self.p.wait_for_timeout(120)
        self.steer(None)

    def act(self, what):
        if self.touch:
            return self.tap(f'#combat [data-act="{what}"]')
        self.key({"attack": "KeyJ", "dodge": "Space", "main": "KeyK", "burst": "KeyL", "guard": "KeyQ"}[what])
