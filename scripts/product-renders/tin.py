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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (BODY, REFILL_H, REFILL_R, R, TOP, arc, brushed, foil, line, lathe,  # noqa: E402
                    new_material)

SHOT, OUT, W, H, SAMPLES = sys.argv[sys.argv.index("--") + 1:][:5]
W, H, SAMPLES = int(W), int(H), int(SAMPLES)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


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
    rt = 5.5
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
        objects += outer_tin((-36.5, 0.0))
    if PASS in ("refill", "shadow"):
        objects += refill((40.0, -9.0))
    centre_x, span_w = 0.0, 160.0
else:
    objects += outer_tin((0.0, 0.0))
    centre_x, span_w = 0.0, 82.0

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
