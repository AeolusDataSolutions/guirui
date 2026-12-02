"""Render packshots and aligned animation layers from the approved packed Blender proof."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

arguments = sys.argv[sys.argv.index("--") + 1:]
out = Path(arguments[0])
requested = set(arguments[1:])
scene = bpy.context.scene
scene.frame_set(1)
scene.timeline_markers.clear()
objects = bpy.data.objects
camera = objects["01 | Full tin"]
scene.camera = camera
camera.data.type = "ORTHO"
camera.data.sensor_fit = "AUTO"
fill_strip = bpy.data.lights["Brushed steel reflection strip"]
fill_strip.animation_data_clear()
fill_strip.energy = 10000

floor = objects["Warm-grey studio surface"]
floor.is_shadow_catcher = True

tin = [objects["Tin Body"], objects["Tin Cap"]]
lid = [objects["Inner Lid"], objects["Inner Lid Knob"]]
refill = [objects[name] for name in ("Refill Can", "Refill Seal", "Refill Tab")]
tin_control = objects["CTRL Tin"]
refill_control = objects["CTRL Refill"]
for part in (*lid, *refill):
    part.hide_viewport = False
    if part.data.shape_keys:
        keys = part.data.shape_keys
        keys.animation_data_clear()
        for key in list(keys.key_blocks)[1:]:
            key.value = 0
bpy.context.view_layer.update()

bpy.ops.mesh.primitive_circle_add(vertices=256, radius=36.85, fill_type="NGON", location=(0, 0, 71.98))
opening = bpy.context.object
opening.name = "Front wall cutout mask"

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 36
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .027
scene.cycles.use_denoising = True
scene.render.use_persistent_data = True
scene.render.film_transparent = True
scene.render.use_motion_blur = False
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"

def frame(width, height, span, centre, elevation):
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    camera.data.type = "ORTHO"
    camera.data.shift_y = 0
    camera.data.ortho_scale = span
    aim = Vector(centre)
    radians = math.radians(elevation)
    camera.location = aim + Vector((0, -900 * math.cos(radians), 900 * math.sin(radians)))
    camera.rotation_euler = (aim - camera.location).to_track_quat("-Z", "Y").to_euler()

def frame_front_packshot(width, height, span, centre_height):
    """Match the original 120 mm packshots while keeping the sides vertical."""
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    camera.data.type = "PERSP"
    camera.data.lens = 120
    camera.data.sensor_width = 36
    slope = math.tan(math.radians(13))
    distance = span * camera.data.lens / camera.data.sensor_width
    camera.location = (0, -distance, centre_height + slope * distance)
    camera.rotation_euler = (math.pi / 2, 0, 0)
    camera.data.shift_y = -slope * camera.data.lens / camera.data.sensor_width


def render(name, visible, ground=False):
    if requested and name not in requested:
        return
    visible = set(visible)
    for part in (*tin, *lid, *refill, opening):
        part.hide_render = part not in visible
    floor.hide_render = not ground
    bpy.context.view_layer.update()
    scene.render.filepath = str(out / f"{name}.png")
    print(f"Rendering {name}", flush=True)
    bpy.ops.render.render(write_still=True)

# The CSS uses one 100 × 236 canvas, with the base 8 mm above its lower edge.
pitch = math.radians(15)
aim_z = (118 - 8 - 37.5 * math.sin(pitch)) / math.cos(pitch)
frame(840, 1982, 236, (0, 0, aim_z), 15)
refill_control.location = (0, 0, .52)
refill_control.rotation_euler.z = math.radians(-19)
for name, parts in (("body", tin[:1]), ("opening", [opening]), ("refill", refill), ("lid", lid), ("cap", tin[1:])):
    render(name, parts)
render("shadow-composite", tin[:1], ground=True)

# Similar product scale across the solo, assembled set and cartridge.
tin_control.rotation_euler.z = 0
frame_front_packshot(1250, 1250, 106, 35)
render("solo-tin", tin, ground=True)
render("solo-tin-object", tin)
tin_control.location = (-36.5, 0, 0)
refill_control.location = (40, -9, .03)
frame_front_packshot(1600, 1413, 169.6, 33)
render("duo", tin + refill, ground=True)
render("duo-object", tin + refill)
refill_control.location = (0, 0, .03)
frame(1152, 1152, 92, (0, 0, 23), 26)
render("solo-refill", refill, ground=True)
render("solo-refill-object", refill)
