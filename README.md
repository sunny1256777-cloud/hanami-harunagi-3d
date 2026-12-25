# HANAMI (花見) — Harunagi-chō 3D Walking Experience

Interactive 3D coastal Japanese town built with **Three.js (WebGL2)** and **Vite**, featuring rigged **Microsoft Rocketbox** GLB humans, **Poly Haven** 1K CC0 PBR textures, real HDRI sky reflections, an enterable coffee house & stationery shop, a 7-state railway crossing, a working 35mm film camera, and procedural Web Audio soundscapes.

**Live Playable Demo:** https://hanami-harunagi-3d.vercel.app

![Harunagi Crossing with green-cream Railcar #22, sakura blossoms, and cyclist](./screenshots/03_crossing_train.png)

## Features
- **Coastal Town (`春凪町 / Harunagi-chō`)**: Sloped asphalt lane (`Shiomi-zaka`), flush storm grates, wet post-rain puddles, stone retaining walls (`ishigaki`), layered Seto Inland Sea horizon shader, bobbing ferry, sakura trees with alpha-matted branch cards, and `Tenbōdai` overlook.
- **Real Rigged Humans & Props**: 6 MIT **Microsoft Rocketbox** `lod1` avatars (80-bone rig with relaxed arms, natural walk cycle, head tracking, and cyclist handlebar reach) plus CC-BY-4.0 Objaverse GLB props (`bicycle`, animated grooming `cat`, `kettle`, and terracotta potted plants).
- **7-State Railway Crossing FSM**: `clear -> warning -> lowering -> secured -> passing -> clearing -> raising` with flashing signals, barrier booms, and player/NPC track occupancy detection.
- **Enterable Interiors & Yen Economy (`¥3,000` wallet)**:
  - **Kissa Shione (`喫茶 汐音`)**: Order coffee (`¥550`), toast (`¥350`), or Setouchi lemon soda (`¥450`), with a **3-step pour-over coffee brewing minigame** (filter, grounds, hold-to-pour gooseneck kettle).
  - **Tsubame Stationery (`つばめ文具`)**: Pick up, flip, inspect, and buy printed postcards (`¥150–¥180`) and the Tsubame Notebook (`¥480`).
  - **Street Vending Machine (`ひとやすみ`)**: Buy cold green tea (`¥130`).
- **35mm Film Camera & Photo Album**: Toggle camera (`F`), scroll zoom (`24–85 mm`), adjust EV (`Q`/`Z`), snap JPEG captures (`Space`/Click), and persist photos in `localStorage` (`J`).
- **Post-Processing & Lighting**: Poly Haven `PMREM` HDRI IBL, `EffectComposer` + subtle `UnrealBloomPass` + `OutputPass` (`ACESFilmic`) + filmic grade/vignette pass.

## Screenshots

| Main Street (`Harunagi-chō`) | Kissa Shione Pour-Over Brew |
| :---: | :---: |
| ![Main street](./screenshots/02_main_street.png) | ![Pour-over coffee](./screenshots/07_coffee_brew.png) |

| Crossing Cyclist Close-up | Tsubame Stationery Interior |
| :---: | :---: |
| ![Cyclist closeup](./screenshots/16_human_street_closeup.png) | ![Stationery shop](./screenshots/08_postcard_shop.png) |

## Controls
- `WASD` / Arrow Keys: Walk · `Ctrl`: Slow stroll · `Shift`: Brisk walk
- `Mouse`: Look around (click canvas for pointer lock, or drag)
- `E`: Interact (doors, cafe menu, vending machine, postcards, notebook, cat)
- `F`: Open/close 35mm Camera (`Scroll` zoom, `Q`/`Z` EV, `Space`/Click snap)
- `J`: Photo Album · `1`–`7`: Quick-travel spots · `Esc`: Menu & Settings

## Run Locally
```bash
npm install
npm run dev
```

Build for production:
```bash
npm run build
npm run preview
```

## Asset Credits & Licenses
- **Rigged Humans (`master`, `shopkeeper`, `cyclist`, `walker_a/b/c`)**: [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (MIT License), converted via `codepawl/rocketbox-avatars-glb`.
- **3D Props (`bicycle`, `kettle`, `potted_plant`, `plant`, `cat`)**: CC-BY-4.0 assets from Objaverse 1.0 via `codepawl/objaverse-clean-glb`.
- **1K PBR Textures & HDRI**: [Poly Haven](https://polyhaven.com/) (CC0).
- Full per-asset attribution is documented in [`public/assets/models/CREDITS.md`](./public/assets/models/CREDITS.md).
