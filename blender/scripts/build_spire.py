import bpy
import math
import os

OUT_DIR = r"D:\Games\CityTycoon3D\public\models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.4, metallic=0.2, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(name, loc, scale, mat=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_cone(name, loc, r1, r2, depth, verts=24, mat=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    return obj


def build_melbourne_spire():
    clear_scene()
    m_base = make_mat("SpirePlaza", (0.22, 0.24, 0.28), roughness=0.55, metallic=0.2)
    m_canopy = make_mat("SpireCanopy", (0.12, 0.16, 0.24), roughness=0.28, metallic=0.65)
    m_steel = make_mat("SpireSteel", (0.76, 0.88, 1.0), roughness=0.22, metallic=0.82)
    m_blue_glow = make_mat("SpireBlueGlow", (0.25, 0.72, 1.0), roughness=0.1, emission=(0.28, 0.75, 1.0), emission_strength=3.2)
    m_warm_glow = make_mat("SpireWarmGlow", (1.0, 0.76, 0.36), roughness=0.2, emission=(1.0, 0.72, 0.30), emission_strength=2.6)
    m_white_glow = make_mat("SpireWhiteGlow", (0.94, 0.98, 1.0), roughness=0.1, emission=(0.90, 0.96, 1.0), emission_strength=4.0)

    # Широкое основание-павильон с тёплой подсветкой по периметру
    add_cone("PavilionBase", (0, 0, 0.14), 2.1, 1.98, 0.28, 32, m_base)
    add_cone("PavilionGlowRing", (0, 0, 0.3), 1.92, 1.92, 0.08, 32, m_warm_glow)
    add_cone("PavilionCanopy", (0, 0, 0.56), 1.78, 1.15, 0.44, 32, m_canopy)

    # 8 радиальных рёбер купола со светящимся каркасом
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        x = math.cos(ang) * 1.15
        y = math.sin(ang) * 1.15
        add_box(f"Rib_{i}", (x, y, 0.62), (1.35, 0.05, 0.06), m_blue_glow, rot=(0, 0.28, ang))

    # Ажурная решётчатая башня-пирамида из 12 ярусов со светящимися поясами
    levels = 12
    z_start = 0.78
    z_end = 5.4
    dz = (z_end - z_start) / levels
    for lv in range(levels):
        t = lv / levels
        t_next = (lv + 1) / levels
        r = 1.05 * ((1.0 - t) ** 1.75) + 0.06
        r_next = 1.05 * ((1.0 - t_next) ** 1.75) + 0.06
        z = z_start + lv * dz
        z_mid = z + dz * 0.5

        # Светящееся кольцо-пояс
        ring_mat = m_white_glow if lv > 8 else m_blue_glow
        add_cone(f"Ring_{lv}", (0, 0, z), r, r * 0.98, 0.045, 16, ring_mat)

        # 4 главных диагональных ребра
        for k in range(4):
            ang = k * (math.pi / 2) + (math.pi / 4 if lv % 2 == 0 else 0)
            rm = (r + r_next) * 0.5
            x = math.cos(ang) * rm
            y = math.sin(ang) * rm
            tilt = math.atan2(r - r_next, dz)
            add_box(
                f"Strut_{lv}_{k}",
                (x, y, z_mid),
                (0.045 if lv < 7 else 0.032, 0.045 if lv < 7 else 0.032, math.hypot(r - r_next, dz)),
                m_steel,
                rot=(math.sin(ang) * tilt, -math.cos(ang) * tilt, ang),
            )

    # Высокий светящийся центральный шпиль
    add_cone("UpperSpire", (0, 0, 6.25), 0.085, 0.022, 1.85, 16, m_white_glow)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.075, location=(0, 0, 7.22))
    tip = bpy.context.active_object
    tip.name = "SpireTip"
    tip.data.materials.append(m_white_glow)

    path = os.path.join(OUT_DIR, "melbourne_spire.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True, export_yup=True)
    print(f"EXPORTED: {path}")


if __name__ == "__main__":
    build_melbourne_spire()
