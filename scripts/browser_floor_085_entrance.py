"""三頭漩渦進場特寫的瀏覽器檢查，以固定步長（每秒 60 步）播放：真的走進圓廳、播一次、戰鬥與傷害停住、介面收起、整幀繪製量在上限內；
結束後按住的方向馬上走得動；走出再進不重播；被打倒重生後播短的；點一下跳過且不出招。
python scripts/browser_floor_085_entrance.py [--hero kirito|asuna|yuuki] [--shots 資料夾]"""
import argparse
import io
from functools import partial
from pathlib import Path
from threading import Thread

from PIL import Image
from playwright.sync_api import sync_playwright

from browser_floor_085 import ROOT, Handler, Server, wait_ready
from browser_floor_085_roll import SETUP

VIEWS = {"laptop": (1280, 720, "calls", 110), "portrait": (390, 844, "triangles", 50000), "landscape": (844, 390, "triangles", 50000)}
STATE = """() => { const f = __f085, t = f.fight.tri; return { on: f.entrance.entering, engaged: t.engaged, hp: f.fight.pc.hp, sp: f.fight.pc.sp, cd: { ...f.fight.pc.cd }, tri: JSON.stringify(t),
  foes: f.foes.list.map((q) => [q.x, q.y, q.st]).join(), at: [f.state.x, f.state.y], swing: !!f.fight.swing, dash: !!f.fight.dash, early: f.fight.early.act }; }"""
# 特寫中的畫面：看得到的介面、按得到的按鈕、名號的位置
LOOK = """() => { const own = document.querySelector('#burst-cinema'), n = own.querySelector('.name').getBoundingClientRect();
  return { cls: own.className, name: own.querySelector('.name b').textContent, box: [n.left, n.right, n.top / innerHeight, n.bottom / innerHeight, innerWidth], skip: getComputedStyle(own.querySelector('.skip')).display,
    seen: [...document.body.children].filter((e) => !e.matches('#stage,script,style') && e.getClientRects().length && +getComputedStyle(e).opacity > .02).map((e) => e.id || e.className),
    live: [...document.querySelectorAll('button')].filter((e) => e.getClientRects().length && getComputedStyle(e).pointerEvents !== 'none').map((e) => e.id || e.className) }; }"""
# 站到圓廳外 34 公尺、面向首領，再按住前進走進去
OUTSIDE = """() => { const f = __f085, b = f.boss, a = b.facing; f.place(b.x + Math.sin(a) * 34, b.y + Math.cos(a) * 34, a + Math.PI); advance(30); return f.fight.tri.engaged; }"""
WALK_IN = "() => { let n = 0; for (; n < 400 && !__f085.fight.tri.engaged; n++) advance(1); return n; }"
FINISH = "() => { let n = 0; for (; n < 400 && __f085.entrance.entering; n++) advance(1); return n; }"


def check(page, name, unit, limit, shots, hero):
    ev, touch = page.evaluate, name != "laptop"
    assert not ev(OUTSIDE)
    page.keyboard.down("KeyW")
    assert ev(WALK_IN) < 400, "走不進圓廳"
    first, most, cells = ev(STATE), 0, []
    assert first["on"] and first["engaged"], first
    page.wait_for_timeout(400)  # 介面以 CSS 淡出，走真正的時鐘
    for i in range(8):
        now = ev("show()")
        most = max(most, now[unit])
        if shots:
            cells.append(page.screenshot(type="jpeg", quality=88))
        if i == 4:
            look = ev(LOOK)
            left, right, top, bottom, width = look["box"]
            assert look["cls"].startswith("cut") and "chief" in look["cls"] and look["name"] == "三頭漩渦" and look["skip"] == "block", look
            assert not look["seen"] and not look["live"], look
            assert left >= 0 and right <= width and top >= .75 and bottom <= 1, look
        ev("advance(18)")
        if i < 7:
            most = max(most, ev("show()")[unit])
    held = ev(STATE)
    same = [k for k in first if held[k] != first[k] and k != "on"]
    # 第 144 步結束並交還戰鬥；最後那一步戰鬥已經往前走
    assert not held["on"], held
    assert set(same) <= {"tri", "foes", "at", "cd", "sp"}, same
    moved = ev("() => { const f = __f085, a = [f.state.x, f.state.y]; advance(10); return Math.hypot(f.state.x - a[0], f.state.y - a[1]); }")
    assert moved > .2, f"特寫後按住前進沒有馬上走 {moved}"
    page.keyboard.up("KeyW")
    page.wait_for_timeout(450)
    ev("advance(2)")
    after = ev("show()")
    if shots:
        cells.append(page.screenshot(type="jpeg", quality=88))
        pics = [Image.open(io.BytesIO(c)) for c in cells]
        h = 360 if name != "portrait" else 560
        pics = [p.resize((round(p.width * h / p.height), h)) for p in pics]
        cols = 9 if name == "portrait" else 3
        w = pics[0].width
        sheet = Image.new("RGB", (cols * w, -(-len(pics) // cols) * h))
        for k, p in enumerate(pics):
            sheet.paste(p, (k % cols * w, k // cols * h))
        sheet.save(shots / f"entrance-{name}-{hero}.jpg", quality=86)
    assert "on" in ev("document.getElementById('bossbar').className"), "特寫後沒有血條"
    assert not ev("document.documentElement.classList.contains('burst-cinema-shown')")
    print(f"  {name} {hero}: 特寫中最多 {most} {unit}（上限 {limit}），結束後 {after[unit]}", flush=True)

    # 走出去再進來：重新接戰，不重播
    assert ev("() => { const f = __f085, b = f.boss; f.place(b.x + Math.sin(b.facing) * 64, b.y + Math.cos(b.facing) * 64, 0); advance(5); return f.fight.tri.engaged; }") is False
    ev(OUTSIDE)
    page.keyboard.down("KeyW")
    ev(WALK_IN)
    page.keyboard.up("KeyW")
    assert ev("[__f085.fight.tri.engaged, __f085.entrance.entering]") == [True, False]

    # 被打倒、重生後再進來：短的
    ev("(() => { const p = __f085.fight.pc; p.hp = 0; p.dead = true; advance(200); })()")
    assert ev("[__f085.fight.pc.dead, __f085.fight.tri.engaged]") == [False, False]
    ev(OUTSIDE)
    page.keyboard.down("KeyW")
    ev(WALK_IN)
    assert ev("__f085.entrance.entering") and ev("__f085.entrance.view().brief")
    n = ev(FINISH)
    page.keyboard.up("KeyW")
    assert 34 <= n <= 37, n

    # 早按的動作作廢；特寫中按攻擊只會跳過，放開後才是攻擊
    ev("(() => { const p = __f085.fight.pc; p.hp = 0; p.dead = true; advance(200); })()")
    ev(OUTSIDE)
    page.keyboard.down("KeyW")
    page.keyboard.down("KeyQ")
    ev("(() => { const f = __f085; f.place(f.boss.x + Math.sin(f.boss.facing) * 30.05, f.boss.y + Math.cos(f.boss.facing) * 30.05, f.boss.facing + Math.PI); f.fight.pc.cd.dodge = .25; f.fight.dodge(0); window.kept = f.fight.early.act; })()")
    ev(WALK_IN)
    page.keyboard.up("KeyQ")
    was = ev("[kept, __f085.fight.early.act, __f085.entrance.entering, __f085.fight.pc.guarding]")
    assert was == ["dodge", None, True, False], was
    page.keyboard.up("KeyW")
    ev("advance(5)")
    if touch:
        page.touchscreen.tap(page.viewport_size["width"] / 2, page.viewport_size["height"] / 2)
    else:
        page.keyboard.down("KeyJ")
    ev("advance(2)")
    assert ev("[__f085.entrance.entering, !!__f085.fight.swing, __f085.fight.dash]") == [False, False, None]
    if not touch:
        page.keyboard.up("KeyJ")
    ev("advance(8)")
    assert not ev("!!__f085.fight.swing")
    page.keyboard.press("KeyJ")
    ev("advance(1)")
    assert ev("!!__f085.fight.swing"), "跳過後按攻擊沒有出招"
    assert most <= limit, f"{name} {hero}: {most} > {limit} {unit}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--hero", default="kirito", choices=["kirito", "asuna", "yuuki"])
    ap.add_argument("--shots", type=Path)
    args = ap.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with Server(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / "docs"))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel="msedge", args=["--use-angle=d3d11", "--enable-gpu"])
        for name, (width, height, unit, limit) in VIEWS.items():
            phone = name != "laptop"
            page = browser.new_context(viewport=dict(width=width, height=height), has_touch=phone, is_mobile=phone).new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/demos/floor-085/?nologin&all=1&dynres=0&quality={'phone' if phone else 'laptop'}&hero={args.hero}")
            wait_ready(page, entrance=True)
            page.evaluate(SETUP)
            check(page, name, unit, limit, args.shots, args.hero)
            assert not errors, errors
            page.context.close()
        browser.close()
        server.shutdown()
    print("PASS floor 085 entrance")


if __name__ == "__main__":
    main()
