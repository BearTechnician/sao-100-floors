"""Triangles of the whole frame, every pass counted, in twenty views on a laptop and a phone held sideways, the camera standing still.
This is a ratchet besides the budget. The budget is 50,000 triangles on a phone and 120,000 on a laptop for each view, and it has not
been raised: these views are under it, and the module prints by how much. It fails when a view is over it, or costs more than MEASURED plus 5%,
so that nothing gets worse. After a reduction, lower MEASURED to the printed numbers; never raise it."""
BUDGET = {"laptop": 120_000, "phone": 50_000}
SLACK = 1.05
# Player x, z and height, camera and its target in scene metres (or a heading for the player's own camera), and whether the town's people are about.
VIEWS = {
    "plaza": ((3, 0, .8), ((9, 3.6, 6.5), (0, 2.4, -3)), True),
    "market": ((-97, -36, .8), ((-109, 3.4, -30), (-91, 2.6, -19)), True),
    "north canal": ((0, -40, .8), ((12, 2.2, -50), (0, 1.4, -50)), True),
    "sunken town": ((1033, -1856.6, 1.4), .45, False),
    "harbor": ((-426, 1, .8), ((-421, 3.4, 3.6), (-430, 1.9, -3)), False),
    "isle": ((394, -699, .8), ((388, 3.4, -694), (400, 3, -700)), False),
}
# The heaviest places of the walk between the travel points, with the year-end decorations on and in the heaviest of their headings.
WINTER = {
    "by the fir": ((10, -16, .8), .39, True),
    "canal street": ((-44, 0, .8), 2.75, True),
    "north street": ((0, -40, .8), 1.57, True),
    "west gate": ((-131.9, 0, .8), 3.14, True),
    "harbor corner": ((-430, -10, .8), 2.75, False),
    "causeway": ((0, -1547, .8), 1.57, False),
    "reed shore": ((-5, -1460, .8), 5.24, False),
    "reed mud": ((-34, -1470, .2), 2.36, False),
    # Chance can put every passer-by in front of the player. Scattered round him they hid that these places were over on a phone.
    "gate, busy": ((0, 0, .8), 3.93, "ahead"),
    "by the mast, busy": ((-13, -14, .8), 3.53, "ahead"),
    "by the fir, busy": ((10, -16, .8), .39, "ahead"),
    "canal street, busy": ((-44, 0, .8), 2.75, "ahead"),
    "market, busy": ((-97, -36, .8), 3.93, "ahead"),
    "north street, busy": ((0, -40, .8), 1.57, "ahead"),
}
# The highest frame of several runs, by day.
MEASURED = {
    "laptop": {"plaza": 101_997, "market": 78_776, "north canal": 89_121, "sunken town": 64_897, "harbor": 81_525, "isle": 104_047,
               "by the fir": 100_935, "canal street": 87_557, "north street": 87_222, "west gate": 90_106, "harbor corner": 105_195, "causeway": 72_949, "reed shore": 75_644, "reed mud": 111_306,
               "gate, busy": 114_929, "by the mast, busy": 112_022, "by the fir, busy": 109_884, "canal street, busy": 94_323, "market, busy": 115_153, "north street, busy": 100_639},
    "phone": {"plaza": 41_389, "market": 33_853, "north canal": 36_715, "sunken town": 30_360, "harbor": 30_045, "isle": 38_680,
              "by the fir": 44_893, "canal street": 45_562, "north street": 43_557, "west gate": 46_574, "harbor corner": 48_385, "causeway": 41_278, "reed shore": 36_678, "reed mud": 46_660,
              "gate, busy": 49_691, "by the mast, busy": 49_377, "by the fir, busy": 48_745, "canal street, busy": 49_370, "market, busy": 47_283, "north street, busy": 43_807},
}
SCREENS = {"laptop": dict(viewport=dict(width=1600, height=900)),
           "phone": dict(viewport=dict(width=844, height=390), device_scale_factor=2, has_touch=True, is_mobile=True)}
# The hour stands still. Passers-by walk where chance takes them, which alone moves a view by a tenth, so here they stand on fixed spots
# round the player: the same number is drawn as in the game, always in the same places.
SEED = "window.slot = 0;"
PEOPLE = """about => {
  const {camera} = test24, way = Math.atan2(camera.position.z-test24.player.z,test24.player.x-camera.position.x);
  const {townLife:town, player} = test24, {crowd, people} = town;
  crowd.update = () => {};
  crowd.recycle = () => false;
  const put = (w, r, a) => Object.assign(w,{x:player.x+r*Math.cos(a),y:-player.z+r*Math.sin(a),yaw:a});
  if (about === 'ahead') crowd.members.forEach((m,i) => { put(m,i < 18 ? 7+1.4*(i%8) : 900,way+(i%2 ? .4 : -.4)*(.2+(i%8)/10)); m.fade = 1; });
  else crowd.members.forEach((m,i) => { put(m,about ? 5+43*Math.sqrt(i/crowd.members.length) : 900,i*2.4); m.fade = 1; });
  people.forEach((p,i) => { p.walker.update = () => {}; put(p.walker,about ? 6+7*i : 900,1+i*1.9); });
}"""
# Monsters wander and come after the player, and the nearest one wears its full body: here each stands where it lives.
FOES = "() => { const {foes} = test24.foes; foes?.reset(); for (const foe of foes?.all ?? []) foe.step = () => {}; }"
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


def measure(session, level, winter, views):
    got = {}
    with session(**SCREENS[level]) as page:
        page.add_init_script(SEED)
        asked = set()
        page.on("request", lambda q: asked.add(q))
        for done in ("requestfinished", "requestfailed"):
            page.on(done, lambda q: asked.discard(q))
        page.goto(page.url.split("?")[0] + f"?winter={winter}&travel=all&flag=flag_f024_channel_open&quality={level}")
        page.wait_for_function("window.test24 && document.querySelector('output').textContent.includes('WASD')", timeout=90000)
        for name, ((x, z, y), camera, town) in views.items():
            page.evaluate("([x,y,z,camera]) => { test24.player.set(x,y,z); const own = typeof camera === 'number'; window.shotCamera = own ? null : camera; if (own) test24.face(camera); }",
                          [x, y, z, camera])
            page.evaluate(PEOPLE, town)
            page.wait_for_timeout(6000)  # people and the place's own scenery arrive
            # A busy machine needs longer: the isle was once measured before its tree and stones were there, 31,914 for 42,530.
            for _ in range(120):
                if not asked:
                    break
                page.wait_for_timeout(500)
            else:
                raise AssertionError(f"{name}: still loading {[q.url for q in asked]}")
            page.evaluate(FOES)
            page.wait_for_timeout(2000)
            got[name] = settled(page, name)
    return got


def run(session):
    worse = []
    for level, budget in BUDGET.items():
        got = measure(session, level, "off", VIEWS) | measure(session, level, "preview", WINTER)
        for name, triangles in got.items():
            known = MEASURED[level].get(name)
            print(f"FRAME {level} {name}: {triangles:,} triangles, {triangles - budget:+,} against the budget of {budget:,}", flush=True)
            if known is None or triangles > min(budget,known * SLACK):
                worse.append(f"{level} {name}: {triangles:,}, was {known}")
    assert not worse, f"whole frames got heavier than measured plus 5%, or than the budget: {worse}"
