"""第 85 層從第 24 層共用過來的項目：街上的人。每一項用程式快轉，不等真實時間。
用法：python scripts/browser_floor_085_living.py [--view desktop|phone]
"""
import argparse
from functools import partial
from threading import Thread

from playwright.sync_api import sync_playwright

from browser_floor_085 import ROOT, Handler, Server, wait_ready

# 主角站在四個地方各 40 秒：沒有人走進牆、道具或攤位，彼此與主角不重疊，路線都在石板廣場與土路上
CROWD = """async () => { const f = __f085, t = f.townsfolk, { routeDist } = await import('./data.js'), { avoid } = await import('./townsfolk.js'), out = { bad: [], near: 9, pair: 9, off: 0, seen: 0, routes: t.routes.map((r) => [r.id, r.limit]) };
  while (!t.meshes.size) await new Promise((r) => setTimeout(r, 100));
  for (const [x, y] of [[0, -14], [-14, 0.5], [-41, 38.4], [-60, 63]]) {
    const me = { x, y: 0, z: -y }, stand = [{ x: 5, y: 19 }, { x: -14, y: 20 }];
    for (let i = 0; i < 1500; i++) {
      t.crowd.update(1 / 30, 12, { x, y }, avoid({ x, y }, stand));
      for (const m of t.crowd.members) if (Math.hypot(m.x - x, m.y - y) > 60 && i % 30 === 0) t.crowd.recycle(m, x, y, 8, 30);
      if (i < 300 || i % 5) continue; // 先走開十秒
      const here = t.crowd.members.filter((m) => Math.hypot(m.x - x, m.y - y) < 40);
      for (const m of here) {
        out.seen++; const d = Math.hypot(m.x - x, m.y - y); out.near = Math.min(out.near, d); if (d < 0.45) out.bump = (out.bump || 0) + 1;
        if (f.collider.blocked(m.x, m.y, 0.3)) out.bad.push([m.route.id, +m.x.toFixed(1), +m.y.toFixed(1)]);
        if (Math.hypot(m.x, m.y) > 23.9 && routeDist(m.x, m.y) > 3.2) out.off++;
        for (const o of here) if (o.slot > m.slot) { const q = Math.hypot(m.x - o.x, m.y - o.y); if (q < out.pair) out.pair = q; if (q < 0.45) out.touch = (out.touch || 0) + 1; }
      }
    }
  }
  return out; }"""


def crowd(page):
    r = page.evaluate(CROWD)
    print("街上的人", r, flush=True)
    assert not r["bad"], f"走進障礙物 {r['bad'][:5]}"
    assert not r["off"], "離開街道"
    assert len(r["routes"]) == 4 and r["seen"] > 3000
    assert r.get("bump", 0) < 10 and r.get("touch", 0) < r["seen"] * 0.008, "與主角或彼此重疊"


def run(view):
    phone = view == "phone"
    srv = Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "docs")))
    Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", args=["--use-angle=d3d11", "--enable-gpu"])
        page = b.new_context(viewport={"width": 844, "height": 390} if phone else {"width": 1280, "height": 720}, is_mobile=phone, has_touch=phone).new_page()
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{srv.server_port}/demos/floor-085/index.html?nologin&all=1&dynres=0&quality={'phone' if phone else 'laptop'}")
        wait_ready(page)
        try:
            crowd(page)
        finally:
            b.close()
            srv.shutdown()
    assert not errors, errors[:5]
    print(f"{view}: OK", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--view", choices=["desktop", "phone"])
    a = ap.parse_args()
    for v in [a.view] if a.view else ["desktop", "phone"]:
        run(v)
