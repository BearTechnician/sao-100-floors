"""Triangles of the whole frame, every pass counted, in six views on a phone and a laptop.
This is a ratchet, NOT the budget. The budget is 50,000 triangles on a phone and 120,000 on a laptop for each view, and it has not
been raised: most views are over it, and the module prints by how much. It fails only when a view costs more than MEASURED plus 5%,
so that nothing gets worse while the views come down. After a reduction, lower MEASURED to the printed numbers; never raise it."""
BUDGET = {"laptop": 120_000, "phone": 50_000}
SLACK = 1.05
# Player x, z and height, camera and its target, in scene metres, and whether the town's people are about.
VIEWS = {
    "plaza": ((3, 0, .8), ((9, 3.6, 6.5), (0, 2.4, -3)), True),
    "market": ((-97, -36, .8), ((-109, 3.4, -30), (-91, 2.6, -19)), True),
    "north canal": ((0, -40, .8), ((12, 2.2, -50), (0, 1.4, -50)), True),
    "sunken town": ((1033, -1856.6, 1.4), None, False),
    "harbor": ((-426, 1, .8), ((-421, 3.4, 3.6), (-430, 1.9, -3)), False),
    "isle": ((394, -699, .8), ((388, 3.4, -694), (400, 3, -700)), False),
}
SUNKEN_YAW = .45
# The highest frame of several runs, by day and without the year-end decorations.
MEASURED = {
    "laptop": {"plaza": 120_580, "market": 94_065, "north canal": 108_703, "sunken town": 125_796, "harbor": 84_808, "isle": 107_099},
    "phone": {"plaza": 52_898, "market": 53_786, "north canal": 50_963, "sunken town": 57_043, "harbor": 38_128, "isle": 42_530},
}
SCREENS = {"laptop": dict(viewport=dict(width=1600, height=900)),
           "phone": dict(viewport=dict(width=844, height=390), device_scale_factor=2, has_touch=True, is_mobile=True)}
# The hour stands still. Passers-by walk where chance takes them, which alone moves a view by a tenth, so here they stand on fixed spots
# round the player: the same number is drawn as in the game, always in the same places.
SEED = "window.slot = 0;"
PEOPLE = """about => {
  const {townLife:town, player} = test24, {crowd, people} = town;
  crowd.update = () => {};
  crowd.recycle = () => false;
  const put = (w, r, a) => Object.assign(w,{x:player.x+r*Math.cos(a),y:-player.z+r*Math.sin(a),yaw:a});
  crowd.members.forEach((m,i) => { put(m,about ? 5+43*Math.sqrt(i/crowd.members.length) : 900,i*2.4); m.fade = 1; });
  people.forEach((p,i) => { p.walker.update = () => {}; put(p.walker,about ? 6+7*i : 900,1+i*1.9); });
}"""
# A person who has just arrived throws the shadow of the full body until the light one is loaded: that is loading, not the view.
# A fixed wait was too short on a busy machine (laptop market 165,000 to 179,000 on the way to 157,599).
LOADING = """() => {
  const heavy = [];
  review24.scene.traverseVisible(o => { if (o.isSkinnedMesh && o.castShadow && o.name !== 'Light shadow' && !o.userData.ownShadow)
    heavy.push(`${o.parent?.name}/${o.name} ${(o.geometry.index?.count ?? 0)/3}`); });
  return heavy;
}"""
FRAMES = "() => new Promise(done => { window.samples = []; setTimeout(() => done(Math.max(...samples.map(s => s[2]))),2500); })"


def settled(page, name):
    """The heaviest frame of 5 s in which nobody was loading and the two halves agree to a twentieth."""
    spells = []
    for _ in range(40):
        before = page.evaluate(LOADING)
        spells.append(page.evaluate(FRAMES))
        if before or page.evaluate(LOADING):
            spells.clear()
        elif len(spells) > 1 and max(spells[-2:]) <= min(spells[-2:])*SLACK:
            return max(spells[-2:])
    raise AssertionError(f"{name} never settled, last {spells[-5:]}, still with a full shadow: {page.evaluate(LOADING)}")


def measure(session, level):
    got = {}
    with session(**SCREENS[level]) as page:
        page.add_init_script(SEED)
        asked = set()
        page.on("request", lambda q: asked.add(q))
        for done in ("requestfinished", "requestfailed"):
            page.on(done, lambda q: asked.discard(q))
        page.goto(page.url.split("?")[0] + f"?winter=off&travel=all&flag=flag_f024_channel_open&quality={level}")
        page.wait_for_function("window.test24 && document.querySelector('output').textContent.includes('WASD')", timeout=90000)
        for name, ((x, z, y), camera, town) in VIEWS.items():
            page.evaluate("([x,y,z,camera,yaw]) => { test24.player.set(x,y,z); window.shotCamera = camera; if (!camera) test24.face(yaw); }",
                          [x, y, z, camera, SUNKEN_YAW])
            page.evaluate(PEOPLE, town)
            page.wait_for_timeout(6000)  # people and the place's own scenery arrive
            # A busy machine needs longer: the isle was once measured before its tree and stones were there, 31,914 for 42,530.
            for _ in range(120):
                if not asked:
                    break
                page.wait_for_timeout(500)
            else:
                raise AssertionError(f"{name}: still loading {[q.url for q in asked]}")
            page.wait_for_timeout(2000)
            got[name] = settled(page, name)
    return got


def run(session):
    worse = []
    for level, budget in BUDGET.items():
        for name, triangles in measure(session, level).items():
            known = MEASURED[level].get(name)
            print(f"FRAME {level} {name}: {triangles:,} triangles, {triangles - budget:+,} against the budget of {budget:,}", flush=True)
            if known is None or triangles > known * SLACK:
                worse.append(f"{level} {name}: {triangles:,}, was {known}")
    assert not worse, f"whole frames got heavier than measured plus 5% (a ratchet, not the budget): {worse}"
