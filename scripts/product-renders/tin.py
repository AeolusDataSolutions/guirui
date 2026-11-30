"""Guirui refillable tin packshots. Units: millimetres.

Run through render.sh. Passes: duo-tin, duo-refill, duo-shadow, solo-tin.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils import noise as mnoise

HERE = os.environ["RENDER_DIR"]  # holds the logo textures; set by render.sh
SHOT, OUT, W, H, SAMPLES = sys.argv[sys.argv.index("--") + 1:][:5]
W, H, SAMPLES = int(W), int(H), int(SAMPLES)

# ---------- real-world proportions, measured from the supplier photos ----------
R = 30.0          # outer tin radius
BODY = 65.0       # body height below the seam
TOP = 93.0        # closed height
REFILL_R = 27.5
REFILL_H = 58.0
LOGO_W = 29.0     # arc length of the wordmark on the body
LOGO_Z = 35.5     # height of its centre
LOGO_RATIO = 125.5 / 488

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def arc(cx, cz, r, a0, a1, n=20):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def line(p, q, n):
    return [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(1, n)]


def lathe(name, profile, material, segments=512):
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segments),
                                        r * math.sin(2 * math.pi * i / segments), z))
                          for i in range(segments)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(material)
    return obj


# ---------- materials ----------
def new_material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return m, nt, bsdf


def node(nt, kind, **props):
    n = nt.nodes.new(kind)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def math_node(nt, op, a, b=None):
    n = node(nt, "ShaderNodeMath", operation=op)
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def brushed(name, engraved=False, base=(0.86, 0.852, 0.838), rough=0.28):
    """Satin metal, brushed around the body, with an optional laser-engraved wordmark."""
    m, nt, bsdf = new_material(name)
    L = nt.links
    tc = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs
    radius = math_node(nt, "SQRT", math_node(nt, "ADD", math_node(nt, "MULTIPLY", x, x),
                                             math_node(nt, "MULTIPLY", y, y)))
    # 0 faces the camera (-y); arc length in mm.
    angle = math_node(nt, "ARCTAN2", x, math_node(nt, "MULTIPLY", y, -1.0))
    arc_len = math_node(nt, "MULTIPLY", angle, R)
    along = math_node(nt, "SUBTRACT", z, radius)  # runs up the side and in across the top

    def streaks(across, length, detail, w):
        comb = node(nt, "ShaderNodeCombineXYZ")
        # sample on a circle so the brushing has no seam at the back
        L.new(math_node(nt, "MULTIPLY", math_node(nt, "SINE", angle), R * length), comb.inputs[0])
        L.new(math_node(nt, "MULTIPLY", math_node(nt, "COSINE", angle), R * length), comb.inputs[1])
        L.new(math_node(nt, "MULTIPLY", along, across), comb.inputs[2])
        n = node(nt, "ShaderNodeTexNoise", noise_dimensions="4D")
        n.inputs["W"].default_value = w
        n.inputs["Scale"].default_value = 1.0
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = 0.62
        L.new(comb.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    fine = streaks(27.0, 0.11, 4.0, 1.7)
    broad = streaks(5.0, 0.04, 2.0, 5.1)
    grain = math_node(nt, "ADD", math_node(nt, "MULTIPLY", fine, 0.80),
                      math_node(nt, "MULTIPLY", broad, 0.20))

    tangent = node(nt, "ShaderNodeTangent", direction_type="RADIAL", axis="Z")
    L.new(tangent.outputs[0], bsdf.inputs["Tangent"])
    bsdf.inputs["Metallic"].default_value = 1.0

    rmap = node(nt, "ShaderNodeMapRange")
    rmap.inputs["From Min"].default_value = 0.3
    rmap.inputs["From Max"].default_value = 0.7
    rmap.inputs["To Min"].default_value = rough - 0.05
    rmap.inputs["To Max"].default_value = rough + 0.06
    L.new(grain, rmap.inputs["Value"])

    ramp = node(nt, "ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value = 0.3
    ramp.inputs["From Max"].default_value = 0.7
    ramp.inputs["To Min"].default_value = 0.955
    ramp.inputs["To Max"].default_value = 1.035
    L.new(grain, ramp.inputs["Value"])
    tint = node(nt, "ShaderNodeVectorMath", operation="SCALE")
    tint.inputs[0].default_value = base
    L.new(ramp.outputs[0], tint.inputs["Scale"])

    bump = node(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.05
    L.new(grain, bump.inputs["Height"])

    if not engraved:
        bsdf.inputs["Anisotropic"].default_value = 0.62
        L.new(rmap.outputs[0], bsdf.inputs["Roughness"])
        L.new(tint.outputs[0], bsdf.inputs["Base Color"])
        L.new(bump.outputs[0], bsdf.inputs["Normal"])
        return m

    # --- wordmark, projected around the cylinder at 1:1 from the vector file ---
    u = math_node(nt, "ADD", math_node(nt, "DIVIDE", arc_len, LOGO_W * PAD), 0.5)
    v = math_node(nt, "ADD", math_node(nt, "DIVIDE", math_node(nt, "SUBTRACT", z, LOGO_Z),
                                       LOGO_W * LOGO_RATIO * PAD_V), 0.5)
    uv = node(nt, "ShaderNodeCombineXYZ")
    L.new(u, uv.inputs[0])
    L.new(v, uv.inputs[1])

    def tex(path):
        img = bpy.data.images.load(path)
        img.colorspace_settings.name = "Non-Color"
        t = node(nt, "ShaderNodeTexImage", image=img, extension="CLIP", interpolation="Cubic")
        L.new(uv.outputs[0], t.inputs[0])
        return t.outputs["Color"]

    mask = tex(os.path.join(HERE, "logo-mask.png"))
    wall = tex(os.path.join(HERE, "logo-wall.png"))

    # Laser hatch: fine parallel passes plus the pitted texture ablation leaves.
    hatch = math_node(nt, "SINE", math_node(nt, "MULTIPLY",
                      math_node(nt, "ADD", arc_len, z), 2 * math.pi / 0.17))
    pits = node(nt, "ShaderNodeTexNoise")
    pits.inputs["Scale"].default_value = 7.0
    pits.inputs["Detail"].default_value = 5.0
    L.new(tc.outputs["Object"], pits.inputs["Vector"])
    laser = math_node(nt, "ADD", math_node(nt, "MULTIPLY", hatch, 0.10), pits.outputs[0])

    def mix_value(a, b):
        mx = node(nt, "ShaderNodeMix", data_type="FLOAT")
        L.new(mask, mx.inputs[0])
        for i, val in ((2, a), (3, b)):
            if isinstance(val, (int, float)):
                mx.inputs[i].default_value = val
            else:
                L.new(val, mx.inputs[i])
        return mx.outputs[0]

    L.new(mix_value(rmap.outputs[0], 0.58), bsdf.inputs["Roughness"])
    L.new(mix_value(0.62, 0.0), bsdf.inputs["Anisotropic"])

    dark = node(nt, "ShaderNodeVectorMath", operation="SCALE")
    dark.inputs[0].default_value = (0.215, 0.212, 0.205)
    shade = node(nt, "ShaderNodeMapRange")
    shade.inputs["From Min"].default_value = 0.2
    shade.inputs["From Max"].default_value = 0.8
    shade.inputs["To Min"].default_value = 0.80
    shade.inputs["To Max"].default_value = 1.22
    L.new(laser, shade.inputs["Value"])
    L.new(shade.outputs[0], dark.inputs["Scale"])
    col = node(nt, "ShaderNodeMix", data_type="RGBA")
    L.new(mask, col.inputs[0])
    L.new(tint.outputs[0], col.inputs[6])
    L.new(dark.outputs[0], col.inputs[7])
    L.new(col.outputs[2], bsdf.inputs["Base Color"])

    # The recess: a stepped wall, then the hatched floor.
    floor = node(nt, "ShaderNodeBump")
    floor.inputs["Strength"].default_value = 0.35
    floor.inputs["Distance"].default_value = 0.03
    L.new(math_node(nt, "MULTIPLY", laser, mask), floor.inputs["Height"])
    L.new(bump.outputs[0], floor.inputs["Normal"])
    recess = node(nt, "ShaderNodeBump", invert=True)
    recess.inputs["Strength"].default_value = 1.0
    recess.inputs["Distance"].default_value = 0.22
    L.new(wall, recess.inputs["Height"])
    L.new(floor.outputs[0], recess.inputs["Normal"])
    L.new(recess.outputs[0], bsdf.inputs["Normal"])
    return m


def foil(name, scale, strength, rough=0.24):
    m, nt, bsdf = new_material(name)
    L = nt.links
    tc = node(nt, "ShaderNodeTexCoord")
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Base Color"].default_value = (0.82, 0.815, 0.805, 1)
    bsdf.inputs["Roughness"].default_value = rough
    vor = node(nt, "ShaderNodeTexVoronoi", feature="SMOOTH_F1")
    vor.inputs["Scale"].default_value = scale
    vor.inputs["Smoothness"].default_value = 0.6
    L.new(tc.outputs["Object"], vor.inputs["Vector"])
    noise = node(nt, "ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.16
    noise.inputs["Detail"].default_value = 3.0
    L.new(tc.outputs["Object"], noise.inputs["Vector"])
    h = math_node(nt, "ADD", math_node(nt, "MULTIPLY", vor.outputs["Distance"], 0.30), noise.outputs[0])
    b = node(nt, "ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    b.inputs["Distance"].default_value = 0.8
    L.new(h, b.inputs["Height"])
    L.new(b.outputs[0], bsdf.inputs["Normal"])
    return m


# logo textures have a margin so the clip edge never touches the mark
PAD, PAD_V = 1.10, 1.40
METAL_LOGO = brushed("Brushed body, engraved", engraved=True)
METAL = brushed("Brushed cap")
METAL_REFILL = brushed("Brushed refill", base=(0.86, 0.852, 0.838), rough=0.29)
DARK, dnt, dbsdf = new_material("Seam shadow")
dbsdf.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1)
dbsdf.inputs["Roughness"].default_value = 0.8
FOIL = foil("Seal foil", 0.42, 0.42, 0.26)
TAB = foil("Tab foil", 1.3, 0.55, 0.22)


# ---------- geometry ----------
def outer_tin(at):
    rb = 4.2
    body = ([(0, 0.6), (R - rb - 3, 0.6), (R - rb - 1.2, 0.1)]
            + arc(R - rb, rb, rb, -90, 0, 28)
            + line((R, rb), (R, BODY - 0.45), 40)
            + arc(R - 0.4, BODY - 0.4, 0.4, 0, 90, 10)
            + [(R - 0.9, BODY), (R - 1.0, BODY - 0.02)])
    neck = [(R - 0.95, BODY - 1.0), (R - 0.95, BODY + 4.0)]
    rt = 4.6
    s = BODY + 0.34
    cap = ([(R - 0.95, s + 1.5), (R - 0.85, s + 0.25)]
           + arc(R - 0.4, s + 0.4, 0.4, -150, 0, 12)
           + line((R, s + 0.45), (R, TOP - rt), 30)
           + arc(R - rt, TOP - rt, rt, 0, 88, 30)
           + [(R - rt - 0.6, TOP + 0.012), (R * 0.6, TOP + 0.10), (R * 0.3, TOP + 0.16), (0, TOP + 0.18)])
    objs = [lathe("Body", body, METAL_LOGO), lathe("Neck", neck, DARK), lathe("Cap", cap, METAL)]
    for o in objs:
        o.location = (at[0], at[1], 0)
    return objs


def refill(at):
    r, h, rb = REFILL_R, REFILL_H, 3.6
    rim = r + 0.75
    p = ([(0, 0.5), (r - rb - 2.5, 0.5), (r - rb - 1, 0.08)]
         + arc(r - rb, rb, rb, -90, 0, 26)
         + line((r, rb), (r, h - 8.2), 30)
         + arc(r - 1.1, h - 8.2, 1.1, 0, 55, 8)
         + arc(r + 0.30, h - 6.35, 1.0, 215, 145, 8)
         + arc(rim - 1.0, h - 4.6, 1.0, -55, 0, 8)
         + line((rim, h - 4.5), (rim, h - 1.1), 8)
         + arc(rim - 1.05, h - 1.05, 1.05, 0, 180, 24)
         + line((rim - 2.1, h - 1.2), (rim - 2.35, h - 4.0), 6)
         + [(rim - 2.4, h - 4.1)])
    shell = lathe("Refill", p, METAL_REFILL)
    seal_r = rim - 2.3
    seal = lathe("Seal", [(seal_r, h - 3.6), (seal_r - 0.5, h - 4.15)] + arc(seal_r - 1.3, h - 4.0, 0.3, 270, 200, 6)
                 + [(seal_r - 2.4, h - 4.0), (seal_r * 0.66, h - 3.96), (seal_r * 0.33, h - 3.9), (0, h - 3.88)], FOIL)
    tab = pull_tab(seal_r, h)
    for o in (shell, seal, tab):
        o.location = (at[0], at[1], 0)
        o.rotation_euler = (0, 0, math.radians(-14))
    return [shell, seal, tab]


def pull_tab(seal_r, h):
    """A thin foil tab, folded back over the seal from its edge."""
    bm = bmesh.new()
    nx, ny = 36, 44
    length, width = 19.0, 15.0
    grid = []
    for j in range(ny + 1):
        t = j / ny
        row = []
        half = width / 2 * (1 + 0.05 * mnoise.noise(Vector((1.1, t * 6, 0)))) * (1.0 if t < 0.62 else math.sqrt(max(0.0, 1 - ((t - 0.62) / 0.38) ** 2)) * 0.98 + 0.02)
        for i in range(nx + 1):
            s = i / nx * 2 - 1
            n1 = mnoise.noise(Vector((s * 2.3, t * 3.1, 3.7)))
            n2 = mnoise.noise(Vector((s * 6.0, t * 7.5, 9.2)))
            lift = 0.30 + 0.55 * math.sin(min(1, t * 1.15) * math.pi * 0.85) + 0.30 * t
            ripple = 0.42 * n1 * (0.3 + t) + 0.20 * n2
            row.append(bm.verts.new((s * half, seal_r - 1.2 - t * length, h - 3.95 + lift + ripple)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Tab")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Tab", mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(TAB)
    solid = obj.modifiers.new("Thickness", "SOLIDIFY")
    solid.thickness = 0.09
    # turn the tab to the back right, as in the supplier photo
    obj.data.transform(__import__("mathutils").Matrix.Rotation(math.radians(-58), 4, "Z"))
    return obj


# Passes: duo-tin / duo-refill keep the two from smudging each other's reflections;
# *-shadow renders only the contact shadow, so it stays soft and tight.
SET, _, PASS = SHOT.partition("-")
objects = []
if SET == "duo":
    if PASS in ("tin", "shadow"):
        objects += outer_tin((-31.0, 0.0))
    if PASS in ("refill", "shadow"):
        objects += refill((33.5, -9.0))
    centre_x, span_w = 0.0, 133.0
else:
    objects += outer_tin((0.0, 0.0))
    centre_x, span_w = 0.0, 66.0

# ---------- floor: catches only the shadow ----------
bpy.ops.mesh.primitive_plane_add(size=1600, location=(0, 0, 0))
floor = bpy.context.object
floor.is_shadow_catcher = PASS == "shadow"
floor.hide_render = PASS != "shadow"
floor.visible_glossy = False
fm, fnt, fb = new_material("Floor")
fb.inputs["Base Color"].default_value = (0.75, 0.74, 0.72, 1)
fb.inputs["Roughness"].default_value = 1.0
floor.data.materials.append(fm)


# ---------- studio ----------
def area(name, loc, target, size, energy, color=(1, 1, 1)):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = energy
    light.color = color
    o = bpy.data.objects.new(name, light)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


def card(name, loc, target, size, value):
    """A bounce card or black flag, seen only in reflections."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = (size[0], size[1], 1)
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("Z", "Y").to_euler()
    cm = bpy.data.materials.new(name)
    cm.use_nodes = True
    cm.node_tree.nodes.clear()
    e = cm.node_tree.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = (value, value * 0.995, value * 0.985, 1)
    ou = cm.node_tree.nodes.new("ShaderNodeOutputMaterial")
    cm.node_tree.links.new(e.outputs[0], ou.inputs[0])
    o.data.materials.append(cm)
    o.visible_camera = False
    o.visible_shadow = False
    o.visible_diffuse = False
    return o


mid = (0, 0, 46)
K = 1.0e6
if PASS == "shadow":
    for o in objects:
        o.visible_camera = False
    area("Overhead", (0, -30, 520), (0, 0, 0), (560, 420), 2.2 * K)
else:
    # Tall strips run past the floor line, so the bands of light stay even from cap to base.
    area("Key left", (-420, -300, 60), mid, (190, 800), 2.3 * K, (1, 0.988, 0.972))
    area("Fill right", (430, -270, 60), mid, (110, 800), 1.15 * K, (0.985, 0.99, 1))
    area("Broad front", (-110, -800, 70), mid, (560, 800), 1.25 * K)
    area("Top", (0, -60, 430), (0, 0, 60), (460, 320), 0.8 * K)
    card("Flag left", (-320, 220, 46), mid, (300, 900), 0.07)
    card("Flag right", (320, 220, 46), mid, (300, 900), 0.07)
    # what the cap top, the foil and the rounded base reflect
    card("Back sky", (0, 620, 230), (0, 0, 80), (1500, 420), 0.80)
    card("Floor bounce", (0, -240, -160), (0, 0, 20), (900, 620), 0.42)

world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.615, 0.605, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.34 if PASS != "shadow" else 1.0

# ---------- camera: long lens, a little above the product ----------
cam = bpy.data.cameras.new("Camera")
cam.lens, cam.sensor_width = 120, 36
cam.clip_end = 10000
camo = bpy.data.objects.new("Camera", cam)
scene.collection.objects.link(camo)
scene.camera = camo
elev = math.radians(13.0)
aim = Vector((centre_x, 0, 43.0))
span_h = 116.0
aspect = W / H
need = max(span_w * 1.06, span_h * aspect)
dist = need * cam.lens / cam.sensor_width if aspect >= 1 else span_h * cam.lens / cam.sensor_width
camo.location = aim + Vector((0, -math.cos(elev) * dist, math.sin(elev) * dist))
camo.rotation_euler = (aim - camo.location).to_track_quat("-Z", "Y").to_euler()
# keep verticals vertical, as a view camera would
camo.rotation_euler = (math.radians(90), 0, 0)
cam.shift_y = -math.tan(elev) * cam.lens / cam.sensor_width

# ---------- render ----------
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
scene.cycles.device = "GPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.006
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.max_bounces = 16
scene.cycles.glossy_bounces = 10
scene.cycles.blur_glossy = 0.1
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "16"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = float(os.environ.get("EXPOSURE", "0.28"))
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("DONE", OUT)
