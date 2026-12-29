"""Small helpers shared by the Blender scripts. Everything on the site that comes from Blender is
built by code, so anyone can rebuild it: see blender/README.md."""
import math
import bpy
import bmesh
from mathutils import Vector


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("night")
    return scene


def linear(hex_color):
    def one(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = hex_color.lstrip("#")
    return tuple(one(int(h[i:i + 2], 16)) for i in (0, 2, 4)) + (1.0,)


def material(name, color, rough=0.8, metal=0.0, glow=None, power=0.0, speckle=0.0, scale=8.0, bricks=None):
    """A plain painted surface. `speckle` mixes in soft dirt, `bricks` = (width, height, joint colour)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = linear(color)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    source = None
    coords = nodes.new("ShaderNodeTexCoord")
    if bricks:
        w, h, joint = bricks
        tex = nodes.new("ShaderNodeTexBrick")
        links.new(coords.outputs["Object"], tex.inputs["Vector"])
        tex.inputs["Color1"].default_value = linear(color)
        tex.inputs["Color2"].default_value = tuple(c * 0.8 for c in linear(color)[:3]) + (1,)
        tex.inputs["Mortar"].default_value = linear(joint)
        tex.inputs["Scale"].default_value = 1.0
        tex.inputs["Brick Width"].default_value = w
        tex.inputs["Row Height"].default_value = h
        tex.inputs["Mortar Size"].default_value = 0.012
        source = tex.outputs["Color"]
    if speckle:
        dirt = nodes.new("ShaderNodeTexNoise")
        links.new(coords.outputs["Object"], dirt.inputs["Vector"])
        dirt.inputs["Scale"].default_value = scale
        dirt.inputs["Detail"].default_value = 6.0
        ramp = nodes.new("ShaderNodeMapRange")
        links.new(dirt.outputs[0], ramp.inputs["Value"])
        ramp.inputs["From Min"].default_value = 0.3
        ramp.inputs["From Max"].default_value = 0.7
        ramp.inputs["To Min"].default_value = 1.0 - speckle
        ramp.inputs["To Max"].default_value = 1.0 + speckle * 0.5
        shade = nodes.new("ShaderNodeVectorMath")
        shade.operation = "SCALE"
        if source:
            links.new(source, shade.inputs[0])
        else:
            shade.inputs[0].default_value = linear(color)[:3]
        links.new(ramp.outputs[0], shade.inputs["Scale"])
        source = shade.outputs[0]
    if source:
        links.new(source, bsdf.inputs["Base Color"])
    if glow:
        bsdf.inputs["Emission Color"].default_value = linear(glow)
        bsdf.inputs["Emission Strength"].default_value = power
    return m


def add(name, mesh, mat, at=(0, 0, 0), turn=(0, 0, 0), smooth=False):
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location, ob.rotation_euler = at, turn
    if mat:
        ob.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = smooth
    return ob


def from_bmesh(bm, name):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def box(name, size, at, mat, bevel=0.02, turn=(0, 0, 0), steps=2):
    """`at` is the middle of the bottom face."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, size[2] / 2), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=steps, affect="EDGES", profile=0.5)
    return add(name, from_bmesh(bm, name), mat, at, turn)


def lathe(name, profile, at, mat, sides=24, turn=(0, 0, 0), smooth=True):
    """Turns a list of (radius, height) around the z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in (2 * math.pi * i / sides for i in range(sides))] if r > 1e-5 else [bm.verts.new((0, 0, z))])
    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            face = [low[i % len(low)], low[j % len(low)], high[j % len(high)], high[i % len(high)]]
            face = list(dict.fromkeys(face))
            if len(face) > 2:
                bm.faces.new(face)
    return add(name, from_bmesh(bm, name), mat, at, turn, smooth)


def tube(name, points, radius, mat, sides=8, taper=None):
    """A pipe through the points. `taper` = radius at the end."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    rings, side = [], None
    for i, p in enumerate(pts):
        ahead = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if side is None:
            side = ahead.cross(Vector((0, 0, 1)) if abs(ahead.z) < 0.9 else Vector((1, 0, 0))).normalized()
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        r = radius if taper is None else radius + (taper - radius) * i / (len(pts) - 1)
        rings.append([bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * r) for a in (2 * math.pi * k / sides for k in range(sides))])
    for low, high in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((low[k], low[(k + 1) % sides], high[(k + 1) % sides], high[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    return add(name, from_bmesh(bm, name), mat, smooth=True)


def ring(name, radius, thick, at, mat, turn=(0, 0, 0), sides=28):
    pts = [(radius * math.cos(a), radius * math.sin(a), 0) for a in (2 * math.pi * i / sides for i in range(sides + 1))]
    ob = tube(name, pts, thick, mat, sides=6)
    ob.location, ob.rotation_euler = at, turn
    return ob


def text(name, words, size, at, mat, turn=(math.pi / 2, 0, 0), depth=0.004, font=None):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body, curve.size, curve.extrude = words, size, depth
    curve.align_x, curve.align_y = "CENTER", "CENTER"
    if font:
        curve.font = bpy.data.fonts.load(font)
    curve.resolution_u = 3
    ob = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(ob)
    ob.location, ob.rotation_euler = at, turn
    ob.data.materials.append(mat)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    return add(name, mesh, None, at, turn)


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.name = ob.data.name = name
    return ob


def light(name, kind, power, color, at, aim=None, **settings):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = power, linear(color)[:3]
    for key, value in settings.items():
        setattr(data, key, value)
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    ob.location = at
    if aim is not None:
        ob.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return ob


def camera(at, aim, lens=50):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    ob = bpy.data.objects.new("camera", data)
    bpy.context.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = ob
    return ob


def world(color, strength):
    w = bpy.context.scene.world
    w.use_nodes = True
    back = next((n for n in w.node_tree.nodes if n.type == "BACKGROUND"), None)
    if back is None:
        back = w.node_tree.nodes.new("ShaderNodeBackground")
        out = next((n for n in w.node_tree.nodes if n.type == "OUTPUT_WORLD"), None) or w.node_tree.nodes.new("ShaderNodeOutputWorld")
        w.node_tree.links.new(back.outputs[0], out.inputs[0])
    back.inputs[0].default_value = linear(color)
    back.inputs[1].default_value = strength


def render(path, width, height, samples=64, clear_film=False, quality=90):
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = clear_film
    scene.render.image_settings.file_format = "WEBP" if path.endswith(".webp") else "PNG"
    scene.render.image_settings.color_mode = "RGBA" if clear_film else "RGB"
    scene.render.image_settings.quality = quality
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
