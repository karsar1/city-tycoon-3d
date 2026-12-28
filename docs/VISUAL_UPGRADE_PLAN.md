# Visual Upgrade Plan: City Tycoon 3D

Resume point: read the checklist at the bottom, continue at the first unchecked item.
Gameplay, economy, property positions, cards, UI, movement and saving are **out of scope and must not change**.

## Tooling

- Dev server: `npm run dev` (127.0.0.1:5173).
- Probe: `%LOCALAPPDATA%\Temp\opencode\pw\probe.cjs` (playwright-core + system Chrome, real GPU).
  `node probe.cjs <outDir> --tag=<name>` captures menu, setup, overview, iso, top, city, FPS and console.
- Baseline screenshots: `docs/shots/before_*.png`. Baseline FPS (High, 1600x900, GTX 1650): **34**.
- Baseline console: one D3D shader warning (X3595, harmless gradient-in-loop). No errors.

## Concrete visual problems (from `before_*.png` and code review)

1. **Outer metropolis is near-black.** `HorizonMetropolis` towers read as navy slabs. Causes:
   - the facade albedo is mostly dark window glass (`#2B3746` to `#627991`);
   - `metalness 0.28` on facade materials, so diffuse is reduced and the dim env map is reflected;
   - the key light comes from -X/-Z, so the camera-facing faces sit in shadow.

   Result: no depth or material read, and the board is not the focus either.
2. **Facade texture is stretched.** Boxes use 0..1 UVs per face, so every building has exactly 10x20 windows regardless of its size. Tall and short buildings get different window proportions.
3. **Skyline is monotone.** One facade texture, 4 layout templates, 5 box types, and the same roof treatment (slab plus a grey box). There are no rooftop details (water tanks, helipads, solar, parapets), no setback variety and no tower crowns.
4. **Ground and roads are dark and flat.** The 220x220 plane is `#37404E`. Roads are the same hue family, so blocks and streets lack separation. Road markings are unlit `MeshBasic` with transparency, which glows and does not sit in the asphalt.
5. **Lighting is flat and cold.** Hemisphere light 0.54, cool fills, and `NoToneMapping` plus a post ACES pass. Shadows are soft, but the key direction does not show building forms from the default camera. There is no warm and cool split.
6. **Canal is a flat saturated blue band** with no shore detail, foam or reflections. The harbor bridges are spiky and out of scale.
7. **Street furniture is thin.** Lamps are cylinder plus emissive sphere. There are no benches or bins on the outer blocks, trees are identical dodecahedron blobs, and the sidewalks lack curbs.
8. **Inner district:** prefabs are decent but small relative to the frame. Podium edges are hard and tinted lines float over them.

## Phases

### Phase 1: Render pipeline and lighting
- Raise exposure and lift the ambient/hemisphere balance, using a warmer key and a cooler sky fill.
- Move the key light so building faces seen from the default camera are lit.
- Fix the shadow frustum and bias for the larger lit area. Keep PCFSoft.
- Retune fog toward a warm haze so distance reads as atmosphere, not grey.
- Keep tone mapping applied exactly once (post ACES on medium/high/ultra).

### Phase 2: Outer metropolis materials and facades
- Lighten facade albedo, with warm stone, brick and glass families per district.
- World-scale facade UVs through `onBeforeCompile` on the instanced materials (cell size is constant in world units).
- Lower metalness to about 0.05 and use the roughness map only for glass panes.
- Lighten ground and sidewalk values to improve block versus street separation.

### Phase 3: Skyline variety and rooftops
- Add district-specific palettes and height profiles (downtown, residential, waterfront, park edge).
- Add rooftop detail instances: water tanks, AC units, parapet rim, helipad marks, solar panels, antenna masts.
- Tower crowns on tall buildings, and more setback variety.
- Use deterministic seeded placement only (no random drift between runs).

### Phase 4: Streets, parks and furniture
- Replace transparent basic road markings with lit, slightly raised decals.
- Add curbs, benches, bins and bollards on the outer blocks.
- Add tree species variety (conifer, round and tall columnar) as instanced meshes.
- Better lamp heads and warm emissive bulbs.

### Phase 5: Water and polish
- Canal: shore edge, depth gradient, subtle reflection tint and foam line.
- Tune post-processing (AO radius for the miniature scale, bloom threshold).
- Check all camera presets for clipping and silhouette quality.

### Phase 6: Verification
- Run the probe on every phase, compare before and after, and check FPS (target 30 or more on High).
- Run `npm run typecheck`, `npm test` and `npm run build`.
- Play a full flow: roll, move, buy, build, and check save/load. Confirm no console errors.

## Progress checklist

- [x] Inspect repo and capture baseline (screenshots, FPS, console)
- [x] Write this plan
- [x] Phase 1: pipeline and lighting
- [x] Phase 2: outer metropolis materials and facades
- [x] Phase 3: skyline variety and rooftops
- [x] Phase 4: streets, parks and furniture (curbs, benches, bins, bollards, lamp globes, 4 tree silhouettes, lit raised road decals; typecheck clean, 43 FPS, docs/shots/p4_*.png)
- [x] Phase 5: water and polish (shore-distance depth gradient, animated foam line, sky tint, wet-stone strips; AO radius 0.45/0.52, bloom threshold 1.15; typecheck clean, 46 FPS, docs/shots/p5_*.png)
- [ ] Phase 6: final verification and report

## Phase log

- Baseline: 34 FPS (High, 1600x900, GTX 1650). One benign shader warning.
- Phase 1: key light moved to [-19,30,20] (warm, 2.0) so camera-facing faces are lit; hemisphere 0.78, ambient 0.12, cool fill from behind; exposure 0.94в†’1.06; environmentIntensity 0.42в†’0.58; fog warmed `#E6DCCB` 66вЂ“170; sky sun disc synced. Shots `docs/shots/p1_*.png`, 42 FPS, same single warning.
- Phase 2: facade albedo lightened (warm stone frame `#E8E2D8`, sky-glass panes `#A9C0D6`вЂ“`#C4CBD2`); world-scale facade UVs via `onBeforeCompile` on shaft/upper instanced materials (tile 2.4Г—4.0 units); metalness 0.28/0.32в†’0.06, emissive warmer and stronger; warm palettes for facades, trims, podiums, foliage; ground `#37404E`в†’`#7E8896`, roads `#2E3744`в†’`#5F6A7A`, sidewalks `#E6DDD0`, park lawns `#82A06F`. Typecheck clean, `docs/shots/p2_*.png`, 44 FPS, same single warning.
- Phase 3: district palettes and height profiles (downtown glass, residential warm, park-edge, waterfront, outskirts); 12 deterministic landmark towers (up to 13.4 units) with stepped crowns, spires and masts; rooftop detail instances via seeded hash: parapet rims, HVAC blocks, water tanks, tilted solar panels, antenna masts; crown bands at setbacks; roof colour variations. Typecheck clean, docs/shots/p3_*.png, 51 FPS, same single warning.
