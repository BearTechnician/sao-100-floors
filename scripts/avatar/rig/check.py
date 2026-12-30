"""Compares every joint of a rig.glb with standard.json: names, parents, places, axes, scale, bind matrices, weights.

python check.py rig.glb                                                  the file as it is
blender -b --factory-startup --python-exit-code 1 -P check.py -- rig.glb    the same joints after Blender has read the file
Every fault names its joint. Exit code 1 on any fault. This comes on top of p3.mjs check, which stays the reference.
"""
import json
from pathlib import Path
import struct
import sys

import numpy as np

PLACE, ANGLE, SCALE = 2.0, 1.0, .001  # mm, degrees, share
KINDS = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
SIZES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def turned(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
                     [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
                     [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])


def read(data):
    """Joints of the only skin as (name, parent, 4x4 world matrix), and faults of the skin itself."""
    size = struct.unpack("<I", data[12:16])[0]
    g, body = json.loads(data[20:20 + size]), data[28 + size:]
    nodes, faults = g["nodes"], []
    if len(g.get("skins", ())) != 1:
        return [], [f"expected 1 skin, found {len(g.get('skins', ()))}"]

    def values(index):
        a = g["accessors"][index]
        v, wide = g["bufferViews"][a["bufferView"]], SIZES[a["type"]]
        out = np.frombuffer(body, KINDS[a["componentType"]], a["count"] * wide, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, wide)
        return out / np.iinfo(out.dtype).max if a.get("normalized") else out
    parent, world = {c: i for i, n in enumerate(nodes) for c in n.get("children", ())}, {}

    def place(i):
        if i not in world:
            n, m = nodes[i], np.eye(4)
            if "matrix" in n:
                m = np.array(n["matrix"], float).reshape(4, 4).T
            else:
                m[:3, :3] = turned(n.get("rotation", (0, 0, 0, 1))) * n.get("scale", (1, 1, 1))
                m[:3, 3] = n.get("translation", (0, 0, 0))
            world[i] = place(parent[i]) @ m if i in parent else m
        return world[i]
    skin = g["skins"][0]
    joints = [(nodes[i].get("name", f"node {i}"), nodes[parent[i]].get("name") if parent.get(i) in skin["joints"] else None, place(i)) for i in skin["joints"]]
    bind = values(skin["inverseBindMatrices"])
    if len(bind) != len(joints):
        faults.append(f"{len(joints)} joints but {len(bind)} bind matrices")
        bind = []
    for (name, _, m), b in zip(joints, bind):
        if np.abs(b.reshape(4, 4).T @ m - np.eye(4)).max() > 1e-4:
            faults.append(f"{name}: bind matrix does not match the rest pose")
    for mesh in g["meshes"]:
        for p in mesh["primitives"]:
            a = p["attributes"]
            w = values(a["WEIGHTS_0"])
            if "JOINTS_1" in a or (np.abs(w.sum(1) - 1) > .005).any():
                faults.append(f"{mesh['name']}: more than 4 weights on a point, or a sum other than 1")
    return joints, faults


def compare(joints, bones):
    """Faults and the largest errors (mm, degrees)."""
    faults, want, have = [], {b["name"]: b for b in bones}, {}
    for name, parent, m in joints:
        if name in have:
            faults.append(f"{name}: joint appears twice")
        have[name] = parent, m
    missing, extra = [n for n in want if n not in have], [n for n in have if n not in want]
    for n in list(missing):
        spot = [e for e in extra if np.linalg.norm(have[e][1][:3, 3] - want[n]["point"]) * 1000 <= PLACE and have[e][0] == want[n]["parent"]]
        if spot:
            faults.append(f"{n}: joint is called {spot[0]} here")
            missing.remove(n), extra.remove(spot[0])
    faults += [f"{n}: joint is missing" for n in missing] + [f"{n}: joint is not part of the standard" for n in extra]
    worst = {"mm": (0.0, ""), "degrees": (0.0, "")}
    for n in (n for n in want if n in have):
        parent, m = have[n]
        size = np.linalg.norm(m[:3, :3], axis=0)
        far = float(np.linalg.norm(m[:3, 3] - want[n]["point"]) * 1000)
        turn = float(np.degrees(np.arccos(np.clip(np.diag(m[:3, :3] / size), -1, 1))).max())
        worst["mm"], worst["degrees"] = max(worst["mm"], (far, n)), max(worst["degrees"], (turn, n))
        if parent != want[n]["parent"]:
            faults.append(f"{n}: parent is {parent}, should be {want[n]['parent']}")
        if far > PLACE:
            faults.append(f"{n}: {far:.2f} mm away from its place")
        if turn > ANGLE:
            faults.append(f"{n}: an axis is off by {turn:.2f} degrees")
        if np.abs(size - 1).max() > SCALE:
            faults.append(f"{n}: scale is {size.round(4).tolist()}")
    return faults, worst


def reimport(path):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path), bone_heuristic="BLENDER")
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    turn = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.0]])  # Blender axes back to glTF axes
    out = []
    for b in rig.data.bones:
        m = turn @ np.array(rig.matrix_world @ b.matrix_local)
        out.append((b.name, b.parent and b.parent.name, m))
    return out


def main(path):
    bones = json.loads((Path(__file__).resolve().parent / "standard.json").read_text(encoding="utf-8"))["bones"]
    joints, faults = read(Path(path).read_bytes())
    if "bpy" in sys.modules:
        joints, faults = reimport(path), []
    more, worst = compare(joints, bones)
    print(json.dumps(dict(read_by="Blender" if "bpy" in sys.modules else "file", joints=len(joints), faults=faults + more,
                          largest={k: [round(v, 5), n] for k, (v, n) in worst.items()}), ensure_ascii=False, indent=1))
    return 1 if faults + more else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[-1]))
