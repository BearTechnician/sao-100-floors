"""第 85 層從頭玩一遍：真的按鍵、滑鼠與觸控，每段約一分鐘，各段可以單獨跑。
python scripts/browser_floor_085_play.py [--part arrive,town,...] [--view laptop,portrait,landscape] [--shots DIR]"""
import argparse
import json
from functools import partial
from pathlib import Path
from threading import Thread
from time import time

from playwright.sync_api import sync_playwright

from browser_floor_085 import ROOT, Handler, Server, wait_ready
from play_floor_085 import Player

VIEWS = {"laptop": (1280, 720), "portrait": (390, 844), "landscape": (844, 390)}
FLAGS = ["route_taken", "lights_read", "flow_traced", "ridge_open", "trihead_defeated"]
STEP_FLAGS = [0, 1, 1, 2, 3, 4, 5, 5]


class Run:
    def __init__(self, context, base, view, shots):
        self.context, self.base, self.view, self.shots, self.touch = context, base, view, shots, view != "laptop"
        self.errors, self.n = [], 0
        self.part = ""

    def open(self, login=False, node=None):
        """開新的一頁；存檔沿用這個瀏覽器裡的"""
        self.p = p = self.context.new_page()
        p.on("pageerror", lambda e: self.errors.append(str(e)))
        p.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        q = f"dynres=0&quality={'phone' if self.touch else 'laptop'}" + ("" if login else "&nologin") + (f"&node={node}" if node else "")
        p.goto(f"{self.base}?{q}")
        self.me = Player(p, self.touch)
        if not login:
            wait_ready(p)
            p.wait_for_timeout(1500)
        return self.me

    def at_step(self, step, node=None, side=None, items=None):
        """從任務的第 step 步開始：把存檔準備好再載入（這一段之前的事由前面各段測過）"""
        self.open()
        self.p.evaluate("""([step, flags, side, items]) => { const f = __f085, q = f.quest;
          for (const k of flags) q.set('flag_f085_' + k); q.s.step = step; q.save();
          for (const id of side || []) q.log.accept(85, id);
          for (const [id, n] of Object.entries(items || {})) f.bag.add(id, n);
          f.store.flush(); }""", [step, FLAGS[:STEP_FLAGS[step]], side, items])
        self.p.close()
        return self.open(node=node)

    def shot(self, name):
        if self.shots:
            self.n += 1
            self.p.screenshot(path=str(self.shots / f"{self.view}-{self.part}-{self.n:02d}-{name}.jpg"), type="jpeg", quality=80)

    def flash(self):
        return self.p.evaluate("(() => { const t = document.getElementById('toast'); return t.classList.contains('on') ? t.textContent : ''; })()")


def arrive(r):
    """登入、到達、看說明、和禾青說話、取下巡路圖"""
    me = r.open(login=True)
    r.p.wait_for_timeout(2500)
    r.shot("link-start")
    skip = r.p.get_by_role("button", name="SKIP")
    skip.wait_for(timeout=30000)
    skip.click()
    wait_ready(r.p)
    r.p.wait_for_timeout(1500)
    r.shot("first-look")
    me.go("heqing")
    r.shot("heqing-near")
    said = me.talk(shot=lambda n: r.shot(f"heqing-{n}"))
    assert len(said) >= 3, said
    me.go("barrel")
    r.shot("barrel")
    me.talk(shot=lambda n: r.shot(f"map-{n}"))
    assert me.see()["step"] == "toLake"
    r.shot("next-goal")


def town(r):
    """街上的人、商店、旅店、日誌、地圖、換主角、合照、日夜"""
    me = r.at_step(1)
    p = r.p
    for who in ("child", "fisher", "vendor"):
        me.go(who)
        said = me.talk(shot=lambda n, w=who: r.shot(w))
        assert said[0][1], said
        if who != "vendor":
            assert not p.locator("#shop.on").count()
    p.wait_for_selector("#shop.on", timeout=3000)
    r.shot("shop")
    col = p.evaluate("__f085.wallet.col()")
    me.press_button('#shop [data-buy="f085_vendor_dew"] button')
    assert p.evaluate("__f085.bag.count('f085_vendor_dew')") == 1 and p.evaluate("__f085.wallet.col()") < col
    r.shot("bought")
    me.tap("#closeshop") if r.touch else me.key("Escape")
    p.wait_for_timeout(300)
    assert not p.locator("#shop.on").count()
    r.shot("shop-closed")
    me.go("inn")
    r.shot("inn")
    said = me.talk(choices=[0], shot=lambda n: r.shot(f"inn-{n}"))
    r.shot("inn-after")
    before = p.evaluate("__f085.hero.id")
    me.tap("#switch") if r.touch else me.key("Tab")
    p.wait_for_function("(id) => __f085.hero.id !== id", arg=before, timeout=15000)
    p.wait_for_timeout(500)
    r.shot("hero")
    me.tap("#openJournal") if r.touch else me.key("KeyO")
    p.wait_for_timeout(500)
    r.shot("journal")
    me.press_button('#journal [data-tab="codex"]')
    p.wait_for_timeout(300)
    r.shot("codex")
    me.press_button('#journal [data-tab="save"]')
    p.wait_for_timeout(300)
    r.shot("save")
    me.press_button("#menu .close, #menu [data-close], #menu [aria-label*=關閉]") if r.touch else me.key("Escape")
    p.wait_for_timeout(400)
    assert not p.evaluate("__f085.journal.open")
    me.tap("#openMap") if r.touch else me.key("KeyM")
    p.wait_for_timeout(400)
    r.shot("map")
    me.tap("#closemap") if r.touch else me.key("KeyM")
    me.tap("#night") if r.touch else me.key("KeyN")
    p.wait_for_timeout(1200)
    r.shot("night")


def road1(r):
    """從北門跑到豐饒林道"""
    road(r, None, ["shroud", "bounty"])


def road2(r):
    """從豐饒林道跑到湖畔"""
    road(r, "bounty", ["maze", "lake"])


def road(r, start, stops):
    me = r.at_step(1, node=start)
    for id in stops:
        x, y = r.p.evaluate("(id) => { const n = NODE(id); return [n.x, n.y]; }".replace("NODE(id)", "__f085.nodes.find((m) => m.id === id)"), id)
        t = me.walk(x, y, near=30, limit=150, tick=lambda k: r.shot(f"to-{id}"))
        print(f"    走到 {id}：{t:.0f} 秒", flush=True)
        r.p.wait_for_timeout(500)
        r.shot(id)


PARTS = {"arrive": arrive, "town": town, "road1": road1, "road2": road2}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--part")
    ap.add_argument("--view", default="laptop")
    ap.add_argument("--shots", type=Path)
    args = ap.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    server = Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "docs")))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="msedge", args=["--use-angle=d3d11", "--enable-gpu"])
            for view in args.view.split(","):
                for name in args.part.split(",") if args.part else PARTS:
                    w, h = VIEWS[view]
                    context = browser.new_context(viewport={"width": w, "height": h}, is_mobile=view != "laptop", has_touch=view != "laptop")
                    run = Run(context, f"http://127.0.0.1:{server.server_port}/demos/floor-085/index.html", view, args.shots)
                    run.part, t = name, time()
                    PARTS[name](run)
                    assert not run.errors, run.errors[:5]
                    context.close()
                    print(f"{view:9} {name:10} {time() - t:5.1f} 秒 ok", flush=True)
            browser.close()
    finally:
        server.shutdown()
    print("browser_floor_085_play: OK")


if __name__ == "__main__":
    main()
