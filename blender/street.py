"""The night street behind the glass: a lane corner with a broken streetlight.

  blender -b -P blender/street.py -- preview <file.png> [dark|lit]
  blender -b -P blender/street.py -- build <folder> [texture size] [samples]

`build` bakes the light into two pictures: the street without the lamp, and what the lamp adds.
The website adds them up, so the lamp can flicker and come on without any light calculation."""
import math
import os
import random
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import add, box, camera, clear, from_bmesh, join, lathe, light, material, render, ring, text, tube, world

random.seed(7)
LAMP = Vector((0.15, -1.0, 4.42))
FONT = os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts", "arialbd.ttf")


def street():
    concrete = material("concrete", "#59616f", 0.9, speckle=0.25, scale=3)
    asphalt = material("asphalt", "#30353f", 0.95, speckle=0.35, scale=5)
    paving = material("paving", "#77706a", 0.9, speckle=0.2, scale=4, bricks=(0.42, 0.42, "#3b3a3c"))
    paint = material("paint", "#d5d8dc", 0.7, speckle=0.25, scale=9)
    yellow = material("yellow", "#e0a526", 0.6, speckle=0.2, scale=9)
    black = material("black", "#1c1f26", 0.6)
    plaster = material("plaster", "#c08f6c", 0.9, speckle=0.18, scale=2.2)
    trim = material("trim", "#e3d8c6", 0.85, speckle=0.12, scale=4)
    wood = material("wood", "#2f6f73", 0.6, speckle=0.2, scale=6)
    steel = material("steel", "#6b7686", 0.45, 0.0, speckle=0.12, scale=8)
    dark = material("dark steel", "#2a303b", 0.5)
    tank = material("tank", "#14171d", 0.5)
    brick = material("wall", "#a4583f", 0.95, speckle=0.2, scale=5)
    bark = material("bark", "#4a3728", 0.95, speckle=0.3, scale=10)
    leaf = material("leaf", "#3d7a45", 0.9, speckle=0.35, scale=3)
    leaf2 = material("leaf light", "#5a9450", 0.9, speckle=0.3, scale=3)
    earth = material("earth", "#5b4a3a", 1.0, speckle=0.3, scale=4)
    warm = material("window", "#ffcf87", 0.5, glow="#ffb14d", power=1.5)
    dim = material("window off", "#20304c", 0.3)
    cloth, skin, hair = material("cloth", "#2dd4bf", 0.8), material("skin", "#a56b46", 0.7), material("hair", "#17120f", 0.6)
    phone = material("phone", "#cfe6ff", 0.4, glow="#bcdcff", power=5)
    parts = []
    put = parts.append

    # Ground: one slab, a road in front, a painted kerb, paving and a yard.
    put(box("slab", (9.0, 6.4, 0.42), (0, 0, -0.52), concrete, 0.07, steps=3))
    put(box("road", (8.9, 2.88, 0.1), (0, -1.71, -0.1), asphalt, 0.015))
    put(box("path", (8.9, 1.36, 0.26), (0, 0.5, -0.1), paving, 0.015))
    put(box("yard", (8.9, 1.98, 0.25), (0, 2.18, -0.1), earth, 0.015))
    for i in range(18):
        put(box("kerb", (0.482, 0.17, 0.29), (-4.2 + i * 0.494, -0.225, -0.1), yellow if i % 2 else black, 0.025))
    for i in range(4):
        put(box("dash", (0.72, 0.09, 0.006), (-4.0 + i * 1.6, -2.72, 0.0), paint, 0))
    for i in range(6):
        put(box("zebra", (1.5, 0.24, 0.006), (2.75, -0.62 - i * 0.42, 0.0), paint, 0))
    put(lathe("manhole", [(0, 0.008), (0.24, 0.008), (0.26, 0.012), (0.31, 0.012), (0.31, 0)], (-2.3, -1.55, 0), dark, 28, smooth=False))
    for i in range(5):
        put(box("bar", (0.34, 0.03, 0.006), (-2.3, -1.67 + i * 0.06, 0.008), steel, 0))

    # The lamp: number 4521, dark until somebody really repairs it.
    foot = Vector((-0.95, 0.12, 0.16))
    put(lathe("foot", [(0, 0.0), (0.19, 0.0), (0.19, 0.05), (0.12, 0.1), (0.115, 0.62), (0.085, 0.68), (0, 0.68)], foot, dark, 20))
    pole = [foot + Vector((0, 0, z)) for z in (0.3, 1.5, 2.7, 3.7)]
    top, out = foot + Vector((0, 0, 3.7)), Vector((LAMP.x - foot.x, LAMP.y - foot.y, 0))
    arm = [top + Vector((out.x * t, out.y * t, 0.66 * math.sin(t * math.pi * 0.5))) for t in (0.04, 0.12, 0.22, 0.34, 0.48, 0.64, 0.82)]
    put(tube("pole", pole + arm, 0.07, steel, 14, taper=0.036))
    yaw = math.atan2(out.y, out.x)
    put(box("head", (0.92, 0.27, 0.1), LAMP + Vector((-0.02, 0, 0.02)), steel, 0.045, (0, -0.06, yaw), 3))
    put(box("sensor", (0.1, 0.1, 0.08), LAMP + Vector((-0.12, 0.08, 0.11)), dark, 0.02, (0, 0, yaw)))
    put(box("plate", (0.3, 0.02, 0.17), (foot.x, foot.y - 0.09, 1.62), yellow, 0.008))
    put(text("number", "4521", 0.115, (foot.x, foot.y - 0.104, 1.705), black, font=FONT))

    # The house: flat roof, water tank, sunshades and window bars.
    hx, hy, hw, hd, hh = 2.55, 2.12, 3.3, 1.9, 3.05
    front = hy - hd / 2
    put(box("house", (hw, hd, hh), (hx, hy, 0.15), plaster, 0.03))
    put(box("plinth", (hw + 0.08, hd + 0.08, 0.32), (hx, hy, 0.12), trim, 0.02))
    for sx, sy, x, y in ((hw + 0.12, 0.12, hx, front), (hw + 0.12, 0.12, hx, hy + hd / 2), (0.12, hd, hx - hw / 2, hy), (0.12, hd, hx + hw / 2, hy)):
        put(box("parapet", (sx, sy, 0.34), (x, y, hh + 0.13), trim, 0.02))
    put(lathe("tank", [(0, 0), (0.42, 0), (0.44, 0.05), (0.44, 0.22), (0.42, 0.24), (0.44, 0.26), (0.44, 0.46), (0.42, 0.48), (0.44, 0.5), (0.44, 0.68), (0.3, 0.82), (0.16, 0.86), (0.16, 0.93), (0, 0.93)], (hx + 0.85, hy + 0.2, hh + 0.42), tank, 24))
    put(box("stand", (1.0, 1.0, 0.28), (hx + 0.85, hy + 0.2, hh + 0.15), concrete, 0.02))
    put(tube("pipe", [(hx - 1.5, front - 0.05, 0.2), (hx - 1.5, front - 0.05, hh + 0.2)], 0.035, steel))
    put(box("step", (0.98, 0.36, 0.14), (hx - 0.62, front - 0.2, 0.15), trim, 0.02))
    put(box("frame", (0.92, 0.1, 1.98), (hx - 0.62, front, 0.28), trim, 0.015))
    put(box("door", (0.74, 0.08, 1.84), (hx - 0.62, front - 0.03, 0.3), wood, 0.012))
    for z in (0.42, 1.24):
        put(box("panel", (0.5, 0.03, 0.62), (hx - 0.62, front - 0.075, z), wood, 0.012))
    put(lathe("knob", [(0, 0.03), (0.026, 0.02), (0.03, 0), (0.012, -0.03)], (hx - 0.34, front - 0.1, 1.18), yellow, 10, (math.pi / 2, 0, 0)))
    for x, z, w, h, glass in ((hx + 0.72, 1.15, 1.05, 0.95, warm), ):
        put(box("window", (w + 0.16, 0.1, h + 0.16), (x, front, z - 0.08), trim, 0.012))
        put(box("pane", (w, 0.06, h), (x, front - 0.03, z), glass, 0))
        for i in range(5):
            put(tube("bar", [(x - w / 2 + (i + 0.5) * w / 5, front - 0.085, z), (x - w / 2 + (i + 0.5) * w / 5, front - 0.085, z + h)], 0.011, dark, 5))
        put(box("cross", (w, 0.022, 0.022), (x, front - 0.085, z + h / 2), dark, 0))
        put(box("shade", (w + 0.5, 0.46, 0.07), (x, front - 0.2, z + h + 0.16), trim, 0.015))
    put(box("shade", (1.2, 0.46, 0.07), (hx - 0.62, front - 0.2, 2.36), trim, 0.015))
    put(box("meter", (0.24, 0.12, 0.34), (hx + 1.45, front - 0.05, 1.35), steel, 0.015))
    # Side window, seen from the lamp's side.
    left = hx - hw / 2
    put(box("window", (0.1, 0.86, 0.96), (left, hy + 0.1, 1.2), trim, 0.012))
    put(box("pane", (0.06, 0.7, 0.8), (left - 0.03, hy + 0.1, 1.28), dim, 0))

    # Garden wall with a gate, and a tree behind it.
    for x, w in ((-3.42, 1.9), (-0.42, 1.5)):
        put(box("garden wall", (w, 0.16, 0.98), (x, 1.32, 0.15), brick, 0.015))
        put(box("coping", (w + 0.06, 0.25, 0.08), (x, 1.32, 1.13), trim, 0.015))
    for x in (-2.38, -1.25):
        put(box("post", (0.24, 0.26, 1.3), (x, 1.32, 0.15), trim, 0.02))
        put(box("cap", (0.32, 0.34, 0.08), (x, 1.32, 1.45), concrete, 0.02))
    for i in range(8):
        put(tube("gate", [(-2.2 + i * 0.11, 1.32, 0.22), (-2.2 + i * 0.11, 1.32, 1.2)], 0.014, dark, 5))
    for z in (0.3, 1.12):
        put(box("rail", (0.86, 0.03, 0.04), (-1.815, 1.32, z), dark, 0))
    put(tube("trunk", [(-3.35, 2.3, 0.1), (-3.3, 2.28, 0.9), (-3.42, 2.24, 1.7), (-3.34, 2.2, 2.5)], 0.15, bark, 10, taper=0.07))
    put(tube("branch", [(-3.4, 2.25, 1.6), (-3.0, 2.2, 2.1), (-2.75, 2.15, 2.6)], 0.07, bark, 8, taper=0.03))
    for i, (x, y, z, r) in enumerate(((-3.55, 2.25, 2.95, 0.72), (-2.85, 2.2, 2.85, 0.56), (-3.2, 2.05, 3.5, 0.6), (-3.85, 2.45, 2.55, 0.42), (-2.55, 2.4, 2.45, 0.36))):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
        for v in bm.verts:
            v.co += v.co.normalized() * noise.noise(v.co * 3.1 + Vector((i * 7.0, 0, 0))) * r * 0.42
            v.co.z *= 0.86
        put(add("leaves", from_bmesh(bm, "leaves"), (leaf, leaf2)[i % 2], (x, y, z)))
    for x, r in ((-0.75, 0.24), (-0.32, 0.3), (0.12, 0.22)):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        for v in bm.verts:
            v.co += v.co.normalized() * noise.noise(v.co * 6 + Vector((x * 9, 0, 0))) * r * 0.4
        put(add("bush", from_bmesh(bm, "bush"), leaf2, (x, 1.75, 1.18 + r * 0.3)))

    # Bench, bin and a bicycle against the garden wall.
    for i in range(3):
        put(box("seat", (1.25, 0.1, 0.035), (-3.55, 0.62 + i * 0.125, 0.55), wood, 0.01))
    for i in range(2):
        put(box("back", (1.25, 0.035, 0.1), (-3.55, 0.97, 0.7 + i * 0.15), wood, 0.01))
    for x in (-4.02, -3.08):
        put(tube("leg", [(x, 0.6, 0.16), (x, 0.6, 0.54), (x, 0.93, 0.54), (x, 0.98, 0.98)], 0.022, dark, 6))
        put(tube("leg", [(x, 0.93, 0.16), (x, 0.93, 0.54)], 0.022, dark, 6))
    put(lathe("bin", [(0, 0), (0.17, 0), (0.21, 0.5), (0.23, 0.5), (0.23, 0.55), (0.19, 0.55), (0.17, 0.42), (0, 0.4)], (4.05, 0.42, 0.16), wood, 18))
    a, b = Vector((-0.92, 1.1, 0.5)), Vector((0.14, 1.1, 0.5))
    for c in (a, b):
        put(ring("tyre", 0.32, 0.022, c, black, (math.pi / 2, 0, 0)))
        put(ring("rim", 0.29, 0.009, c, steel, (math.pi / 2, 0, 0)))
        for k in range(8):
            t = math.pi * k / 8
            d = Vector((math.cos(t), 0, math.sin(t))) * 0.29
            put(tube("spoke", [c - d, c + d], 0.0035, steel, 3))
    crank, saddle, neck = Vector((-0.42, 1.1, 0.46)), Vector((-0.58, 1.1, 1.0)), Vector((0.0, 1.1, 1.0))
    red = material("bicycle", "#c2453b", 0.5)
    for p, q in ((a, crank), (a, saddle), (crank, saddle), (crank, neck), (saddle * 0.92 + crank * 0.08, neck), (neck + Vector((-0.02, 0, 0.1)), b)):
        put(tube("tube", [p, q], 0.017, red, 7))
    put(tube("stem", [saddle, saddle + Vector((-0.03, 0, 0.1))], 0.013, steel, 6))
    put(box("saddle", (0.25, 0.12, 0.05), saddle + Vector((-0.03, 0, 0.1)), black, 0.02))
    put(tube("bars", [neck + Vector((0.03, -0.24, 0.16)), neck + Vector((-0.03, -0.12, 0.14)), neck + Vector((-0.02, 0.1, 0.14))], 0.013, steel, 6))

    # Asha, waiting under a lamp that does not work. Her phone is the only light near the pole.
    ax, ay = 0.62, 0.36
    put(lathe("dress", [(0, 0), (0.17, 0), (0.185, 0.03), (0.13, 0.5), (0.115, 0.74), (0.135, 0.9), (0.1, 1.02), (0.045, 1.06), (0, 1.06)], (ax, ay, 0.16), cloth, 20))
    put(lathe("neck", [(0, 0), (0.045, 0), (0.045, 0.09), (0, 0.09)], (ax, ay, 1.2), skin, 12))
    put(lathe("face", [(0, -0.12), (0.06, -0.105), (0.1, -0.06), (0.115, 0), (0.1, 0.065), (0.06, 0.105), (0, 0.12)], (ax, ay, 1.38), skin, 18))
    put(lathe("hair", [(0.121, -0.02), (0.126, 0.02), (0.108, 0.075), (0.065, 0.115), (0, 0.13)], (ax, ay + 0.012, 1.385), hair, 18))
    put(lathe("bun", [(0, -0.055), (0.05, -0.03), (0.06, 0), (0.05, 0.035), (0, 0.055)], (ax + 0.02, ay + 0.13, 1.4), hair, 12))
    put(tube("arm", [(ax - 0.12, ay, 1.08), (ax - 0.17, ay - 0.08, 0.9), (ax - 0.1, ay - 0.24, 0.98)], 0.035, skin, 8, taper=0.024))
    put(tube("arm", [(ax + 0.12, ay, 1.08), (ax + 0.16, ay + 0.01, 0.88), (ax + 0.15, ay - 0.03, 0.72)], 0.035, skin, 8, taper=0.024))
    put(box("phone", (0.07, 0.012, 0.13), (ax - 0.1, ay - 0.27, 0.95), phone, 0.004, (0.5, 0, 0)))
    return join(parts, "street")


def panel():
    """The part that shines, kept apart so the website can switch it."""
    glow = material("led", "#fff3da", 0.4)
    yaw = math.atan2(-1.12, 1.1)
    return join([box("led", (0.72, 0.19, 0.016), LAMP + Vector((-0.02, 0, 0.006)), glow, 0, (0, -0.06, yaw))], "led")


def night(on=True):
    world("#2a4a86", 0.32 if on else 0.0)
    if on:
        light("moon", "SUN", 0.95, "#8fb4ff", (-6, -5, 9), (0, 0, 0), angle=0.12)
        light("sky glow", "AREA", 130, "#4f6fd8", (5, 7, 5), (0, 0, 1), size=6)
    for m in ("window", "phone"):
        if m in bpy.data.materials and not on:
            bsdf = next(n for n in bpy.data.materials[m].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            bsdf.inputs["Emission Strength"].default_value = 0


def lamp():
    return light("lamp", "AREA", 260, "#ffc37a", LAMP + Vector((0, 0, -0.03)), LAMP + Vector((0, 0, -1)), shape="DISK", size=0.35, spread=math.radians(150))


# ---- glass ----------------------------------------------------------------------------------

WIDE, HIGH, THICK = 5.0, 3.75, 0.07


def shards(count=46, hit=(0.55, 0.35)):
    """The pane as a broken window: small pieces near the hit, long ones outside. Every corner of a
    piece knows the middle of its piece, so one draw call can throw all of them."""
    rng = random.Random(11)
    seeds = []
    for i in range(count):
        r = 0.18 + 2.9 * (i / count) ** 1.25
        a = i * 2.399963 + rng.uniform(-0.35, 0.35)
        x, z = hit[0] + r * math.cos(a), hit[1] + r * math.sin(a) * 0.8
        if abs(x) < WIDE / 2 - 0.05 and abs(z) < HIGH / 2 - 0.05:
            seeds.append(Vector((x, 0, z)))
    for x in (-1, 1):
        for z in (-1, 1):
            seeds.append(Vector((x * (WIDE / 2 - rng.uniform(0.35, 0.6)), 0, z * (HIGH / 2 - rng.uniform(0.3, 0.55)))))
    pieces = []
    for i, s in enumerate(seeds):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(WIDE, THICK, HIGH), verts=bm.verts)
        for j, other in enumerate(seeds):
            if i == j or not bm.verts:
                continue
            cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(s + other) / 2, plane_no=(other - s).normalized(), clear_outer=True)
            edges = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
            if edges:
                bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=0)
        if len(bm.faces) < 4:
            bm.free()
            continue
        mesh = from_bmesh(bm, "shard")
        middle = sum((v.co for v in mesh.vertices), Vector()) / len(mesh.vertices)
        spot = mesh.attributes.new("_MIDDLE", "FLOAT_VECTOR", "POINT")
        dice = mesh.attributes.new("_DICE", "FLOAT", "POINT")
        value = rng.random()
        for k in range(len(mesh.vertices)):
            spot.data[k].vector = (middle.x, middle.z, -middle.y)  # already in the website's axes
            dice.data[k].value = value
        pieces.append(add("shard", mesh, None))
    print("shards:", len(pieces))
    return join(pieces, "shards")


def bake(ob, path, size, samples, knee):
    image = bpy.data.images.new("bake", size, size, float_buffer=True, alpha=False)
    image.colorspace_settings.name = "Linear Rec.709"
    for slot in ob.material_slots:
        tree = slot.material.node_tree
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        tree.nodes.active = node
        node.select = True
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.sample_clamp_indirect = 3
    scene.render.bake.margin = 6
    bpy.ops.object.bake(type="COMBINED", pass_filter={"EMIT", "DIRECT", "INDIRECT", "DIFFUSE"}, margin=6, use_clear=True)
    px = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    rgb = np.maximum(px.reshape(-1, 4)[:, :3], 0)
    print(path, "mean", rgb.mean(), "99.5%", np.percentile(rgb, 99.5), "max", rgb.max())
    # Bright spots roll off gently instead of burning out.
    peak = rgb.max(axis=1, keepdims=True)
    rgb *= np.where(peak > knee, (knee + (1 - knee) * (1 - np.exp(-(peak - knee) / (1 - knee)))) / np.maximum(peak, 1e-6), 1)
    srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(np.maximum(rgb, 1e-9), 1 / 2.4) - 0.055)
    px.reshape(-1, 4)[:, :3] = srgb
    px.reshape(-1, 4)[:, 3] = 1
    out = bpy.data.images.new("out", size, size, alpha=False)
    out.colorspace_settings.name = "sRGB"
    out.pixels.foreach_set(px)
    out.file_format = "WEBP"
    out.save(filepath=path, quality=84)
    for slot in ob.material_slots:
        nodes = slot.material.node_tree.nodes
        nodes.remove(nodes.active)


def unwrap(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0015, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def hide_unseen(ob):
    """Faces that nobody can see would waste space in the picture."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    gone = [f for f in bm.faces if f.normal.z < -0.95 and f.calc_center_median().z < 0.3]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(ob.data)
    bm.free()


def export(objects, path):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_materials="NONE", export_normals=False, export_tangents=False, export_attributes=True, export_apply=True, export_animations=False, export_yup=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    clear()
    ob = street()
    led = panel()
    print("triangles:", sum(len(p.vertices) - 2 for p in ob.data.polygons), "vertices:", len(ob.data.vertices))
    if args[0] == "preview":
        night()
        if len(args) > 2 and args[2] == "lit":
            lamp()
            bsdf = next(n for n in led.data.materials[0].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            bsdf.inputs["Emission Color"].default_value = (1, 0.8, 0.5, 1)
            bsdf.inputs["Emission Strength"].default_value = 12
        turn = math.radians(-22)
        camera((14 * math.sin(turn), -14 * math.cos(turn), 4.6), (0.2, 0, 1.75), 52)
        render(args[1], 1000, 700, 40)
    else:
        folder, size, samples = args[1], int(args[2]) if len(args) > 2 else 2048, int(args[3]) if len(args) > 3 else 192
        os.makedirs(folder, exist_ok=True)
        hide_unseen(ob)
        unwrap(ob)
        led.hide_render = True
        night()
        bake(ob, os.path.join(folder, "street-night.webp"), size, samples, 0.75)
        for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
            bpy.data.objects.remove(o)
        night(on=False)
        lamp()
        bake(ob, os.path.join(folder, "street-lamp.webp"), size, samples, 0.7)
        export([ob, led, shards()], os.path.join(folder, "street.glb"))
