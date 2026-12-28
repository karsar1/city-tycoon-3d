import bpy
import math
import os

OUT_DIR = r"D:\Games\CityTycoon3D\public\models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0):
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


def add_cylinder(name, loc, radius1, radius2, depth, verts=20, mat=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=radius1, radius2=radius2, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_box(name, loc, scale, mat=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
    )
    print(f"EXPORTED: {path}")


def build_needle_tower():
    clear_scene()
    m_white = make_mat("TowerWhite", (0.93, 0.94, 0.96), roughness=0.32, metallic=0.18)
    m_steel = make_mat("TowerSteel", (0.72, 0.77, 0.84), roughness=0.28, metallic=0.65)
    m_glass = make_mat("TowerGlass", (0.28, 0.68, 0.92), roughness=0.08, metallic=0.35, emission=(0.35, 0.78, 1.0), emission_strength=0.45)
    m_accent = make_mat("TowerOrange", (0.92, 0.42, 0.16), roughness=0.35, metallic=0.15)
    m_plaza = make_mat("TowerPlaza", (0.82, 0.80, 0.76), roughness=0.65)

    # Основание
    add_cylinder("BasePlaza", (0, 0, 0.08), 1.15, 1.05, 0.16, 24, m_plaza)
    add_cylinder("CoreShaft", (0, 0, 2.3), 0.24, 0.16, 4.4, 16, m_steel)

    # 3 стройные опорные ноги, сужающиеся к талии
    for i in range(3):
        ang = i * (2 * math.pi / 3)
        for seg in range(5):
            t0 = seg / 5.0
            t1 = (seg + 1) / 5.0
            tm = (t0 + t1) / 2.0
            # Кривая талии башни
            r = 0.88 * (1.0 - tm) ** 1.35 + 0.22
            z = 0.2 + tm * 4.15
            x = math.cos(ang) * r
            y = math.sin(ang) * r
            tilt = (0.38 if tm < 0.6 else 0.12)
            rx = -math.sin(ang) * tilt
            ry = math.cos(ang) * tilt
            add_box(f"Leg_{i}_{seg}", (x, y, z), (0.14, 0.14, 0.96), m_white, rot=(rx, ry, ang))

    # Декоративные кольца-стяжки
    add_cylinder("RingLow", (0, 0, 1.55), 0.56, 0.56, 0.08, 20, m_steel)
    add_cylinder("RingMid", (0, 0, 2.85), 0.36, 0.36, 0.08, 20, m_steel)

    # Нижняя чаша смотровой тарелки
    add_cylinder("SaucerUnder", (0, 0, 4.32), 0.34, 1.28, 0.32, 32, m_white)
    # Панорамный стеклянный уровень
    add_cylinder("SaucerGlass", (0, 0, 4.56), 1.32, 1.32, 0.24, 32, m_glass)
    # Внешний козырёк
    add_cylinder("SaucerRim", (0, 0, 4.72), 1.44, 1.22, 0.14, 32, m_white)
    # Верхний купол
    add_cylinder("SaucerCap", (0, 0, 4.88), 1.05, 0.58, 0.22, 32, m_steel)
    add_cylinder("SaucerAccent", (0, 0, 4.77), 1.38, 1.38, 0.05, 32, m_accent)

    # Шпиль и маячок
    add_cylinder("Spire", (0, 0, 5.75), 0.08, 0.015, 1.65, 12, m_steel)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(0, 0, 6.58))
    beacon = bpy.context.active_object
    beacon.name = "SpireBeacon"
    beacon.data.materials.append(make_mat("BeaconRed", (1.0, 0.22, 0.16), emission=(1.0, 0.25, 0.18), emission_strength=2.5))

    export_glb("needle_tower.glb")


def build_city_stadium():
    clear_scene()
    m_white = make_mat("StadWhite", (0.94, 0.95, 0.97), roughness=0.35, metallic=0.1)
    m_roof = make_mat("StadRoof", (0.86, 0.90, 0.95), roughness=0.25, metallic=0.3)
    m_blue = make_mat("StadBlue", (0.14, 0.44, 0.80), roughness=0.38)
    m_turf = make_mat("StadTurf", (0.20, 0.68, 0.28), roughness=0.78)
    m_line = make_mat("StadLine", (0.96, 0.96, 0.96), roughness=0.5)
    m_seat = make_mat("StadSeat", (0.22, 0.54, 0.86), roughness=0.55)

    # Наружный овал чаши
    b = add_cylinder("BowlOuter", (0, 0, 0.45), 1.85, 2.02, 0.9, 32, m_white)
    b.scale = (1.28, 0.92, 1.0)
    bpy.ops.object.transform_apply(scale=True)

    # Синяя фасадная полоса
    s = add_cylinder("BowlBand", (0, 0, 0.48), 1.98, 1.98, 0.18, 32, m_blue)
    s.scale = (1.285, 0.925, 1.0)
    bpy.ops.object.transform_apply(scale=True)

    # Верхний белый козырёк крыши (кольцо)
    r = add_cylinder("RoofDeck", (0, 0, 0.92), 2.04, 1.88, 0.14, 32, m_roof)
    r.scale = (1.28, 0.92, 1.0)
    bpy.ops.object.transform_apply(scale=True)

    # Ярус трибун внутри
    seats = add_cylinder("BowlInner", (0, 0, 0.66), 1.38, 1.66, 0.62, 32, m_seat)
    seats.scale = (1.22, 0.86, 1.0)
    bpy.ops.object.transform_apply(scale=True)

    # Зелёное футбольное поле с разметкой
    add_box("Field", (0, 0, 0.36), (2.7, 1.65, 0.08), m_turf)
    add_box("CenterLine", (0, 0, 0.405), (0.05, 1.56, 0.015), m_line)
    add_cylinder("CenterCircle", (0, 0, 0.405), 0.28, 0.28, 0.012, 24, m_line)
    add_cylinder("CenterCircleIn", (0, 0, 0.408), 0.24, 0.24, 0.012, 24, m_turf)

    # Эффектная двойная арка над стадионом
    for side in (-0.9, 0.9):
        for seg in range(9):
            t = (seg / 8.0) - 0.5
            x = t * 4.2
            z = 0.85 + math.cos(t * math.pi) * 0.92
            add_box(f"Arch_{side}_{seg}", (x, side * 1.15, z), (0.58, 0.11, 0.12), m_white, rot=(0, -t * 0.95, 0))

    export_glb("city_stadium.glb")


def build_harbor_bridge():
    clear_scene()
    m_road = make_mat("BridgeRoad", (0.28, 0.30, 0.35), roughness=0.78)
    m_deck = make_mat("BridgeDeck", (0.82, 0.80, 0.76), roughness=0.55)
    m_steel = make_mat("BridgeSteel", (0.78, 0.28, 0.22), roughness=0.38, metallic=0.45)
    m_cable = make_mat("BridgeCable", (0.88, 0.88, 0.90), roughness=0.35, metallic=0.6)

    # Настил моста
    add_box("BridgeBase", (0, 0, 0.42), (4.8, 0.86, 0.14), m_deck)
    add_box("BridgeAsphalt", (0, 0, 0.5), (4.8, 0.66, 0.04), m_road)

    # Две башни-пилона
    for tx in (-1.2, 1.2):
        for ty in (-0.42, 0.42):
            add_box(f"Pylon_{tx}_{ty}", (tx, ty, 0.95), (0.16, 0.14, 1.9), m_steel)
        add_box(f"CrossTop_{tx}", (tx, 0, 1.72), (0.14, 0.88, 0.14), m_steel)
        add_box(f"CrossMid_{tx}", (tx, 0, 1.2), (0.14, 0.88, 0.12), m_steel)
        # Вантовые тросы
        for side in (-1, 1):
            for k in range(3):
                dx = side * (0.42 + k * 0.34)
                x0, z0 = tx, 1.72
                x1, z1 = tx + dx, 0.52
                mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
                length = math.hypot(x1 - x0, z1 - z0)
                ang = math.atan2(x1 - x0, z1 - z0)
                for ty in (-0.38, 0.38):
                    add_box(f"Cable_{tx}_{ty}_{side}_{k}", (mx, ty, mz), (0.025, 0.025, length), m_cable, rot=(0, -ang, 0))

    export_glb("harbor_bridge.glb")


def build_rock_lighthouse():
    clear_scene()
    m_rock = make_mat("Rock", (0.44, 0.46, 0.49), roughness=0.92)
    m_rock_dark = make_mat("RockDark", (0.31, 0.34, 0.38), roughness=0.95)
    m_grass = make_mat("IslandGrass", (0.38, 0.66, 0.28), roughness=0.82)
    m_white = make_mat("LHWhite", (0.96, 0.94, 0.90), roughness=0.45)
    m_red = make_mat("LHRed", (0.86, 0.22, 0.18), roughness=0.42)
    m_glass = make_mat("LHGlass", (1.0, 0.92, 0.56), roughness=0.1, emission=(1.0, 0.86, 0.35), emission_strength=2.2)

    # Скалистый остров
    add_cylinder("RockMain", (0, 0, 0.22), 1.05, 0.78, 0.48, 12, m_rock)
    add_cylinder("RockLedge", (0.55, -0.35, 0.14), 0.55, 0.38, 0.32, 9, m_rock_dark)
    add_cylinder("RockCap", (-0.1, 0.05, 0.46), 0.72, 0.66, 0.14, 12, m_grass)

    # Башня маяка
    add_cylinder("LHBase", (-0.15, 0.05, 0.92), 0.24, 0.16, 0.88, 16, m_white)
    add_cylinder("LHStripe", (-0.15, 0.05, 1.02), 0.215, 0.19, 0.28, 16, m_red)
    add_cylinder("LHGallery", (-0.15, 0.05, 1.38), 0.22, 0.22, 0.08, 16, m_red)
    add_cylinder("LHLantern", (-0.15, 0.05, 1.54), 0.15, 0.15, 0.24, 12, m_glass)
    add_cylinder("LHRoof", (-0.15, 0.05, 1.76), 0.2, 0.01, 0.24, 12, m_red)

    # Домик смотрителя
    add_box("KeeperHouse", (0.28, -0.05, 0.68), (0.48, 0.34, 0.34), m_white)
    add_box("KeeperRoof", (0.28, -0.05, 0.92), (0.54, 0.4, 0.16), m_red, rot=(0.0, 0.0, 0.0))

    export_glb("rock_lighthouse.glb")


if __name__ == "__main__":
    build_needle_tower()
    build_city_stadium()
    build_harbor_bridge()
    build_rock_lighthouse()
