"""python -m unittest scripts/avatar/rig/test_check.py    Spoils one joint at a time in the delivered rig.glb and expects a fault that names it."""
import json
from pathlib import Path
import struct
import sys
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import check  # noqa: E402

GLB = (HERE.parents[2] / "docs/shared/avatar/submissions/rig.glb").read_bytes()
BONES = json.loads((HERE / "standard.json").read_text(encoding="utf-8"))["bones"]


def spoil(change):
    size = struct.unpack("<I", GLB[12:16])[0]
    g = json.loads(GLB[20:20 + size])
    nodes = {n.get("name"): (i, n) for i, n in enumerate(g["nodes"])}
    change(g, nodes)
    text = json.dumps(g).encode()
    text += b" " * (-len(text) % 4)
    joints, faults = check.read(GLB[:12] + struct.pack("<I", len(text)) + GLB[16:20] + text + GLB[20 + size:])
    return faults + check.compare(joints, BONES)[0]


class Joints(unittest.TestCase):
    def test_delivered(self):
        self.assertEqual(spoil(lambda g, n: None), [])

    def test_every_joint_missing(self):
        for name in (b["name"] for b in BONES if b["name"] != "Root"):
            def drop(g, n):
                g["skins"][0]["joints"].remove(n[name][0])
            self.assertIn(f"{name}: joint is missing", spoil(drop))

    def test_every_joint_renamed(self):
        for name in (b["name"] for b in BONES):
            self.assertIn(f"{name}: joint is called Other here", spoil(lambda g, n: n[name][1].update(name="Other")))

    def test_extra(self):
        def add(g, n):
            g["nodes"].append(dict(name="ControlX", translation=[0, .1, 0]))
            n["Pelvis"][1]["children"].append(len(g["nodes"]) - 1)
            g["skins"][0]["joints"].append(len(g["nodes"]) - 1)
        self.assertIn("ControlX: joint is not part of the standard", spoil(add))

    def test_moved_turned_scaled(self):
        self.assertTrue(any(f.startswith("HandL: ") and "mm away" in f for f in spoil(lambda g, n: n["HandL"][1]["translation"].__setitem__(0, 0))))
        self.assertTrue(any(f.startswith("EyeR: an axis is off by 2.00") for f in spoil(lambda g, n: n["EyeR"][1].update(rotation=[.0174524, 0, 0, .9998477]))))
        self.assertTrue(any(f.startswith("Jaw: scale") for f in spoil(lambda g, n: n["Jaw"][1].update(scale=[1, 1.01, 1]))))

    def test_other_parent(self):
        def move(g, n):
            n["ForearmL"][1]["children"].remove(n["TwistL"][0])
            n["ArmL"][1]["children"].append(n["TwistL"][0])
        self.assertIn("TwistL: parent is ArmL, should be ForearmL", spoil(move))


if __name__ == "__main__":
    unittest.main()
