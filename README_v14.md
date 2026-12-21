# Elden Ring Companion v1.4 — update package

This is a **patch package** for the existing public repository, not a replacement app folder. It preserves the published v1.3 application rather than replacing it with an older prototype.

## What's changed

- Keeps the existing v1.3 modules and all legacy local-storage keys.
- Adds a local saved copy of NPC/boss map points (`btll-poi-dataset-v1`) after a successful online map-data load.
- Adds a local saved copy of questline data (`btll-quest-dataset-v1`) and restores it when the remote source is unavailable.
- Makes the community-map loader restore saved collectible locations and NPC/boss points when offline.
- Includes equipment inventory in the full progress export and merges it back during import. Earlier exports remain importable.
- Updates the service worker to `erc-v14`, makes optional external precaching non-fatal, falls back to cached external resources on network errors or non-success responses, and preserves the existing downloaded map-tile cache `btl-v11-map-tiles`.
- App title/version is updated to v1.4. The app interface remains entirely in English and Android-focused; no iOS support is added.

## Apply the update

1. Download your repository from GitHub using **Code → Download ZIP**, or clone it locally.
2. Extract it and open the repository root (the folder containing `index.html`).
3. Copy `apply_v14_patch.py` into that root and run:

   ```bash
   python apply_v14_patch.py
   ```

   On Windows, you can instead double-click `apply_v14_patch.bat`. The script checks that it is working against the expected v1.3 source, creates `index.html.v13-backup`, and then applies the targeted changes. If the source does not match, it stops without changing `index.html`.
4. Replace the repository's `service-worker.js` with the `service-worker.js` included in this package.
5. Commit/push the changed `index.html` and `service-worker.js` to the `main` branch. Keep `manifest.webmanifest`, `assets/`, `archive/`, `data/`, and `maps/` in their current positions.

## Offline preparation after deployment

1. Open the published app online in Android Chrome and wait for the new service worker to activate (reload once if needed).
2. Visit Interactive Map, Quests, Item Database, and Equipment Optimizer once while online so their data can be cached.
3. Use **Download offline maps** and wait for the tile download to finish.
4. Export progress before changing device/browser. Then test airplane mode.

## Honest offline limits

This update improves persistence and cache fallback; it does **not** embed every external dataset or all map tiles in the initial download. A dataset that has never loaded successfully online cannot be guaranteed offline. Full map coverage depends on successful tile downloads and available device storage. The actual Android Chrome airplane-mode test must be performed on the device.

## Preserved storage keys

`btll-inventory-v1`, `btll-location-progress-v1`, `btll-location-dataset-v1`, `btll-poi-progress-v1`, `btll-builds-v1`, `btll-quest-progress-v1`, and the optimizer's `erao4` remain in place. The new cache keys are additive only.

Unofficial personal companion project; not affiliated with FromSoftware or Bandai Namco.
