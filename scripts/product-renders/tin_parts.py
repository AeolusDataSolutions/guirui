"""Working parts of the refillable tin, rigged and animated. Units: millimetres, z up.

    RENDER_DIR=<dir with logo textures> blender -b -P tin_parts.py -- <out.blend>

Parts, each with its origin on its own axis:
  Tin Body, Tin Cap, Inner Lid (+ Knob), Refill Can, Refill Seal, Refill Tab,
  Refill Matcha, Empty Can.
Controls (empties): CTRL Tin, CTRL Cap, CTRL Inner Lid, CTRL Refill, CTRL Empty.
CTRL Refill has a "peel" property, 0 to 1, that rolls the foil seal back.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils import noise as mnoise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BODY, R, TOP, arc, brushed, foil, lathe, line, new_material, node  # noqa: E402

OUT = sys.argv[sys.argv.index("--") + 1]
FPS = 30

# ---------- fit ----------
INNER_R = 28.5        # bore of the tin
COLLAR_R = 29.05      # collar the cap slides over
CAP_BORE = 29.35      # 0.3 mm clearance on the collar
COLLAR_TOP = 87.8     # stays below the cap's rounded inside shoulder
FLOOR = 1.0
CAN_R = 27.5
CAN_RIM = CAN_R + 0.75  # 0.25 mm clearance in the bore
CAN_H = 77.2          # reaches just under the inner lid, so it can be lifted out by its rim
CAN_BORE = 27.0
LID_DISH = 8.6        # how far the inner lid drops into the collar
SEAL_R = 26.0
SEAL_Z = CAN_H - 3.95
POWDER_Z = 40.0
PEEL_STEPS = 16
PEEL_ROLL = 8.4

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Guirui refillable tin"
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 0.001
scene.unit_settings.length_unit = "MILLIMETERS"
bpy.context.preferences.edit.keyframe_new_handle_type = "AUTO_CLAMPED"
bpy.context.preferences.edit.keyframe_new_interpolation_type = "BEZIER"


def collection(name: str) -> bpy.types.Collection:
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


TIN, REFILL, EMPTY, CONTROLS, STUDIO = (collection(n) for n in (
    "Tin", "Refill (sealed)", "Empty can", "Controls", "Studio"))


def move_to(obj: bpy.types.Object, target: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    target.objects.link(obj)
    return obj


# ---------- materials ----------
METAL_LOGO = brushed("Brushed metal, engraved", engraved=True)
METAL = brushed("Brushed metal")
METAL_CAN = brushed("Brushed metal, refill", base=(0.86, 0.852, 0.838), rough=0.29)
METAL_KNOB = brushed("Turned knob", rough=0.16)
FOIL = foil("Seal foil", 0.42, 0.42, 0.26)
TAB = foil("Tab foil", 1.3, 0.55, 0.22)
for mat in (METAL_LOGO, METAL, METAL_CAN, METAL_KNOB, FOIL, TAB):
    mat.use_fake_user = True


def matcha() -> bpy.types.Material:
    m, nt, bsdf = new_material("Matcha powder")
    bsdf.inputs["Roughness"].default_value = 0.95
    tc = node(nt, "ShaderNodeTexCoord")
    n = node(nt, "ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 0.9
    n.inputs["Detail"].default_value = 8.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    ramp = node(nt, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.32, 0.70
    ramp.color_ramp.elements[0].color = (0.085, 0.165, 0.022, 1)
    ramp.color_ramp.elements[1].color = (0.185, 0.300, 0.050, 1)
    nt.links.new(n.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    b = node(nt, "ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.7
    b.inputs["Distance"].default_value = 0.5
    nt.links.new(n.outputs[0], b.inputs["Height"])
    nt.links.new(b.outputs[0], bsdf.inputs["Normal"])
    return m


MATCHA = matcha()


# ---------- parts ----------
def tin_body() -> bpy.types.Object:
    rb = 4.2
    p = ([(0, 0.6), (R - rb - 3, 0.6), (R - rb - 1.2, 0.1)]
         + arc(R - rb, rb, rb, -90, 0, 28)
         + line((R, rb), (R, BODY - 0.45), 40)
         + arc(R - 0.4, BODY - 0.4, 0.4, 0, 90, 10)
         + [(COLLAR_R + 0.1, BODY), (COLLAR_R, BODY + 0.1)]
         + line((COLLAR_R, BODY + 0.2), (COLLAR_R, COLLAR_TOP - 0.4), 20)
         + arc((COLLAR_R + INNER_R) / 2, COLLAR_TOP - 0.28, (COLLAR_R - INNER_R) / 2, 0, 180, 14)
         + line((INNER_R, COLLAR_TOP - 0.4), (INNER_R, FLOOR + 3.2), 40)
         + arc(INNER_R - 3.0, FLOOR + 3.0, 3.0, 0, -90, 18)
         + [(INNER_R - 4, FLOOR), (INNER_R * 0.5, FLOOR), (0, FLOOR)])
    return move_to(lathe("Tin Body", p, METAL_LOGO), TIN)


def tin_cap() -> bpy.types.Object:
    """Origin at the cap's lower edge, so z = 0 is the seam."""
    rt, h, t = 4.6, TOP - BODY - 0.34, 0.65
    p = (arc(R - 0.32, 0.32, 0.32, 180, 360, 12)
         + line((R, 0.4), (R, h - rt), 30)
         + arc(R - rt, h - rt, rt, 0, 88, 30)
         + [(R - rt - 0.6, h + 0.012), (R * 0.6, h + 0.10), (R * 0.3, h + 0.16), (0, h + 0.18)])
    inside = ([(0, h - t + 0.1), (R * 0.5, h - t + 0.05), (CAP_BORE - rt, h - t)]
              + arc(CAP_BORE - rt + 0.4, h - t - rt + 0.4, rt - 0.4, 90, 0, 24)
              + line((CAP_BORE, h - rt - 0.6), (CAP_BORE, 0.5), 24) + [(CAP_BORE, 0.5)])
    return move_to(lathe("Tin Cap", inside + p, METAL), TIN)


def inner_lid() -> list[bpy.types.Object]:
    """Pull lid: a shallow dish whose flange rests on the collar. z = 0 is the flange's underside."""
    r = INNER_R - 0.22
    d = LID_DISH
    p = ([(0, -d + 0.55), (r - 4.2, -d + 0.55)]
         + arc(r - 2.9, -d + 2.35, 1.8, -90, 0, 12)
         + line((r - 1.1, -d + 2.4), (r - 0.75, -0.2), 12)
         + arc(r - 0.1, -0.1, 0.65, 180, 95, 10)
         + [(COLLAR_R - 0.35, 0.56)]
         + arc(COLLAR_R - 0.35, 0.28, 0.28, 90, -90, 10)
         + [(r + 0.25, 0.0)]
         + arc(r - 0.35, -0.6, 0.35, 40, 0, 6)
         + line((r, -0.7), (r, -d + 2.2), 12)
         + arc(r - 2.2, -d + 2.2, 2.2, 0, -90, 14)
         + [(r - 4.4, -d), (0, -d)])
    dish = move_to(lathe("Inner Lid", p, METAL), TIN)
    # a turned knob: narrow stem, flared head, faceted rim and a shallow dimple
    k = -d + 0.5
    knob = ([(0, k), (2.9, k)] + arc(2.9, k + 0.25, 0.25, -90, 60, 6)
            + [(2.1, k + 1.0), (1.85, k + 2.2), (1.95, k + 3.6), (2.5, k + 5.0), (3.5, k + 6.2)]
            + arc(3.75, k + 6.75, 0.45, -50, 60, 8)
            + [(3.1, k + 7.55), (2.5, k + 7.62), (1.2, k + 7.45), (0, k + 7.4)])
    kn = move_to(lathe("Inner Lid Knob", knob, METAL_KNOB, 160), TIN)
    kn.parent = dish
    return [dish, kn]


def can(name: str, target: bpy.types.Collection) -> bpy.types.Object:
    r, h, rb, rim = CAN_R, CAN_H, 3.6, CAN_RIM
    p = ([(0, 0.5), (r - rb - 2.5, 0.5), (r - rb - 1, 0.08)]
         + arc(r - rb, rb, rb, -90, 0, 26)
         + line((r, rb), (r, h - 8.2), 40)
         + arc(r - 1.1, h - 8.2, 1.1, 0, 55, 8)
         + arc(r + 0.30, h - 6.35, 1.0, 215, 145, 8)
         + arc(rim - 1.0, h - 4.6, 1.0, -55, 0, 8)
         + line((rim, h - 4.5), (rim, h - 1.1), 8)
         + arc(rim - 1.05, h - 1.05, 1.05, 0, 180, 24)
         + line((rim - 2.1, h - 1.2), (SEAL_R - 0.1, h - 4.0), 6)
         + arc(SEAL_R + 0.2, h - 4.25, 0.3, 130, 250, 8)  # ledge the foil is sealed to
         + [(CAN_BORE - 0.3, h - 5.3), (CAN_BORE, h - 5.9)]
         + line((CAN_BORE, h - 6.2), (CAN_BORE, 4.2), 40)
         + arc(CAN_BORE - 3.0, 4.2, 3.0, 0, -90, 18)
         + [(CAN_BORE - 4, 1.2), (CAN_BORE * 0.5, 1.2), (0, 1.2)])
    return move_to(lathe(name, p, METAL_CAN), target)


def powder() -> bpy.types.Object:
    bm = bmesh.new()
    rings, segs = 90, 220
    verts = [[bm.verts.new((0, 0, POWDER_Z + 1.2))]]
    for i in range(1, rings + 1):
        rr = (CAN_BORE - 0.05) * i / rings
        row = []
        for j in range(segs):
            a = 2 * math.pi * j / segs
            x, y = rr * math.cos(a), rr * math.sin(a)
            z = (POWDER_Z + 1.2 * (1 - (rr / CAN_BORE) ** 2)
                 + 0.9 * mnoise.noise(Vector((x * 0.10, y * 0.10, 2.0)))
                 + 0.28 * mnoise.noise(Vector((x * 0.5, y * 0.5, 5.0))))
            row.append(bm.verts.new((x, y, z)))
        verts.append(row)
    for j in range(segs):
        bm.faces.new((verts[0][0], verts[1][j], verts[1][(j + 1) % segs])).smooth = True
    for a, b in zip(verts[1:], verts[2:]):
        for j in range(segs):
            k = (j + 1) % segs
            bm.faces.new((a[j], b[j], b[k], a[k])).smooth = True
    mesh = bpy.data.meshes.new("Refill Matcha")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Refill Matcha", mesh)
    REFILL.objects.link(obj)
    mesh.materials.append(MATCHA)
    return obj


# The foil peels along this direction, starting at the tab (back right, as in the supplier photo).
PEEL_FROM = math.radians(32)
DIR = Vector((-math.cos(PEEL_FROM), -math.sin(PEEL_FROM), 0))


def rolled(co: Vector, peeled: float) -> Vector:
    """Where a point of the flat seal goes once `peeled` mm have been rolled back from the tab."""
    s = co.dot(DIR) + SEAL_R
    if s >= peeled:
        return co.copy()
    theta = (peeled - s) / PEEL_ROLL
    lift = co.z - SEAL_Z
    if theta < math.pi:
        along = peeled - (PEEL_ROLL - lift) * math.sin(theta)
        up = PEEL_ROLL - (PEEL_ROLL - lift) * math.cos(theta)
    else:
        along = peeled + (theta - math.pi) * PEEL_ROLL
        up = 2 * PEEL_ROLL - lift
    # foil curls in on itself as it peels, which also keeps it clear of the bore
    across = (co - DIR * co.dot(DIR)) * (1 - 0.21 * min(1.0, theta / 1.8))
    out = across + DIR * (along - SEAL_R)
    out.z = SEAL_Z + up
    return out


def add_peel_keys(obj: bpy.types.Object, transform) -> None:
    base = [v.co.copy() for v in obj.data.vertices]
    obj.shape_key_add(name="Sealed", from_mix=False)
    for i in range(1, PEEL_STEPS + 1):
        key = obj.shape_key_add(name=f"Peel {i:02d}", from_mix=False)
        amount = 2 * SEAL_R * i / PEEL_STEPS
        for v, co in zip(key.data, base):
            v.co = transform(co, amount)


def seal() -> bpy.types.Object:
    bm = bmesh.new()
    rings, segs = 70, 160
    wobble = lambda x, y: 0.06 * mnoise.noise(Vector((x * 0.12, y * 0.12, 1.0)))  # noqa: E731
    verts = [[bm.verts.new((0, 0, SEAL_Z))]]
    for i in range(1, rings + 1):
        rr = SEAL_R * i / rings
        verts.append([bm.verts.new((rr * math.cos(2 * math.pi * j / segs), rr * math.sin(2 * math.pi * j / segs),
                                    SEAL_Z + wobble(rr * math.cos(2 * math.pi * j / segs),
                                                    rr * math.sin(2 * math.pi * j / segs)))) for j in range(segs)])
    for j in range(segs):
        bm.faces.new((verts[0][0], verts[1][j], verts[1][(j + 1) % segs])).smooth = True
    for a, b in zip(verts[1:], verts[2:]):
        for j in range(segs):
            k = (j + 1) % segs
            bm.faces.new((a[j], b[j], b[k], a[k])).smooth = True
    mesh = bpy.data.meshes.new("Refill Seal")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Refill Seal", mesh)
    REFILL.objects.link(obj)
    mesh.materials.append(FOIL)
    add_peel_keys(obj, rolled)
    return obj


def tab() -> bpy.types.Object:
    """Pull tab folded back over the seal; it rides the rolled edge as the foil peels."""
    bm = bmesh.new()
    nx, ny, length, width = 30, 40, 17.0, 14.0
    across = Vector((-DIR.y, DIR.x, 0))
    root = DIR * (-SEAL_R + 0.5)
    grid = []
    for j in range(ny + 1):
        t = j / ny
        half = width / 2 * (1.0 if t < 0.62 else math.sqrt(max(0.0, 1 - ((t - 0.62) / 0.38) ** 2)) * 0.98 + 0.02)
        row = []
        for i in range(nx + 1):
            s = i / nx * 2 - 1
            up = (0.30 + 0.5 * math.sin(min(1, t * 1.15) * math.pi * 0.85) + 0.3 * t
                  + 0.34 * mnoise.noise(Vector((s * 2.3, t * 3.1, 3.7))) * (0.3 + t))
            co = root + DIR * (t * length) + across * (s * half)
            row.append(bm.verts.new((co.x, co.y, SEAL_Z + max(0.12, up))))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])).smooth = True
    mesh = bpy.data.meshes.new("Refill Tab")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Refill Tab", mesh)
    REFILL.objects.link(obj)
    mesh.materials.append(TAB)

    def ride(co: Vector, peeled: float) -> Vector:
        edge = Vector((*(DIR * -SEAL_R)[:2], SEAL_Z))
        # lifted by its tip first, then carried round with the edge, so it never swings into the bore
        theta = max(min(peeled / PEEL_ROLL, math.pi), math.radians(58) * min(1.0, peeled / 3.0))
        spin = Matrix.Rotation(theta, 3, across)
        return rolled(edge, peeled) + spin @ (co - edge)

    add_peel_keys(obj, ride)
    solid = obj.modifiers.new("Thickness", "SOLIDIFY")
    solid.thickness = 0.08
    return obj


body, cap = tin_body(), tin_cap()
lid, knob = inner_lid()
refill_can, refill_seal, refill_tab, refill_powder = can("Refill Can", REFILL), seal(), tab(), powder()
empty_can = can("Empty Can", EMPTY)


# ---------- controls ----------
def control(name: str, location: tuple, size: float, children: list, parent=None) -> bpy.types.Object:
    e = bpy.data.objects.new(name, None)
    e.empty_display_type, e.empty_display_size = "CIRCLE", size
    e.location = location
    e.rotation_mode = "XYZ"
    CONTROLS.objects.link(e)
    if parent:
        e.parent = parent
    for c in children:
        c.parent = e
    return e


CAP_REST = (0.0, 0.0, BODY + 0.34)
LID_REST = (0.0, 0.0, COLLAR_TOP + 0.02)
CAN_REST = (0.0, 0.0, FLOOR + 0.02)

ctrl_tin = control("CTRL Tin", (0, 0, 0), 42, [body])
ctrl_cap = control("CTRL Cap", CAP_REST, 36, [cap], ctrl_tin)
ctrl_lid = control("CTRL Inner Lid", LID_REST, 33, [lid], ctrl_tin)
ctrl_refill = control("CTRL Refill", CAN_REST, 31, [refill_can, refill_powder])
ctrl_seal = control("CTRL Seal", (0, 0, 0), 28, [refill_seal, refill_tab], ctrl_refill)
ctrl_empty = control("CTRL Empty", CAN_REST, 31, [empty_can])

ctrl_refill["peel"] = 0.0
ctrl_refill.id_properties_ui("peel").update(min=0.0, max=1.0, description="Rolls the foil seal back")
for obj in (refill_seal, refill_tab):
    for i, key in enumerate(obj.data.shape_keys.key_blocks[1:], start=1):
        d = key.driver_add("value").driver
        d.type = "SCRIPTED"
        v = d.variables.new()
        v.name = "peel"
        v.targets[0].id = ctrl_refill
        v.targets[0].data_path = '["peel"]'
        d.expression = f"max(0, 1 - abs(peel * {PEEL_STEPS} - {i}))"


# ---------- animation ----------
def key(obj: bpy.types.Object, frame: int, location: tuple | None = None, rotation: tuple | None = None) -> None:
    if location is not None:
        obj.location = location
        obj.keyframe_insert("location", frame=frame)
    if rotation is not None:
        obj.rotation_euler = tuple(math.radians(a) for a in rotation)
        obj.keyframe_insert("rotation_euler", frame=frame)


def lift_over(obj: bpy.types.Object, frames: tuple, start: tuple, end: tuple, height: float) -> None:
    """Straight up until clear, across, then straight down: nothing ever passes through a wall."""
    f0, f1, f2, f3 = frames
    key(obj, f0, start)
    key(obj, f1, (start[0], start[1], height))
    key(obj, f2, (end[0], end[1], height))
    key(obj, f3, end)


CAP_TABLE = (78.0, 34.0, 0.03)
LID_TABLE = (70.0, -42.0, LID_DISH + 0.03)
EMPTY_TABLE = (-76.0, -36.0, 0.03)
REFILL_TABLE = (-80.0, 40.0, 0.03)

# 1. open
lift_over(ctrl_cap, (16, 42, 62, 82), CAP_REST, CAP_TABLE, 122)
lift_over(ctrl_lid, (84, 106, 124, 142), LID_REST, LID_TABLE, 122)
key(ctrl_lid, 84, rotation=(0, 0, 0))
key(ctrl_lid, 96, rotation=(0, 0, 38))   # a small twist to break the fit
# 2. take the empty can out
lift_over(ctrl_empty, (152, 186, 206, 230), CAN_REST, EMPTY_TABLE, 97)
# 3. put the sealed refill in
key(ctrl_refill, 1, REFILL_TABLE)
lift_over(ctrl_refill, (236, 262, 284, 320), REFILL_TABLE, CAN_REST, 97)
# 4. peel the seal
ctrl_refill["peel"] = 0.0
ctrl_refill.keyframe_insert('["peel"]', frame=332)
ctrl_refill["peel"] = 1.0
ctrl_refill.keyframe_insert('["peel"]', frame=384)
key(ctrl_seal, 378, (0, 0, 0))
key(ctrl_seal, 394, (0, 0, 24))
key(ctrl_seal, 406, (-26, -14, 56))
key(ctrl_seal, 426, (-230, -50, 96))
for obj in (refill_seal, refill_tab):
    for frame, hidden in ((1, False), (428, True)):
        obj.hide_render = obj.hide_viewport = hidden
        obj.keyframe_insert("hide_render", frame=frame)
        obj.keyframe_insert("hide_viewport", frame=frame)
# 5. close
lift_over(ctrl_lid, (430, 450, 468, 490), LID_TABLE, LID_REST, 122)
key(ctrl_lid, 470, rotation=(0, 0, 38))
key(ctrl_lid, 490, rotation=(0, 0, 0))
lift_over(ctrl_cap, (494, 514, 534, 562), CAP_TABLE, CAP_REST, 122)

scene.frame_start, scene.frame_end = 1, 585
scene.render.fps = FPS
for name, frame in (("1 Open", 1), ("2 Remove empty", 146), ("3 Insert refill", 234),
                    ("4 Peel seal", 326), ("5 Close", 428), ("End", 585)):
    scene.timeline_markers.new(name, frame=frame)

# ---------- studio ----------
bpy.ops.mesh.primitive_plane_add(size=6000, location=(0, 0, 0))
floor = move_to(bpy.context.object, STUDIO)
floor.name = "Floor"
fm, fnt, fb = new_material("Floor")
fb.inputs["Base Color"].default_value = (0.83, 0.765, 0.715, 1)
fb.inputs["Roughness"].default_value = 0.9
fb.inputs["Specular IOR Level"].default_value = 0.15
floor.data.materials.append(fm)


def area(name: str, loc: tuple, target: tuple, size: tuple, energy: float, color: tuple = (1, 1, 1)) -> None:
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = energy
    light.color = color
    o = bpy.data.objects.new(name, light)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    STUDIO.objects.link(o)


def card(name: str, loc: tuple, target: tuple, size: tuple, value: float) -> None:
    """A flag or bounce card, seen only in reflections."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    o = move_to(bpy.context.object, STUDIO)
    o.name = name
    o.scale = (size[0], size[1], 1)
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("Z", "Y").to_euler()
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    e = node(m.node_tree, "ShaderNodeEmission")
    e.inputs[0].default_value = (value, value * 0.995, value * 0.985, 1)
    out = node(m.node_tree, "ShaderNodeOutputMaterial")
    m.node_tree.links.new(e.outputs[0], out.inputs[0])
    o.data.materials.append(m)
    o.visible_camera = o.visible_shadow = o.visible_diffuse = False
    o.hide_select = True


floor.visible_glossy = False
mid = (0, 0, 50)
K = 1.0e6
area("Key left", (-430, -300, 70), mid, (200, 820), 2.5 * K, (1, 0.988, 0.972))
area("Fill right", (450, -270, 70), mid, (110, 820), 1.2 * K, (0.985, 0.99, 1))
area("Broad front", (-110, -860, 110), mid, (520, 820), 0.95 * K)
area("Top", (0, 0, 560), (0, 0, 40), (520, 400), 2.4 * K)
card("Flag left", (-380, 260, 60), mid, (380, 1000), 0.05)
card("Flag right", (380, 260, 60), mid, (380, 1000), 0.05)
card("Back sky", (0, 720, 330), (0, 0, 80), (1500, 420), 0.62)
card("Floor bounce", (0, -240, -160), (0, 0, 20), (900, 620), 0.30)
world = bpy.data.worlds.new("World")
scene.world = world
bg = world.node_tree.nodes["Background"] if world.node_tree else None
if bg is None:
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.90, 0.865, 0.835, 1)
bg.inputs[1].default_value = 0.30

cam = bpy.data.cameras.new("Camera")
cam.lens, cam.sensor_width, cam.clip_end = 100, 36, 10000
camo = bpy.data.objects.new("Camera", cam)
STUDIO.objects.link(camo)
scene.camera = camo
aim = Vector((-2, 0, 74))
elev = math.radians(24)
dist = 372 * cam.lens / cam.sensor_width
camo.location = aim + Vector((0, -math.cos(elev) * dist, math.sin(elev) * dist))
camo.rotation_euler = (aim - camo.location).to_track_quat("-Z", "Y").to_euler()

scene.render.engine = "CYCLES"
scene.cycles.device = "GPU"
scene.cycles.samples = 64
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.max_bounces = 12
scene.render.use_persistent_data = True
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.35
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.35

scene.frame_set(1)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
