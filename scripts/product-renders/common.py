"""Shared geometry helpers and materials for the Guirui product renders. Units: millimetres."""
import math
import os

import bmesh
import bpy

HERE = os.environ["RENDER_DIR"]  # holds the logo textures; set by render.sh

# ---------- sizes: the tin is the seller's 75 x 80 mm, the refill a stock 65 x 50 mm can ----------
R = 37.5          # outer tin radius
BODY = 43.0       # body height below the seam (from the seller's photos)
TOP = 80.0        # closed height
REFILL_R = 31.75
REFILL_H = 50.0
LOGO_W = 33.0     # arc length of the wordmark on the body
LOGO_Z = 22.5     # height of its centre
LOGO_RATIO = 125.5 / 488
# logo textures have a margin so the clip edge never touches the mark
PAD, PAD_V = 1.10, 1.40


def arc(cx: float, cz: float, r: float, a0: float, a1: float, n: int = 20) -> list[tuple]:
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def line(p: tuple, q: tuple, n: int) -> list[tuple]:
    return [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(1, n)]


def lathe(name: str, profile: list[tuple], material: bpy.types.Material,
          segments: int = 512) -> bpy.types.Object:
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
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(material)
    return obj


# ---------- materials ----------
def new_material(name: str) -> tuple:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return m, nt, bsdf


def node(nt: bpy.types.NodeTree, kind: str, **props) -> bpy.types.Node:
    n = nt.nodes.new(kind)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def math_node(nt: bpy.types.NodeTree, op: str, a, b=None) -> bpy.types.NodeSocket:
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

    outside = math_node(nt, "GREATER_THAN", radius, R - 0.3)
    mask = math_node(nt, "MULTIPLY", tex(os.path.join(HERE, "logo-mask.png")), outside)
    wall = math_node(nt, "MULTIPLY", tex(os.path.join(HERE, "logo-wall.png")), outside)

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


def foil(name: str, scale: float, strength: float, rough: float = 0.24) -> bpy.types.Material:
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
