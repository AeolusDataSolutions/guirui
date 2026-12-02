"""Render packshots and aligned animation layers from the approved packed Blender proof."""
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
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


def softbox(name, position, aim, size, energy):
    light = objects[name]
    light.animation_data_clear()
    light.data.animation_data_clear()
    light.location = position
    light.rotation_euler = (Vector(aim) - light.location).to_track_quat("-Z", "Y").to_euler()
    light.data.size, light.data.size_y = size
    light.data.energy = energy


# A side key grazes the powder coat. Large cards create shaped reflections in the steel.
softbox("Raking strip | shows powder texture", (-115, -74, 122), (0, -14, 40), (44, 135), 420000)
softbox("Soft front fill", (-4, -191, 116), (0, -18, 38), (155, 136), 145000)
softbox("Upper-right edge light", (55, 85, 158), (0, 0, 40), (143, 86), 365000)
softbox("Brushed steel reflection strip", (130, -101, 66), (0, -22, 31), (61, 135), 172000)
scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = .11

for material_name in ("Matte white | fine powder grain", "Matte white | ablated to brushed stainless"):
    nodes = bpy.data.materials[material_name].node_tree.nodes
    grain = next(node for node in nodes if node.label == "Powder grain in millimetres")
    grain.inputs["Scale"].default_value = 3.0
    grain.inputs["Detail"].default_value = 1.35
    coat = next(node for node in nodes if node.label == "Fine matte white exterior")
    normal = coat.inputs["Normal"].links[0].from_node
    if normal.label == "Coating step, visual proxy":
        normal = normal.inputs["Normal"].links[0].from_node
    normal.inputs["Distance"].default_value = .14
    tone = coat.inputs["Base Color"].links[0].from_node.color_ramp.elements
    tone[0].color = (.69, .685, .668, 1)
    tone[1].color = (.92, .915, .887, 1)

steel = bpy.data.materials["Brushed metal, refill"].node_tree.nodes["Principled BSDF"]
steel.inputs["Anisotropic"].default_value = .77
steel.inputs["Normal"].links[0].from_node.inputs["Strength"].default_value = .20
steel_roughness = steel.inputs["Roughness"].links[0].from_node
steel_roughness.inputs["To Min"].default_value = .20
steel_roughness.inputs["To Max"].default_value = .32
for name in ("Seal foil", "Tab foil"):
    foil = bpy.data.materials[name].node_tree.nodes["Principled BSDF"]
    foil.inputs["Roughness"].default_value = .33 if name == "Seal foil" else .27
    foil.inputs["Normal"].links[0].from_node.inputs["Distance"].default_value = .49

floor = objects["Warm-grey studio surface"]
floor.hide_render = True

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
scene.cycles.samples = 64
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .018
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


def render(name, visible):
    if requested and name not in requested:
        return
    visible = set(visible)
    for part in (*tin, *lid, *refill, opening):
        part.hide_render = part not in visible
    bpy.context.view_layer.update()
    scene.render.filepath = str(out / f"{name}.png")
    print(f"Rendering {name}", flush=True)
    bpy.ops.render.render(write_still=True)

def contact_shadow(name, footprints):
    """Project the ground footprints and give each a soft, transparent edge."""
    if requested and name not in requested:
        return

    width, height = scene.render.resolution_x, scene.render.resolution_y
    bpy.context.view_layer.update()

    def pixel(point):
        view = world_to_camera_view(scene, camera, point)
        return view.x * width, (1 - view.y) * height

    ellipses = []
    for control, radius in footprints:
        x, y, _ = control.matrix_world.translation
        centre_x, centre_y = pixel(Vector((x, y, 0)))
        right, _ = pixel(Vector((x + radius, y, 0)))
        _, front = pixel(Vector((x, y - radius, 0)))
        projected_depth = front - centre_y
        shadow_y = centre_y + projected_depth * .14
        radius_x = min((right - centre_x) * 1.16, centre_x - 2, width - centre_x - 2)
        radius_y = min(projected_depth * 1.23, shadow_y - 2, height - shadow_y - 2)
        ellipses.append(
            f'<ellipse cx="{centre_x:.2f}" cy="{shadow_y:.2f}" '
            f'rx="{radius_x:.2f}" ry="{radius_y:.2f}" />'
        )

    (out / f"{name}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">'
        '<defs><radialGradient id="contact" color-interpolation="linearRGB">'
        '<stop offset="0" stop-color="#292522" stop-opacity=".30"/>'
        '<stop offset=".43" stop-color="#292522" stop-opacity=".25"/>'
        '<stop offset=".70" stop-color="#292522" stop-opacity=".105"/>'
        '<stop offset=".89" stop-color="#292522" stop-opacity=".025"/>'
        '<stop offset="1" stop-color="#292522" stop-opacity="0"/>'
        '</radialGradient></defs><g fill="url(#contact)">'
        + "".join(ellipses) + "</g></svg>",
        encoding="utf-8",
    )


# The CSS uses one 100 × 236 canvas, with the base 8 mm above its lower edge.
pitch = math.radians(15)
aim_z = (118 - 8 - 37.5 * math.sin(pitch)) / math.cos(pitch)
frame(840, 1982, 236, (0, 0, aim_z), 15)
refill_control.location = (0, 0, .52)
refill_control.rotation_euler.z = math.radians(-19)
for name, parts in (("body", tin[:1]), ("opening", [opening]), ("refill", refill), ("lid", lid), ("cap", tin[1:])):
    render(name, parts)
contact_shadow("shadow", [(tin_control, 37.5)])

# Similar product scale across the solo, assembled set and cartridge.
tin_control.rotation_euler.z = 0
frame_front_packshot(1250, 1250, 106, 35)
contact_shadow("solo-tin-shadow", [(tin_control, 37.5)])
render("solo-tin-object", tin)
tin_control.location = (-36.5, 0, 0)
refill_control.location = (40, -9, .03)
frame_front_packshot(1600, 1413, 169.6, 33)
contact_shadow("duo-shadow", [(tin_control, 37.5), (refill_control, 31.75)])
render("duo-object", tin + refill)
refill_control.location = (0, 0, .03)
frame(1152, 1152, 92, (0, 0, 23), 26)
# The higher cartridge view needs a low card to reflect down the brushed wall.
softbox("Brushed steel reflection strip", (-60, -114, 26), (0, -19, 22), (57, 115), 143000)
contact_shadow("solo-refill-shadow", [(refill_control, 31.75)])
render("solo-refill-object", refill)
