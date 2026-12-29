"""The things people hold on this website: a rubber stamp, a house key, case files, a clock.

  blender -b -P blender/objects.py -- pictures <folder> [size] [samples]
  blender -b -P blender/objects.py -- stamp <file.glb>

`pictures` renders one transparent picture per object for the sign-in page. `stamp` writes the stamp
that hits the glass in the film, with one colour per corner instead of a picture."""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import add, box, camera, clear, join, lathe, light, linear, material, render, ring, text, tube, world

FONT = os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts", "arialbd.ttf")
WOOD, DARK, BRASS, RUBBER = "#8a4b2a", "#5a2c1a", "#d9a441", "#2b2f3a"


def stamp():
    """Stands on its rubber, handle up. 2.9 wide, 1.25 deep: the size of the print on the glass."""
    wood, dark = material("wood", WOOD, 0.35, speckle=0.25, scale=3), material("dark wood", DARK, 0.3, speckle=0.2, scale=3)
    brass, rubber = material("brass", BRASS, 0.25, 0.9), material("rubber", RUBBER, 0.8)
    return [
        box("rubber", (2.86, 1.22, 0.12), (0, 0, 0), rubber, 0.03),
        box("block", (3.0, 1.34, 0.42), (0, 0, 0.12), wood, 0.09, steps=4),
        lathe("collar", [(0, 0), (0.36, 0), (0.36, 0.06), (0.3, 0.12), (0.24, 0.14), (0.24, 0.2), (0, 0.2)], (0, 0, 0.54), brass, 40),
        lathe("handle", [(0, 0), (0.17, 0), (0.15, 0.16), (0.13, 0.38), (0.15, 0.6), (0.24, 0.82), (0.34, 1.02), (0.385, 1.22), (0.36, 1.42), (0.26, 1.57), (0.12, 1.64), (0, 1.655)], (0, 0, 0.72), dark, 40),
    ]


def key(number="21", tone="#2dd4bf"):
    brass, tag = material("brass", BRASS, 0.22, 0.95), material("tag", tone, 0.4)
    steel, ink = material("steel", "#c8d2e0", 0.2, 0.95), material("ink", "#0b1220", 0.6)
    flat = (math.pi / 2, 0, 0)
    parts = [ring("bow", 0.42, 0.12, (0, 0, 1.75), brass, flat, 48), lathe("neck", [(0, 0), (0.15, 0), (0.15, 0.1), (0.1, 0.14), (0, 0.14)], (0, 0, 1.12), brass, 28),
             lathe("shaft", [(0, 0), (0.085, 0), (0.085, 1.32), (0, 1.32)], (0, 0, -0.1), brass, 24)]
    for z, w in ((-0.06, 0.36), (0.12, 0.26), (0.3, 0.38)):
        parts.append(box("bit", (w, 0.1, 0.12), (w / 2 + 0.04, 0, z), brass, 0.015))
    parts.append(ring("loop", 0.3, 0.035, (0.0, 0.0, 2.34), steel, (math.pi / 2, 0, 0.9), 40))
    label = [box("tag", (0.78, 0.09, 1.06), (0, 0, -1.2), tag, 0.12, steps=5), text("home", number, 0.46, (0, -0.052, -0.66), ink, font=FONT)]
    for ob in label:
        ob.rotation_euler.y += 0.45
        ob.location = Vector((0.62, -0.18, 2.12)) + Vector((ob.location.z * math.sin(0.45), ob.location.y, ob.location.z * math.cos(0.45)))
    return parts + label


def files():
    rng, parts = random.Random(4), []
    paper, tie, ink = material("paper", "#f1ead9", 0.9), material("tie", "#ef4444", 0.6), material("ink", "#0b1220", 0.6)
    tones = ["#c99a5b", "#b9864a", "#d3a869", "#c08f52", "#cfa263"]
    z = 0.0
    for i, tone in enumerate(tones):
        turn, x, y = rng.uniform(-0.16, 0.16), rng.uniform(-0.07, 0.07), rng.uniform(-0.06, 0.06)
        card = material(f"card{i}", tone, 0.75, speckle=0.12, scale=3)
        thick = rng.uniform(0.2, 0.34)
        parts += [box("under", (2.5, 1.8, 0.04), (x, y, z), card, 0.015, (0, 0, turn)), box("sheets", (2.38, 1.7, thick), (x, y, z + 0.04), paper, 0.02, (0, 0, turn + 0.01)),
                  box("cover", (2.5, 1.8, 0.04), (x, y, z + 0.04 + thick), card, 0.015, (0, 0, turn))]
        parts.append(box("tab", (0.62, 0.3, 0.035), (x - 0.7 + i * 0.32, y - 0.9, z + 0.05 + thick), card, 0.012, (0, 0, turn)))
        z += thick + 0.09
    parts += [box("tie", (0.1, 1.96, z + 0.03), (0.55, 0, -0.01), tie, 0.02, (0, 0, 0.03)), box("tie", (2.66, 0.1, z + 0.03), (0, 0.25, -0.01), tie, 0.02, (0, 0, 0.03))]
    parts += [ring("bow", 0.2, 0.045, (0.36, 0.2, z + 0.12), tie, (0.5, -0.5, 0), 24), ring("bow", 0.2, 0.045, (0.76, 0.3, z + 0.12), tie, (0.5, 0.5, 0), 24)]
    return parts


def clock():
    shell, face, hand = material("shell", "#2f6fd0", 0.3), material("face", "#f4efe3", 0.6), material("hand", "#0b1220", 0.4)
    brass, red = material("brass", BRASS, 0.25, 0.9), material("red", "#ef4444", 0.4)
    front = (math.pi / 2, 0, 0)
    c = Vector((0, 0, 1.35))
    parts = [lathe("case", [(0, 0), (0.94, 0), (1.06, 0.1), (1.1, 0.3), (1.1, 0.55), (1.0, 0.62), (0.97, 0.56), (0, 0.56)], c + Vector((0, 0.3, 0)), shell, 64, front),
             lathe("dial", [(0, 0), (0.97, 0)], c + Vector((0, -0.265, 0)), face, 64, front), ring("rim", 1.02, 0.05, c + Vector((0, -0.31, 0)), brass, front, 64)]
    for i in range(12):
        a = i * math.pi / 6
        long = i % 3 == 0
        parts.append(box("mark", (0.055 if long else 0.035, 0.02, 0.17 if long else 0.1), c + Vector((math.sin(a) * (0.76 if long else 0.81), -0.285, math.cos(a) * (0.76 if long else 0.81))), hand, 0.004, (0, a, 0)))
    for a, length, w, tone, y in ((-1.05, 0.5, 0.085, hand, -0.3), (0.95, 0.76, 0.06, hand, -0.32), (2.75, 0.74, 0.025, red, -0.34)):
        parts.append(box("hand", (w, 0.02, length), c + Vector((0, y, 0)), tone, 0.006, (0, a, 0)))
    parts.append(lathe("pin", [(0, 0), (0.07, 0), (0.07, 0.06), (0, 0.06)], c + Vector((0, -0.31, 0)), brass, 20, front))
    for x in (-1, 1):
        parts.append(lathe("bell", [(0, 0.34), (0.16, 0.31), (0.3, 0.2), (0.36, 0.04), (0.36, 0), (0, 0.02)], c + Vector((x * 0.62, 0, 1.0)), brass, 36, (0, x * 0.55, 0)))
        parts.append(tube("foot", [c + Vector((x * 0.6, 0, -0.85)), c + Vector((x * 0.84, -0.02, -1.33))], 0.08, brass, 14, taper=0.055))
    parts.append(box("hammer", (0.1, 0.12, 0.3), c + Vector((0, 0, 1.1)), hand, 0.03))
    return parts


def studio():
    """Warm light from the front left, teal and amber from behind: the colours of the two kinds of glass."""
    world("#2c4270", 0.8)
    light("key", "AREA", 560, "#ffe9cf", (-4.5, -5.5, 6), (0, 0, 1), size=3.5)
    light("proven", "AREA", 520, "#2dd4bf", (4.8, 3.2, 3.2), (0, 0, 1), size=2.5)
    light("unproven", "AREA", 300, "#f59e0b", (-4.6, 3.6, 1.6), (0, 0, 1), size=2)
    light("fill", "AREA", 60, "#9cc0ff", (3, -6, 1), (0, 0, 1), size=4)


def picture(build, path, size, samples, look, turn=(0, 0, 0)):
    clear()
    parts = build()
    ob = join(parts, "thing")
    ob.rotation_euler = turn
    bpy.context.view_layer.update()
    spots = [ob.matrix_world @ v.co for v in ob.data.vertices]
    low, high = Vector(map(min, zip(*spots))), Vector(map(max, zip(*spots)))
    middle, reach = (low + high) / 2, max((s - (low + high) / 2).length for s in spots)
    studio()
    camera(middle + Vector(look).normalized() * reach * 4.6, middle, 78)
    render(path, size, size, samples, clear_film=True, quality=88)


def stamp_model(path):
    clear()
    ob = join(stamp(), "stamp")
    mesh = ob.data
    tint = mesh.attributes.new("_TINT", "FLOAT_VECTOR", "POINT")
    colours = {"wood": WOOD, "dark wood": DARK, "brass": BRASS, "rubber": RUBBER}
    for p in mesh.polygons:
        c = linear(colours[mesh.materials[p.material_index].name.split(".")[0]])[:3]
        for v in p.vertices:
            tint.data[v].vector = c
    # The website looks along -z at the glass, so the stamp points away from the viewer.
    ob.rotation_euler.x = 0
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    for p in mesh.polygons:
        p.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(35))
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_materials="NONE", export_normals=True, export_tangents=False, export_attributes=True, export_apply=True, export_animations=False, export_yup=False)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    if args[0] == "stamp":
        stamp_model(args[1])
    else:
        folder, size, samples = args[1], int(args[2]) if len(args) > 2 else 480, int(args[3]) if len(args) > 3 else 96
        os.makedirs(folder, exist_ok=True)
        picture(key, os.path.join(folder, "key.webp"), size, samples, (0.35, -1, 0.15), (0, -0.35, 0.25))
        picture(lambda: key("8", "#f59e0b"), os.path.join(folder, "key-2.webp"), size, samples, (-0.35, -1, 0.15), (0, -0.15, -0.35))
        picture(stamp, os.path.join(folder, "stamp.webp"), size, samples, (-0.55, -1, 0.5), (0.1, 0.12, 0.2))
        picture(files, os.path.join(folder, "files.webp"), size, samples, (-0.55, -1, 0.75))
        picture(clock, os.path.join(folder, "clock.webp"), size, samples, (-0.42, -1, 0.2))
