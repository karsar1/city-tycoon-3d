# CITY TYCOON 3D

An original, stylized, cross-platform 3D board game set in **Harborview Metropolis** — built with **TypeScript, React 18, Three.js, React Three Fiber, Drei, Vite, Blender 5.3.1, Capacitor (Android/iOS), and Electron (Windows PC)**.

---

## 1. Local Project Storage

The entire project is stored locally on your `D:` drive at:

```text
D:\Games\CityTycoon3D
```

*(Note: Windows restricts creating new directories directly at the root of `D:\` for non-elevated accounts, so the project is organized cleanly under `D:\Games\CityTycoon3D`, which is pure ASCII, space-free, writable, and easy to back up.)*

To keep disk usage safe on `C:\` (which has limited free space), `.npmrc` routes npm's cache to:

```text
D:\Games\CityTycoon3D\.build-cache\npm
```

### Folder Structure
```text
D:\Games\CityTycoon3D\
├── blender\
│   ├── scripts\build_assets.py   # Blender 5.3.1 Python generator for all 36 upgraded 3D assets + app icon
│   └── source\                   # Editable .blend source files (36 files)
├── design\concepts\              # 5 visual concept sheets (architecture, board, themes UI, textures, key art)
├── public\
│   ├── icon.png                  # Original City Tycoon 3D emblem
│   └── models\                   # Optimized .glb models exported from Blender 5.3.1 (36 files)
├── src\
│   ├── core\                     # Pure game rules, 40 spaces, cards, AI, economy, company catalog, board generator, timers logic, tests
│   ├── storage\                  # Versioned save/load system (checksums + JSON export/import), settings, local player profile
│   ├── platform\                 # Unified Web / Capacitor / Electron bridge + gamepad manager
│   ├── audio\                    # Offline Web Audio SFX & ambient marimba music synthesizer
│   ├── scene\                    # Unified board layout, 3D board, living central city, Blender GLBs, dice, tokens, dynamic camera
│   ├── state\                    # Turn choreography, animation pacing, AI turn driver, turn/trade timers, autosave hook
│   ├── ui\                       # Desktop HUD, dedicated Mobile thumb-zone HUD, theme/catalog builder, profile, all game modals
│   └── styles\theme.css          # Warm tactile daylight board-game design system
├── electron\                     # Standalone Windows desktop app shell & IPC save handlers
├── android\                      # Prepared & synced Capacitor Android project
├── ios\                          # Prepared & synced Capacitor iOS project
└── release\                      # Built Windows standalone executable & portable ZIP
```

---

## 2. How to Reopen in Antigravity

1. Open **Antigravity**.
2. Choose **Open Folder / Set Active Workspace**.
3. Select **`D:\Games\CityTycoon3D`**.

All source files, Blender `.blend` models, `.glb` exports, tests, Capacitor projects, and Electron packaging scripts are self-contained inside this folder.

---

## 3. How to Run the Web Version

Open PowerShell in `D:\Games\CityTycoon3D`:

```powershell
# Development server with hot reload
npm run dev

# Run unit & AI simulation tests
npm test

# Production build (outputs to dist/)
npm run build

# Preview production build locally
npm run preview
```

Then open `http://127.0.0.1:5173` (dev) or `http://127.0.0.1:4173` (preview) in any modern browser. The game runs fully offline after loading — no CDN fonts, no remote HDRIs, and no mandatory accounts.

---

## 4. How to Run & Rebuild the Windows Desktop App (Electron)

Why **Electron** instead of Tauri? Rust (`cargo`/`rustc`) and Visual Studio C++ Build Tools are not currently installed on this PC, and installing them would require over 6 GB on `C:\`. Electron packages the exact same shared codebase and Blender `.glb` assets into a standalone Windows executable with native file-system saves in `%APPDATA%\city-tycoon-3d\saves\`.

- **Built standalone executable:** `D:\Games\CityTycoon3D\release\win-unpacked\City Tycoon 3D.exe`
- **Portable ZIP archive:** `D:\Games\CityTycoon3D\release\City Tycoon 3D-1.0.0-win-x64.zip`
- Press **`F11`** (or use **Settings → Fullscreen**) to toggle fullscreen mode.
- To rebuild after making code or asset changes:

```powershell
$env:npm_config_cache = "D:\Games\CityTycoon3D\.build-cache\npm"
$env:ELECTRON_CACHE = "D:\Games\CityTycoon3D\.build-cache\electron"
$env:ELECTRON_BUILDER_CACHE = "D:\Games\CityTycoon3D\.build-cache\electron-builder"
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
$env:TEMP = "D:\Games\CityTycoon3D\.build-cache\temp"
$env:TMP = "D:\Games\CityTycoon3D\.build-cache\temp"
npm run desktop:build
```

---

## 5. How to Regenerate Blender 3D Assets

All 36 original 3D models (dice, house, hotel, 6 player tokens, landmark clock tower, 13 city buildings, 3 trees, bush, flowerbed, bench, gazebo, bus stop, street lamp, fountain, 4 vehicles) are generated via Blender 5.3.1 headless Python with generated facade textures:

```powershell
npm run assets:build
```

You can also open any `.blend` file inside `D:\Games\CityTycoon3D\blender\source\` directly in **Blender 5.3.1** to sculpt or customize it visually, then re-export it to `public\models\<name>.glb` (`Y-up`, `Apply Modifiers`).

---

## 6. How to Build & Sign Android / iOS (Capacitor)

Both native Capacitor shells are **generated and synced** with the built `dist/` assets:
- Android project: `D:\Games\CityTycoon3D\android\`
- iOS project: `D:\Games\CityTycoon3D\ios\`

After changing web/game code, resync both mobile projects:

```powershell
npm run mobile:sync
```

### External Requirements for Final Packages
- **Android (APK / AAB):** Install **Android Studio** (with Android SDK & JDK 17+) on a drive with sufficient free space, open `D:\Games\CityTycoon3D\android`, wait for Gradle sync, and build a Debug APK or signed Release Bundle (`.aab`) using your keystore.
- **iOS (IPA):** Requires a **Mac with Xcode** and an Apple Developer account. Copy `D:\Games\CityTycoon3D` to macOS, run `npm install && npm run mobile:sync`, open `ios/App/App.xcworkspace` in Xcode, configure signing & bundle ID (`com.citytycoon3d.game`), and archive for TestFlight / App Store.

---

## 5b. Gameplay Systems Added in the Visual & Catalog Upgrade

- **Turn Timer (default 45 s, configurable 30/45/60/90 s or Off in Settings):** countdown pill in the Desktop and Mobile HUD, amber ≤ 10 s, pulsing red ≤ 5 s. Pauses while the game is paused, while an AI player acts, while dice/token animations play and while a trade offer awaits an answer. Resets only when a new turn begins. When it expires the engine applies a safe, predictable default action — roll dice, decline the purchase (property goes to auction), pass an auction bid, acknowledge a card, settle/mortgage/sell or declare bankruptcy in debt resolution, end the turn — never an automatic purchase, bid or trade. A 10 s grace period is granted to resolve the follow-up decision.
- **Trade Response Timer (default 25 s, configurable 15/25/40 s):** independent of the turn timer. The incoming offer dialog shows a countdown bar, whether the offer will auto-reject at zero, and full inspection details (district, tier, list price, rents, buildings, mortgage state) for every offered and requested property. When it expires the engine applies `EXPIRE_TRADE`, restores the previous phase, logs the automatic rejection and notifies the initiator; an expired offer can never be accepted later.
- **Global Company Catalog (96 companies):** data-driven catalog in `src/core/companyCatalog.ts` — 7 world regions, 15 industries, 5 gameplay tiers (Starter, Standard, Premium, Elite, Legendary) with documented tier criteria, a transparent classification basis (`public_market_tier_band` vs `curated_regional_leader`) and a non-endorsement notice. Every company is drawn with an original geometric monogram crest — no real logos.
- **Board Themes & Custom Board Builder (Main Menu → Board Themes):** 8 curated themed boards plus a catalog tab (filter by region / industry / tier, search, inspect company details, add to a custom board) and a builder tab (8 colour-district slot groups, tier validation, duplicate prevention, auto-fill, saved custom boards). Applying a themed board keeps the 40-space structure, special spaces, prices, house costs and rent progressions balanced; the theme is stored in the saved game and restored on load.
- **Local Player Profile (Main Menu → Profile):** name, preferred token, colour and AI difficulty, saved board themes, quick board switch, and local statistics (games played, wins, win rate, best net worth, recent matches). Stored only on the device (`citytycoon3d_profile_v1`).

---

## 7. Future Steam Preparation

No Steamworks SDK or online networking is included yet. The Windows standalone build is structured cleanly for future Steam distribution:
- Standalone executable with no browser chrome or address bar.
- Windowed & fullscreen support (`F11` and in-game toggle).
- Original application icon (`electron\icon.png`).
- Local filesystem save directory compatible with Steam Auto-Cloud mapping later.
- Gamepad polling support (confirm, cancel, pause, reset camera, right-stick orbit, trigger zoom).
