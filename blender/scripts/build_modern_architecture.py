import bpy
import math
import os

OUT_DIR = r"D:\Games\CityTycoon3D\public\models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0):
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


def add_cylinder(name, loc, r1, r2, depth, verts=20, mat=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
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
    size_kb = os.path.getsize(path) / 1024.0
    print(f"EXPORTED: {path} ({size_kb:.1f} KB)")


def hex_to_lin(h):
    h = h.lstrip("#")
    vals = [int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92 for c in vals)


# Restrained natural PBR palette
def common_mats():
    return {
        "limestone": make_mat("StoneLimestone", hex_to_lin("#D5D2CA"), roughness=0.84, metallic=0.02),
        "stone_warm": make_mat("StoneWarm", hex_to_lin("#C7B8A5"), roughness=0.84, metallic=0.02),
        "concrete": make_mat("ConcreteArchitectural", hex_to_lin("#B5B2AA"), roughness=0.88, metallic=0.02),
        "steel": make_mat("SteelSlate", hex_to_lin("#2E3744"), roughness=0.36, metallic=0.76),
        "bronze": make_mat("MetalBronze", hex_to_lin("#5B5248"), roughness=0.38, metallic=0.68),
        "glass": make_mat("GlassFacade", hex_to_lin("#3A5670"), roughness=0.14, metallic=0.68),
        "glass_dark": make_mat("GlassTinted", hex_to_lin("#2B4156"), roughness=0.14, metallic=0.72),
        "green_roof": make_mat("RoofGreenMuted", hex_to_lin("#5C7358"), roughness=0.92, metallic=0.0),
        "tree": make_mat("FoliageMuted", hex_to_lin("#536E4E"), roughness=0.92, metallic=0.0),
        "trunk": make_mat("WoodTrunk", hex_to_lin("#5A4A3D"), roughness=0.9, metallic=0.0),
        "warm": make_mat("InteriorWarm", hex_to_lin("#E8C99B"), roughness=0.5, metallic=0.0,
                         emission=hex_to_lin("#E8C99B"), emission_strength=0.65),
        "solar": make_mat("SolarPanelGlass", hex_to_lin("#22344D"), roughness=0.22, metallic=0.55),
    }


def build_arch_supertall():
    """Slender tapered modern glass-and-steel supertall skyscraper (~5.6u tall)."""
    clear_scene()
    m = common_mats()

    # Stepped stone/glass base podium
    add_box("PodiumStone", (0, 0, 0.22), (1.72, 1.56, 0.44), m["limestone"])
    add_box("PodiumLobbyGlass", (0, 0, 0.20), (1.64, 1.48, 0.36), m["warm"])
    add_box("PodiumGreenRoof", (0, 0, 0.45), (1.62, 1.46, 0.04), m["green_roof"])
    add_box("PodiumUpper", (0, 0, 0.62), (1.36, 1.24, 0.32), m["concrete"])

    # Lower glass shaft (0.78 -> 2.78)
    add_box("ShaftLow", (0, 0, 1.78), (1.06, 0.96, 2.0), m["glass"])
    # Mid tapered shaft (2.78 -> 4.38)
    add_box("ShaftMid", (0, 0, 3.58), (0.90, 0.82, 1.6), m["glass"])
    # Upper tapered shaft (4.38 -> 5.26)
    add_box("ShaftTop", (0, 0, 4.82), (0.74, 0.68, 0.88), m["glass_dark"])

    # Recessed floor slabs / spandrel bands
    for z in (1.15, 1.55, 1.95, 2.35, 2.78):
        add_box(f"BandL_{z:.2f}", (0, 0, z), (1.10, 1.00, 0.055), m["steel"])
    for z in (3.18, 3.58, 3.98, 4.38):
        add_box(f"BandM_{z:.2f}", (0, 0, z), (0.94, 0.86, 0.05), m["steel"])
    for z in (4.78, 5.22):
        add_box(f"BandT_{z:.2f}", (0, 0, z), (0.78, 0.72, 0.045), m["steel"])

    # Vertical steel mullions (low & mid)
    for sx in (-0.42, -0.14, 0.14, 0.42):
        for sy in (-0.485, 0.485):
            add_box(f"MulLX_{sx}_{sy}", (sx, sy, 1.78), (0.04, 0.035, 2.02), m["steel"])
    for sy in (-0.36, 0.0, 0.36):
        for sx in (-0.535, 0.535):
            add_box(f"MulLY_{sx}_{sy}", (sx, sy, 1.78), (0.035, 0.04, 2.02), m["steel"])
    for sx in (-0.32, 0.0, 0.32):
        for sy in (-0.415, 0.415):
            add_box(f"MulMX_{sx}_{sy}", (sx, sy, 3.58), (0.035, 0.03, 1.62), m["steel"])

    # 4 continuous corner steel mega-columns
    for cx in (-0.54, 0.54):
        for cy in (-0.49, 0.49):
            add_box(f"MegaCol_{cx:.2f}_{cy:.2f}", (cx, cy, 2.58), (0.075, 0.075, 3.64), m["steel"])

    # Recessed double-height sky-lobby glass notch at mid-height
    add_box("SkyLobbyRecess", (0, 0, 2.78), (0.98, 0.88, 0.22), m["warm"])
    add_box("SkyLobbySlabTop", (0, 0, 2.91), (1.12, 1.02, 0.055), m["steel"])
    add_box("SkyLobbySlabBot", (0, 0, 2.65), (1.12, 1.02, 0.055), m["steel"])

    # Chamfered top crown, mechanical louver penthouse screen & twin slender fins
    add_box("CrownDeck", (0, 0, 5.34), (0.68, 0.62, 0.18), m["steel"])
    add_box("CrownSlant", (0, 0.08, 5.48), (0.64, 0.48, 0.18), m["glass_dark"], rot=(0.32, 0, 0))
    add_box("MechPenthouse", (0, -0.08, 5.50), (0.40, 0.34, 0.24), m["concrete"])
    for lz in (5.44, 5.50, 5.56):
        add_box(f"MechLouver_{lz:.2f}", (0, 0.10, lz), (0.38, 0.02, 0.025), m["steel"])
    add_box("RoofSkylightTrim", (0, -0.08, 5.63), (0.28, 0.22, 0.04), m["glass"])
    add_cylinder("CrownFinL", (-0.12, -0.08, 5.78), 0.028, 0.01, 0.36, 10, m["steel"])
    add_cylinder("CrownFinR", (0.12, -0.08, 5.72), 0.024, 0.008, 0.28, 10, m["bronze"])

    # Small corner accent trees on podium terrace
    for tx, ty in ((-0.68, -0.58), (0.68, -0.58)):
        add_cylinder(f"PodTrunk_{tx}", (tx, ty, 0.52), 0.025, 0.02, 0.12, 8, m["trunk"])
        add_cylinder(f"PodCanopy_{tx}", (tx, ty, 0.62), 0.10, 0.04, 0.14, 10, m["tree"])

    export_glb("arch_supertall.glb")


def build_arch_glass_tower():
    """Modern angled-crown glass commercial tower (~3.6u tall)."""
    clear_scene()
    m = common_mats()

    # Stone base podium with warm recessed storefront
    add_box("BaseStone", (0, 0, 0.20), (1.58, 1.38, 0.40), m["limestone"])
    add_box("BaseArcade", (0, 0, 0.17), (1.48, 1.41, 0.26), m["warm"])
    add_box("Canopy", (0, 0.74, 0.31), (1.20, 0.22, 0.04), m["steel"])
    add_box("BaseTerrace", (0, 0, 0.415), (1.48, 1.28, 0.03), m["green_roof"])

    # Main curtain-wall glass volume
    add_box("MainGlass", (0, -0.02, 1.88), (1.18, 0.98, 2.94), m["glass"])
    # Side recessed limestone fin core
    add_box("SideCore", (0.56, -0.02, 1.92), (0.20, 0.72, 3.04), m["concrete"])

    # Horizontal spandrel bands
    for z in (0.78, 1.18, 1.58, 1.98, 2.38, 2.78, 3.18):
        add_box(f"Spandrel_{z:.2f}", (0, -0.02, z), (1.22, 1.02, 0.05), m["steel"])

    # Dark steel curtain-wall mullions
    for sx in (-0.48, -0.24, 0.0, 0.24, 0.48):
        for sy in (-0.515, 0.475):
            add_box(f"MulF_{sx}_{sy}", (sx, sy, 1.88), (0.038, 0.035, 2.96), m["steel"])

    # Exterior vertical aluminum shading fins along main curtain wall
    for sx in (-0.54, -0.36, -0.18, 0.0, 0.18, 0.36, 0.54):
        add_box(f"ShadeFinF_{sx:.2f}", (sx, 0.505, 1.88), (0.022, 0.065, 2.92), m["bronze"])
        add_box(f"ShadeFinB_{sx:.2f}", (sx, -0.545, 1.88), (0.022, 0.065, 2.92), m["bronze"])
    # Cantilevered entrance canopy structural ribs
    for rx in (-0.46, -0.15, 0.15, 0.46):
        add_box(f"CanopyRib_{rx:.2f}", (rx, 0.74, 0.33), (0.03, 0.24, 0.03), m["steel"])

    # Angled crown & rooftop HVAC units inside louvered mechanical screen
    add_box("CrownParapet", (0, -0.02, 3.44), (1.22, 1.02, 0.16), m["steel"])
    add_box("CrownAngle", (-0.08, -0.02, 3.58), (0.98, 0.94, 0.18), m["glass_dark"], rot=(0, -0.18, 0))
    add_box("HVACScreen", (0.24, -0.10, 3.60), (0.48, 0.42, 0.20), m["concrete"])
    for lz in (3.54, 3.60, 3.66):
        add_box(f"HVACLouver_{lz:.2f}", (0.24, 0.12, lz), (0.46, 0.02, 0.025), m["steel"])
    add_box("HVACUnit1", (0.16, -0.12, 3.62), (0.18, 0.16, 0.14), m["steel"])
    add_box("HVACUnit2", (0.34, -0.04, 3.62), (0.14, 0.14, 0.14), m["steel"])

    export_glb("arch_glass_tower.glb")


def build_arch_residential_tower():
    """Contemporary stepped residential tower (~2.6u tall) with balcony ledges & green roof."""
    clear_scene()
    m = common_mats()

    # Ground podium with warm lobby
    add_box("BasePlinth", (0, 0, 0.16), (1.56, 1.32, 0.32), m["concrete"])
    add_box("BaseLobby", (0, 0, 0.14), (1.46, 1.34, 0.20), m["warm"])
    add_box("BaseEntryCanopy", (0, 0.72, 0.25), (0.64, 0.20, 0.035), m["bronze"])

    # Lower broad block (0.32 -> 1.62)
    add_box("LowerCore", (0, -0.02, 0.97), (1.28, 0.98, 1.30), m["limestone"])
    add_box("LowerWin", (0, -0.02, 0.97), (1.20, 1.00, 1.18), m["glass_dark"])

    # Upper stepped block (1.62 -> 2.48)
    add_box("UpperCore", (-0.12, -0.04, 2.05), (0.98, 0.86, 0.86), m["limestone"])
    add_box("UpperWin", (-0.12, -0.04, 2.05), (0.90, 0.88, 0.74), m["glass_dark"])

    # Recessed concrete balcony ledges, bronze frames & vertical apartment divider walls
    for z in (0.62, 0.94, 1.26, 1.58):
        add_box(f"BalcL_{z:.2f}", (0, -0.02, z), (1.36, 1.08, 0.055), m["limestone"])
        add_box(f"RailL_{z:.2f}", (0, -0.02, z + 0.065), (1.34, 1.06, 0.065), m["bronze"])
    for dx in (-0.32, 0.32):
        add_box(f"BalcDiv_{dx:.2f}", (dx, 0.50, 1.12), (0.045, 0.10, 0.98), m["limestone"])
        add_box(f"BalcDivB_{dx:.2f}", (dx, -0.54, 1.12), (0.045, 0.10, 0.98), m["limestone"])
    # Warm recessed lobby stone piers
    for px in (-0.56, -0.18, 0.18, 0.56):
        add_box(f"LobbyPier_{px:.2f}", (px, 0.66, 0.16), (0.08, 0.08, 0.30), m["stone_warm"])
    for z in (1.92, 2.22, 2.48):
        add_box(f"BalcU_{z:.2f}", (-0.12, -0.04, z), (1.06, 0.94, 0.05), m["limestone"])

    # Vertical bronze window mullions
    for sx in (-0.42, -0.14, 0.14, 0.42):
        for sy in (-0.51, 0.47):
            add_box(f"ResMul_{sx}_{sy}", (sx, sy, 0.97), (0.045, 0.04, 1.30), m["bronze"])

    # Green terrace roofs (stepped + upper) & rooftop pergola terrace
    add_box("StepGreenRoof", (0.46, -0.02, 1.635), (0.34, 0.92, 0.04), m["green_roof"])
    add_box("TopGreenRoof", (-0.12, -0.04, 2.52), (0.92, 0.80, 0.04), m["green_roof"])
    add_box("TopParapet", (-0.12, -0.04, 2.54), (0.98, 0.86, 0.05), m["concrete"])
    add_box("TopMech", (-0.36, -0.22, 2.61), (0.30, 0.28, 0.14), m["steel"])
    for py in (-0.18, 0.0, 0.18):
        add_box(f"PergolaBeam_{py:.2f}", (0.14, py, 2.66), (0.36, 0.03, 0.025), m["bronze"])
    for px in (-0.02, 0.30):
        for py in (-0.20, 0.20):
            add_box(f"PergolaPost_{px}_{py}", (px, py, 2.59), (0.03, 0.03, 0.14), m["bronze"])

    # Tiny rooftop planter trees
    for tx, ty, tz in ((0.46, 0.22, 1.72), (0.46, -0.22, 1.72), (0.14, 0.14, 2.60)):
        add_cylinder(f"RTTrunk_{tx}_{ty}", (tx, ty, tz), 0.022, 0.018, 0.10, 8, m["trunk"])
        add_cylinder(f"RTLeaf_{tx}_{ty}", (tx, ty, tz + 0.09), 0.09, 0.035, 0.13, 10, m["tree"])

    export_glb("arch_residential_tower.glb")


def build_arch_courtyard_mall():
    """Contemporary square courtyard commercial complex (hollow landscaped courtyard, green roof)."""
    clear_scene()
    m = common_mats()

    # Ground paved courtyard floor & central stone reflecting pool
    add_box("CourtyardFloor", (0, 0, 0.05), (1.76, 1.76, 0.10), m["limestone"])
    # Inner landscaped park garden
    add_box("CourtyardLawn", (0, 0, 0.11), (0.82, 0.82, 0.03), m["green_roof"])
    add_box("CourtyardPathX", (0, 0, 0.128), (0.88, 0.16, 0.015), m["concrete"])
    add_box("CourtyardPathY", (0, 0, 0.128), (0.16, 0.88, 0.015), m["concrete"])
    add_box("ReflectingRim", (0, 0, 0.142), (0.38, 0.38, 0.04), m["limestone"])
    add_box("ReflectingPool", (0, 0, 0.156), (0.30, 0.30, 0.024), m["glass"])

    # 4 enclosing wings forming hollow courtyard square
    wing_specs = [
        ("WingN", (0, -0.66, 0.44), (1.72, 0.40, 0.68)),
        ("WingS", (0, 0.66, 0.44), (1.72, 0.40, 0.68)),
        ("WingW", (-0.66, 0, 0.44), (0.40, 0.94, 0.68)),
        ("WingE", (0.66, 0, 0.44), (0.40, 0.94, 0.68)),
    ]
    for name, loc, sc in wing_specs:
        add_box(name, loc, sc, m["concrete"])
        # Warm illuminated ground-floor retail arcade band
        add_box(f"{name}_Arcade", (loc[0], loc[1], 0.22), (sc[0] + 0.02, sc[1] + 0.02, 0.20), m["warm"])
        # Upper glass strip
        add_box(f"{name}_Glass", (loc[0], loc[1], 0.56), (sc[0] + 0.015, sc[1] + 0.015, 0.24), m["glass"])
        # Green roof deck on top of each wing
        add_box(f"{name}_Green", (loc[0], loc[1], 0.80), (sc[0] - 0.10, sc[1] - 0.10, 0.04), m["green_roof"])
    # Rooftop glass skylight lanterns on north & south wings + storefront canopies
    for sy in (-0.66, 0.66):
        add_box(f"Skylight_{sy:.2f}", (0, sy, 0.84), (0.76, 0.18, 0.07), m["glass_dark"])
    add_box("CanopyFront", (0, 0.90, 0.32), (1.36, 0.14, 0.03), m["bronze"])
    add_box("CanopyBack", (0, -0.90, 0.32), (1.36, 0.14, 0.03), m["bronze"])

    # Dark steel roof cornice trim
    for name, loc, sc in wing_specs:
        add_box(f"{name}_Trim", (loc[0], loc[1], 0.785), (sc[0] + 0.02, sc[1] + 0.02, 0.03), m["steel"])

    # Corner glass entrance atrium accent
    add_box("EntryAtrium", (0, 0.86, 0.26), (0.58, 0.12, 0.30), m["steel"])

    # Courtyard trees
    for tx, ty in ((-0.24, -0.24), (0.24, -0.24), (-0.24, 0.24), (0.24, 0.24)):
        add_cylinder(f"CTTrunk_{tx}_{ty}", (tx, ty, 0.20), 0.024, 0.018, 0.16, 8, m["trunk"])
        add_cylinder(f"CTCanopy_{tx}_{ty}", (tx, ty, 0.34), 0.12, 0.045, 0.18, 10, m["tree"])

    export_glb("arch_courtyard_mall.glb")


def build_arch_industrial_hub():
    """Clean-tech modern industrial/logistics complex (sawtooth skylights, loading bays, solar array)."""
    clear_scene()
    m = common_mats()

    # Concrete apron pad
    add_box("ApronPad", (0, 0, 0.06), (1.76, 1.48, 0.12), m["concrete"])
    # Main warehouse hall
    add_box("MainHall", (-0.12, -0.06, 0.48), (1.42, 1.12, 0.72), m["limestone"])
    # Steel framing band
    add_box("HallBand", (-0.12, -0.06, 0.84), (1.46, 1.16, 0.08), m["steel"])

    # 3 sawtooth skylight roof bays
    for i, sx in enumerate((-0.56, -0.12, 0.32)):
        add_box(f"Sawtooth_{i}", (sx, -0.06, 0.98), (0.38, 1.08, 0.20), m["concrete"], rot=(0, -0.28, 0))
        add_box(f"SawGlass_{i}", (sx + 0.14, -0.06, 0.98), (0.04, 1.02, 0.18), m["glass"])

    # Solar panel array on side roof extension
    add_box("OfficeWing", (0.64, -0.14, 0.56), (0.36, 0.88, 0.88), m["steel"])
    add_box("OfficeGlass", (0.66, -0.14, 0.62), (0.38, 0.74, 0.42), m["glass_dark"])
    for sy in (-0.36, -0.14, 0.08):
        add_box(f"Solar_{sy:.2f}", (0.64, sy, 1.03), (0.28, 0.18, 0.03), m["solar"], rot=(0, -0.24, 0))

    # 4 recessed concrete loading bays along the front
    for bx in (-0.60, -0.28, 0.04, 0.36):
        add_box(f"Bay_{bx:.2f}", (bx, 0.51, 0.28), (0.22, 0.06, 0.30), m["steel"])
        add_box(f"BayCanopy_{bx:.2f}", (bx, 0.59, 0.45), (0.24, 0.14, 0.03), m["bronze"])

    # Clean cylindrical storage/filter silos at rear corner
    for sy in (-0.42, -0.12):
        add_cylinder(f"Silo_{sy:.2f}", (-0.72, sy, 0.48), 0.12, 0.12, 0.72, 16, m["concrete"])
        add_cylinder(f"SiloCap_{sy:.2f}", (-0.72, sy, 0.86), 0.125, 0.04, 0.08, 16, m["steel"])

    export_glb("arch_industrial_hub.glb")


def build_arch_transit_hub():
    """Sleek curved steel-and-glass modern transit canopy station with warm illuminated concourse."""
    clear_scene()
    m = common_mats()

    # Raised station platform deck
    add_box("PlatformDeck", (0, 0, 0.10), (1.84, 1.18, 0.20), m["concrete"])
    # Warm illuminated inner concourse volume
    add_box("ConcourseCore", (0, 0, 0.36), (1.28, 0.68, 0.32), m["warm"])
    add_box("ConcourseFrame", (0, 0, 0.36), (1.32, 0.72, 0.28), m["glass_dark"])

    # Segmented curved steel-and-glass canopy arch spanning the platform
    segs = 7
    for i in range(segs):
        t = (i / (segs - 1)) - 0.5
        y = t * 1.12
        z = 0.76 + math.cos(t * math.pi) * 0.26
        pitch = -t * 0.78
        add_box(f"CanopyGlass_{i}", (0, y, z), (1.76, 0.22, 0.04), m["glass"], rot=(pitch, 0, 0))
        if i in (0, 3, 6):
            add_box(f"CanopyRib_{i}", (0, y, z + 0.015), (1.80, 0.05, 0.06), m["steel"], rot=(pitch, 0, 0))

    # Structural steel support ribs at both ends and center
    for rx in (-0.72, 0.0, 0.72):
        for ry in (-0.48, 0.48):
            add_box(f"Pillar_{rx}_{ry}", (rx, ry, 0.48), (0.06, 0.06, 0.62), m["steel"])

    export_glb("arch_transit_hub.glb")


def build_arch_stepped_tower():
    """Modernist stepped limestone-and-glass tower (~4.3u tall) with bronze mullions & setback terraces."""
    clear_scene()
    m = common_mats()

    # Stone plinth, articulated colonnade piers & recessed warm lobby
    add_box("PlinthBase", (0, 0, 0.22), (1.64, 1.46, 0.44), m["stone_warm"])
    add_box("LobbyGlass", (0, 0, 0.19), (1.52, 1.38, 0.30), m["warm"])
    for px in (-0.68, -0.34, 0.0, 0.34, 0.68):
        add_box(f"ColPierF_{px:.2f}", (px, 0.72, 0.22), (0.09, 0.09, 0.42), m["limestone"])
        add_box(f"ColPierB_{px:.2f}", (px, -0.72, 0.22), (0.09, 0.09, 0.42), m["limestone"])
    add_box("LobbyCanopy", (0, 0.78, 0.35), (1.06, 0.20, 0.045), m["bronze"])
    add_box("PlinthTerrace", (0, 0, 0.455), (1.56, 1.38, 0.03), m["green_roof"])

    # Tier 1: broad limestone & glass shaft (0.46 -> 1.98)
    add_box("Tier1Core", (0, -0.02, 1.22), (1.28, 1.12, 1.52), m["limestone"])
    add_box("Tier1Glass", (0, -0.02, 1.22), (1.20, 1.14, 1.38), m["glass"])
    for z in (0.82, 1.22, 1.62, 1.98):
        add_box(f"T1Band_{z:.2f}", (0, -0.02, z), (1.32, 1.16, 0.05), m["stone_warm"])
    for sx in (-0.44, -0.15, 0.15, 0.44):
        for sy in (-0.59, 0.55):
            add_box(f"T1Mul_{sx}_{sy}", (sx, sy, 1.22), (0.042, 0.038, 1.52), m["bronze"])
    add_box("T1RoofPlanter", (0, -0.02, 2.02), (1.26, 1.10, 0.04), m["green_roof"])

    # Tier 2: setback glass/stone shaft (2.04 -> 3.24)
    add_box("Tier2Core", (-0.06, -0.04, 2.64), (1.02, 0.90, 1.20), m["stone_warm"])
    add_box("Tier2Glass", (-0.06, -0.04, 2.64), (0.94, 0.92, 1.06), m["glass_dark"])
    for z in (2.38, 2.78, 3.18):
        add_box(f"T2Band_{z:.2f}", (-0.06, -0.04, z), (1.06, 0.94, 0.045), m["limestone"])
    for sx in (-0.36, -0.06, 0.24):
        for sy in (-0.50, 0.42):
            add_box(f"T2Mul_{sx}_{sy}", (sx, sy, 2.64), (0.036, 0.034, 1.20), m["bronze"])
    add_box("T2RoofPlanter", (-0.06, -0.04, 3.26), (0.98, 0.86, 0.04), m["green_roof"])
    # Glass balustrade railings along setback terrace
    add_box("BalusFront", (-0.06, 0.41, 2.08), (1.26, 0.025, 0.10), m["glass"])
    add_box("BalusBack", (-0.06, -0.49, 2.08), (1.26, 0.025, 0.10), m["glass"])

    # Tier 3: slender top tower (3.28 -> 4.02)
    add_box("Tier3Core", (-0.10, -0.06, 3.65), (0.76, 0.68, 0.74), m["limestone"])
    add_box("Tier3Glass", (-0.10, -0.06, 3.65), (0.68, 0.70, 0.62), m["glass"])
    add_box("CrownParapet", (-0.10, -0.06, 4.06), (0.80, 0.72, 0.10), m["steel"])
    add_box("CrownBronzeTrim", (-0.10, -0.06, 4.00), (0.82, 0.74, 0.03), m["bronze"])
    add_box("CrownPenthouse", (-0.14, -0.08, 4.18), (0.42, 0.36, 0.16), m["concrete"])
    for ly in (-0.22, -0.08, 0.06):
        add_box(f"RoofPerg_{ly:.2f}", (0.14, ly, 4.16), (0.24, 0.025, 0.025), m["bronze"])
    add_cylinder("CrownSpire", (-0.14, -0.08, 4.38), 0.03, 0.01, 0.30, 10, m["steel"])

    # Small terrace shrubs on Tier 1 setbacks
    for tx, ty in ((0.52, -0.34), (0.52, 0.28), (-0.58, 0.36)):
        add_cylinder(f"STTrunk_{tx}_{ty}", (tx, ty, 2.08), 0.02, 0.016, 0.10, 8, m["trunk"])
        add_cylinder(f"STLeaf_{tx}_{ty}", (tx, ty, 2.16), 0.085, 0.03, 0.12, 10, m["tree"])

    export_glb("arch_stepped_tower.glb")


def build_arch_midrise_block():
    """Street-aligned L-shaped mixed-use urban block (~1.65u tall, wide 2.1x1.35 footprint)."""
    clear_scene()
    m = common_mats()

    # Ground paved base apron
    add_box("BlockApron", (0, 0, 0.05), (2.10, 1.35, 0.10), m["concrete"])
    # L-shaped courtyard corner terrace lawn
    add_box("InnerGarden", (0.52, 0.22, 0.115), (0.78, 0.66, 0.03), m["green_roof"])
    add_cylinder("BlockTreeTrunk", (0.56, 0.22, 0.22), 0.026, 0.02, 0.20, 8, m["trunk"])
    add_cylinder("BlockTreeLeaf", (0.56, 0.22, 0.38), 0.14, 0.05, 0.22, 10, m["tree"])

    # Main street-facing wing (along back/north side: 2.02 x 0.64)
    add_box("MainWing", (0, -0.32, 0.80), (2.02, 0.64, 1.40), m["stone_warm"])
    add_box("MainArcade", (0, -0.32, 0.24), (2.04, 0.66, 0.28), m["warm"])
    add_box("MainCanopy", (0, -0.68, 0.38), (1.88, 0.16, 0.04), m["steel"])
    for z in (0.68, 1.02, 1.36):
        add_box(f"MainWin_{z:.2f}", (0, -0.32, z), (1.96, 0.67, 0.19), m["glass_dark"])
        add_box(f"MainLedge_{z:.2f}", (0, -0.32, z - 0.12), (2.06, 0.70, 0.045), m["limestone"])
    for sx in (-0.72, -0.36, 0.0, 0.36, 0.72):
        add_box(f"MainMul_{sx:.2f}", (sx, -0.32, 0.96), (0.045, 0.68, 1.06), m["stone_warm"])
        add_box(f"ShopPilaster_{sx:.2f}", (sx, -0.65, 0.24), (0.075, 0.06, 0.30), m["limestone"])
    for ax in (-0.54, 0.0, 0.54):
        add_box(f"RetailAwning_{ax:.2f}", (ax, -0.70, 0.35), (0.40, 0.14, 0.03), m["bronze"])
    add_box("MainCornice", (0, -0.32, 1.52), (2.08, 0.70, 0.07), m["steel"])
    add_box("MainGreenRoof", (0.28, -0.32, 1.565), (1.16, 0.52, 0.04), m["green_roof"])
    add_box("MainSkylight", (0.28, -0.32, 1.60), (0.48, 0.24, 0.06), m["glass"])
    add_box("MainSolar", (0.72, -0.32, 1.60), (0.28, 0.36, 0.03), m["solar"], rot=(0, -0.22, 0))
    add_box("MainHVAC", (-0.64, -0.32, 1.62), (0.46, 0.38, 0.15), m["concrete"])

    # Side L-wing (west side: 0.68 x 0.66)
    add_box("SideWing", (-0.67, 0.30, 0.66), (0.68, 0.66, 1.12), m["limestone"])
    add_box("SideArcade", (-0.67, 0.30, 0.24), (0.70, 0.68, 0.28), m["warm"])
    for z in (0.62, 0.94):
        add_box(f"SideWin_{z:.2f}", (-0.67, 0.30, z), (0.71, 0.58, 0.18), m["glass"])
        add_box(f"SideLedge_{z:.2f}", (-0.67, 0.30, z - 0.11), (0.73, 0.68, 0.04), m["concrete"])
    add_box("SideCornice", (-0.67, 0.30, 1.24), (0.72, 0.70, 0.06), m["steel"])
    add_box("SideGreenRoof", (-0.67, 0.30, 1.28), (0.58, 0.56, 0.04), m["green_roof"])

    # Small front entrance canopy on corner retail
    add_box("CornerCanopy", (-0.28, 0.32, 0.37), (0.14, 0.54, 0.04), m["bronze"])

    export_glb("arch_midrise_block.glb")


def build_arch_park_pavilion():
    """Modern glass-and-timber urban park conservatory/pavilion (~1.1u tall, 1.5x1.1 footprint)."""
    clear_scene()
    m = common_mats()

    # Stepped limestone plinth
    add_box("PavPlinth1", (0, 0, 0.05), (1.50, 1.10, 0.10), m["limestone"])
    add_box("PavPlinth2", (0, 0, 0.13), (1.36, 0.96, 0.06), m["concrete"])

    # Warm glazed interior conservatory volume
    add_box("PavCore", (0, 0, 0.44), (0.98, 0.64, 0.56), m["warm"])
    add_box("PavGlass", (0, 0, 0.44), (1.02, 0.68, 0.50), m["glass"])

    # Slender dark-steel colonnade columns around perimeter
    for cx in (-0.60, -0.20, 0.20, 0.60):
        for cy in (-0.42, 0.42):
            add_box(f"Col_{cx:.2f}_{cy:.2f}", (cx, cy, 0.46), (0.045, 0.045, 0.60), m["steel"])

    # Cantilevered overhanging roof with bronze fascia, rafters & green-roof planter strip
    add_box("PavRoofBase", (0, 0, 0.78), (1.54, 1.12, 0.07), m["bronze"])
    for rx in (-0.62, -0.31, 0.0, 0.31, 0.62):
        add_box(f"PavRafter_{rx:.2f}", (rx, 0, 0.73), (0.04, 1.08, 0.04), m["bronze"])
    add_box("PavRoofTop", (0, 0, 0.83), (1.48, 1.06, 0.05), m["concrete"])
    add_box("PavGreenStrip", (0, 0, 0.87), (1.16, 0.68, 0.05), m["green_roof"])
    add_box("PavSkylight", (0, 0, 0.92), (0.64, 0.34, 0.08), m["glass_dark"])

    # Built-in timber/stone bench ledges along front & back edges + subtle warm bollards
    add_box("BenchF", (0, 0.50, 0.21), (0.96, 0.12, 0.08), m["stone_warm"])
    add_box("BenchB", (0, -0.50, 0.21), (0.96, 0.12, 0.08), m["stone_warm"])
    for bx in (-0.68, 0.68):
        add_cylinder(f"PavBollard_{bx:.2f}", (bx, -0.46, 0.22), 0.028, 0.028, 0.18, 8, m["steel"])
        add_cylinder(f"PavBolGlow_{bx:.2f}", (bx, -0.46, 0.32), 0.024, 0.024, 0.04, 8, m["warm"])

    # Small corner accent planters
    for px in (-0.62, 0.62):
        add_box(f"Planter_{px:.2f}", (px, 0.44, 0.18), (0.18, 0.16, 0.12), m["stone_warm"])
        add_cylinder(f"PlanterLeaf_{px:.2f}", (px, 0.44, 0.28), 0.08, 0.03, 0.10, 8, m["tree"])

    export_glb("arch_park_pavilion.glb")


def build_arch_waterfront_plaza():
    """Low-profile terraced waterfront promenade pavilion (~0.85u tall, 1.9x0.95 footprint)."""
    clear_scene()
    m = common_mats()

    # Granite stepped terrace base
    add_box("WfBase", (0, 0, 0.06), (1.90, 0.95, 0.12), m["limestone"])
    add_box("WfStep", (0, 0.42, 0.03), (1.92, 0.20, 0.06), m["concrete"])

    # Two warm cafe/gallery kiosk volumes flanking an open central breezeway
    for side, sx in (("W", -0.56), ("E", 0.56)):
        add_box(f"WfWall_{side}", (sx, -0.06, 0.34), (0.68, 0.60, 0.44), m["stone_warm"])
        add_box(f"WfWarm_{side}", (sx, 0.25, 0.30), (0.58, 0.06, 0.32), m["warm"])
        add_box(f"WfGlass_{side}", (sx, 0.26, 0.32), (0.60, 0.04, 0.34), m["glass"])

    # Continuous cantilevered bronze-steel promenade canopy with exposed rafters
    add_box("WfCanopy", (0, -0.02, 0.60), (1.88, 0.88, 0.07), m["bronze"])
    for rx in (-0.76, -0.38, 0.0, 0.38, 0.76):
        add_box(f"WfRafter_{rx:.2f}", (rx, -0.02, 0.55), (0.04, 0.84, 0.035), m["bronze"])
    add_box("WfRoofTrim", (0, -0.02, 0.65), (1.90, 0.90, 0.04), m["steel"])
    add_box("WfGreenRoof", (0, -0.04, 0.69), (1.58, 0.62, 0.05), m["green_roof"])

    # Low front colonnade columns & warm promenade bollard lights
    for cx in (-0.86, -0.18, 0.18, 0.86):
        add_box(f"WfCol_{cx:.2f}", (cx, 0.34, 0.34), (0.045, 0.045, 0.46), m["steel"])
    for bx in (-0.82, 0.0, 0.82):
        add_cylinder(f"WfBol_{bx:.2f}", (bx, 0.42, 0.18), 0.026, 0.026, 0.16, 8, m["steel"])
        add_cylinder(f"WfBolGlow_{bx:.2f}", (bx, 0.42, 0.27), 0.022, 0.022, 0.04, 8, m["warm"])

    # Rooftop & promenade planters
    for tx in (-0.54, 0.0, 0.54):
        add_cylinder(f"WfTreeTr_{tx:.2f}", (tx, -0.04, 0.76), 0.02, 0.016, 0.10, 8, m["trunk"])
        add_cylinder(f"WfTreeLf_{tx:.2f}", (tx, -0.04, 0.84), 0.085, 0.03, 0.12, 10, m["tree"])

    export_glb("arch_waterfront_plaza.glb")


if __name__ == "__main__":
    build_arch_supertall()
    build_arch_glass_tower()
    build_arch_residential_tower()
    build_arch_courtyard_mall()
    build_arch_industrial_hub()
    build_arch_transit_hub()
    build_arch_stepped_tower()
    build_arch_midrise_block()
    build_arch_park_pavilion()
    build_arch_waterfront_plaza()
