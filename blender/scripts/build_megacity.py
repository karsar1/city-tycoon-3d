"""
CITY TYCOON 3D — Megacity Skyscraper & Commercial District Blender 5.3.1 Generator
Reuses helpers from build_assets.py to generate 6 detailed modern metropolis GLB models:
  1. mega_supertall.glb        — Downtown stepped glass supertall with warm lit bands, skydeck & twin spires
  2. mega_twin_towers.glb      — Financial district twin towers connected by an elevated glass skybridge
  3. mega_luxury_hotel.glb     — Grand tiered luxury hotel tower with rooftop infinity pool & gold canopy
  4. mega_business_center.glb  — Cantilevered corporate glass HQ with diagrid fins & sky-gardens
  5. mega_residential_tower.glb— Modern residential high-rise with warm balconies & rooftop pergola garden
  6. mega_mall_plaza.glb       — Commercial shopping galleria with vaulted glass atrium dome & awnings
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import build_assets as ba

# Ensure facade textures exist (generate only missing ones if needed)
for key in ("glass", "glass2", "deco", "cream2", "terra", "blue", "stone", "shop", "shop2", "tower"):
    ba.facade_png(key)


def build_mega_supertall():
    """Downtown flagship stepped glass supertall with sky-terrace, warm lit bands, helipad & spires."""
    ba.clear_scene()
    steel = ba.mat("MegaSteel", "#31475E", 0.3, 0.72)
    glass_lit = ba.mat("MegaGlow", "#FFE6A6", 0.18, 0.05, "#FFD984", 0.95)
    trim = ba.mat("MegaTrim", "#DCE6F2", 0.38, 0.35)
    roof = ba.mat("MegaRoof", "#4C5E73", 0.62)
    green = ba.mat("SkyGarden", "#5CA862", 0.78)
    heli = ba.mat("Helipad", "#3E4C5E", 0.72)
    pad_yellow = ba.mat("HeliMark", "#F2C14E", 0.45)

    # Grand double-height lobby podium
    ba.fbox("Podium", 1.56, 1.42, 0.56, 1, 5, 4, "shop2", roof, 0, 0, 0)
    ba.B("PodiumCap", 1.66, 1.52, 0.06, 0, 0, 0.56, trim, 0.015)

    # Lower glass tower shaft
    ba.fbox("BaseShaft", 1.24, 1.12, 1.9, 8, 5, 4, "glass", roof, 0, 0, 0.62)
    # Corner structural steel fins
    for sx in (-0.63, 0.63):
        for sy in (-0.57, 0.57):
            ba.B(f"FinL{sx}{sy}", 0.07, 0.07, 2.0, sx, sy, 0.56, steel, 0.01)

    # Illuminated sky-lobby waist band
    ba.B("SkyLobby", 1.28, 1.16, 0.13, 0, 0, 2.52, glass_lit, 0.015)
    ba.B("Terrace1", 1.32, 1.2, 0.05, 0, 0, 2.65, trim, 0.01)
    ba.B("Garden1", 0.36, 1.05, 0.03, -0.45, 0, 2.7, green)

    # Mid setback tower
    ba.fbox("MidShaft", 0.96, 0.88, 1.35, 6, 4, 3, "glass2", roof, 0.06, 0, 2.7)
    for sx in (-0.42, 0.54):
        ba.B(f"FinM{sx}", 0.05, 0.92, 1.35, sx, 0, 2.7, steel, 0.01)

    # Crown illuminated band + upper tapered penthouse
    ba.B("CrownGlow", 1.0, 0.92, 0.11, 0.06, 0, 4.05, glass_lit, 0.012)
    ba.B("CrownCap", 1.04, 0.96, 0.06, 0.06, 0, 4.16, trim, 0.012)
    ba.frustum("Taper", 0.88, 0.8, 0.56, 0.5, 0.58, 0.06, 0, 4.22, steel, True)
    ba.B("CrownTop", 0.62, 0.56, 0.06, 0.06, 0, 4.8, trim, 0.012)

    # Helipad deck on rooftop
    ba.C("HeliPad", 0.22, 0.22, 0.03, 0.06, 0, 4.86, heli, 20)
    ba.torus("HeliRing", 0.17, 0.015, (0.06, 0, 4.89), pad_yellow, 20, 6)

    # Twin architectural spires
    for ox in (-0.18, 0.3):
        ba.C(f"Spire{ox}", 0.025, 0.006, 0.82, ox, -0.18, 4.86, trim, 10)
        ba.sph(f"Beacon{ox}", 0.03, (ox, -0.18, 5.7), ba.mat("Beacon", "#FF5C5C", 0.2, 0, "#FF4545", 1.8), segs=10, rings=8)

    ba.finalize_and_export("mega_supertall")


def build_mega_twin_towers():
    """Financial District twin sleek skyscrapers connected by an elevated glass skybridge."""
    ba.clear_scene()
    steel = ba.mat("TwinSteel", "#273A52", 0.28, 0.78)
    gold = ba.mat("TwinGold", "#E0B652", 0.28, 0.72)
    lit = ba.mat("TwinLit", "#FFE7AA", 0.18, 0.05, "#FFDA80", 0.85)
    roof = ba.mat("TwinRoof", "#58677A", 0.65)
    stone = ba.mat("TwinStone", "#E6DFD2", 0.58)
    bridge_glass = ba.mat("BridgeGlass", "#9ED9F7", 0.12, 0.35)

    # Shared marble corporate podium
    ba.B("Base", 1.98, 1.18, 0.14, 0, 0, 0, stone, 0.02)
    ba.fbox("Podium", 1.86, 1.06, 0.42, 1, 6, 3, "stone", roof, 0, 0, 0.14)
    ba.B("PodiumBand", 1.92, 1.12, 0.06, 0, 0, 0.56, gold, 0.012)

    # Left & Right Towers
    for idx, (tx, th) in enumerate(((-0.56, 3.25), (0.56, 2.85))):
        ba.fbox(f"Tower{idx}", 0.68, 0.84, th, 10 if idx == 0 else 9, 3, 4, "glass" if idx == 0 else "glass2", roof, tx, 0, 0.62)
        ba.B(f"BandMid{idx}", 0.72, 0.88, 0.09, tx, 0, 0.62 + th * 0.52, lit, 0.01)
        ba.B(f"Crown{idx}", 0.74, 0.9, 0.1, tx, 0, 0.62 + th, steel, 0.015)
        ba.B(f"CrownLit{idx}", 0.72, 0.88, 0.06, tx, 0, 0.62 + th + 0.1, gold, 0.01)
        ba.frustum(f"Cap{idx}", 0.62, 0.78, 0.28, 0.36, 0.32, tx, 0, 0.62 + th + 0.16, steel)
        ba.C(f"Antenna{idx}", 0.018, 0.005, 0.48, tx, 0, 0.62 + th + 0.48, gold, 8)

    # Elevated Glass Skybridge joining both towers
    ba.B("BridgeFloor", 0.52, 0.44, 0.06, 0, 0, 2.38, steel, 0.01)
    ba.B("BridgeBody", 0.52, 0.38, 0.26, 0, 0, 2.44, bridge_glass, 0.01)
    ba.B("BridgeRoof", 0.52, 0.44, 0.05, 0, 0, 2.7, steel, 0.01)
    for ox in (-0.16, 0, 0.16):
        ba.B(f"BridgeRib{ox}", 0.025, 0.41, 0.28, ox, 0, 2.43, gold)

    # Front grand entrance canopy
    ba.B("Canopy", 0.78, 0.26, 0.05, 0, -0.64, 0.34, gold, 0.01)
    for sx in (-0.32, 0.32):
        ba.C(f"Col{sx}", 0.022, 0.022, 0.2, sx, -0.72, 0.14, gold, 10)

    ba.finalize_and_export("mega_twin_towers")


def build_mega_luxury_hotel():
    """Grand luxury tower hotel with rooftop infinity pool, gold porte-cochere & balconies."""
    ba.clear_scene()
    cream = ba.mat("LuxCream", "#F7EFE0", 0.45)
    gold = ba.mat("LuxGold", "#E6B84C", 0.24, 0.78)
    glass = ba.mat("LuxPool", "#4EC0E8", 0.1, 0.18)
    lit = ba.mat("LuxGlow", "#FFE6A0", 0.18, 0.04, "#FFD775", 0.9)
    teal = ba.mat("LuxAccent", "#2F7F78", 0.42)
    red = ba.mat("LuxCarpet", "#C94444", 0.7)

    # Podium with carpet entrance
    ba.B("Podium", 1.56, 1.24, 0.24, 0, 0, 0, cream, 0.025)
    ba.B("Carpet", 0.34, 0.38, 0.02, 0, -0.72, 0.0, red)
    ba.fbox("Lobby", 1.44, 1.12, 0.56, 2, 5, 4, "deco", cream, 0, 0, 0.24)
    ba.B("LobbyTrim", 1.52, 1.2, 0.07, 0, 0, 0.8, gold, 0.015)

    # Grand porte-cochere canopy
    ba.B("Canopy", 0.76, 0.38, 0.07, 0, -0.75, 0.48, gold, 0.015)
    for sx in (-0.32, 0.32):
        ba.C(f"CanPost{sx}", 0.028, 0.028, 0.24, sx, -0.88, 0.24, gold, 12)

    # Stepped residential/hotel tower tiers with balconies
    ba.fbox("Tier1", 1.22, 0.94, 1.35, 5, 5, 3, "deco", cream, 0, 0, 0.87)
    for fl in (1.28, 1.72, 2.12):
        ba.B(f"Balc{fl}", 1.3, 1.0, 0.035, 0, 0, fl, gold, 0.008)
    ba.B("Tier1Cap", 1.32, 1.04, 0.07, 0, 0, 2.22, cream, 0.012)

    # Rooftop infinity pool deck on side setback
    ba.B("PoolDeck", 0.42, 0.78, 0.04, 0.42, 0, 2.29, teal)
    ba.B("PoolWater", 0.32, 0.66, 0.025, 0.42, 0, 2.33, glass)

    # Upper luxury suite tower
    ba.fbox("Tier2", 0.86, 0.74, 1.08, 4, 4, 3, "cream2", cream, -0.1, 0, 2.29)
    ba.B("CrownGlow", 0.92, 0.8, 0.09, -0.1, 0, 3.37, lit, 0.012)
    ba.B("CrownGold", 0.96, 0.84, 0.07, -0.1, 0, 3.46, gold, 0.015)
    ba.frustum("CrownRoof", 0.84, 0.72, 0.36, 0.28, 0.34, -0.1, 0, 3.53, teal)
    ba.C("Finial", 0.022, 0.006, 0.38, -0.1, 0, 3.87, gold, 10)

    ba.finalize_and_export("mega_luxury_hotel")


def build_mega_business_center():
    """Contemporary cantilevered corporate glass HQ with green sky-gardens & steel fins."""
    ba.clear_scene()
    frame = ba.mat("BizFrame", "#E8EEF5", 0.44, 0.18)
    steel = ba.mat("BizSteel", "#2F4858", 0.34, 0.68)
    green = ba.mat("BizGreen", "#5DB365", 0.78)
    roof = ba.mat("BizRoof", "#6E7F91", 0.65)
    lit = ba.mat("BizLit", "#FFE9AC", 0.18, 0.04, "#FFDC85", 0.82)

    ba.B("Plaza", 1.72, 1.38, 0.1, 0, 0, 0, frame, 0.02)
    ba.fbox("Core", 1.18, 0.96, 1.12, 4, 4, 3, "glass2", roof, -0.12, 0, 0.1)
    # Cantilevered upper box shifted East
    ba.B("Slab1", 1.48, 1.08, 0.07, 0.08, 0, 1.22, frame, 0.012)
    ba.fbox("Upper", 1.42, 0.98, 1.18, 5, 5, 3, "glass", roof, 0.08, 0, 1.29)
    # Diagonal accent support struts beneath cantilever
    ba.B("StrutA", 0.06, 0.06, 1.18, 0.62, -0.36, 0.08, steel, rot=(0, -0.22, 0))
    ba.B("StrutB", 0.06, 0.06, 1.18, 0.62, 0.36, 0.08, steel, rot=(0, -0.22, 0))
    # Top sky-garden setback
    ba.B("Slab2", 1.5, 1.06, 0.06, 0.08, 0, 2.47, frame, 0.012)
    ba.fbox("Pent", 0.94, 0.76, 0.62, 2, 4, 3, "glass2", roof, -0.12, 0, 2.53)
    ba.B("PentGlow", 0.98, 0.8, 0.07, -0.12, 0, 3.15, lit, 0.01)
    ba.B("GardenDeck", 0.44, 0.92, 0.04, 0.56, 0, 2.53, green)
    for sy in (-0.28, 0.0, 0.28):
        ba.ico(f"Bush{sy}", 0.09, (0.56, sy, 2.66), green, 1, 0.01, seed=int(abs(sy) * 100) + 2)
    # Vertical architectural mullions
    for ox in (-0.42, -0.14, 0.14, 0.42):
        ba.B(f"Fin{ox}", 0.03, 1.02, 1.18, 0.08 + ox, 0, 1.29, steel)

    ba.finalize_and_export("mega_business_center")


def build_mega_residential_tower():
    """Modern residential high-rise with warm terracotta/cream bands, balconies & rooftop pergola."""
    ba.clear_scene()
    cream = ba.mat("ResCream", "#FAF2E4", 0.56)
    terra = ba.mat("ResTerra", "#D17A5A", 0.55)
    wood = ba.mat("ResWood", "#8F5F3A", 0.68)
    green = ba.mat("ResGreen", "#60AE64", 0.78)
    roof = ba.mat("ResRoof", "#8D867C", 0.75)

    ba.fbox("Podium", 1.38, 1.18, 0.44, 1, 4, 3, "shop", roof, 0, 0, 0)
    ba.B("PodiumCap", 1.46, 1.26, 0.06, 0, 0, 0.44, cream, 0.012)
    ba.fbox("Main", 1.16, 0.98, 2.25, 7, 4, 3, "cream", roof, 0, 0, 0.5)

    # Warm terracotta corner spines
    for sx in (-0.59, 0.59):
        ba.B(f"Spine{sx}", 0.08, 1.02, 2.25, sx, 0, 0.5, terra, 0.01)

    # Sunlit cantilevered balconies alternating floors
    for i, z in enumerate((0.86, 1.22, 1.58, 1.94, 2.3)):
        ba.B(f"Balc{i}", 1.24, 0.16, 0.035, 0, -0.54, z, cream, 0.008)
        ba.B(f"BalcRail{i}", 1.22, 0.02, 0.08, 0, -0.61, z + 0.035, terra)
        if i % 2 == 0:
            ba.B(f"Planter{i}", 0.36, 0.07, 0.05, -0.32, -0.56, z + 0.035, green)

    ba.B("Cornice", 1.26, 1.08, 0.08, 0, 0, 2.75, terra, 0.015)
    # Rooftop garden & wooden pergola
    ba.B("RoofLawn", 1.0, 0.84, 0.03, 0, 0, 2.83, green)
    for sx in (-0.32, 0.32):
        for sy in (-0.24, 0.24):
            ba.B(f"PergPost{sx}{sy}", 0.035, 0.035, 0.3, sx, sy, 2.86, wood)
    for sy in (-0.24, -0.08, 0.08, 0.24):
        ba.B(f"PergBeam{sy}", 0.72, 0.035, 0.035, 0, sy, 3.16, wood)

    ba.finalize_and_export("mega_residential_tower")


def build_mega_mall_plaza():
    """Commercial district shopping galleria with vaulted glass atrium dome & colorful awnings."""
    ba.clear_scene()
    stone = ba.mat("MallStone", "#F2E9D8", 0.56)
    glass = ba.mat("MallAtrium", "#9AD8F4", 0.1, 0.28)
    teal = ba.mat("MallTeal", "#2F8A82", 0.42, 0.3)
    gold = ba.mat("MallGold", "#E6B84C", 0.28, 0.7)
    a1 = ba.mat("MallAwn1", "#DF6449", 0.48)
    a2 = ba.mat("MallAwn2", "#FAF4E8", 0.48)
    green = ba.mat("MallGreen", "#5CA862", 0.78)

    ba.B("Plinth", 1.98, 1.38, 0.1, 0, 0, 0, stone, 0.02)
    ba.fbox("Hall", 1.84, 1.24, 0.84, 2, 6, 4, "shop", stone, 0, 0, 0.1)
    ba.B("Cornice", 1.94, 1.34, 0.09, 0, 0, 0.94, teal, 0.015)
    ba.B("GoldTrim", 1.96, 1.36, 0.04, 0, 0, 1.03, gold, 0.01)

    # Vaulted glass skylight dome running along the galleria roof
    ba.dome("AtriumDome", 0.56, 0, 0, 1.04, glass, 28, 0.78)
    for k in range(3):
        ba.torus(f"Arch{k}", 0.56, 0.02, (0, 0, 1.04), gold, 24, 6, (math.pi / 2, 0, k * math.pi / 3))
    ba.sph("DomeCap", 0.06, (0, 0, 1.5), gold, segs=12, rings=8)

    # Colorful storefront awnings
    ba.awning("AwnL", 0.62, 0.24, -0.52, -0.62, 0.44, a1, a2, 5)
    ba.awning("AwnR", 0.62, 0.24, 0.52, -0.62, 0.44, a1, a2, 5)
    ba.B("MainDoor", 0.34, 0.04, 0.42, 0, -0.63, 0.1, glass, 0.008)
    ba.B("EntryCanopy", 0.46, 0.24, 0.05, 0, -0.72, 0.52, gold, 0.01)

    # Rooftop flanking planters
    for sx in (-0.7, 0.7):
        ba.B(f"Planter{sx}", 0.32, 0.72, 0.05, sx, 0, 1.07, green)
        ba.ico(f"Shrub{sx}", 0.11, (sx, 0, 1.2), green, 1, 0.01, seed=int(abs(sx) * 100))

    ba.finalize_and_export("mega_mall_plaza")


def main():
    print("=== CITY TYCOON 3D — MEGACITY ASSET BUILD ===")
    build_mega_supertall()
    build_mega_twin_towers()
    build_mega_luxury_hotel()
    build_mega_business_center()
    build_mega_residential_tower()
    build_mega_mall_plaza()
    print("=== MEGACITY GLBS COMPLETE ===")


if __name__ == "__main__":
    main()
