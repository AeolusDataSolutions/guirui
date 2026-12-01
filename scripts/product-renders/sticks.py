"""Guirui 12-stick pack packshot. Units: millimetres.

Run through render.sh. Passes: sticks-pack, sticks-shadow.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils import noise as mnoise

HERE = os.environ["RENDER_DIR"]  # holds the logo texture; set by render.sh
SHOT, OUT, W, H, SAMPLES = sys.argv[sys.argv.index("--") + 1:][:5]
W, H, SAMPLES = int(W), int(H), int(SAMPLES)
PASS = SHOT.partition("-")[2]

# ---------- proportions: sachet 1 : 4 and upright tuck carton, from the supplier photos ----------
BOX_W, BOX_D, BOX_H = 50.0, 42.0, 119.0
SACHET_W, SACHET_H = 28.0, 111.0
CRIMP = 8.5
WALL = 0.45
LOGO_RATIO = 125.5 / 488
PAD, PAD_V = 1.10, 1.40

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def node(nt: bpy.types.NodeTree, kind: str, **props) -> bpy.types.Node:
    n = nt.nodes.new(kind)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def math_node(nt: bpy.types.NodeTree, op: str, a, b=None, c=None) -> bpy.types.NodeSocket:
    n = node(nt, "ShaderNodeMath", operation=op)
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def paper(name: str, logo_w: float | None = None, logo_z: float = 0.0, crimp: bool = False,
          base: tuple[float, float, float] = (0.86, 0.853, 0.842)) -> bpy.types.Material:
    """Matte white paper with fine fibres; optional printed wordmark and crimped seals."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    L = nt.links
    out = node(nt, "ShaderNodeOutputMaterial")
    bsdf = node(nt, "ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs[0], out.inputs[0])
    bsdf.inputs["Roughness"].default_value = 0.72
    bsdf.inputs["Specular IOR Level"].default_value = 0.28
    bsdf.inputs["Sheen Weight"].default_value = 0.06

    tc = node(nt, "ShaderNodeTexCoord")
    sep = node(nt, "ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs

    def fibres(scale: float, stretch: float, detail: float) -> bpy.types.NodeSocket:
        mp = node(nt, "ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale, scale, scale * stretch)
        L.new(tc.outputs["Object"], mp.inputs["Vector"])
        n = node(nt, "ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 1.0
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = 0.6
        L.new(mp.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    fine = fibres(2.6, 0.55, 6.0)
    cloud = fibres(0.10, 1.0, 3.0)

    tone = node(nt, "ShaderNodeMapRange")
    tone.inputs["From Min"].default_value = 0.3
    tone.inputs["From Max"].default_value = 0.7
    tone.inputs["To Min"].default_value = 0.975
    tone.inputs["To Max"].default_value = 1.02
    L.new(math_node(nt, "ADD", math_node(nt, "MULTIPLY", fine, 0.45),
                    math_node(nt, "MULTIPLY", cloud, 0.55)), tone.inputs["Value"])
    col = node(nt, "ShaderNodeVectorMath", operation="SCALE")
    col.inputs[0].default_value = base
    L.new(tone.outputs[0], col.inputs["Scale"])
    colour = col.outputs[0]

    bump = node(nt, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.10
    L.new(fine, bump.inputs["Height"])
    normal = bump.outputs[0]

    if crimp:
        # Diamond knurl pressed into the two heat seals.
        p = 2 * math.pi / 1.35
        a = math_node(nt, "SINE", math_node(nt, "MULTIPLY", x, p))
        b = math_node(nt, "SINE", math_node(nt, "MULTIPLY", z, p))
        knurl = math_node(nt, "MULTIPLY", a, b)
        top = math_node(nt, "GREATER_THAN", z, SACHET_H - CRIMP)
        bottom = math_node(nt, "LESS_THAN", z, CRIMP)
        band = math_node(nt, "MAXIMUM", top, bottom)
        kb = node(nt, "ShaderNodeBump")
        kb.inputs["Strength"].default_value = 0.42
        kb.inputs["Distance"].default_value = 0.13
        L.new(math_node(nt, "MULTIPLY", knurl, band), kb.inputs["Height"])
        L.new(normal, kb.inputs["Normal"])
        normal = kb.outputs[0]

    if logo_w:
        u = math_node(nt, "ADD", math_node(nt, "DIVIDE", x, logo_w * PAD), 0.5)
        v = math_node(nt, "ADD", math_node(nt, "DIVIDE", math_node(nt, "SUBTRACT", z, logo_z),
                                           logo_w * LOGO_RATIO * PAD_V), 0.5)
        uv = node(nt, "ShaderNodeCombineXYZ")
        L.new(u, uv.inputs[0])
        L.new(v, uv.inputs[1])
        img = bpy.data.images.load(os.path.join(HERE, "logo-mask.png"), check_existing=True)
        img.colorspace_settings.name = "Non-Color"
        t = node(nt, "ShaderNodeTexImage", image=img, extension="CLIP", interpolation="Cubic")
        L.new(uv.outputs[0], t.inputs[0])
        # front faces only
        geo = node(nt, "ShaderNodeNewGeometry")
        ns = node(nt, "ShaderNodeSeparateXYZ")
        L.new(geo.outputs["True Normal"], ns.inputs[0])
        front = math_node(nt, "LESS_THAN", ns.outputs[1], -0.5)
        fac = math_node(nt, "MULTIPLY", t.outputs["Color"], front)
        mx = node(nt, "ShaderNodeMix", data_type="RGBA")
        L.new(fac, mx.inputs[0])
        L.new(colour, mx.inputs[6])
        mx.inputs[7].default_value = (0.034, 0.036, 0.024, 1)  # #34352A
        colour = mx.outputs[2]

    L.new(colour, bsdf.inputs["Base Color"])
    L.new(normal, bsdf.inputs["Normal"])
    return m


def link(obj: bpy.types.Object) -> bpy.types.Object:
    scene.collection.objects.link(obj)
    return obj


def panel(name: str, size: tuple, centre: tuple, material: bpy.types.Material,
          bevel: float = 0.2, bow: float = 0.0) -> bpy.types.Object:
    """A sheet of board with softly rounded edges and, optionally, a slight bow along y."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bow:
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges
                                             if abs((e.verts[0].co - e.verts[1].co).normalized().z) < 0.5],
                                  cuts=24, use_grid_fill=True)
        for v in bm.verts:
            fx = 1 - (2 * v.co.x / size[0]) ** 2
            fy = 1 - (2 * v.co.y / size[1]) ** 2
            v.co.z += bow * max(0, fx) * max(0, fy)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new(name, mesh))
    # keep object space shared by every panel, so print and fibres line up
    obj.data.transform(Matrix.Translation(centre))
    mesh.materials.append(material)
    b = obj.modifiers.new("Edge", "BEVEL")
    b.width, b.segments, b.limit_method = bevel, 4, "ANGLE"
    for p in mesh.polygons:
        p.use_smooth = bool(bow)
    if bow:
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def carton(at: tuple) -> list[bpy.types.Object]:
    board = paper("Carton front", logo_w=27.0, logo_z=BOX_H * 0.53)
    plain = paper("Carton")
    w, d, h, t = BOX_W, BOX_D, BOX_H, WALL
    objs = [
        panel("Front", (w, t, h), (0, -d / 2, h / 2), board, 0.18),
        panel("Back", (w, t, h), (0, d / 2, h / 2), plain, 0.18),
        panel("Left", (t, d - t, h - 0.25), (-w / 2 + t / 2, 0, h / 2 - 0.125), plain, 0.18),
        panel("Right", (t, d - t, h - 0.25), (w / 2 - t / 2, 0, h / 2 - 0.125), plain, 0.18),
        # The lid folds from the back and tucks in behind the front, leaving a hairline.
        panel("Lid", (w - 2 * t - 0.25, d - t - 0.35, t), (0, 0.12, h - 0.42), plain, 0.16, bow=0.28),
        panel("Floor", (w - 2 * t, d - t, t), (0, 0, 0.6), plain),
    ]
    for o in objs:
        o.location = (at[0], at[1], 0)
        o.rotation_euler = (0, 0, math.radians(at[2]))
    return objs


def smooth(a: float, b: float, v: float) -> float:
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def sachet(at: tuple, seed: float) -> bpy.types.Object:
    """A filled pillow sachet: flat crimped ends, soft belly, creases where the seals pinch it."""
    nu, nv = 120, 420
    bm = bmesh.new()

    def surface(sign: int) -> list[list[bmesh.types.BMVert]]:
        rows = []
        for j in range(nv + 1):
            z = SACHET_H * j / nv
            dist = min(z, SACHET_H - z)
            # powder settles: a fuller lower half
            fill = smooth(CRIMP, CRIMP + 20, dist) * (0.80 + 0.45 * (1 - z / SACHET_H))
            # tear notch, upper left, just under the crimp
            notch = 1.5 * max(0.0, 1 - abs(z - (SACHET_H - CRIMP - 2.2)) / 0.85)
            row = []
            for i in range(nu + 1):
                s = 2 * i / nu - 1
                edge = max(0.0, 1 - abs(s) ** 2.4) ** 0.75
                x = s * SACHET_W / 2 * (1 - 0.018 * fill)
                if s < -0.82:
                    x = max(x, -SACHET_W / 2 + notch) if notch else x
                pinch = math.exp(-max(0.0, dist - CRIMP) / 9.0) * smooth(CRIMP - 0.4, CRIMP + 1.6, dist)
                crease = (mnoise.noise(Vector((s * 5.5, z * 0.03, seed))) * 0.55
                          + mnoise.noise(Vector((s * 12.0, z * 0.05, seed + 7))) * 0.22) * pinch
                wave = mnoise.noise(Vector((s * 1.4, z * 0.045, seed + 3))) * 0.28 * fill * edge
                side = 0.10 * math.sin(z * 0.55 + seed) * (abs(s) ** 6) * fill
                y = sign * (0.07 + 2.7 * fill * edge) + crease * edge + wave + side
                # the film isn't perfectly flat along its length
                y += 0.35 * math.sin(z / SACHET_H * math.pi * 1.3 + seed)
                row.append(bm.verts.new((x, y, z)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(nu):
                f = (a[i], a[i + 1], b[i + 1], b[i])
                bm.faces.new(f if sign < 0 else f[::-1]).smooth = True
        return rows

    front, back = surface(-1), surface(1)
    ring_f = [r[0] for r in front] + front[-1][1:] + [r[-1] for r in front[-2::-1]] + front[0][-2:0:-1]
    ring_b = [r[0] for r in back] + back[-1][1:] + [r[-1] for r in back[-2::-1]] + back[0][-2:0:-1]
    for k in range(len(ring_f)):
        n = (k + 1) % len(ring_f)
        bm.faces.new((ring_f[k], ring_f[n], ring_b[n], ring_b[k]))
    mesh = bpy.data.meshes.new("Sachet")
    bm.to_mesh(mesh)
    bm.free()
    obj = link(bpy.data.objects.new("Sachet", mesh))
    mesh.materials.append(paper(f"Sachet {seed}", logo_w=14.5, logo_z=SACHET_H * 0.50, crimp=True,
                                base=(0.87, 0.864, 0.854)))
    obj.location = (at[0], at[1], 0.15)
    obj.rotation_euler = (math.radians(-at[2]), 0, math.radians(at[3]))
    return obj


objects = carton((-34.0, 6.0, 0.0))
objects.append(sachet((15.5, -19.0, 4.0, 0.0), 2.3))
objects.append(sachet((48.0, -19.0, 4.0, 0.0), 8.1))

# ---------- floor ----------
bpy.ops.mesh.primitive_plane_add(size=1600, location=(0, 0, 0))
floor = bpy.context.object
floor.is_shadow_catcher = PASS == "shadow"
floor.visible_camera = PASS == "shadow"
fm = bpy.data.materials.new("Floor")
fm.use_nodes = True
fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.72, 0.70, 0.68, 1)
fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1.0
floor.data.materials.append(fm)


def area(name: str, loc: tuple, target: tuple, size: tuple, energy: float,
         color: tuple = (1, 1, 1)) -> None:
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = energy
    light.color = color
    o = link(bpy.data.objects.new(name, light))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


mid = (0, 0, 58)
K = 1.0e6
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.655, 0.655, 0.65, 1)
if PASS == "shadow":
    for o in objects:
        o.visible_camera = False
    area("Overhead", (0, -30, 520), (0, 0, 0), (560, 420), 2.2 * K)
    bg.inputs[1].default_value = 1.0
else:
    # Raking key from the left so the paper, crimp and belly of each sachet read.
    area("Key left", (-520, -330, 260), mid, (170, 320), 4.6 * K, (1, 0.988, 0.972))
    area("Front soft", (-60, -760, 160), mid, (420, 420), 1.15 * K, (1, 0.995, 0.988))
    area("Top", (-60, 60, 470), (0, 0, 80), (360, 300), 1.65 * K, (1, 0.995, 0.985))
    bg.inputs[1].default_value = 0.24

# ---------- camera: same lens, height and level verticals as the tins ----------
cam = bpy.data.cameras.new("Camera")
cam.lens, cam.sensor_width, cam.clip_end = 120, 36, 10000
camo = link(bpy.data.objects.new("Camera", cam))
scene.camera = camo
elev = math.radians(13.0)
aim = Vector((0.5, 0, 55.5))
dist = 147.0 * (W / H) * cam.lens / cam.sensor_width
camo.location = aim + Vector((0, -math.cos(elev) * dist, math.sin(elev) * dist))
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
scene.cycles.max_bounces = 12
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "16"
# AgX greys out white paper; Standard keeps it white at this exposure.
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = float(os.environ.get("STICKS_EXPOSURE", "-0.58"))
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
