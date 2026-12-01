"""Transparent layers for the scroll-apart tin on the product page. Units: millimetres.

    RENDER_DIR=<dir with logo textures> blender -b -P tin_layers.py -- <layer> <out.png> [samples]

Layers: body, opening, refill, lid, cap, shadow. Every layer shares one orthographic canvas,
with each part in its assembled place, so the page only has to slide them up. "opening" is a
mask of the tin's mouth: cutting it out of "body" gives the front wall that hides the parts inside.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LAYER, TARGET = sys.argv[sys.argv.index("--") + 1:][:2]
SAMPLES = int((sys.argv[sys.argv.index("--") + 3:] or ["256"])[0])
# reuse the modelled parts, without their rig, animation and studio
source = open(os.path.join(HERE, "tin_parts.py")).read().split("body, cap = tin_body()")[0]
exec(compile(source, os.path.join(HERE, "tin_parts.py"), "exec"))  # noqa: S102

CANVAS_W, CANVAS_H, PX = 100.0, 236.0, 12
ELEV = math.radians(15.0)
SEAT = FLOOR + 0.02  # noqa: F821

objs = []
if LAYER in ("body", "shadow"):
    objs.append(tin_body())  # noqa: F821
elif LAYER == "opening":
    disc = lathe("Opening", [(0, COLLAR_TOP), (COLLAR_R - 0.05, COLLAR_TOP)], METAL)  # noqa: F821
    mask, mnt, mb = new_material("Mask")  # noqa: F821
    mb.inputs["Emission Color"].default_value = (1, 1, 1, 1)
    mb.inputs["Emission Strength"].default_value = 1.0
    disc.data.materials[0] = mask
    objs.append(disc)
elif LAYER == "refill":
    parts = [can("Can", REFILL), seal(), tab()]  # noqa: F821
    for part in parts[1:]:
        for shape in part.data.shape_keys.key_blocks[1:]:
            shape.value = 0.0
    for part in parts:
        part.location.z = SEAT
        part.rotation_euler.z = math.radians(-70)
    objs += parts
elif LAYER == "lid":
    objs.append(inner_lid()[0])  # noqa: F821
    objs[0].location.z = COLLAR_TOP + 0.02  # noqa: F821
elif LAYER == "cap":
    objs.append(tin_cap())  # noqa: F821
    objs[0].location.z = BODY + 0.34  # noqa: F821

for part, home in ((o, REFILL) for o in objs if not o.users_collection):  # noqa: F821
    home.objects.link(part)

bpy.ops.mesh.primitive_plane_add(size=1600, location=(0, 0, 0))  # noqa: F821
floor = bpy.context.object  # noqa: F821
floor.is_shadow_catcher = LAYER == "shadow"
floor.hide_render = LAYER != "shadow"
floor.visible_glossy = False


def area(name, loc, target, size, energy, color=(1, 1, 1)):
    light = bpy.data.lights.new(name, "AREA")  # noqa: F821
    light.shape, light.energy, light.color = "RECTANGLE", energy, color
    light.size, light.size_y = size
    o = bpy.data.objects.new(name, light)  # noqa: F821
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()  # noqa: F821
    scene.collection.objects.link(o)  # noqa: F821


def card(name, loc, target, size, value):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)  # noqa: F821
    o = bpy.context.object  # noqa: F821
    o.scale = (size[0], size[1], 1)
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("Z", "Y").to_euler()  # noqa: F821
    m, nt, b = new_material(name)  # noqa: F821
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Emission Color"].default_value = (value, value * 0.995, value * 0.985, 1)
    b.inputs["Emission Strength"].default_value = 1.0
    o.data.materials.append(m)
    o.visible_camera = o.visible_shadow = o.visible_diffuse = False


mid, K = (0, 0, 46), 1.0e6
if LAYER == "shadow":
    for o in objs:
        o.visible_camera = False
    area("Overhead", (0, -30, 520), (0, 0, 0), (560, 420), 2.2 * K)
else:
    area("Key left", (-420, -300, 60), mid, (190, 800), 2.3 * K, (1, 0.988, 0.972))
    area("Fill right", (430, -270, 60), mid, (110, 800), 1.15 * K, (0.985, 0.99, 1))
    area("Broad front", (-110, -800, 70), mid, (560, 800), 1.25 * K)
    area("Top", (0, -60, 430), (0, 0, 60), (460, 320), 0.8 * K)
    card("Flag left", (-320, 220, 46), mid, (300, 900), 0.07)
    card("Flag right", (320, 220, 46), mid, (300, 900), 0.07)
    card("Back sky", (0, 620, 230), (0, 0, 80), (1500, 420), 0.80)
    card("Floor bounce", (0, -240, -160), (0, 0, 20), (900, 620), 0.42)

world = bpy.data.worlds.new("World")  # noqa: F821
scene.world = world  # noqa: F821
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.615, 0.605, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0 if LAYER == "shadow" else 0.34

cam = bpy.data.cameras.new("Camera")  # noqa: F821
cam.type, cam.ortho_scale, cam.clip_end = "ORTHO", CANVAS_H, 10000
camo = bpy.data.objects.new("Camera", cam)  # noqa: F821
scene.collection.objects.link(camo)  # noqa: F821
scene.camera = camo  # noqa: F821
# the base of the assembled tin sits 8 mm above the canvas's bottom edge
aim_z = (CANVAS_H / 2 - 8.0 - R * math.sin(ELEV)) / math.cos(ELEV)  # noqa: F821
aim = Vector((0, 0, aim_z))  # noqa: F821
camo.location = aim + Vector((0, -math.cos(ELEV) * 900, math.sin(ELEV) * 900))  # noqa: F821
camo.rotation_euler = (aim - camo.location).to_track_quat("-Z", "Y").to_euler()

scene.render.engine = "CYCLES"  # noqa: F821
prefs = bpy.context.preferences.addons["cycles"].preferences  # noqa: F821
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
cycles, render = scene.cycles, scene.render  # noqa: F821
cycles.device, cycles.samples = "GPU", SAMPLES
cycles.use_adaptive_sampling, cycles.adaptive_threshold = True, 0.006
cycles.use_denoising, cycles.denoiser = True, "OPENIMAGEDENOISE"
cycles.max_bounces, cycles.glossy_bounces = 16, 10
render.film_transparent = True
render.resolution_x, render.resolution_y = int(CANVAS_W * PX), int(CANVAS_H * PX)
render.image_settings.file_format = "PNG"
render.image_settings.color_mode, render.image_settings.color_depth = "RGBA", "16"
scene.view_settings.view_transform = "AgX"  # noqa: F821
scene.view_settings.look = "AgX - Medium High Contrast"  # noqa: F821
scene.view_settings.exposure = 0.28  # noqa: F821
render.filepath = TARGET
bpy.ops.render.render(write_still=True)  # noqa: F821
