"""Render a scroll-driven unfold-and-rotate WebP sequence from the approved packed Blender proof."""
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

arguments = sys.argv[sys.argv.index("--") + 1 :]
out = Path(arguments[0])
frames = int(arguments[1]) if len(arguments) > 1 else 48
samples = int(arguments[2]) if len(arguments) > 2 else 48
out.mkdir(parents=True, exist_ok=True)

scene = bpy.context.scene
scene.frame_set(1)
scene.timeline_markers.clear()
objects = bpy.data.objects
camera = objects["01 | Full tin"]
scene.camera = camera
camera.data.type = "ORTHO"
camera.data.sensor_fit = "AUTO"


def softbox(name, position, aim, size, energy):
    light = objects[name]
    light.animation_data_clear()
    light.data.animation_data_clear()
    light.location = position
    light.rotation_euler = (Vector(aim) - light.location).to_track_quat("-Z", "Y").to_euler()
    light.data.size, light.data.size_y = size
    light.data.energy = energy


# Same studio lighting and surface finish as matte-tin.py.
softbox("Raking strip | shows powder texture", (-115, -74, 122), (0, -14, 40), (44, 135), 420000)
softbox("Soft front fill", (-4, -191, 116), (0, -18, 38), (155, 136), 145000)
softbox("Upper-right edge light", (55, 85, 158), (0, 0, 40), (143, 86), 365000)
softbox("Brushed steel reflection strip", (130, -101, 66), (0, -22, 31), (61, 135), 172000)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.11

for material_name in ("Matte white | fine powder grain", "Matte white | ablated to brushed stainless"):
    nodes = bpy.data.materials[material_name].node_tree.nodes
    grain = next(node for node in nodes if node.label == "Powder grain in millimetres")
    grain.inputs["Scale"].default_value = 3.0
    grain.inputs["Detail"].default_value = 1.35
    coat = next(node for node in nodes if node.label == "Fine matte white exterior")
    normal = coat.inputs["Normal"].links[0].from_node
    if normal.label == "Coating step, visual proxy":
        normal = normal.inputs["Normal"].links[0].from_node
    normal.inputs["Distance"].default_value = 0.14
    tone = coat.inputs["Base Color"].links[0].from_node.color_ramp.elements
    tone[0].color = (0.69, 0.685, 0.668, 1)
    tone[1].color = (0.92, 0.915, 0.887, 1)

steel = bpy.data.materials["Brushed metal, refill"].node_tree.nodes["Principled BSDF"]
steel.inputs["Anisotropic"].default_value = 0.77
steel.inputs["Normal"].links[0].from_node.inputs["Strength"].default_value = 0.20
steel_roughness = steel.inputs["Roughness"].links[0].from_node
steel_roughness.inputs["To Min"].default_value = 0.20
steel_roughness.inputs["To Max"].default_value = 0.32
for name in ("Seal foil", "Tab foil"):
    foil = bpy.data.materials[name].node_tree.nodes["Principled BSDF"]
    foil.inputs["Roughness"].default_value = 0.33 if name == "Seal foil" else 0.27
    foil.inputs["Normal"].links[0].from_node.inputs["Distance"].default_value = 0.49

objects["Warm-grey studio surface"].hide_render = True

tin = [objects["Tin Body"], objects["Tin Cap"]]
lid = [objects["Inner Lid"], objects["Inner Lid Knob"]]
refill = [objects[name] for name in ("Refill Can", "Refill Seal", "Refill Tab")]
tin_ctrl = objects["CTRL Tin"]
cap_ctrl = objects.get("CTRL Cap") or objects["Tin Cap"]
lid_ctrl = objects.get("CTRL Inner Lid")
refill_ctrl = objects["CTRL Refill"]
seal_ctrl = objects.get("CTRL Seal")

for part in (tin_ctrl, cap_ctrl, lid_ctrl, refill_ctrl, seal_ctrl, *tin, *lid, *refill):
    if part is not None:
        part.animation_data_clear()

for part in (*lid, *refill):
    part.hide_viewport = False
    part.hide_render = False
    if part.data.shape_keys:
        keys = part.data.shape_keys
        keys.animation_data_clear()
        for key in list(keys.key_blocks)[1:]:
            key.value = 0

for part in tin:
    part.hide_viewport = False
    part.hide_render = False

bpy.context.view_layer.update()

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    if any(d.type == "METAL" for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == "METAL"
        scene.cycles.device = "GPU"
except Exception:
    scene.cycles.device = "CPU"

scene.cycles.samples = samples
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02
scene.cycles.use_denoising = True
scene.render.use_persistent_data = True
scene.render.film_transparent = True
scene.render.use_motion_blur = False
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"

# Match matte-tin.py's 100 x 236 canvas and 15 deg pitch.
pitch = math.radians(15)
aim_z = (118 - 8 - 37.5 * math.sin(pitch)) / math.cos(pitch)
scene.render.resolution_x = 840
scene.render.resolution_y = 1982
camera.data.type = "ORTHO"
camera.data.shift_y = 0
camera.data.ortho_scale = 236
aim = Vector((0, 0, aim_z))
camera.location = aim + Vector((0, -900 * math.cos(pitch), 900 * math.sin(pitch)))
camera.rotation_euler = (aim - camera.location).to_track_quat("-Z", "Y").to_euler()
bpy.context.view_layer.update()


def write_contact_shadow():
    width, height = scene.render.resolution_x, scene.render.resolution_y
    x, y, _ = tin_ctrl.matrix_world.translation
    view = world_to_camera_view(scene, camera, Vector((x, y, 0)))
    cx, cy = view.x * width, (1 - view.y) * height
    rx_view = world_to_camera_view(scene, camera, Vector((x + 37.5, y, 0)))
    ry_view = world_to_camera_view(scene, camera, Vector((x, y - 37.5, 0)))
    depth = (1 - ry_view.y) * height - cy
    sy = cy + depth * 0.14
    rx = min((rx_view.x * width - cx) * 1.16, cx - 2, width - cx - 2)
    ry = min(depth * 1.23, sy - 2, height - sy - 2)
    (out / "shadow.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">'
        '<defs><radialGradient id="contact" color-interpolation="linearRGB">'
        '<stop offset="0" stop-color="#292522" stop-opacity=".30"/>'
        '<stop offset=".43" stop-color="#292522" stop-opacity=".25"/>'
        '<stop offset=".70" stop-color="#292522" stop-opacity=".105"/>'
        '<stop offset=".89" stop-color="#292522" stop-opacity=".025"/>'
        '<stop offset="1" stop-color="#292522" stop-opacity="0"/>'
        "</radialGradient></defs><g fill=\"url(#contact)\">"
        f'<ellipse cx="{cx:.2f}" cy="{sy:.2f}" rx="{rx:.2f}" ry="{ry:.2f}" />'
        "</g></svg>",
        encoding="utf-8",
    )


def smooth(value):
    clamped = max(0.0, min(1.0, value))
    return clamped * clamped * (3.0 - 2.0 * clamped)


write_contact_shadow()

base_cap_z = cap_ctrl.location.z
base_lid_z = lid_ctrl.location.z if lid_ctrl is not None else [p.location.z for p in lid]
base_refill_z = 0.52

for i in range(frames):
    t = i / max(1, frames - 1)
    angle = math.radians(360.0 * smooth(t))
    cap_lift = 145.0 * smooth(t / 0.86)
    lid_lift = 96.5 * smooth((t - 0.16) / 0.78)
    refill_lift = 81.2 * smooth((t - 0.34) / 0.66)

    tin_ctrl.rotation_euler.z = angle
    cap_ctrl.location.z = base_cap_z + cap_lift
    if cap_ctrl.parent != tin_ctrl:
        cap_ctrl.rotation_euler.z = angle

    if lid_ctrl is not None:
        lid_ctrl.location.z = base_lid_z + lid_lift
        if lid_ctrl.parent != tin_ctrl:
            lid_ctrl.rotation_euler.z = angle
    else:
        for part, z0 in zip(lid, base_lid_z):
            part.location.z = z0 + lid_lift
            if part.parent != tin_ctrl:
                part.rotation_euler.z = angle

    refill_ctrl.location = (0, 0, base_refill_z + refill_lift)
    refill_ctrl.rotation_euler.z = math.radians(-19) + angle

    bpy.context.view_layer.update()
    scene.render.filepath = str(out / f"frame-{i:02d}-obj.png")
    print(f"Rendering frame {i + 1}/{frames}", flush=True)
    bpy.ops.render.render(write_still=True)
