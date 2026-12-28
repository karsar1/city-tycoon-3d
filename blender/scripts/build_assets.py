"""
CITY TYCOON 3D - Blender 5.x asset pipeline (v2, "quality upgrade").

Generates every GLB in public/models plus editable .blend sources in blender/source and small
facade textures in blender/textures. Run headless:
    blender --background --python blender/scripts/build_assets.py

Design notes
 * Front of every model faces Blender -Y (== +Z in Three.js, i.e. toward the board edge / camera).
 * Models are built from bmesh primitives with generated facade textures (window grids, brick, glass
   curtain walls, arches) mapped through real UVs - no flat images standing in for geometry.
 * Meshes are JOINED PER MATERIAL before export so each GLB costs only a handful of draw calls.
 * Edges sharper than ~35 deg are marked sharp so stylised hard-surface shapes shade crisply.
"""
import math
import os
import random
import struct
import sys
import traceback
import zlib

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BLEND_DIR = os.path.join(ROOT, "blender", "source")
GLB_DIR = os.path.join(ROOT, "public", "models")
TEX_DIR = os.path.join(ROOT, "blender", "textures")
PUBLIC_DIR = os.path.join(ROOT, "public")
ELECTRON_DIR = os.path.join(ROOT, "electron")
for _d in (BLEND_DIR, GLB_DIR, TEX_DIR, PUBLIC_DIR, ELECTRON_DIR):
    os.makedirs(_d, exist_ok=True)

ONLY = set(a for a in sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set()


# --------------------------------------------------------------------------- colour helpers
def hex8(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def hexc(h):
    def lin(c):
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = hex8(h)
    return (lin(r), lin(g), lin(b))


def mixc(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# --------------------------------------------------------------------------- PNG + facade textures
def write_png(path, w, h, rgb=None, rgba=None):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        if rgba is not None:
            raw.extend(rgba[y * w * 4:(y + 1) * w * 4])
        else:
            row = rgb[y * w * 3:(y + 1) * w * 3]
            for x in range(w):
                raw.extend(row[x * 3:x * 3 + 3])
                raw.append(255)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


FACADES = {
    "cream":  dict(style="punched", wall="#F3E8D2", trim="#D8C6A2", g0="#A9D7F0", g1="#5F9FCA"),
    "cream2": dict(style="punched", wall="#F6EAD6", trim="#FFFFFF", g0="#B5DDF2", g1="#6AA8D0"),
    "terra":  dict(style="punched", wall="#D98E6B", trim="#F6E7CF", g0="#A9D7F0", g1="#5F9FCA"),
    "pink":   dict(style="punched", wall="#E9A9B4", trim="#FBEFE3", g0="#B5DDF2", g1="#6AA8D0"),
    "yellow": dict(style="punched", wall="#EFCF74", trim="#FBF1D3", g0="#B5DDF2", g1="#6AA8D0"),
    "sage":   dict(style="punched", wall="#A9C7A0", trim="#F4EEDC", g0="#B5DDF2", g1="#6AA8D0"),
    "blue":   dict(style="punched", wall="#9DB9D6", trim="#F4EEDC", g0="#C9E6F7", g1="#7DB2D8"),
    "brick":  dict(style="brick",   wall="#B4573F", trim="#E9DEC8", g0="#9CCBE6", g1="#4F86AD"),
    "glass":  dict(style="curtain", wall="#3B5A73", trim="#1F3446", g0="#8FD0F2", g1="#3F87BA"),
    "glass2": dict(style="curtain", wall="#5E7C86", trim="#27404C", g0="#B7E3F3", g1="#5FA7C9"),
    "deco":   dict(style="punched", wall="#EBDDB8", trim="#D9AE45", g0="#F6E7A8", g1="#D9B35A"),
    "stone":  dict(style="arched",  wall="#EAE2D0", trim="#CFC3A8", g0="#8DB8CF", g1="#436F8E"),
    "shop":   dict(style="shop",    wall="#F7EEDC", trim="#E06D53", g0="#BFE6F7", g1="#78B3D6"),
    "shop2":  dict(style="shop",    wall="#E9DCC0", trim="#3F7F6B", g0="#BFE6F7", g1="#78B3D6"),
    "tower":  dict(style="arched",  wall="#E2D5B8", trim="#C2B08A", g0="#7FA9C4", g1="#3A6485"),
}
_png_cache = {}


def facade_png(key):
    if key in _png_cache:
        return _png_cache[key]
    path = os.path.join(TEX_DIR, f"facade_{key}.png")
    spec = FACADES[key]
    S = 384
    wall, trim = hex8(spec["wall"]), hex8(spec["trim"])
    g0, g1 = hex8(spec["g0"]), hex8(spec["g1"])
    style = spec["style"]
    mortar = (216, 200, 178)
    warm_glow = (255, 232, 178)
    buf = bytearray(S * S * 3)
    wx0, wx1, wy0, wy1 = 92, 292, 80, 294
    arch = style == "arched"
    seed = sum(ord(c) for c in key)

    def inside(x, y, x0, x1, y0, y1):
        if x < x0 or x >= x1 or y < y0 or y >= y1:
            return False
        if arch:
            cy = y0 + (x1 - x0) / 2.0
            if y < cy:
                return (x - (S // 2)) ** 2 + (y - cy) ** 2 <= ((x1 - x0) / 2.0) ** 2
        return True

    for y in range(S):
        for x in range(S):
            c = wall
            if style == "brick":
                row = y // 24
                off = 24 if row % 2 else 0
                bx = (x + off) % 48
                if y % 24 < 3 or bx < 3:
                    c = mortar
                else:
                    j = ((row * 7 + ((x + off) // 48) * 13 + seed) % 6) - 3
                    c = tuple(max(0, min(255, wall[i] + j * 5)) for i in range(3))
            else:
                # Subtle horizontal ashlar stone coursing
                if y % 48 == 0:
                    c = mixc(wall, (0, 0, 0), 0.045)
            if style == "curtain":
                t = y / S
                c = mixc(g0, g1, t)
                if x < 8 or x > S - 9 or abs(x - (S // 2)) < 5 or y < 8 or abs(y - 176) < 5:
                    c = trim
                elif y > S - 84:
                    c = mixc(wall, trim, 0.25)
                else:
                    if (x + y) % 140 < 20:
                        c = mixc(c, (255, 255, 255), 0.22)
                    elif y > 188 and y < S - 92:
                        c = mixc(c, warm_glow, 0.14)
            elif style == "shop":
                if y < 92:
                    c = trim if y > 20 else mixc(trim, (0, 0, 0), 0.16)
                    if 36 < y < 78 and 54 < x < 330:
                        c = mixc(trim, (255, 252, 240), 0.85)
                elif 118 <= y < 354 and 20 <= x < 364:
                    gy = (y - 118) / 236.0
                    c = mixc(mixc(g0, warm_glow, 0.22), g1, gy * 0.75)
                    if abs(x - 192) < 5 or x < 30 or x > 354 or y < 128 or y > 344 or abs(y - 224) < 3:
                        c = trim
                    elif (x - 20 + (y - 118)) % 160 < 24:
                        c = mixc(c, (255, 255, 255), 0.24)
                elif y >= 354:
                    c = mixc(wall, (0, 0, 0), 0.14)
            elif style in ("punched", "brick", "arched"):
                if inside(x, y, wx0 - 13, wx1 + 13, wy0 - 13, wy1 + 13):
                    c = trim
                if inside(x, y, wx0, wx1, wy0, wy1):
                    gy = (y - wy0) / float(wy1 - wy0)
                    c = mixc(g0, mixc(g1, warm_glow, 0.18), gy)
                    if abs(x - 192) < 5 or abs(y - (wy0 + (wy1 - wy0) * 0.44)) < 5:
                        c = trim
                    elif y < wy0 + 12 or x < wx0 + 10:
                        c = mixc(c, (15, 25, 40), 0.22)
                    elif (x - wx0) + (y - wy0) < 68:
                        c = mixc(c, (255, 255, 255), 0.30)
                elif wy1 + 10 <= y <= wy1 + 26 and wx0 - 22 <= x <= wx1 + 22:
                    c = mixc(trim, (0, 0, 0), 0.2)
                elif wy1 + 27 <= y <= wy1 + 35 and wx0 - 18 <= x <= wx1 + 18:
                    c = mixc(c, (0, 0, 0), 0.12)
                elif not arch and wy0 - 26 <= y <= wy0 - 14 and wx0 - 22 <= x <= wx1 + 22:
                    c = mixc(trim, (0, 0, 0), 0.12)
            i = (y * S + x) * 3
            buf[i:i + 3] = bytes(c)
    # 2x2 downsample -> 192 for crisp anti-aliased facade textures
    H = S // 2
    out = bytearray(H * H * 3)
    for y in range(H):
        for x in range(H):
            for ch in range(3):
                s = (buf[((2 * y) * S + 2 * x) * 3 + ch] + buf[((2 * y) * S + 2 * x + 1) * 3 + ch]
                     + buf[((2 * y + 1) * S + 2 * x) * 3 + ch] + buf[((2 * y + 1) * S + 2 * x + 1) * 3 + ch])
                out[(y * H + x) * 3 + ch] = s // 4
    write_png(path, H, H, rgb=out)
    _png_cache[key] = path
    return path


# --------------------------------------------------------------------------- scene + material helpers
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.55, metal=0.0, emit=None, emit_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    c = hexc(color) if isinstance(color, str) else color
    b.inputs["Base Color"].default_value = (c[0], c[1], c[2], 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit is not None:
        e = hexc(emit)
        b.inputs["Emission Color"].default_value = (e[0], e[1], e[2], 1.0)
        b.inputs["Emission Strength"].default_value = emit_strength
    return m


def fmat(key, rough=0.62):
    name = f"Facade_{key}"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Roughness"].default_value = rough
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(facade_png(key))
    tex.image.pack()
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    return m


# --------------------------------------------------------------------------- geometry primitives
def _finish(bm, mats, name, loc, rot, smooth, angle=0.6):
    xf = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=xf, verts=bm.verts)
    bm.normal_update()
    if smooth:
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > angle:
                e.smooth = False
        for f in bm.faces:
            f.smooth = True
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def box(name, size, loc, m, bevel=0.0, seg=2, rot=(0, 0, 0), smooth=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((size[0], size[1], size[2], 1.0)), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, offset_type="OFFSET", segments=seg,
                        profile=0.5, affect="EDGES", clamp_overlap=True)
    return _finish(bm, [m], name, loc, rot, bevel > 0 if smooth is None else smooth)


def B(name, w, d, h, x, y, z0, m, bevel=0.0, seg=2, rot=(0, 0, 0)):
    """Base-anchored box (z0 = bottom)."""
    return box(name, (w, d, h), (x, y, z0 + h / 2.0), m, bevel, seg, rot)


def cyl(name, r0, r1, h, loc, m, segs=20, rot=(0, 0, 0), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=h)
    return _finish(bm, [m], name, loc, rot, smooth, 0.9)


def C(name, r0, r1, h, x, y, z0, m, segs=20, rot=(0, 0, 0)):
    return cyl(name, r0, r1, h, (x, y, z0 + h / 2.0), m, segs, rot)


def sph(name, r, loc, m, scale=(1, 1, 1), segs=18, rings=12, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0)), verts=bm.verts)
    return _finish(bm, [m], name, loc, rot, True, 3.0)


def ico(name, r, loc, m, sub=2, jitter=0.0, scale=(1, 1, 1), seed=1):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    rnd = random.Random(seed)
    for v in bm.verts:
        n = v.co.normalized()
        v.co += n * (rnd.uniform(-1, 1) * jitter)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0)), verts=bm.verts)
    return _finish(bm, [m], name, loc, (0, 0, 0), True, 0.9)


def torus(name, major, minor, loc, m, ms=32, ns=10, rot=(0, 0, 0)):
    bm = bmesh.new()
    rings = []
    for i in range(ms):
        t = 2 * math.pi * i / ms
        ring = []
        for j in range(ns):
            p = 2 * math.pi * j / ns
            ring.append(bm.verts.new(((major + minor * math.cos(p)) * math.cos(t),
                                      (major + minor * math.cos(p)) * math.sin(t), minor * math.sin(p))))
        rings.append(ring)
    for i in range(ms):
        for j in range(ns):
            bm.faces.new((rings[i][j], rings[(i + 1) % ms][j], rings[(i + 1) % ms][(j + 1) % ns], rings[i][(j + 1) % ns]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, [m], name, loc, rot, True, 3.0)


def frustum(name, w0, d0, w1, d1, h, x, y, z0, m, smooth=False, rot=(0, 0, 0), sx=0.0, sy=0.0):
    """Tapered block: pyramids (w1=d1=0), hip roofs, ridges (d1=0), setbacks. (sx, sy) shifts the top."""
    bm = bmesh.new()
    b = [bm.verts.new(p) for p in ((-w0 / 2, -d0 / 2, 0), (w0 / 2, -d0 / 2, 0), (w0 / 2, d0 / 2, 0), (-w0 / 2, d0 / 2, 0))]
    tops = []
    for p in ((-w1 / 2 + sx, -d1 / 2 + sy, h), (w1 / 2 + sx, -d1 / 2 + sy, h), (w1 / 2 + sx, d1 / 2 + sy, h), (-w1 / 2 + sx, d1 / 2 + sy, h)):
        for q in tops:
            if (q.co - Vector(p)).length < 1e-6:
                tops.append(q)
                break
        else:
            tops.append(bm.verts.new(p))
    bm.faces.new(list(reversed(b)))
    if len(set(tops)) == 4:
        bm.faces.new(tops)
    for i in range(4):
        j = (i + 1) % 4
        quad = [b[i], b[j], tops[j], tops[i]]
        uniq = []
        for v in quad:
            if v not in uniq:
                uniq.append(v)
        if len(uniq) >= 3:
            try:
                bm.faces.new(uniq)
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(bm, [m], name, (x, y, z0), rot, smooth, 0.9)


def gable(name, w, d, h, x, y, z0, m, oh=0.05, along="x"):
    if along == "x":
        return frustum(name, w + 2 * oh, d + 2 * oh, w + 2 * oh, 0.0, h, x, y, z0, m)
    return frustum(name, d + 2 * oh, w + 2 * oh, d + 2 * oh, 0.0, h, x, y, z0, m, rot=(0, 0, math.pi / 2))


def dome(name, r, x, y, z0, m, segs=28, squash=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=14, radius=r)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context="VERTS")
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((1, 1, squash, 1.0)), verts=bm.verts)
    return _finish(bm, [m], name, (x, y, z0), (0, 0, 0), True, 3.0)


def fbox(name, w, d, h, floors, bx, by, key, roof, x, y, z0, rot_z=0.0):
    """Facade block: side faces use the facade texture (one window per bay per floor), top uses roof."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((w, d, h, 1.0)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2.0), verts=bm.verts)
    bm.normal_update()
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        if abs(n.z) > 0.5:
            f.material_index = 1
            for l in f.loops:
                l[uv].uv = (l.vert.co.x * 0.4, l.vert.co.y * 0.4)
        else:
            f.material_index = 0
            for l in f.loops:
                co = l.vert.co
                if abs(n.x) > abs(n.y):
                    u = (co.y + d / 2.0) / d * by
                    if n.x < 0:
                        u = by - u
                else:
                    u = (co.x + w / 2.0) / w * bx
                    if n.y > 0:
                        u = bx - u
                l[uv].uv = (u, co.z / h * floors)
    return _finish(bm, [fmat(key), roof], name, (x, y, z0), (0, 0, rot_z), False)


def awning(name, width, depth, x, y, z, c1, c2, n=6, tilt=0.35, front=-1):
    wi = width / n
    for i in range(n):
        ox = x - width / 2 + wi * (i + 0.5)
        box(f"{name}_{i}", (wi, depth, 0.025), (ox, y + front * depth / 2 * math.cos(tilt), z - depth / 2 * math.sin(tilt)),
            c1 if i % 2 == 0 else c2, rot=(tilt * -front, 0, 0))


def windows_ring(prefix, w, d, z, rows, cols, size, m, depth=0.03, front=True, back=True, sides=False):
    """Extra real-geometry glass panes (used on landmark pieces where texture mapping is not wanted)."""
    for r in range(rows):
        for c in range(cols):
            fx = (c - (cols - 1) / 2.0) * (w * 0.8 / max(cols - 1, 1)) if cols > 1 else 0
            if front:
                box(f"{prefix}F{r}{c}", (size[0], depth, size[1]), (fx, -d / 2, z + r * size[1] * 1.6), m)
            if back:
                box(f"{prefix}B{r}{c}", (size[0], depth, size[1]), (fx, d / 2, z + r * size[1] * 1.6), m)


# --------------------------------------------------------------------------- export (join by material)
def finalize_and_export(name):
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    groups = {}
    for o in meshes:
        groups.setdefault(tuple(m.name for m in o.data.materials), []).append(o)
    for key, objs in groups.items():
        if len(objs) > 1:
            with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs,
                                           selected_editable_objects=objs):
                bpy.ops.object.join()
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{name}.blend"))
    glb = os.path.join(GLB_DIR, f"{name}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=True, export_materials="EXPORT", export_cameras=False, export_lights=False)
    tris = sum(len(o.data.polygons) for o in meshes)
    print(f"[EXPORTED] {name}.glb {os.path.getsize(glb) / 1024:.1f} KB | {len(meshes)} meshes (joined) | ~{tris} faces")


# =========================================================================== MODELS
def build_dice():
    clear_scene()
    ivory = mat("DiceIvory", "#FBF7EE", 0.2)
    dark = mat("DicePip", "#1F2937", 0.35, 0.1)
    red = mat("DicePipRed", "#D64545", 0.3, 0.08)
    box("DiceBody", (1, 1, 1), (0, 0, 0), ivory, bevel=0.12, seg=5, smooth=True)
    d, o = 0.497, 0.25
    layouts = {
        "+Z": ([(0, 0)], red), "-Z": ([(-o, -o), (-o, 0), (-o, o), (o, -o), (o, 0), (o, o)], dark),
        "+X": ([(-o, -o), (0, 0), (o, o)], dark), "-X": ([(-o, -o), (-o, o), (o, -o), (o, o)], dark),
        "-Y": ([(-o, -o), (o, o)], dark), "+Y": ([(-o, -o), (-o, o), (0, 0), (o, -o), (o, o)], dark),
    }
    for face, (pts, m) in layouts.items():
        for (u, v) in pts:
            loc = {"+Z": (u, v, d), "-Z": (u, v, -d), "+X": (d, u, v), "-X": (-d, u, v), "-Y": (u, -d, v), "+Y": (u, d, v)}[face]
            rot = {"+Z": (0, 0, 0), "-Z": (0, 0, 0), "+X": (0, math.pi / 2, 0), "-X": (0, math.pi / 2, 0),
                   "-Y": (math.pi / 2, 0, 0), "+Y": (math.pi / 2, 0, 0)}[face]
            cyl(f"Pip{face}{u:.2f}{v:.2f}", 0.088, 0.088, 0.03, loc, m, 20, rot)
    finalize_and_export("dice")


def build_house():
    clear_scene()
    roof = mat("RoofGreen", "#2FA06E", 0.5)
    stone = mat("Stone", "#C9C0AC", 0.8)
    brick = mat("Brick", "#B4573F", 0.8)
    wood = mat("Wood", "#8C5B37", 0.7)
    trim = mat("Trim", "#FFFFFF", 0.5)
    pink = mat("Blossom", "#E87FA0", 0.6)
    leaf = mat("Leaf", "#58A65C", 0.7)
    B("Foundation", 0.84, 0.70, 0.07, 0, 0, 0, stone, 0.012)
    fbox("Body", 0.74, 0.60, 0.5, 1, 2, 1, "cream2", roof, 0, 0, 0.07)
    gable("Roof", 0.74, 0.60, 0.36, 0, 0, 0.57, roof, 0.07)
    B("RoofRidge", 0.86, 0.04, 0.03, 0, 0, 0.92, mat("Ridge", "#1F7F57", 0.5), 0.01)
    B("Chimney", 0.1, 0.1, 0.3, 0.24, 0.06, 0.62, brick, 0.01)
    B("ChimneyCap", 0.14, 0.14, 0.03, 0.24, 0.06, 0.91, stone, 0.008)
    B("DoorFrame", 0.17, 0.03, 0.27, 0, -0.315, 0.07, trim, 0.008)
    B("Door", 0.12, 0.035, 0.235, 0, -0.325, 0.07, wood, 0.006)
    sph("Knob", 0.012, (0.04, -0.345, 0.19), mat("Brass", "#E0B652", 0.3, 0.8), segs=8, rings=6)
    B("PorchRoof", 0.30, 0.15, 0.025, 0, -0.39, 0.36, roof, 0.008, rot=(0.12, 0, 0))
    for sx in (-0.12, 0.12):
        C(f"Post{sx}", 0.012, 0.012, 0.29, sx, -0.45, 0.07, trim, 8)
    B("Step", 0.26, 0.12, 0.03, 0, -0.40, 0.07, stone, 0.006)
    for sx in (-0.185, 0.185):
        B(f"FlowerBox{sx}", 0.2, 0.06, 0.05, sx, -0.34, 0.2, wood, 0.006)
        for k in range(3):
            sph(f"Fl{sx}{k}", 0.026, (sx - 0.06 + k * 0.06, -0.345, 0.27), pink, segs=8, rings=6)
        for k in range(2):
            sph(f"Lf{sx}{k}", 0.022, (sx - 0.03 + k * 0.06, -0.345, 0.255), leaf, segs=8, rings=6)
    # Rooftop dormer & warm porch lantern
    B("Dormer", 0.22, 0.18, 0.16, 0, -0.14, 0.63, trim, 0.008)
    gable("DormerRoof", 0.22, 0.18, 0.11, 0, -0.14, 0.79, roof, 0.03)
    B("DormerGlass", 0.11, 0.02, 0.09, 0, -0.235, 0.67, mat("WarmWin", "#FFE9A8", 0.2, 0, "#FFD97D", 0.65))
    sph("PorchLantern", 0.022, (0.11, -0.33, 0.31), mat("PorchGlow", "#FFF3B0", 0.2, 0, "#FFE082", 1.5), segs=8, rings=6)
    finalize_and_export("house")


def build_hotel():
    clear_scene()
    gold = mat("HotelGold", "#E8B949", 0.28, 0.7)
    stone = mat("HotelStone", "#E9DFC8", 0.6)
    roof = mat("HotelRoof", "#7A2A2A", 0.5)
    red = mat("HotelFlag", "#D64545", 0.5)
    B("Podium", 1.34, 1.0, 0.18, 0, 0, 0, stone, 0.02)
    fbox("Tier1", 1.12, 0.82, 0.78, 4, 5, 3, "deco", roof, 0, 0, 0.18)
    B("Cornice1", 1.2, 0.9, 0.06, 0, 0, 0.96, gold, 0.012)
    fbox("Tier2", 0.88, 0.64, 0.48, 3, 4, 2, "deco", roof, 0, 0, 1.02)
    B("Cornice2", 0.96, 0.72, 0.05, 0, 0, 1.5, gold, 0.012)
    fbox("Tier3", 0.6, 0.46, 0.34, 2, 3, 2, "deco", roof, 0, 0, 1.55)
    frustum("Crown", 0.66, 0.52, 0.3, 0.22, 0.24, 0, 0, 1.89, gold)
    C("Spire", 0.03, 0.006, 0.34, 0, 0, 2.13, gold, 10)
    C("FlagPole", 0.008, 0.008, 0.26, 0.28, 0.2, 1.89, gold, 6)
    B("Flag", 0.16, 0.012, 0.09, 0.36, 0.2, 2.06, red)
    B("Canopy", 0.62, 0.32, 0.05, 0, -0.56, 0.36, gold, 0.01)
    for sx in (-0.26, 0.26):
        C(f"CanopyPost{sx}", 0.02, 0.02, 0.18, sx, -0.66, 0.18, gold, 10)
    B("Marquee", 0.5, 0.05, 0.1, 0, -0.42, 0.9, gold, 0.01)
    B("Doors", 0.3, 0.03, 0.2, 0, -0.415, 0.18, mat("HotelGlass", "#9ad4f2", 0.1, 0.25), 0.006)
    for sx in (-0.5, 0.5):
        for sy in (-0.36, 0.36):
            B(f"Pilaster{sx}{sy}", 0.05, 0.05, 0.78, sx * 1.1, sy * 1.0, 0.18, gold, 0.008)
    # Illuminated marquee strip & grand entrance lanterns
    glow = mat("HotelLantern", "#FFF3B0", 0.18, 0, "#FFE082", 1.6)
    B("MarqueeGlow", 0.44, 0.02, 0.05, 0, -0.45, 0.925, glow)
    for sx in (-0.24, 0.24):
        sph(f"EntryLamp{sx}", 0.032, (sx, -0.68, 0.35), glow, segs=10, rings=8)
    sph("SpireBeacon", 0.035, (0, 0, 2.47), glow, segs=10, rings=8)
    finalize_and_export("hotel")


# ------------------------------------------------------------------ tokens
Z0 = 0.09


def token_base(base, rim):
    cyl("BaseDisc", 0.38, 0.35, 0.09, (0, 0, 0.045), base, 36)
    torus("BaseRim", 0.36, 0.024, (0, 0, 0.088), rim, 36, 8)


def wheel(x, y, z, r, w, tire, rim):
    cyl(f"Tire{x:.2f}{y:.2f}", r, r, w, (x, y, z), tire, 20, (0, math.pi / 2, 0))
    cyl(f"Rim{x:.2f}{y:.2f}", r * 0.55, r * 0.55, w + 0.012, (x, y, z), rim, 14, (0, math.pi / 2, 0))


def build_token_roadster():
    clear_scene()
    prim = mat("TokenPrimary", "#E04F5F", 0.26, 0.35)
    chrome = mat("Chrome", "#DDE3EA", 0.15, 0.9)
    rubber = mat("Rubber", "#23282F", 0.85)
    glass = mat("Windshield", "#BEE6FF", 0.1, 0.2)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    red = mat("TailLight", "#FF3B3B", 0.3, 0, "#FF2020", 1.5)
    lamp = mat("HeadLight", "#FFF3B0", 0.2, 0, "#FFF0A0", 1.2)
    token_base(base, chrome)
    B("Chassis", 0.36, 0.64, 0.10, 0, 0, Z0 + 0.035, prim, 0.035, 3)
    frustum("Hood", 0.34, 0.26, 0.30, 0.20, 0.06, 0, -0.19, Z0 + 0.12, prim, True)
    frustum("Trunk", 0.34, 0.2, 0.30, 0.15, 0.05, 0, 0.21, Z0 + 0.12, prim, True)
    frustum("Cabin", 0.30, 0.28, 0.24, 0.17, 0.12, 0, 0.03, Z0 + 0.12, glass, True)
    B("Roof", 0.25, 0.18, 0.02, 0, 0.03, Z0 + 0.24, prim, 0.008)
    for sx in (-0.19, 0.19):
        for sy in (-0.2, 0.2):
            wheel(sx, sy, Z0 + 0.075, 0.078, 0.06, rubber, chrome)
            cyl(f"Arch{sx}{sy}", 0.095, 0.095, 0.05, (sx * 0.96, sy, Z0 + 0.085), prim, 18, (0, math.pi / 2, 0))
    B("BumperF", 0.36, 0.035, 0.035, 0, -0.335, Z0 + 0.05, chrome, 0.01)
    B("BumperR", 0.36, 0.035, 0.035, 0, 0.335, Z0 + 0.05, chrome, 0.01)
    for sx in (-0.11, 0.11):
        cyl(f"Lamp{sx}", 0.033, 0.033, 0.03, (sx, -0.325, Z0 + 0.145), lamp, 14, (math.pi / 2, 0, 0))
        B(f"Tail{sx}", 0.07, 0.02, 0.03, sx, 0.325, Z0 + 0.13, red)
    B("Spoiler", 0.3, 0.05, 0.018, 0, 0.3, Z0 + 0.27, prim, 0.005)
    for sx in (-0.11, 0.11):
        B(f"SpoilerPost{sx}", 0.015, 0.015, 0.09, sx, 0.29, Z0 + 0.19, chrome)
    B("Grille", 0.14, 0.02, 0.05, 0, -0.33, Z0 + 0.09, chrome)
    finalize_and_export("token_roadster")


def build_token_tram():
    clear_scene()
    prim = mat("TokenPrimary", "#24A16B", 0.3, 0.25)
    cream = mat("TramCream", "#FAF3E0", 0.45)
    brass = mat("Brass", "#E6B84C", 0.25, 0.8)
    glass = mat("Glass", "#B8E4FF", 0.12, 0.2)
    dark = mat("Bogie", "#2D3748", 0.75)
    amber = mat("Sign", "#FFC857", 0.3, 0, "#FFB020", 1.4)
    token_base(cream, brass)
    B("Lower", 0.32, 0.62, 0.20, 0, 0, Z0 + 0.06, prim, 0.03)
    B("Upper", 0.30, 0.58, 0.16, 0, 0, Z0 + 0.26, cream, 0.025)
    B("Windows", 0.312, 0.46, 0.085, 0, 0, Z0 + 0.30, glass, 0.01)
    cyl("RoofArch", 0.14, 0.14, 0.58, (0, 0, Z0 + 0.4), brass, 24, (math.pi / 2, 0, 0))
    B("RoofRail", 0.05, 0.5, 0.02, 0, 0, Z0 + 0.54, dark, 0.005)
    B("PantoA", 0.025, 0.2, 0.015, 0, 0.04, Z0 + 0.56, dark, rot=(0.55, 0, 0))
    B("PantoB", 0.025, 0.2, 0.015, 0, 0.04, Z0 + 0.56, dark, rot=(-0.55, 0, 0))
    B("PantoTop", 0.2, 0.03, 0.015, 0, 0.04, Z0 + 0.66, brass)
    B("DestSign", 0.14, 0.02, 0.05, 0, -0.30, Z0 + 0.43, amber)
    for sx in (-0.1, 0.1):
        cyl(f"Head{sx}", 0.03, 0.03, 0.02, (sx, -0.315, Z0 + 0.14), mat("HeadLight", "#FFF3B0", 0.2, 0, "#FFF0A0", 1.2), 12, (math.pi / 2, 0, 0))
    B("Door", 0.012, 0.1, 0.16, 0.16, -0.1, Z0 + 0.12, brass)
    B("Door2", 0.012, 0.1, 0.16, -0.16, -0.1, Z0 + 0.12, brass)
    B("Underframe", 0.24, 0.5, 0.06, 0, 0, Z0 + 0.0, dark, 0.01)
    for sy in (-0.2, 0.2):
        for sx in (-0.12, 0.12):
            wheel(sx, sy, Z0 + 0.03, 0.04, 0.03, dark, brass)
    finalize_and_export("token_tram")


def build_token_yacht():
    clear_scene()
    prim = mat("TokenPrimary", "#2D7DD2", 0.26, 0.28)
    white = mat("HullWhite", "#FBF9F5", 0.35)
    brass = mat("Brass", "#E8B949", 0.25, 0.8)
    glass = mat("Glass", "#B3E2FF", 0.1, 0.2)
    teak = mat("Teak", "#B98A57", 0.65)
    token_base(white, brass)
    secs = [(-0.40, 0.006, 0.30, 0.36), (-0.30, 0.09, 0.14, 0.31), (-0.08, 0.17, 0.10, 0.30), (0.18, 0.18, 0.10, 0.30), (0.34, 0.16, 0.12, 0.30)]
    bm = bmesh.new()
    rings = []
    for (y, hw, kz, dz) in secs:
        rings.append([bm.verts.new((-hw, y, Z0 + dz)), bm.verts.new((hw, y, Z0 + dz)),
                      bm.verts.new((hw * 0.55, y, Z0 + kz * 0.9)), bm.verts.new((-hw * 0.55, y, Z0 + kz * 0.9))])
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _finish(bm, [white], "Hull", (0, 0, 0), (0, 0, 0), True, 0.7)
    B("HullStripe", 0.32, 0.56, 0.02, 0, -0.02, Z0 + 0.255, prim, 0.006)
    B("Deck", 0.28, 0.5, 0.015, 0, 0.04, Z0 + 0.30, teak)
    B("Cabin", 0.22, 0.28, 0.12, 0, 0.08, Z0 + 0.31, white, 0.02)
    B("CabinGlass", 0.232, 0.2, 0.05, 0, 0.08, Z0 + 0.36, glass, 0.008)
    B("Fly", 0.18, 0.18, 0.03, 0, 0.06, Z0 + 0.43, prim, 0.01)
    C("Mast", 0.014, 0.01, 0.30, 0, 0.06, Z0 + 0.46, brass, 8)
    B("Radar", 0.1, 0.012, 0.014, 0, 0.06, Z0 + 0.66, brass)
    for sx in (-0.15, 0.15):
        for k in range(5):
            C(f"Rail{sx}{k}", 0.006, 0.006, 0.05, sx * (1 - k * 0.04), -0.16 + k * 0.12, Z0 + 0.31, brass, 6)
    B("Pennant", 0.012, 0.12, 0.07, 0, 0.0, Z0 + 0.74, prim)
    finalize_and_export("token_yacht")


def build_token_airship():
    clear_scene()
    prim = mat("TokenPrimary", "#E68A1E", 0.3, 0.2)
    cream = mat("Cream", "#FAF3E0", 0.42)
    brass = mat("Brass", "#E8B949", 0.24, 0.8)
    glass = mat("Glass", "#B3E2FF", 0.1, 0.2)
    dark = mat("Prop", "#2D3748", 0.5)
    token_base(cream, brass)
    C("Mast", 0.035, 0.02, 0.28, 0, 0, Z0, brass, 12)
    sph("Envelope", 0.22, (0, 0, Z0 + 0.52), prim, (0.82, 1.55, 0.82), 32, 18)
    for i, yy in enumerate((-0.2, 0.0, 0.2)):
        r = 0.22 * math.sqrt(max(0.05, 1 - (yy / 0.34) ** 2)) * 0.82 + 0.006
        torus(f"Band{i}", r, 0.012, (0, yy, Z0 + 0.52), cream, 28, 6, (math.pi / 2, 0, 0))
    B("Gondola", 0.13, 0.26, 0.10, 0, -0.02, Z0 + 0.24, brass, 0.025)
    B("GondolaGlass", 0.135, 0.18, 0.04, 0, -0.02, Z0 + 0.29, glass, 0.01)
    for sx in (-0.05, 0.05):
        B(f"Strut{sx}", 0.012, 0.012, 0.12, sx, -0.02, Z0 + 0.32, brass)
    for ang in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
        frustum(f"Fin{ang:.1f}", 0.012, 0.16, 0.012, 0.07, 0.14, 0.0, 0.3, Z0 + 0.52, cream,
                rot=(0, ang, 0)) if False else None
    B("FinV", 0.022, 0.15, 0.26, 0, 0.27, Z0 + 0.39, cream, 0.006)
    B("FinH", 0.30, 0.15, 0.022, 0, 0.27, Z0 + 0.51, cream, 0.006)
    for sx in (-0.1, 0.1):
        cyl(f"Pod{sx}", 0.025, 0.025, 0.06, (sx, 0.0, Z0 + 0.3), dark, 10, (math.pi / 2, 0, 0))
        B(f"Blade{sx}", 0.012, 0.012, 0.11, sx, -0.04, Z0 + 0.245, dark)
    cyl("Nose", 0.06, 0.012, 0.05, (0, -0.37, Z0 + 0.52), brass, 14, (math.pi / 2, 0, 0))
    finalize_and_export("token_airship")


def build_token_tophat():
    clear_scene()
    prim = mat("TokenPrimary", "#6D5CE7", 0.32, 0.18)
    gold = mat("GoldBand", "#F0C14B", 0.22, 0.8)
    cream = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(cream, gold)
    cyl("Brim", 0.31, 0.29, 0.03, (0, 0, Z0 + 0.04), prim, 36)
    torus("BrimEdge", 0.30, 0.022, (0, 0, Z0 + 0.05), prim, 36, 8)
    cyl("Crown", 0.2, 0.235, 0.44, (0, 0, Z0 + 0.27), prim, 36)
    cyl("Band", 0.206, 0.214, 0.085, (0, 0, Z0 + 0.1), gold, 36)
    B("Buckle", 0.07, 0.02, 0.07, 0, -0.215, Z0 + 0.065, gold, 0.008)
    B("BuckleHole", 0.04, 0.025, 0.04, 0, -0.218, Z0 + 0.08, prim)
    cyl("Top", 0.235, 0.215, 0.03, (0, 0, Z0 + 0.5), prim, 36)
    torus("TopEdge", 0.225, 0.014, (0, 0, Z0 + 0.515), prim, 36, 6)
    sph("Feather", 0.03, (0.16, 0.08, Z0 + 0.15), gold, (0.5, 1.8, 0.5), 10, 8)
    finalize_and_export("token_tophat")


def build_token_crown():
    clear_scene()
    prim = mat("TokenPrimary", "#D64545", 0.3, 0.2)
    gold = mat("Gold", "#F1C44F", 0.2, 0.85)
    cream = mat("Pedestal", "#FAF5EB", 0.38)
    gem_b = mat("GemBlue", "#3C7BFF", 0.08, 0.1)
    gem_g = mat("GemGreen", "#25C58A", 0.08, 0.1)
    pearl = mat("Pearl", "#FFF7EC", 0.18, 0.1)
    token_base(cream, gold)
    sph("Cushion", 0.22, (0, 0, Z0 + 0.3), prim, (1, 1, 0.7), 28, 14)
    cyl("Band", 0.245, 0.26, 0.15, (0, 0, Z0 + 0.14), gold, 28)
    torus("BandTop", 0.25, 0.015, (0, 0, Z0 + 0.215), gold, 28, 6)
    torus("BandBot", 0.255, 0.015, (0, 0, Z0 + 0.065), gold, 28, 6)
    for i in range(6):
        a = 2 * math.pi * i / 6
        px, py = math.cos(a) * 0.235, math.sin(a) * 0.235
        frustum(f"Spike{i}", 0.12, 0.05, 0.015, 0.015, 0.25, px, py, Z0 + 0.2, gold, True, rot=(0, 0, a + math.pi / 2))
        sph(f"Orb{i}", 0.04, (px, py, Z0 + 0.47), pearl, segs=12, rings=8)
        sph(f"Gem{i}", 0.032, (math.cos(a) * 0.26, math.sin(a) * 0.26, Z0 + 0.14), gem_b if i % 2 else gem_g, segs=10, rings=8)
    for a in (0, math.pi / 2):
        torus(f"Arch{a:.1f}", 0.23, 0.014, (0, 0, Z0 + 0.3), gold, 24, 6, (math.pi / 2, 0, a))
    sph("Finial", 0.055, (0, 0, Z0 + 0.54), gold, segs=14, rings=10)
    B("CrossV", 0.016, 0.016, 0.1, 0, 0, Z0 + 0.58, gold)
    B("CrossH", 0.06, 0.016, 0.016, 0, 0, Z0 + 0.64, gold)
    finalize_and_export("token_crown")


def build_token_sportscar():
    clear_scene()
    prim = mat("TokenPrimary", "#E63946", 0.18, 0.48)
    carbon = mat("Carbon", "#1E242B", 0.42, 0.35)
    chrome = mat("Chrome", "#E6ECF2", 0.12, 0.92)
    rubber = mat("Rubber", "#1D2126", 0.85)
    glass = mat("CanopyGlass", "#1C2E40", 0.08, 0.35)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    led = mat("LedFront", "#E0F7FF", 0.15, 0, "#B8EEFF", 1.8)
    tail = mat("LedTail", "#FF2A2A", 0.2, 0, "#FF1E1E", 2.0)
    token_base(base, chrome)
    B("Splitter", 0.40, 0.70, 0.028, 0, 0, Z0 + 0.028, carbon, 0.01)
    frustum("LowerBody", 0.40, 0.68, 0.37, 0.62, 0.085, 0, 0, Z0 + 0.05, prim, True)
    frustum("WedgeNose", 0.36, 0.26, 0.26, 0.08, 0.055, 0, -0.24, Z0 + 0.11, prim, True, sy=0.06)
    frustum("Canopy", 0.28, 0.34, 0.21, 0.18, 0.105, 0, 0.02, Z0 + 0.13, glass, True, sy=0.03)
    B("RoofScoop", 0.07, 0.16, 0.028, 0, 0.08, Z0 + 0.235, carbon, 0.008)
    frustum("EngineDeck", 0.34, 0.22, 0.28, 0.18, 0.05, 0, 0.22, Z0 + 0.13, carbon, True)
    for sx in (-0.195, 0.195):
        B(f"Intake{sx}", 0.03, 0.18, 0.055, sx, 0.05, Z0 + 0.08, carbon, 0.008)
        for sy in (-0.21, 0.21):
            wheel(sx, sy, Z0 + 0.075, 0.076, 0.062, rubber, chrome)
    B("WingBlade", 0.38, 0.075, 0.016, 0, 0.31, Z0 + 0.24, carbon, 0.005, rot=(-0.12, 0, 0))
    for sx in (-0.12, 0.12):
        B(f"WingStrut{sx}", 0.014, 0.04, 0.08, sx, 0.30, Z0 + 0.16, carbon)
        B(f"HeadLed{sx}", 0.085, 0.02, 0.018, sx, -0.342, Z0 + 0.105, led, rot=(0, 0, 0.18 if sx < 0 else -0.18))
    B("TailBar", 0.33, 0.018, 0.022, 0, 0.34, Z0 + 0.135, tail)
    for sx in (-0.055, 0.055):
        cyl(f"Exhaust{sx}", 0.02, 0.02, 0.03, (sx, 0.345, Z0 + 0.075), chrome, 12, (math.pi / 2, 0, 0))
    finalize_and_export("token_sportscar")


def build_token_rocket():
    clear_scene()
    prim = mat("TokenPrimary", "#D64545", 0.26, 0.32)
    hull = mat("RocketWhite", "#F8FAFC", 0.3, 0.12)
    brass = mat("Brass", "#E8B949", 0.22, 0.82)
    glass = mat("Porthole", "#7AD7FF", 0.08, 0.2, "#58C4F6", 0.8)
    dark = mat("Nozzle", "#2D3748", 0.5, 0.6)
    flame = mat("Flame", "#FFB703", 0.25, 0, "#FF8800", 1.8)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(base, brass)
    # Sculpted exhaust plume clouds on pedestal
    for i in range(6):
        a = i * math.pi / 3
        sph(f"Plume{i}", 0.075, (math.cos(a) * 0.13, math.sin(a) * 0.13, Z0 + 0.055), hull, (1.1, 1.1, 0.75), 12, 8)
    C("Booster", 0.085, 0.115, 0.09, 0, 0, Z0 + 0.06, dark, 20)
    sph("CoreFlame", 0.06, (0, 0, Z0 + 0.08), flame, (0.9, 0.9, 1.4), 12, 8)
    C("LowerBody", 0.13, 0.155, 0.24, 0, 0, Z0 + 0.14, hull, 28)
    C("MidBand", 0.156, 0.152, 0.07, 0, 0, Z0 + 0.36, prim, 28)
    C("UpperBody", 0.152, 0.11, 0.18, 0, 0, Z0 + 0.43, hull, 28)
    C("NoseCone", 0.11, 0.008, 0.18, 0, 0, Z0 + 0.61, prim, 28)
    C("TipNeedle", 0.012, 0.003, 0.07, 0, 0, Z0 + 0.78, brass, 10)
    for z_off in (0.49, 0.31):
        torus(f"PortRim{z_off}", 0.046, 0.011, (0, -0.148, Z0 + z_off), brass, 20, 6, (math.pi / 2, 0, 0))
        sph(f"PortGlass{z_off}", 0.042, (0, -0.144, Z0 + z_off), glass, (1, 0.45, 1), 14, 10)
    for i in range(3):
        a = i * 2 * math.pi / 3 + math.pi / 6
        fx, fy = math.cos(a) * 0.17, math.sin(a) * 0.17
        frustum(f"Fin{i}", 0.028, 0.14, 0.018, 0.05, 0.22, fx, fy, Z0 + 0.08, prim, True, rot=(0, 0, a + math.pi / 2))
        sph(f"FinPod{i}", 0.028, (math.cos(a) * 0.22, math.sin(a) * 0.22, Z0 + 0.09), brass, (1, 1, 1.8), 10, 8)
    finalize_and_export("token_rocket")


def build_token_airplane():
    clear_scene()
    prim = mat("TokenPrimary", "#2D7DD2", 0.24, 0.35)
    white = mat("JetWhite", "#F8FAFC", 0.28, 0.12)
    chrome = mat("Chrome", "#DCE4EC", 0.16, 0.88)
    glass = mat("CockpitGlass", "#1E3A5F", 0.1, 0.35)
    dark = mat("Turbine", "#242C35", 0.5, 0.5)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(base, chrome)
    # Angled flight stand pylon
    B("StandPylon", 0.032, 0.09, 0.24, 0, 0.03, Z0, chrome, 0.008, rot=(-0.22, 0, 0))
    # Fuselage banked in dynamic climb (-0.18 pitch)
    cyl("Fuselage", 0.088, 0.088, 0.52, (0, 0.01, Z0 + 0.33), white, 24, (math.pi / 2 - 0.16, 0, 0))
    cyl("Nose", 0.018, 0.088, 0.16, (0, -0.31, Z0 + 0.38), white, 24, (math.pi / 2 - 0.16, 0, 0))
    cyl("TailCone", 0.088, 0.022, 0.17, (0, 0.33, Z0 + 0.28), white, 24, (math.pi / 2 - 0.16, 0, 0))
    B("Cheatline", 0.182, 0.56, 0.024, 0, 0.01, Z0 + 0.32, prim, 0.006, rot=(-0.16, 0, 0))
    sph("Cockpit", 0.068, (0, -0.25, Z0 + 0.405), glass, (0.95, 1.35, 0.65), 16, 10, rot=(-0.16, 0, 0))
    # Swept main wings + winglets
    for sgn in (-1, 1):
        B(f"Wing{sgn}", 0.34, 0.14, 0.018, sgn * 0.21, 0.02, Z0 + 0.30, prim, 0.006, rot=(-0.16, sgn * -0.06, sgn * -0.32))
        B(f"Winglet{sgn}", 0.016, 0.07, 0.075, sgn * 0.37, 0.075, Z0 + 0.32, prim, 0.004, rot=(-0.16, 0, 0))
        cyl(f"Nacelle{sgn}", 0.042, 0.036, 0.13, (sgn * 0.17, -0.02, Z0 + 0.245), chrome, 18, (math.pi / 2 - 0.16, 0, 0))
        cyl(f"Fan{sgn}", 0.034, 0.034, 0.02, (sgn * 0.17, -0.082, Z0 + 0.255), dark, 16, (math.pi / 2 - 0.16, 0, 0))
        B(f"HStab{sgn}", 0.14, 0.075, 0.014, sgn * 0.09, 0.35, Z0 + 0.285, prim, 0.004, rot=(-0.16, 0, sgn * -0.28))
    frustum("VFin", 0.02, 0.15, 0.014, 0.07, 0.18, 0, 0.33, Z0 + 0.31, prim, True, sy=0.04)
    finalize_and_export("token_airplane")


def build_token_robot():
    clear_scene()
    prim = mat("TokenPrimary", "#0E9AA7", 0.28, 0.38)
    chrome = mat("Chrome", "#E2E8F0", 0.16, 0.88)
    dark = mat("ScreenDark", "#111827", 0.2, 0.2)
    glow = mat("EyeGlow", "#7BF1A8", 0.15, 0, "#4ADE80", 2.0)
    amber = mat("CoreGlow", "#FBBF24", 0.2, 0, "#F59E0B", 1.5)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(base, chrome)
    for sx in (-0.09, 0.09):
        B(f"Foot{sx}", 0.10, 0.15, 0.055, sx, -0.01, Z0, chrome, 0.018)
        C(f"Leg{sx}", 0.038, 0.038, 0.14, sx, 0, Z0 + 0.05, dark, 14)
    B("Pelvis", 0.24, 0.16, 0.06, 0, 0, Z0 + 0.18, chrome, 0.018)
    B("Torso", 0.28, 0.20, 0.23, 0, 0, Z0 + 0.23, prim, 0.035, 3)
    B("ChestPlate", 0.18, 0.025, 0.11, 0, -0.102, Z0 + 0.29, dark, 0.01)
    sph("HeartCore", 0.032, (0, -0.112, Z0 + 0.345), amber, (1, 0.5, 1), 14, 10)
    for sx in (-0.185, 0.185):
        sph(f"Shoulder{sx}", 0.048, (sx, 0, Z0 + 0.41), chrome, segs=14, rings=10)
        C(f"Arm{sx}", 0.03, 0.026, 0.16, sx * 1.08, -0.02, Z0 + 0.25, prim, 12)
        torus(f"Claw{sx}", 0.034, 0.011, (sx * 1.08, -0.03, Z0 + 0.235), chrome, 14, 6, (math.pi / 2, 0, 0))
    C("Neck", 0.045, 0.045, 0.04, 0, 0, Z0 + 0.46, chrome, 14)
    B("Head", 0.25, 0.20, 0.19, 0, 0, Z0 + 0.49, prim, 0.045, 3)
    B("Visor", 0.20, 0.025, 0.095, 0, -0.098, Z0 + 0.54, dark, 0.018)
    for sx in (-0.052, 0.052):
        sph(f"Eye{sx}", 0.024, (sx, -0.112, Z0 + 0.588), glow, (1.1, 0.4, 1), 12, 8)
    for sx in (-0.135, 0.135):
        cyl(f"Ear{sx}", 0.032, 0.032, 0.03, (sx, 0, Z0 + 0.585), chrome, 14, (0, math.pi / 2, 0))
    C("Antenna", 0.012, 0.008, 0.08, 0, 0, Z0 + 0.68, chrome, 10)
    sph("AntennaTip", 0.026, (0, 0, Z0 + 0.77), amber, segs=12, rings=8)
    finalize_and_export("token_robot")


def build_token_astronaut():
    clear_scene()
    prim = mat("TokenPrimary", "#E68A1E", 0.34, 0.22)
    suit = mat("SuitWhite", "#F4F6F8", 0.42, 0.08)
    visor = mat("GoldVisor", "#F2B830", 0.1, 0.92)
    dark = mat("JointGrey", "#374151", 0.55)
    chrome = mat("Chrome", "#CBD5E1", 0.22, 0.8)
    base = mat("MoonBase", "#D8D2C5", 0.65)
    token_base(base, chrome)
    for sx in (-0.082, 0.082):
        B(f"Boot{sx}", 0.095, 0.145, 0.06, sx, -0.015, Z0, dark, 0.02)
        C(f"Leg{sx}", 0.052, 0.056, 0.16, sx, 0, Z0 + 0.055, suit, 16)
        torus(f"KneeRing{sx}", 0.054, 0.009, (sx, 0, Z0 + 0.13), prim, 16, 6)
    B("Torso", 0.25, 0.19, 0.23, 0, 0, Z0 + 0.20, suit, 0.05, 3)
    B("Backpack", 0.22, 0.11, 0.25, 0, 0.125, Z0 + 0.21, suit, 0.025)
    B("PackAccent", 0.16, 0.02, 0.08, 0, 0.18, Z0 + 0.34, prim, 0.006)
    B("ChestCtrl", 0.13, 0.035, 0.09, 0, -0.10, Z0 + 0.28, prim, 0.012)
    B("Belt", 0.26, 0.20, 0.032, 0, 0, Z0 + 0.21, prim, 0.008)
    for sx in (-0.165, 0.165):
        sph(f"ShoulderPad{sx}", 0.056, (sx, 0, Z0 + 0.39), prim, segs=14, rings=10)
        C(f"Arm{sx}", 0.042, 0.038, 0.15, sx * 1.06, -0.02, Z0 + 0.24, suit, 14)
        sph(f"Glove{sx}", 0.042, (sx * 1.06, -0.03, Z0 + 0.23), dark, segs=12, rings=8)
    torus("NeckRing", 0.095, 0.016, (0, 0, Z0 + 0.44), chrome, 22, 6)
    sph("Helmet", 0.148, (0, 0, Z0 + 0.565), suit, (1.02, 1.04, 1.0), 24, 16)
    sph("VisorBubble", 0.128, (0, -0.042, Z0 + 0.565), visor, (0.96, 0.85, 0.82), 24, 16)
    B("HelmetCrest", 0.04, 0.14, 0.02, 0, -0.01, Z0 + 0.705, prim, 0.006)
    finalize_and_export("token_astronaut")


def build_token_dragon():
    clear_scene()
    prim = mat("TokenPrimary", "#1F9D6B", 0.32, 0.22)
    gold = mat("DragonGold", "#EAB949", 0.24, 0.78)
    ivory = mat("HornIvory", "#FAF3E0", 0.4)
    eye = mat("DragonEye", "#FFbe0b", 0.15, 0, "#FFA200", 1.6)
    stone = mat("Pedestal", "#EAE2D0", 0.55)
    token_base(stone, gold)
    # Sculpted heraldic dragon perched proudly on rock plinth
    ico("PerchRock", 0.16, (0, 0.02, Z0 + 0.07), stone, 2, 0.018, (1.3, 1.2, 0.65), 11)
    sph("Chest", 0.135, (0, -0.02, Z0 + 0.24), prim, (0.92, 0.98, 1.28), 20, 14)
    sph("Belly", 0.105, (0, -0.06, Z0 + 0.23), gold, (0.68, 0.65, 1.15), 16, 12)
    # S-curved neck + sculpted snout head
    C("Neck1", 0.082, 0.064, 0.16, 0, -0.04, Z0 + 0.35, prim, 16, rot=(0.22, 0, 0))
    sph("Head", 0.082, (0, -0.08, Z0 + 0.53), prim, (0.86, 1.15, 0.85), 18, 12)
    frustum("Snout", 0.095, 0.11, 0.055, 0.06, 0.11, 0, -0.17, Z0 + 0.50, prim, True, rot=(1.35, 0, 0))
    for sx in (-0.048, 0.048):
        sph(f"Eye{sx}", 0.018, (sx, -0.125, Z0 + 0.555), eye, segs=10, rings=8)
        C(f"Horn{sx}", 0.022, 0.004, 0.15, sx * 1.1, 0.01, Z0 + 0.58, ivory, 10, rot=(-0.55, sx * 3.0, 0))
    # Swept heraldic wings
    for sgn in (-1, 1):
        frustum(f"WingMain{sgn}", 0.025, 0.18, 0.015, 0.09, 0.30, sgn * 0.17, 0.04, Z0 + 0.28, prim, True,
                rot=(-0.18, sgn * 0.52, sgn * -0.15))
        frustum(f"WingMembrane{sgn}", 0.014, 0.14, 0.01, 0.06, 0.24, sgn * 0.185, 0.06, Z0 + 0.27, gold, True,
                rot=(-0.18, sgn * 0.52, sgn * -0.15))
        sph(f"Haunch{sgn}", 0.075, (sgn * 0.10, 0.03, Z0 + 0.15), prim, (0.8, 1.0, 1.1), 14, 10)
        B(f"Claw{sgn}", 0.065, 0.11, 0.04, sgn * 0.095, -0.08, Z0 + 0.08, gold, 0.012)
    # Curled tail & dorsal crest spines
    torus("TailCurl", 0.15, 0.034, (0.04, 0.11, Z0 + 0.12), prim, 20, 8, (0.15, 0.1, 0))
    frustum("TailSpade", 0.06, 0.02, 0.01, 0.01, 0.08, 0.18, 0.03, Z0 + 0.14, gold, True)
    for k in range(4):
        frustum(f"Spine{k}", 0.02, 0.045, 0.005, 0.01, 0.055, 0, 0.05 - k * 0.015, Z0 + 0.28 + k * 0.07, gold, True, rot=(-0.4, 0, 0))
    finalize_and_export("token_dragon")


def build_token_cat():
    clear_scene()
    prim = mat("TokenPrimary", "#E68A1E", 0.36, 0.14)
    cream = mat("CatCream", "#FFF8EC", 0.45)
    gold = mat("BellGold", "#F0C14B", 0.2, 0.85)
    collar = mat("CollarRed", "#D64545", 0.35)
    dark = mat("EyeDark", "#1F2937", 0.2)
    pink = mat("NosePink", "#F28B9C", 0.4)
    token_base(cream, gold)
    sph("Body", 0.138, (0, 0.02, Z0 + 0.19), prim, (0.95, 1.05, 1.25), 22, 16)
    sph("ChestBib", 0.095, (0, -0.045, Z0 + 0.20), cream, (0.78, 0.65, 1.05), 16, 12)
    for sx in (-0.065, 0.065):
        C(f"FrontLeg{sx}", 0.038, 0.034, 0.16, sx, -0.075, Z0 + 0.02, prim, 14)
        sph(f"Paw{sx}", 0.042, (sx, -0.095, Z0 + 0.03), cream, (0.95, 1.2, 0.65), 12, 8)
        sph(f"Hind{sx}", 0.068, (sx * 1.45, 0.05, Z0 + 0.10), prim, (0.75, 1.05, 1.0), 14, 10)
    torus("Collar", 0.092, 0.016, (0, -0.01, Z0 + 0.335), collar, 22, 6)
    sph("Bell", 0.028, (0, -0.108, Z0 + 0.32), gold, segs=12, rings=10)
    sph("Head", 0.125, (0, -0.015, Z0 + 0.455), prim, (1.06, 0.96, 0.96), 22, 16)
    for sx in (-0.078, 0.078):
        frustum(f"Ear{sx}", 0.075, 0.048, 0.008, 0.008, 0.105, sx, -0.005, Z0 + 0.545, prim, True, rot=(0, sx * 2.2, 0))
        frustum(f"EarIn{sx}", 0.042, 0.02, 0.005, 0.005, 0.07, sx, -0.022, Z0 + 0.552, pink, True, rot=(0, sx * 2.2, 0))
        sph(f"Eye{sx}", 0.022, (sx * 0.65, -0.122, Z0 + 0.47), dark, segs=12, rings=8)
        sph(f"Cheek{sx}", 0.038, (sx * 0.45, -0.118, Z0 + 0.425), cream, (1.1, 0.7, 0.85), 12, 8)
    sph("Nose", 0.016, (0, -0.145, Z0 + 0.442), pink, (1.2, 0.7, 0.85), 10, 8)
    # Graceful upright curled tail
    C("TailBase", 0.028, 0.024, 0.22, 0.10, 0.14, Z0 + 0.10, prim, 12, rot=(-0.25, 0.35, 0))
    torus("TailTip", 0.055, 0.022, (0.14, 0.17, Z0 + 0.33), prim, 16, 8, (math.pi / 2, 0.3, 0))
    finalize_and_export("token_cat")


def build_token_dog():
    clear_scene()
    prim = mat("TokenPrimary", "#2D7DD2", 0.35, 0.16)
    cream = mat("DogCream", "#FAF3E4", 0.45)
    gold = mat("Brass", "#E8B949", 0.22, 0.82)
    dark = mat("NoseDark", "#1E293B", 0.25)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(base, gold)
    # Dapper sitting terrier with bow-tie collar
    sph("Body", 0.135, (0, 0.03, Z0 + 0.19), prim, (0.94, 1.12, 1.2), 20, 14)
    sph("Chest", 0.095, (0, -0.05, Z0 + 0.22), cream, (0.8, 0.7, 1.05), 16, 12)
    for sx in (-0.068, 0.068):
        C(f"LegF{sx}", 0.038, 0.035, 0.17, sx, -0.075, Z0 + 0.02, prim, 14)
        sph(f"PawF{sx}", 0.042, (sx, -0.098, Z0 + 0.03), cream, (1.0, 1.25, 0.65), 12, 8)
        sph(f"LegB{sx}", 0.072, (sx * 1.4, 0.07, Z0 + 0.10), prim, (0.78, 1.05, 0.98), 14, 10)
    torus("Collar", 0.092, 0.015, (0, -0.015, Z0 + 0.34), gold, 20, 6)
    for sx in (-0.038, 0.038):
        frustum(f"Bow{sx}", 0.02, 0.045, 0.05, 0.045, 0.045, sx, -0.11, Z0 + 0.335, gold, True,
                rot=(0, math.pi / 2 if sx < 0 else -math.pi / 2, 0))
    B("Head", 0.19, 0.20, 0.18, 0, -0.02, Z0 + 0.355, prim, 0.055, 3)
    B("Muzzle", 0.135, 0.12, 0.105, 0, -0.13, Z0 + 0.365, cream, 0.035, 3)
    sph("Nose", 0.026, (0, -0.192, Z0 + 0.435), dark, (1.15, 0.85, 0.85), 12, 8)
    for sx in (-0.052, 0.052):
        sph(f"Eye{sx}", 0.02, (sx, -0.125, Z0 + 0.475), dark, segs=12, rings=8)
        # Folded terrier ears
        B(f"EarUp{sx}", 0.055, 0.045, 0.08, sx * 1.45, -0.01, Z0 + 0.515, prim, 0.015, rot=(0.25, sx * -2.0, 0))
        B(f"EarTip{sx}", 0.052, 0.055, 0.035, sx * 1.55, -0.045, Z0 + 0.565, cream, 0.012, rot=(0.55, 0, 0))
    C("Tail", 0.028, 0.014, 0.17, 0, 0.155, Z0 + 0.21, prim, 10, rot=(-0.45, 0, 0))
    finalize_and_export("token_dog")


def build_token_penguin():
    clear_scene()
    prim = mat("TokenPrimary", "#7B5CD6", 0.3, 0.22)
    tux = mat("TuxDark", "#1B2432", 0.36, 0.12)
    white = mat("BellyWhite", "#FBFBF9", 0.38)
    orange = mat("BeakOrange", "#F59E0B", 0.35)
    gold = mat("Brass", "#E8B949", 0.22, 0.82)
    base = mat("IceBase", "#EEF7FC", 0.35)
    token_base(base, gold)
    for sx in (-0.072, 0.072):
        sph(f"Foot{sx}", 0.058, (sx, -0.055, Z0 + 0.022), orange, (0.95, 1.35, 0.42), 12, 8)
    sph("Body", 0.165, (0, 0.01, Z0 + 0.24), tux, (0.96, 0.92, 1.32), 24, 16)
    sph("Belly", 0.135, (0, -0.042, Z0 + 0.225), white, (0.86, 0.78, 1.18), 20, 14)
    # Dapper customizable bow-tie + top sash/scarf in TokenPrimary
    torus("Scarf", 0.115, 0.022, (0, -0.005, Z0 + 0.41), prim, 22, 8)
    B("ScarfTail", 0.048, 0.022, 0.13, 0.055, -0.115, Z0 + 0.29, prim, 0.008, rot=(0.1, 0.15, 0))
    sph("Head", 0.125, (0, 0.0, Z0 + 0.515), tux, (1.0, 0.98, 0.96), 22, 16)
    for sx in (-0.048, 0.048):
        sph(f"FacePatch{sx}", 0.052, (sx * 0.85, -0.072, Z0 + 0.51), white, (0.95, 0.65, 1.0), 14, 10)
        sph(f"Eye{sx}", 0.019, (sx, -0.116, Z0 + 0.53), tux, segs=10, rings=8)
    C("Beak", 0.036, 0.006, 0.09, 0, -0.155, Z0 + 0.495, orange, 12, rot=(math.pi / 2, 0, 0))
    for sgn in (-1, 1):
        sph(f"Flipper{sgn}", 0.048, (sgn * 0.175, 0.01, Z0 + 0.255), tux, (0.36, 0.85, 2.4), 14, 10,
            rot=(0, sgn * -0.24, 0))
    # Cute mini crown / cap in TokenPrimary
    C("MiniCap", 0.072, 0.082, 0.075, 0.02, 0.0, Z0 + 0.62, prim, 18, rot=(0, 0.12, 0))
    cyl("CapBrim", 0.10, 0.10, 0.016, (0.015, 0, Z0 + 0.622), gold, 20, rot=(0, 0.12, 0))
    finalize_and_export("token_penguin")


def build_token_trophy():
    clear_scene()
    prim = mat("TokenPrimary", "#D64545", 0.28, 0.35)
    gold = mat("TrophyGold", "#F2C14E", 0.16, 0.9)
    marble = mat("DarkMarble", "#1F2937", 0.25, 0.15)
    cream = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(cream, gold)
    # Tiered marble & primary-ribbon plinth
    C("Plinth1", 0.22, 0.20, 0.08, 0, 0, Z0, marble, 24)
    C("PlinthBand", 0.205, 0.205, 0.035, 0, 0, Z0 + 0.08, prim, 24)
    B("Plaque", 0.13, 0.02, 0.05, 0, -0.20, Z0 + 0.02, gold, 0.005)
    C("StemFoot", 0.13, 0.055, 0.07, 0, 0, Z0 + 0.115, gold, 24)
    sph("StemNode", 0.068, (0, 0, Z0 + 0.21), gold, (1, 1, 0.8), 18, 12)
    C("StemUpper", 0.048, 0.085, 0.10, 0, 0, Z0 + 0.24, gold, 24)
    # Grand championship cup bowl
    C("CupLower", 0.085, 0.185, 0.18, 0, 0, Z0 + 0.33, gold, 28)
    C("CupBand", 0.188, 0.195, 0.055, 0, 0, Z0 + 0.50, prim, 28)
    C("CupRim", 0.192, 0.215, 0.09, 0, 0, Z0 + 0.555, gold, 28)
    torus("Lip", 0.212, 0.016, (0, 0, Z0 + 0.645), gold, 28, 8)
    # Twin sculpted handles
    for sgn in (-1, 1):
        torus(f"Handle{sgn}", 0.115, 0.02, (sgn * 0.18, 0, Z0 + 0.49), gold, 22, 8, (math.pi / 2, 0, 0))
    # Lid & star finial
    dome("CupLid", 0.17, 0, 0, Z0 + 0.64, gold, 24, 0.45)
    sph("TopStar", 0.048, (0, 0, Z0 + 0.755), gold, (1.1, 0.5, 1.1), 12, 10)
    finalize_and_export("token_trophy")


def build_token_helicopter():
    clear_scene()
    prim = mat("TokenPrimary", "#1F9D6B", 0.25, 0.35)
    white = mat("HeliWhite", "#F8FAFC", 0.3, 0.12)
    chrome = mat("Chrome", "#DCE4EC", 0.16, 0.88)
    glass = mat("BubbleGlass", "#8ED8FF", 0.08, 0.28)
    dark = mat("RotorDark", "#1F2937", 0.4, 0.4)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(base, chrome)
    # Helipad H-marking disc + landing skids
    cyl("Helipad", 0.28, 0.28, 0.012, (0, 0, Z0 + 0.006), dark, 28)
    for sx in (-0.13, 0.13):
        B(f"Skid{sx}", 0.022, 0.42, 0.022, sx, -0.02, Z0 + 0.02, chrome, 0.006)
        B(f"SkidTip{sx}", 0.022, 0.07, 0.022, sx, -0.24, Z0 + 0.04, chrome, 0.005, rot=(-0.55, 0, 0))
        for sy in (-0.11, 0.09):
            B(f"Strut{sx}{sy}", 0.018, 0.018, 0.11, sx * 0.85, sy, Z0 + 0.03, chrome, rot=(0, sx * 2.2, 0))
    # Cabin fuselage + panoramic bubble cockpit
    sph("Cabin", 0.155, (0, -0.03, Z0 + 0.235), prim, (0.88, 1.32, 0.86), 24, 16)
    sph("Cockpit", 0.138, (0, -0.10, Z0 + 0.24), glass, (0.84, 1.05, 0.78), 22, 14)
    B("CabinStripe", 0.28, 0.32, 0.035, 0, -0.01, Z0 + 0.21, white, 0.01)
    B("EngineCowling", 0.15, 0.22, 0.075, 0, 0.02, Z0 + 0.34, white, 0.025)
    # Tail boom + vertical fin + tail rotor
    cyl("TailBoom", 0.052, 0.026, 0.32, (0, 0.26, Z0 + 0.255), prim, 16, (math.pi / 2, 0, 0))
    frustum("TailFin", 0.02, 0.09, 0.014, 0.05, 0.15, 0, 0.39, Z0 + 0.25, prim, True, sy=0.03)
    cyl("TailHub", 0.016, 0.016, 0.03, (0.022, 0.40, Z0 + 0.34), chrome, 10, (0, math.pi / 2, 0))
    B("TailRotor", 0.008, 0.13, 0.018, 0.034, 0.40, Z0 + 0.34, dark, rot=(0.6, 0, 0))
    # Main rotor mast & 4 blades
    C("RotorMast", 0.022, 0.022, 0.085, 0, -0.01, Z0 + 0.40, chrome, 14)
    sph("RotorCap", 0.038, (0, -0.01, Z0 + 0.49), chrome, (1, 1, 0.6), 14, 10)
    for ang in (0.35, 0.35 + math.pi / 2):
        B(f"MainBlade{ang:.2f}", 0.56, 0.042, 0.01, 0, -0.01, Z0 + 0.48, dark, 0.003, rot=(0, 0, ang))
    finalize_and_export("token_helicopter")


def build_token_hovercar():
    clear_scene()
    prim = mat("TokenPrimary", "#7B5CD6", 0.18, 0.52)
    chrome = mat("Chrome", "#E2E8F0", 0.12, 0.92)
    dark = mat("HullDark", "#18202C", 0.35, 0.45)
    glass = mat("CyberCanopy", "#0F172A", 0.06, 0.45)
    neon = mat("HoverGlow", "#38BDF8", 0.15, 0, "#00D4FF", 2.2)
    base = mat("Pedestal", "#FAF5EB", 0.38)
    token_base(base, chrome)
    # Invisible/sleek magnetic levitation energy ring & central pin
    torus("HoverField", 0.23, 0.014, (0, 0, Z0 + 0.03), neon, 28, 6)
    C("MagSupport", 0.028, 0.028, 0.10, 0, 0, Z0, dark, 12)
    # Futuristic twin-prong mag-lev chassis
    frustum("CoreHull", 0.34, 0.64, 0.28, 0.54, 0.09, 0, 0.02, Z0 + 0.10, prim, True)
    for sx in (-0.135, 0.135):
        frustum(f"FrontProng{sx}", 0.095, 0.28, 0.055, 0.16, 0.065, sx, -0.22, Z0 + 0.11, prim, True)
        # Glowing anti-grav hover pods where wheels would be
        for sy in (-0.21, 0.22):
            cyl(f"PodRim{sx}{sy}", 0.075, 0.068, 0.038, (sx * 1.28, sy, Z0 + 0.11), dark, 18)
            cyl(f"PodGlow{sx}{sy}", 0.058, 0.058, 0.018, (sx * 1.28, sy, Z0 + 0.09), neon, 18)
    sph("Canopy", 0.145, (0, 0.02, Z0 + 0.20), glass, (0.86, 1.55, 0.62), 22, 14)
    B("NeonStripL", 0.014, 0.54, 0.016, -0.168, 0.01, Z0 + 0.145, neon)
    B("NeonStripR", 0.014, 0.54, 0.016, 0.168, 0.01, Z0 + 0.145, neon)
    B("FrontBar", 0.26, 0.018, 0.018, 0, -0.34, Z0 + 0.14, neon)
    for sx in (-0.08, 0.08):
        cyl(f"Thruster{sx}", 0.044, 0.036, 0.07, (sx, 0.34, Z0 + 0.15), chrome, 16, (math.pi / 2, 0, 0))
        sph(f"Afterburn{sx}", 0.03, (sx, 0.37, Z0 + 0.15), neon, segs=10, rings=8)
    finalize_and_export("token_hovercar")


# ------------------------------------------------------------------ landmark + city buildings
def build_landmark_tower():
    clear_scene()
    stone = mat("Limestone", "#EFE6D3", 0.6)
    teal = mat("CopperRoof", "#3A9A89", 0.38, 0.35)
    gold = mat("ClockGold", "#EBB94B", 0.24, 0.8)
    dial = mat("ClockFace", "#FFFDF7", 0.3)
    dark = mat("ClockHand", "#1F2937", 0.4)
    glass = mat("TowerGlass", "#8FD3FA", 0.12, 0.25)
    red = mat("Banner", "#D64545", 0.5)
    for i, (s, h) in enumerate([(2.7, 0.14), (2.25, 0.14), (1.9, 0.14)]):
        B(f"Step{i}", s, s, h, 0, 0, i * h, stone, 0.02)
    fbox("Hall", 1.7, 1.7, 1.2, 2, 4, 4, "tower", stone, 0, 0, 0.42)
    B("HallCornice", 1.86, 1.86, 0.09, 0, 0, 1.62, gold, 0.015)
    for sx in (-0.62, -0.21, 0.21, 0.62):
        C(f"Col{sx}", 0.065, 0.065, 0.95, sx, -0.98, 0.42, stone, 14)
        B(f"Cap{sx}", 0.17, 0.17, 0.05, sx, -0.98, 1.37, gold, 0.01)
    frustum("Pediment", 1.8, 0.44, 1.8, 0.0, 0.3, 0, -0.98, 1.42, stone)
    fbox("Shaft", 1.16, 1.16, 2.5, 5, 3, 3, "tower", stone, 0, 0, 1.71)
    for ax, ay in ((-0.62, -0.62), (0.62, -0.62), (-0.62, 0.62), (0.62, 0.62)):
        B(f"Buttress{ax}{ay}", 0.14, 0.14, 2.5, ax, ay, 1.71, stone, 0.015)
        frustum(f"Turret{ax}{ay}", 0.15, 0.15, 0.0, 0.0, 0.34, ax, ay, 4.21, teal)
    B("Balcony", 1.5, 1.5, 0.07, 0, 0, 4.21, gold, 0.012)
    for k in range(12):
        a = k * math.pi / 6
        pass
    fbox("Belfry", 1.26, 1.26, 0.9, 1, 1, 1, "tower", stone, 0, 0, 4.28)
    for (loc, rz) in (((0, -0.64, 4.73), 0), ((0, 0.64, 4.73), 0), ((-0.64, 0, 4.73), math.pi / 2), ((0.64, 0, 4.73), math.pi / 2)):
        rot = (math.pi / 2, 0, rz)
        cyl("ClockRim", 0.37, 0.37, 0.07, loc, gold, 32, rot)
        sgn = 1 if (loc[1] > 0 or loc[0] > 0) else -1
        dl = (loc[0] * 1.06, loc[1] * 1.06, loc[2])
        cyl("ClockDial", 0.31, 0.31, 0.06, dl, dial, 32, rot)
        hl = (loc[0] * 1.12, loc[1] * 1.12, loc[2])
        if abs(loc[1]) > 0.1:
            B("HandH", 0.03, 0.02, 0.24, hl[0], hl[1], hl[2], dark)
            B("HandM", 0.2, 0.02, 0.03, hl[0] + 0.08, hl[1], hl[2], dark)
        else:
            B("HandH", 0.02, 0.03, 0.24, hl[0], hl[1], hl[2], dark)
            B("HandM", 0.02, 0.2, 0.03, hl[0], hl[1] + 0.08, hl[2], dark)
    B("Cornice3", 1.5, 1.5, 0.12, 0, 0, 5.18, gold, 0.02)
    frustum("CopperRoof", 1.44, 1.44, 0.2, 0.2, 1.1, 0, 0, 5.3, teal, False, rot=(0, 0, 0))
    for rz in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
        x, y = math.sin(rz) * 0.48, -math.cos(rz) * 0.48
        B(f"Dormer{rz:.1f}", 0.22, 0.2, 0.24, x, y, 5.38, stone, 0.01, rot=(0, 0, rz))
        frustum(f"DormerRoof{rz:.1f}", 0.28, 0.26, 0.28, 0.0, 0.14, x, y, 5.62, teal, rot=(0, 0, rz))
        B(f"DormerWin{rz:.1f}", 0.12, 0.02, 0.14, x + math.sin(rz) * 0.11, y - math.cos(rz) * 0.11, 5.42, glass, rot=(0, 0, rz))
    C("SpireBase", 0.14, 0.08, 0.18, 0, 0, 6.38, gold, 12)
    C("Spire", 0.05, 0.01, 0.95, 0, 0, 6.56, gold, 10)
    sph("Finial", 0.085, (0, 0, 6.5), gold, segs=14, rings=10)
    B("Door", 0.5, 0.04, 0.62, 0, -0.9, 0.42, mat("Door", "#6B4A2F", 0.6), 0.01)
    B("DoorArch", 0.58, 0.05, 0.08, 0, -0.9, 1.04, gold, 0.01)
    B("BannerPole", 0.02, 0.02, 0.5, 0.5, -0.98, 1.72, gold)
    B("Banner", 0.02, 0.22, 0.34, 0.5, -0.87, 1.85, red)
    finalize_and_export("landmark_tower")


def build_city_highrise():
    clear_scene()
    roof = mat("RoofGrey", "#9AA7B8", 0.7)
    gold = mat("TrimBlue", "#4A7FB5", 0.4, 0.3)
    stone = mat("Podium", "#DDE5EE", 0.55)
    awn1, awn2 = mat("AwnBlue", "#3A78B8", 0.5), mat("AwnWhite", "#F4F4F0", 0.5)
    fbox("Podium", 1.3, 1.3, 0.5, 1, 4, 4, "shop2", roof, 0, 0, 0)
    awning("Awn", 0.9, 0.22, 0, -0.65, 0.42, awn1, awn2, 6)
    B("PodiumTop", 1.38, 1.38, 0.05, 0, 0, 0.5, stone, 0.012)
    fbox("Tower", 1.02, 1.02, 2.35, 10, 4, 4, "glass", roof, 0, 0, 0.55)
    B("Setback", 1.1, 1.1, 0.07, 0, 0, 2.9, gold, 0.012)
    fbox("Upper", 0.8, 0.8, 0.7, 3, 3, 3, "glass", roof, 0, 0, 2.97)
    B("Crown", 0.9, 0.9, 0.08, 0, 0, 3.67, gold, 0.012)
    B("MechRoom", 0.4, 0.4, 0.26, 0, 0, 3.75, stone, 0.01)
    C("Antenna", 0.018, 0.008, 0.7, 0.1, 0.1, 4.0, gold, 8)
    B("RoofGarden", 0.3, 0.22, 0.02, -0.22, 0.2, 3.75, mat("RoofGreen", "#6BB56A", 0.8))
    for sx in (-0.3, 0.3):
        B(f"Solar{sx}", 0.22, 0.34, 0.02, sx, 0.2, 3.9, mat("Solar", "#243B6B", 0.25, 0.5), rot=(0.5, 0, 0))
    finalize_and_export("city_highrise")


def build_city_midrise():
    clear_scene()
    roof = mat("RoofTar", "#6E6A66", 0.8)
    stone = mat("StoneTrim", "#E9DEC8", 0.6)
    iron = mat("FireEscape", "#2A2F36", 0.5, 0.6)
    wood = mat("WoodTank", "#8A5A36", 0.75)
    fbox("Body", 1.16, 0.96, 1.9, 4, 3, 3, "brick", roof, 0, 0, 0.12)
    B("Base", 1.24, 1.04, 0.12, 0, 0, 0, stone, 0.01)
    B("Cornice", 1.26, 1.06, 0.1, 0, 0, 2.02, stone, 0.015)
    B("Parapet", 1.2, 1.0, 0.1, 0, 0, 2.12, stone, 0.01)
    for fl in range(3):
        z = 0.65 + fl * 0.48
        B(f"Landing{fl}", 0.5, 0.22, 0.025, 0.28, -0.58, z, iron)
        for k in range(5):
            B(f"Bal{fl}{k}", 0.012, 0.012, 0.16, 0.06 + k * 0.1, -0.68, z, iron)
        B(f"Ladder{fl}", 0.05, 0.02, 0.5, 0.5, -0.56, z - 0.45, iron, rot=(0, 0, 0))
    B("Stoop", 0.34, 0.2, 0.08, -0.3, -0.58, 0.0, stone, 0.01)
    C("TankLegs", 0.01, 0.01, 0.3, -0.3, 0.2, 2.22, iron, 6)
    C("Tank", 0.17, 0.17, 0.32, -0.3, 0.2, 2.5, wood, 14)
    frustum("TankRoof", 0.36, 0.36, 0.0, 0.0, 0.14, -0.3, 0.2, 2.82, roof)
    B("HVAC", 0.3, 0.3, 0.14, 0.3, -0.1, 2.22, mat("Hvac", "#BFC7D0", 0.5, 0.4), 0.01)
    finalize_and_export("city_midrise")


def build_city_shop():
    clear_scene()
    roof = mat("RoofSlate", "#5D737E", 0.6)
    wood = mat("SignWood", "#6B4A2F", 0.65)
    green = mat("Planter", "#4F9A5B", 0.8)
    a1, a2 = mat("AwnRed", "#E06D53", 0.5), mat("AwnCream", "#FAF2E4", 0.5)
    fbox("Ground", 1.12, 0.92, 0.46, 1, 3, 3, "shop", roof, 0, 0, 0)
    fbox("Upper", 1.08, 0.88, 0.5, 1, 3, 2, "cream2", roof, 0, 0, 0.46)
    B("Cornice", 1.2, 1.0, 0.08, 0, 0, 0.96, roof, 0.014)
    B("Parapet", 1.14, 0.94, 0.1, 0, 0, 1.04, roof, 0.01)
    awning("Awn", 1.0, 0.26, 0, -0.46, 0.44, a1, a2, 8)
    B("Sign", 0.6, 0.03, 0.12, 0, -0.47, 0.55, wood, 0.008)
    for sx in (-0.38, 0.38):
        B(f"Pot{sx}", 0.14, 0.14, 0.12, sx, -0.62, 0, mat("Pot", "#C86D51", 0.7), 0.01)
        ico(f"Shrub{sx}", 0.12, (sx, -0.62, 0.22), green, 1, 0.012, seed=int(abs(sx) * 100))
    B("Door", 0.18, 0.03, 0.3, 0.0, -0.47, 0.02, wood, 0.006)
    finalize_and_export("city_shop")


def build_city_townhouses():
    clear_scene()
    roof = mat("RoofRed", "#8E3B2E", 0.6)
    slate = mat("RoofSlate", "#4F5A66", 0.6)
    wood = mat("DoorWood", "#6B4A2F", 0.65)
    keys = ["pink", "yellow", "sage", "blue"]
    W = 0.42
    for i, k in enumerate(keys):
        x = (i - 1.5) * W
        h = 1.05 + (0.18 if i % 2 else 0.0)
        fbox(f"Row{i}", W - 0.01, 0.9, h, 3, 1, 2, k, roof, x, 0, 0.06)
        # stepped Dutch gable front
        B(f"Gable{i}a", W - 0.04, 0.12, 0.1, x, -0.4, 0.06 + h, mat("GableTrim", "#FBEFE3", 0.5), 0.01)
        B(f"Gable{i}b", W - 0.18, 0.12, 0.1, x, -0.4, 0.16 + h, mat("GableTrim", "#FBEFE3", 0.5), 0.01)
        frustum(f"Roof{i}", W - 0.01, 0.9, W - 0.01, 0.0, 0.3, x, 0, 0.06 + h, roof if i % 2 == 0 else slate)
        B(f"Door{i}", 0.12, 0.03, 0.22, x, -0.455, 0.06, wood, 0.006)
        B(f"Step{i}", 0.2, 0.1, 0.04, x, -0.5, 0.0, mat("Stone", "#C9C0AC", 0.8))
        B(f"Chim{i}", 0.08, 0.08, 0.2, x + 0.08, 0.2, 0.06 + h + 0.18, mat("Brick", "#B4573F", 0.8))
        B(f"Balc{i}", 0.2, 0.08, 0.025, x, -0.46, 0.06 + h * 0.42, mat("Iron", "#2A2F36", 0.5, 0.6))
    B("Plinth", 1.74, 0.98, 0.06, 0, 0, 0, mat("Stone", "#C9C0AC", 0.8), 0.01)
    finalize_and_export("city_townhouses")


def build_city_cafe():
    clear_scene()
    roof = mat("FlatRoof", "#8A857D", 0.8)
    green = mat("CafeGreen", "#2F6E55", 0.55)
    a1, a2 = mat("AwnRed", "#D9534F", 0.5), mat("AwnCream", "#FAF2E4", 0.5)
    wood = mat("Wood", "#8C5B37", 0.7)
    white = mat("Umbrella", "#F7F2E6", 0.6)
    fbox("Ground", 1.3, 1.1, 0.5, 1, 3, 3, "shop2", roof, 0, 0, 0)
    fbox("Upper", 1.26, 1.06, 0.62, 1, 3, 2, "cream", roof, 0, 0, 0.5)
    B("Cornice", 1.38, 1.18, 0.07, 0, 0, 1.12, green, 0.012)
    awning("AwnF", 1.2, 0.3, 0, -0.55, 0.46, a1, a2, 8)
    awning("AwnS", 1.0, 0.28, 0.65, 0.0, 0.46, a1, a2, 6, front=1) if False else None
    for sx in (-0.38, 0.38):
        for sy in (-0.95, -0.82):
            pass
        C(f"Table{sx}", 0.015, 0.015, 0.2, sx, -0.88, 0.0, wood, 8)
        cyl(f"TableTop{sx}", 0.1, 0.1, 0.02, (sx, -0.88, 0.2), wood, 16)
        C(f"UmbPole{sx}", 0.01, 0.01, 0.42, sx, -0.88, 0.2, wood, 6)
        frustum(f"Umb{sx}", 0.34, 0.34, 0.02, 0.02, 0.1, sx, -0.88, 0.58, white if sx < 0 else a1)
        for ang in (0.6, 2.4):
            cyl(f"Chair{sx}{ang}", 0.05, 0.05, 0.14, (sx + math.cos(ang) * 0.17, -0.88 + math.sin(ang) * 0.17, 0.07), wood, 8)
    B("AC1", 0.2, 0.2, 0.12, -0.3, 0.2, 1.19, mat("Hvac", "#BFC7D0", 0.5, 0.4), 0.01)
    B("AC2", 0.2, 0.2, 0.12, 0.2, -0.2, 1.19, mat("Hvac", "#BFC7D0", 0.5, 0.4), 0.01)
    B("Chalkboard", 0.2, 0.03, 0.26, 0.5, -0.7, 0.0, mat("Chalk", "#2B3A33", 0.8), 0.008, rot=(0, 0, 0))
    C("Lamp", 0.012, 0.012, 0.2, -0.62, -0.5, 0.62, mat("LampIron", "#2F3B47", 0.4, 0.7), 6)
    sph("LampGlow", 0.04, (-0.62, -0.5, 0.84), mat("LampGlow", "#FFF3B0", 0.2, 0, "#FFE596", 1.4), segs=10, rings=8)
    finalize_and_export("city_cafe")


def build_city_bakery():
    clear_scene()
    tile = mat("RoofTile", "#C8643F", 0.6)
    brick = mat("Brick", "#B4573F", 0.8)
    wood = mat("Wood", "#8C5B37", 0.7)
    cream = mat("Cream", "#FAF3E0", 0.5)
    gold = mat("Bun", "#D9A25B", 0.5)
    a1, a2 = mat("AwnGreen", "#3F7F6B", 0.5), mat("AwnCream", "#FAF2E4", 0.5)
    fbox("Body", 1.1, 0.95, 0.72, 2, 3, 2, "shop", tile, 0, 0, 0.04)
    gable("Roof", 1.1, 0.95, 0.5, 0, 0, 0.76, tile, 0.09)
    for k in range(5):
        B(f"Rib{k}", 1.22, 0.02, 0.02, 0, -0.42 + k * 0.2, 0.78 + 0.5 * (1 - abs(-0.42 + k * 0.2) / 0.52), mat("Ridge", "#8C3E26", 0.6))
    B("Chimney", 0.14, 0.14, 0.5, 0.35, 0.1, 0.9, brick, 0.01)
    B("ChimneyCap", 0.19, 0.19, 0.03, 0.35, 0.1, 1.4, cream, 0.008)
    for k, s in enumerate((0.07, 0.09, 0.11)):
        sph(f"Smoke{k}", s, (0.35 + k * 0.03, 0.1, 1.5 + k * 0.17), mat("Smoke", "#F1F1F1", 0.9), segs=10, rings=8)
    awning("Awn", 0.8, 0.26, 0, -0.475, 0.5, a1, a2, 6)
    B("Sign", 0.5, 0.03, 0.12, 0, -0.5, 0.58, wood, 0.008)
    sph("Pretzel", 0.05, (0, -0.52, 0.64), gold, (1, 0.4, 1), 12, 8)
    for sx in (-0.38, 0.38):
        B(f"Crate{sx}", 0.2, 0.16, 0.12, sx, -0.62, 0.0, wood, 0.01)
        for k in range(3):
            sph(f"Loaf{sx}{k}", 0.045, (sx - 0.05 + k * 0.05, -0.62, 0.16), gold, (1.4, 0.8, 0.8), 10, 8)
    B("Door", 0.18, 0.03, 0.3, 0.38, -0.475, 0.04, wood, 0.006)
    B("Dormer", 0.24, 0.2, 0.2, -0.28, -0.2, 0.9, cream, 0.01)
    gable("DormerRoof", 0.24, 0.2, 0.14, -0.28, -0.2, 1.1, tile, 0.04)
    finalize_and_export("city_bakery")


def build_city_museum():
    clear_scene()
    stone = mat("Limestone", "#EDE5D2", 0.6)
    teal = mat("CopperRoof", "#4DA391", 0.38, 0.35)
    gold = mat("Gold", "#E8B949", 0.28, 0.7)
    red = mat("Banner", "#B8433B", 0.5)
    for i in range(3):
        B(f"Step{i}", 1.6 - i * 0.1, 0.5 - i * 0.07 + 0.3, 0.07, 0, -0.92 - i * 0.1, i * 0.07, stone, 0.01)
    fbox("Wing", 2.0, 1.0, 0.95, 2, 6, 3, "stone", teal, 0, 0, 0.1)
    B("WingCornice", 2.08, 1.08, 0.08, 0, 0, 1.05, stone, 0.012)
    frustum("WingRoof", 2.0, 1.0, 1.7, 0.7, 0.2, 0, 0, 1.13, teal)
    fbox("Central", 1.0, 1.0, 1.3, 3, 3, 3, "stone", teal, 0, 0, 0.1)
    for sx in (-0.42, -0.14, 0.14, 0.42):
        C(f"Col{sx}", 0.055, 0.055, 0.95, sx, -0.62, 0.17, stone, 14)
        B(f"CapC{sx}", 0.14, 0.14, 0.04, sx, -0.62, 1.12, gold, 0.008)
    B("Entab", 1.1, 0.24, 0.08, 0, -0.62, 1.16, stone, 0.01)
    frustum("Pediment", 1.1, 0.26, 1.1, 0.0, 0.22, 0, -0.62, 1.24, stone)
    B("Drum", 0.9, 0.9, 0.2, 0, 0, 1.4, stone, 0.015)
    cyl("DrumRing", 0.46, 0.46, 0.22, (0, 0, 1.52), stone, 28)
    dome("Dome", 0.5, 0, 0, 1.62, teal, 32, 0.9)
    C("Lantern", 0.07, 0.05, 0.16, 0, 0, 2.06, stone, 10)
    sph("Ball", 0.045, (0, 0, 2.26), gold, segs=10, rings=8)
    C("Pole", 0.008, 0.008, 0.2, 0, 0, 2.28, gold, 6)
    for sx in (-0.72, 0.72):
        B(f"Banner{sx}", 0.2, 0.02, 0.62, sx, -0.52, 0.4, red)
    B("Door", 0.3, 0.03, 0.5, 0, -0.51, 0.1, mat("Door", "#4A3322", 0.6), 0.008)
    finalize_and_export("city_museum")


def build_city_office_glass():
    clear_scene()
    roof = mat("RoofGrey", "#8F9AA5", 0.7)
    white = mat("Concrete", "#EEF1F3", 0.55)
    green = mat("RoofGreen", "#6BB56A", 0.8)
    solar = mat("Solar", "#243B6B", 0.25, 0.5)
    leaf = mat("Leaf", "#58A65C", 0.7)
    fbox("Lobby", 1.5, 1.2, 0.4, 1, 5, 4, "glass2", roof, 0, 0, 0)
    B("LobbySlab", 1.6, 1.3, 0.06, 0, 0, 0.4, white, 0.012)
    fbox("Block1", 1.3, 1.0, 1.4, 6, 5, 4, "glass2", roof, -0.08, 0, 0.46)
    B("Slab2", 1.4, 1.08, 0.06, -0.08, 0, 1.86, white, 0.012)
    fbox("Block2", 1.0, 0.9, 1.0, 4, 4, 3, "glass2", roof, 0.12, 0, 1.92)
    B("Slab3", 1.1, 0.98, 0.06, 0.12, 0, 2.92, white, 0.012)
    B("Terrace", 0.5, 0.9, 0.03, -0.3, 0, 1.92, green)
    for k in range(4):
        ico(f"Shrub{k}", 0.08, (-0.45 + k * 0.1, 0.25 - (k % 2) * 0.4, 2.02), leaf, 1, 0.01, seed=k)
    for sx in (-0.2, 0.15, 0.45):
        B(f"Solar{sx}", 0.28, 0.42, 0.02, 0.12 + sx * 0.5, 0, 3.12, solar, rot=(0.4, 0, 0))
    B("Core", 0.34, 0.34, 0.22, 0.3, 0.2, 2.98, white, 0.01)
    C("Antenna", 0.015, 0.006, 0.5, 0.3, 0.2, 3.2, white, 6)
    finalize_and_export("city_office_glass")


def build_city_apartment():
    clear_scene()
    roof = mat("RoofTar", "#6E6A66", 0.8)
    stone = mat("StoneTrim", "#E9DEC8", 0.6)
    iron = mat("FireEscape", "#2A2F36", 0.5, 0.6)
    wood = mat("WoodTank", "#8A5A36", 0.75)
    fbox("Body", 1.1, 1.0, 1.7, 3, 4, 3, "terra", roof, 0, 0, 0.1)
    B("Base", 1.18, 1.08, 0.1, 0, 0, 0, stone, 0.01)
    B("Cornice", 1.2, 1.1, 0.12, 0, 0, 1.8, stone, 0.015)
    for fl in range(3):
        z = 0.5 + fl * 0.5
        B(f"Landing{fl}", 0.6, 0.2, 0.02, 0.0, -0.6, z, iron)
        for k in range(6):
            B(f"R{fl}{k}", 0.01, 0.01, 0.14, -0.25 + k * 0.1, -0.69, z, iron)
    B("Stoop", 0.3, 0.2, 0.08, 0.3, -0.58, 0, stone, 0.01)
    B("Awning", 0.3, 0.16, 0.025, 0.3, -0.6, 0.36, mat("AwnTeal", "#2F7F76", 0.5), 0.008, rot=(0.2, 0, 0))
    C("TankLegs", 0.01, 0.01, 0.3, 0.3, 0.2, 1.92, iron, 6)
    C("Tank", 0.16, 0.16, 0.3, 0.3, 0.2, 2.2, wood, 14)
    frustum("TankRoof", 0.34, 0.34, 0, 0, 0.13, 0.3, 0.2, 2.5, roof)
    B("Skylight", 0.3, 0.3, 0.1, -0.25, 0, 1.92, stone, 0.01)
    finalize_and_export("city_apartment")


def build_city_artdeco():
    clear_scene()
    gold = mat("DecoGold", "#D9AE45", 0.28, 0.7)
    roof = mat("RoofCream", "#E5D7AE", 0.6)
    glass = mat("DecoGlass", "#F6E7A8", 0.15, 0.2, "#FFE9A0", 0.5)
    fbox("T1", 1.3, 1.1, 1.2, 4, 5, 4, "deco", roof, 0, 0, 0)
    B("C1", 1.38, 1.18, 0.07, 0, 0, 1.2, gold, 0.012)
    fbox("T2", 1.02, 0.86, 0.9, 3, 4, 3, "deco", roof, 0, 0, 1.27)
    B("C2", 1.1, 0.94, 0.06, 0, 0, 2.17, gold, 0.012)
    fbox("T3", 0.72, 0.62, 0.7, 2, 3, 2, "deco", roof, 0, 0, 2.23)
    B("C3", 0.8, 0.7, 0.06, 0, 0, 2.93, gold, 0.012)
    frustum("T4", 0.44, 0.38, 0.22, 0.18, 0.5, 0, 0, 2.99, roof)
    frustum("T5", 0.18, 0.16, 0.04, 0.04, 0.36, 0, 0, 3.49, gold)
    C("Needle", 0.012, 0.004, 0.45, 0, 0, 3.85, gold, 6)
    for sx in (-0.55, 0.55):
        for sy in (-0.45, 0.45):
            B(f"Fin{sx}{sy}", 0.06, 0.06, 1.2, sx, sy, 0.0, gold, 0.01)
    B("Marquee", 0.9, 0.3, 0.05, 0, -0.7, 0.42, gold, 0.01)
    B("MarqueeLights", 0.84, 0.02, 0.04, 0, -0.84, 0.44, glass)
    B("Doors", 0.4, 0.03, 0.34, 0, -0.56, 0.05, glass, 0.008)
    finalize_and_export("city_artdeco")


def build_city_station():
    clear_scene()
    stone = mat("Stone", "#E5DAC2", 0.6)
    iron = mat("SteelFrame", "#34414D", 0.45, 0.6)
    glass = mat("VaultGlass", "#9FD8EE", 0.1, 0.3)
    gold = mat("Gold", "#E8B949", 0.3, 0.7)
    dial = mat("ClockFace", "#FFFDF7", 0.3)
    rail = mat("Rail", "#7A7F86", 0.4, 0.6)
    wood = mat("Sleeper", "#6B4A2F", 0.8)
    fbox("Hall", 1.9, 0.8, 0.95, 2, 6, 3, "stone", stone, 0, -0.45, 0.06)
    B("HallCornice", 1.98, 0.88, 0.07, 0, -0.45, 1.01, gold, 0.012)
    frustum("HallRoof", 1.9, 0.8, 1.6, 0.5, 0.18, 0, -0.45, 1.08, mat("Slate", "#566673", 0.6))
    cyl("Vault", 0.75, 0.75, 1.9, (0, 0.82, 0.78), glass, 24, (0, math.pi / 2, 0))
    for k in range(8):
        torus(f"Rib{k}", 0.75, 0.018, (-0.85 + k * 0.243, 0.82, 0.78), iron, 22, 6, (0, math.pi / 2, 0))
    B("VaultBase", 1.9, 1.6, 0.06, 0, 0.82, 0.0, stone, 0.01)
    B("Platform", 1.9, 0.5, 0.1, 0, 1.45, 0.0, mat("Platform", "#CFC8B8", 0.8), 0.01)
    for sx in (-0.15, 0.15):
        B(f"Rail{sx}", 0.02, 1.9, 0.03, sx, 0.82, 0.06, rail)
    for k in range(14):
        B(f"Sleeper{k}", 0.5, 0.06, 0.02, 0, -0.1 + k * 0.14, 0.05, wood)
    cyl("ClockRim", 0.21, 0.21, 0.06, (0, -0.86, 1.4), gold, 28, (math.pi / 2, 0, 0))
    cyl("ClockDial", 0.17, 0.17, 0.05, (0, -0.89, 1.4), dial, 28, (math.pi / 2, 0, 0))
    B("HandH", 0.02, 0.02, 0.12, 0, -0.93, 1.4, iron)
    B("HandM", 0.1, 0.02, 0.02, 0.05, -0.93, 1.4, iron)
    frustum("ClockGable", 0.6, 0.2, 0.6, 0.0, 0.34, 0, -0.85, 1.1 + 0.55, stone) if False else None
    B("Door", 0.34, 0.04, 0.5, 0, -0.86, 0.06, mat("Door", "#4A3322", 0.6), 0.008)
    for sx in (-0.6, 0.6):
        B(f"Lamp{sx}", 0.02, 0.02, 0.3, sx, -0.88, 0.06, iron)
        sph(f"Glow{sx}", 0.04, (sx, -0.88, 0.4), mat("LampGlow", "#FFF3B0", 0.2, 0, "#FFE596", 1.4), segs=8, rings=6)
    finalize_and_export("city_station")


def build_city_library():
    clear_scene()
    teal = mat("CopperRoof", "#5AA494", 0.38, 0.35)
    stone = mat("Stone", "#E5DCC8", 0.6)
    gold = mat("Gold", "#E8B949", 0.3, 0.7)
    for i in range(3):
        B(f"Step{i}", 1.3 - i * 0.12, 0.42 - i * 0.08, 0.07, 0, -0.72 - i * 0.06, i * 0.07, stone, 0.01)
    fbox("Main", 1.5, 0.95, 1.2, 3, 5, 3, "stone", teal, 0, 0, 0.1)
    B("Cornice", 1.58, 1.03, 0.08, 0, 0, 1.3, stone, 0.012)
    frustum("Roof", 1.5, 0.95, 1.1, 0.5, 0.22, 0, 0, 1.38, teal)
    for sx in (-0.4, 0, 0.4):
        C(f"Col{sx}", 0.05, 0.05, 0.84, sx, -0.55, 0.17, stone, 12)
    B("Entab", 1.1, 0.2, 0.07, 0, -0.55, 1.01, stone, 0.01)
    frustum("Pediment", 1.1, 0.22, 1.1, 0.0, 0.2, 0, -0.55, 1.08, stone)
    B("Sign", 0.5, 0.03, 0.1, 0, -0.66, 1.1, gold, 0.006)
    C("Cupola", 0.14, 0.14, 0.2, 0, 0.1, 1.6, stone, 8)
    frustum("CupolaRoof", 0.3, 0.3, 0, 0, 0.18, 0, 0.1, 1.8, teal)
    B("Door", 0.3, 0.03, 0.45, 0, -0.48, 0.1, mat("Door", "#4A3322", 0.6), 0.008)
    finalize_and_export("city_library")


def build_city_boutique_corner():
    clear_scene()
    slate = mat("MansardSlate", "#3E4C5E", 0.52, 0.15)
    stone = mat("BeauxStone", "#F2E9D8", 0.58)
    gold = mat("GildedTrim", "#E5B84B", 0.26, 0.75)
    iron = mat("WroughtIron", "#262D35", 0.45, 0.65)
    a1, a2 = mat("AwnBurgundy", "#9E2A3A", 0.5), mat("AwnCream", "#FBF5E8", 0.5)
    glow = mat("BoutiqueGlow", "#FFF2BC", 0.2, 0, "#FFE082", 1.3)
    B("Plinth", 1.32, 1.32, 0.08, 0, 0, 0, stone, 0.012)
    fbox("Ground", 1.2, 1.2, 0.52, 1, 3, 3, "shop", slate, 0, 0, 0.08)
    fbox("Floors", 1.16, 1.16, 0.96, 2, 3, 3, "cream2", slate, 0, 0, 0.60)
    B("Cornice", 1.26, 1.26, 0.08, 0, 0, 1.56, stone, 0.014)
    frustum("Mansard", 1.22, 1.22, 0.88, 0.88, 0.36, 0, 0, 1.64, slate)
    B("RoofCrest", 0.92, 0.92, 0.04, 0, 0, 2.0, gold, 0.008)
    # Signature corner cylindrical rotunda turret + copper-slate dome
    C("CornerTurret", 0.26, 0.26, 1.62, -0.52, -0.52, 0.08, stone, 20)
    for z_b in (0.62, 1.10, 1.58):
        torus(f"TurretBand{z_b}", 0.27, 0.02, (-0.52, -0.52, z_b), gold, 20, 6)
    dome("TurretDome", 0.27, -0.52, -0.52, 1.70, slate, 20, 1.25)
    C("TurretSpire", 0.025, 0.005, 0.32, -0.52, -0.52, 2.02, gold, 10)
    awning("AwnFront", 0.82, 0.24, 0.12, -0.60, 0.52, a1, a2, 6)
    for fl_z in (0.64, 1.12):
        B(f"JulietBalc{fl_z}", 0.68, 0.12, 0.03, 0.12, -0.63, fl_z, stone, 0.006)
        B(f"JulietRail{fl_z}", 0.66, 0.02, 0.11, 0.12, -0.68, fl_z + 0.03, iron)
    sph("CornerClockGlow", 0.055, (-0.71, -0.71, 1.34), glow, segs=12, rings=8)
    finalize_and_export("city_boutique_corner")


def build_street_kiosk():
    clear_scene()
    copper = mat("KioskCopper", "#3B9482", 0.36, 0.38)
    iron = mat("KioskGreen", "#1F4D3D", 0.45, 0.35)
    gold = mat("KioskBrass", "#E8B949", 0.24, 0.8)
    cream = mat("KioskPoster", "#FFF6DF", 0.3, 0, "#FFE8A8", 0.75)
    stone = mat("KioskBase", "#D8D0BE", 0.75)
    C("Plinth", 0.32, 0.30, 0.06, 0, 0, 0, stone, 12)
    C("LowerBody", 0.24, 0.24, 0.32, 0, 0, 0.06, iron, 8)
    C("DisplayCore", 0.225, 0.225, 0.34, 0, 0, 0.38, cream, 8)
    for i in range(8):
        a = i * math.pi / 4
        B(f"Mullion{i}", 0.024, 0.024, 0.36, math.cos(a) * 0.23, math.sin(a) * 0.23, 0.37, iron, rot=(0, 0, a))
    C("Eave", 0.32, 0.28, 0.06, 0, 0, 0.72, gold, 8)
    dome("Cupola", 0.28, 0, 0, 0.78, copper, 16, 1.05)
    C("Finial", 0.03, 0.006, 0.22, 0, 0, 1.04, gold, 10)
    sph("FinialOrb", 0.04, (0, 0, 1.08), gold, segs=10, rings=8)
    finalize_and_export("street_kiosk")


# ------------------------------------------------------------------ props
def _tree(name, foliage_mats, trunk_hex="#7C5335", crown=((0, 0, 0.7, 0.34), (0.14, 0.1, 0.9, 0.26), (-0.16, -0.09, 0.8, 0.24), (0.04, -0.17, 0.62, 0.2))):
    clear_scene()
    trunk = mat("TreeTrunk", trunk_hex, 0.8)
    mats = [mat(n, c, 0.7) for n, c in foliage_mats]
    C("Trunk", 0.095, 0.055, 0.5, 0, 0, 0, trunk, 10)
    B("Branch", 0.02, 0.02, 0.2, 0.05, 0.0, 0.38, trunk, rot=(0, 0.5, 0))
    for i, (x, y, z, r) in enumerate(crown):
        ico(f"Fol{i}", r, (x, y, z), mats[i % len(mats)], 2, r * 0.07, (1, 1, 0.92), seed=i + 3)
    finalize_and_export(name)


def build_tree_park():
    _tree("tree_park", [("LeafDark", "#409149"), ("LeafLight", "#65B85D"), ("LeafMid", "#52A653")])


def build_tree_cherry():
    _tree("tree_cherry", [("BlossomA", "#F4A6C0"), ("BlossomB", "#F7C3D5"), ("BlossomC", "#EE8FB0")], "#6B4A3A")


def build_tree_conifer():
    clear_scene()
    trunk = mat("TreeTrunk", "#6B4A2F", 0.8)
    g1, g2, g3 = mat("PineA", "#2F7D4F", 0.7), mat("PineB", "#3E9560", 0.7), mat("PineC", "#52AB6E", 0.7)
    C("Trunk", 0.06, 0.045, 0.3, 0, 0, 0, trunk, 8)
    for i, (r, h, z, m) in enumerate([(0.34, 0.4, 0.2, g1), (0.27, 0.36, 0.42, g2), (0.2, 0.32, 0.64, g3), (0.12, 0.28, 0.84, g2)]):
        C(f"Tier{i}", r, 0.01, h, 0, 0, z, m, 12)
        torus(f"Skirt{i}", r * 0.93, 0.025, (0, 0, z + 0.02), m, 12, 5)
    finalize_and_export("tree_conifer")


def build_bush():
    clear_scene()
    a, b, f = mat("BushA", "#4F9A5B", 0.75), mat("BushB", "#67B070", 0.75), mat("Flower", "#F4A6C0", 0.6)
    ico("B1", 0.2, (0, 0, 0.14), a, 2, 0.02, (1.2, 1, 0.8), 1)
    ico("B2", 0.15, (0.16, 0.06, 0.12), b, 2, 0.02, (1, 1, 0.8), 2)
    ico("B3", 0.14, (-0.15, -0.05, 0.11), b, 2, 0.02, (1, 1, 0.8), 3)
    for k in range(6):
        a2 = k * 1.05
        sph(f"Fl{k}", 0.024, (math.cos(a2) * 0.18, math.sin(a2) * 0.14, 0.2 + (k % 2) * 0.05), f, segs=8, rings=6)
    finalize_and_export("bush")


def build_flowerbed():
    clear_scene()
    wood, soil = mat("Planter", "#9A6B43", 0.7), mat("Soil", "#5B4030", 0.9)
    cols = [mat(f"Bloom{i}", c, 0.6) for i, c in enumerate(("#E8556A", "#F2C94C", "#F4A6C0", "#8E6FD8", "#FFFFFF"))]
    leaf = mat("Leaf", "#58A65C", 0.7)
    B("Frame", 0.8, 0.34, 0.1, 0, 0, 0, wood, 0.012)
    B("Soil", 0.72, 0.26, 0.04, 0, 0, 0.1, soil)
    rnd = random.Random(7)
    for k in range(18):
        x, y = rnd.uniform(-0.32, 0.32), rnd.uniform(-0.1, 0.1)
        C(f"Stem{k}", 0.006, 0.006, 0.1, x, y, 0.12, leaf, 5)
        sph(f"Bloom{k}", 0.034, (x, y, 0.25), cols[k % 5], segs=8, rings=6)
    finalize_and_export("flowerbed")


def build_bench():
    clear_scene()
    wood, iron = mat("BenchWood", "#A9743F", 0.7), mat("BenchIron", "#2F3B47", 0.4, 0.7)
    for k in range(4):
        B(f"Seat{k}", 0.5, 0.05, 0.025, 0, -0.07 + k * 0.05, 0.17, wood, 0.005)
    for k in range(3):
        B(f"Back{k}", 0.5, 0.02, 0.05, 0, 0.12, 0.26 + k * 0.07, wood, 0.005, rot=(-0.15, 0, 0))
    for sx in (-0.22, 0.22):
        B(f"Leg{sx}", 0.025, 0.3, 0.17, sx, 0, 0, iron, 0.005)
        B(f"Arm{sx}", 0.025, 0.25, 0.025, sx, 0.0, 0.3, iron)
        B(f"BackLeg{sx}", 0.025, 0.025, 0.2, sx, 0.13, 0.17, iron)
    finalize_and_export("bench")


def build_bus_stop():
    clear_scene()
    glass, iron = mat("ShelterGlass", "#BFE6F7", 0.1, 0.2), mat("StopIron", "#2F3B47", 0.4, 0.7)
    roof, sign = mat("StopRoof", "#E06D53", 0.5), mat("Sign", "#2D7DD2", 0.4)
    for sx in (-0.3, 0.3):
        B(f"Post{sx}", 0.025, 0.025, 0.46, sx, 0.0, 0.0, iron)
    B("Roof", 0.72, 0.3, 0.03, 0, 0, 0.46, roof, 0.01, rot=(0.08, 0, 0))
    B("BackGlass", 0.6, 0.015, 0.34, 0, 0.14, 0.06, glass)
    B("SideGlass", 0.015, 0.28, 0.34, 0.3, 0.0, 0.06, glass)
    B("Bench", 0.44, 0.1, 0.02, 0, 0.08, 0.16, mat("BenchWood", "#A9743F", 0.7))
    C("SignPole", 0.01, 0.01, 0.55, 0.45, -0.1, 0, iron, 6)
    cyl("SignDisc", 0.07, 0.07, 0.015, (0.45, -0.1, 0.58), sign, 16, (math.pi / 2, 0, 0))
    finalize_and_export("bus_stop")


def build_street_lamp():
    clear_scene()
    iron = mat("LampIron", "#2F3B47", 0.4, 0.7)
    globe = mat("LampGlow", "#FFF6C7", 0.18, 0, "#FFE596", 1.6)
    C("Base", 0.09, 0.055, 0.12, 0, 0, 0, iron, 12)
    C("Pole", 0.026, 0.02, 0.8, 0, 0, 0.1, iron, 10)
    torus("Ring", 0.034, 0.012, (0, 0, 0.5), iron, 12, 6)
    B("Arm", 0.14, 0.014, 0.014, 0.06, 0, 0.9, iron)
    C("Cap", 0.075, 0.015, 0.05, 0.12, 0, 0.98, iron, 10)
    sph("Globe", 0.062, (0.12, 0, 0.93), globe, segs=14, rings=10)
    B("Bracket", 0.1, 0.01, 0.01, -0.05, 0, 0.86, iron, rot=(0, 0.6, 0))
    sph("Globe2", 0.05, (-0.12, 0, 0.9), globe, segs=12, rings=8)
    B("Arm2", 0.14, 0.014, 0.014, -0.06, 0, 0.84, iron)
    finalize_and_export("street_lamp")


def build_fountain():
    clear_scene()
    stone = mat("FountainStone", "#EDE6D6", 0.5)
    water = mat("FountainWater", "#5BB8E8", 0.1, 0.1)
    bronze = mat("FountainBronze", "#D8A648", 0.3, 0.65)
    torus("BasinWall", 0.86, 0.12, (0, 0, 0.12), stone, 40, 12)
    C("BasinFloor", 0.88, 0.88, 0.06, 0, 0, 0, stone, 40)
    C("Water", 0.8, 0.8, 0.05, 0, 0, 0.1, water, 40)
    for i in range(16):
        a = i * math.pi / 8
        sph(f"Scallop{i}", 0.07, (math.cos(a) * 0.86, math.sin(a) * 0.86, 0.24), stone, (1, 1, 0.8), 10, 8)
    C("Stem1", 0.17, 0.12, 0.46, 0, 0, 0.1, stone, 20)
    torus("Bowl1Rim", 0.4, 0.04, (0, 0, 0.58), stone, 28, 8)
    cyl("Bowl1", 0.4, 0.18, 0.12, (0, 0, 0.54), stone, 28)
    C("Water1", 0.36, 0.36, 0.03, 0, 0, 0.6, water, 28)
    C("Stem2", 0.07, 0.05, 0.26, 0, 0, 0.6, stone, 14)
    torus("Bowl2Rim", 0.2, 0.025, (0, 0, 0.86), stone, 20, 6)
    cyl("Bowl2", 0.2, 0.09, 0.09, (0, 0, 0.82), stone, 20)
    C("Water2", 0.17, 0.17, 0.02, 0, 0, 0.88, water, 20)
    sph("Finial", 0.08, (0, 0, 1.0), bronze, segs=16, rings=12)
    C("Jet", 0.012, 0.004, 0.3, 0, 0, 1.06, water, 8)
    for i in range(4):
        a = i * math.pi / 2
        sph(f"Spout{i}", 0.04, (math.cos(a) * 0.34, math.sin(a) * 0.34, 0.62), bronze, segs=8, rings=6)
    finalize_and_export("fountain")


def build_gazebo():
    clear_scene()
    white, roof, gold = mat("GazeboWhite", "#FAF6EC", 0.5), mat("GazeboRoof", "#3F9A87", 0.45), mat("Gold", "#E8B949", 0.3, 0.7)
    C("Floor", 0.5, 0.5, 0.06, 0, 0, 0, mat("Paver", "#CFC8B8", 0.8), 6)
    for i in range(6):
        a = i * math.pi / 3
        C(f"Post{i}", 0.022, 0.022, 0.42, math.cos(a) * 0.42, math.sin(a) * 0.42, 0.06, white, 8)
    cyl("Rail", 0.42, 0.42, 0.02, (0, 0, 0.18), white, 6) if False else None
    torus("TopRing", 0.42, 0.02, (0, 0, 0.5), white, 6, 6)
    C("RoofC", 0.55, 0.02, 0.26, 0, 0, 0.5, roof, 6)
    sph("Knob", 0.04, (0, 0, 0.78), gold, segs=10, rings=8)
    finalize_and_export("gazebo")


def car_model(name, body_hex, taxi=False, van=False):
    clear_scene()
    body = mat("CarBody", body_hex, 0.26, 0.25)
    glass = mat("CarGlass", "#BDE7FF", 0.1, 0.2)
    wheel_m = mat("CarWheel", "#23282F", 0.85)
    chrome = mat("Chrome", "#DDE3EA", 0.15, 0.9)
    lamp = mat("CarLight", "#FFF3B0", 0.2, 0, "#FFF0A0", 1.0)
    tail = mat("TailLight", "#FF3B3B", 0.3, 0, "#FF2020", 1.2)
    L = 0.7 if van else 0.64
    B("Lower", 0.34, L, 0.14, 0, 0, 0.06, body, 0.03, 3)
    if van:
        B("Box", 0.34, 0.5, 0.2, 0, 0.08, 0.2, body, 0.03, 3)
        B("WinV", 0.345, 0.16, 0.08, 0, -0.17, 0.26, glass, 0.01)
    else:
        frustum("Hood", 0.33, 0.22, 0.3, 0.16, 0.05, 0, -0.19, 0.2, body, True)
        frustum("Cabin", 0.31, 0.34, 0.25, 0.22, 0.12, 0, 0.04, 0.2, glass, True)
        B("Roof", 0.26, 0.2, 0.02, 0, 0.04, 0.32, body, 0.008)
        frustum("TrunkL", 0.33, 0.18, 0.3, 0.13, 0.05, 0, 0.23, 0.2, body, True)
    for sx in (-0.175, 0.175):
        for sy in (-L * 0.32, L * 0.32):
            wheel(sx, sy, 0.075, 0.075, 0.05, wheel_m, chrome)
    B("BumpF", 0.34, 0.03, 0.03, 0, -L / 2 - 0.01, 0.08, chrome, 0.008)
    B("BumpR", 0.34, 0.03, 0.03, 0, L / 2 + 0.01, 0.08, chrome, 0.008)
    for sx in (-0.11, 0.11):
        B(f"L{sx}", 0.06, 0.02, 0.04, sx, -L / 2 - 0.005, 0.15, lamp)
        B(f"T{sx}", 0.06, 0.02, 0.04, sx, L / 2 + 0.005, 0.15, tail)
    if taxi:
        B("TaxiSign", 0.12, 0.05, 0.04, 0, 0.04, 0.34, mat("TaxiSign", "#FFF3B0", 0.3, 0, "#FFE070", 1.0), 0.01)
        B("Checker", 0.34, 0.5, 0.02, 0, 0, 0.12, mat("Checker", "#1E1E1E", 0.5))
    finalize_and_export(name)


def build_vehicle_bus():
    clear_scene()
    body = mat("BusBody", "#F2A93B", 0.32, 0.18)
    cream = mat("BusRoof", "#FAF5EB", 0.45)
    glass = mat("BusGlass", "#BCE5FF", 0.12, 0.2)
    wheel_m = mat("BusWheel", "#23282F", 0.85)
    chrome = mat("Chrome", "#DDE3EA", 0.15, 0.9)
    lamp = mat("CarLight", "#FFF3B0", 0.2, 0, "#FFF0A0", 1.0)
    B("Body", 0.4, 1.08, 0.34, 0, 0, 0.08, body, 0.045, 3)
    B("Roof", 0.37, 1.0, 0.05, 0, 0, 0.42, cream, 0.02)
    B("Stripe", 0.405, 1.0, 0.04, 0, 0, 0.2, cream, 0.01)
    for k in range(5):
        for sx in (-0.2, 0.2):
            B(f"Win{k}{sx}", 0.02, 0.14, 0.1, sx, -0.38 + k * 0.19, 0.28, glass, 0.008)
    B("Windshield", 0.34, 0.02, 0.14, 0, -0.545, 0.26, glass, 0.008)
    B("Sign", 0.2, 0.02, 0.05, 0, -0.545, 0.4, mat("Dest", "#FFC857", 0.3, 0, "#FFB020", 1.2))
    for sx in (-0.2, 0.2):
        for sy in (-0.34, 0.34):
            wheel(sx, sy, 0.085, 0.085, 0.055, wheel_m, chrome)
    for sx in (-0.13, 0.13):
        B(f"Head{sx}", 0.07, 0.02, 0.04, sx, -0.545, 0.14, lamp)
    finalize_and_export("vehicle_bus")


# --------------------------------------------------------------------------- app icon (pure python)
def build_app_icon():
    S = 256
    buf = bytearray(S * S * 4)
    for y in range(S):
        t = y / (S - 1)
        for x in range(S):
            dx, dy = (x - S * 0.72) / S, (y - S * 0.24) / S
            glow = max(0.0, 1.0 - (dx * dx + dy * dy) * 4.5) * 0.45
            r, g, b = (int(42 * (1 - t) + 27 * t), int(122 * (1 - t) + 158 * t), int(196 * (1 - t) + 114 * t))
            i = (y * S + x) * 4
            buf[i:i + 4] = bytes((min(255, int(r + (255 - r) * glow)), min(255, int(g + (235 - g) * glow)), min(255, int(b + (175 - b) * glow)), 255))

    def rect(x0, y0, x1, y1, c):
        for y in range(max(0, y0), min(S, y1)):
            for x in range(max(0, x0), min(S, x1)):
                i = (y * S + x) * 4
                buf[i:i + 4] = bytes((c[0], c[1], c[2], 255))

    for y in range(140, 238):
        for x in range(28, S - 28):
            nx, ny = abs(x - 128) / 96.0, abs(y - 188) / 38.0
            if nx + ny <= 1.0:
                rect(x, y, x + 1, y + 1, (245, 240, 230))
            elif nx + ny <= 1.12:
                rect(x, y, x + 1, y + 1, (112, 74, 42))
    rect(64, 108, 108, 188, (224, 109, 83)); rect(64, 108, 108, 116, (250, 242, 228))
    rect(148, 118, 194, 188, (54, 116, 181)); rect(148, 118, 194, 126, (250, 242, 228))
    rect(100, 74, 156, 196, (250, 245, 235)); rect(96, 70, 160, 80, (53, 143, 128))
    for y in range(36, 72):
        half = int(((y - 36) / 36.0) * 28)
        rect(128 - half, y, 128 + half, y + 1, (53, 143, 128))
    rect(126, 18, 130, 38, (240, 193, 75))
    for wy in (128, 150, 172):
        rect(112, wy, 122, wy + 14, (143, 211, 250)); rect(134, wy, 144, wy + 14, (143, 211, 250))
    for y in range(86, 118):
        for x in range(112, 144):
            d = (x - 128) ** 2 + (y - 102) ** 2
            if d <= 14 ** 2:
                rect(x, y, x + 1, y + 1, (255, 253, 245))
            elif d <= 17 ** 2:
                rect(x, y, x + 1, y + 1, (235, 185, 75))
    rect(127, 92, 129, 103, (35, 45, 60)); rect(127, 101, 136, 103, (35, 45, 60))
    write_png(os.path.join(PUBLIC_DIR, "icon.png"), S, S, rgba=buf)
    write_png(os.path.join(ELECTRON_DIR, "icon.png"), S, S, rgba=buf)
    print("[EXPORTED] icon.png")


BUILDERS = [
    ("dice", build_dice), ("house", build_house), ("hotel", build_hotel),
    ("token_roadster", build_token_roadster), ("token_tram", build_token_tram), ("token_yacht", build_token_yacht),
    ("token_airship", build_token_airship), ("token_tophat", build_token_tophat), ("token_crown", build_token_crown),
    ("token_sportscar", build_token_sportscar), ("token_rocket", build_token_rocket), ("token_airplane", build_token_airplane),
    ("token_robot", build_token_robot), ("token_astronaut", build_token_astronaut), ("token_dragon", build_token_dragon),
    ("token_cat", build_token_cat), ("token_dog", build_token_dog), ("token_penguin", build_token_penguin),
    ("token_trophy", build_token_trophy), ("token_helicopter", build_token_helicopter), ("token_hovercar", build_token_hovercar),
    ("landmark_tower", build_landmark_tower), ("city_highrise", build_city_highrise), ("city_midrise", build_city_midrise),
    ("city_shop", build_city_shop), ("city_townhouses", build_city_townhouses), ("city_cafe", build_city_cafe),
    ("city_bakery", build_city_bakery), ("city_museum", build_city_museum), ("city_office_glass", build_city_office_glass),
    ("city_apartment", build_city_apartment), ("city_artdeco", build_city_artdeco), ("city_station", build_city_station),
    ("city_library", build_city_library), ("city_boutique_corner", build_city_boutique_corner), ("street_kiosk", build_street_kiosk),
    ("tree_park", build_tree_park), ("tree_cherry", build_tree_cherry),
    ("tree_conifer", build_tree_conifer), ("bush", build_bush), ("flowerbed", build_flowerbed), ("bench", build_bench),
    ("bus_stop", build_bus_stop), ("street_lamp", build_street_lamp), ("fountain", build_fountain), ("gazebo", build_gazebo),
    ("vehicle_car", lambda: car_model("vehicle_car", "#E35A52")),
    ("vehicle_taxi", lambda: car_model("vehicle_taxi", "#F5C518", taxi=True)),
    ("vehicle_van", lambda: car_model("vehicle_van", "#4E8FD6", van=True)),
    ("vehicle_bus", build_vehicle_bus),
]


def main():
    print("=== CITY TYCOON 3D BLENDER ASSET PIPELINE v2 ===")
    failed = []
    for name, fn in BUILDERS:
        if ONLY and name not in ONLY:
            continue
        try:
            fn()
        except Exception:
            failed.append(name)
            print(f"[FAILED] {name}")
            traceback.print_exc()
    if not ONLY:
        build_app_icon()
    print(f"=== DONE. failed: {failed} ===")


if __name__ == "__main__":
    main()
