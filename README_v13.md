# Elden Ring Companion v1.3 — Android

An Android-focused, offline-first companion for **Elden Ring**, covering the base game, the Underground, and **Shadow of the Erdtree**. The user interface is in English. iOS is not supported.

## Modules
- Interactive map and its three geographic layers: Lands Between, Underground, and Land of Shadow.
- Item database, collectibles, quest tracker and consolidated progress.
- Native Build Planner.
- Original Equipment Optimizer from `stefanodantas/er-optimizer`, loaded in an embedded same-origin document.

## Equipment Optimizer / Build Planner integration
The actual optimizer source was fetched from the repository and inspected. Its source defines the `erao4` localStorage record as `PR = { cur, names, data }`; each character stores `att`, `eq`, `own`, and `cls`. Item identifiers are `kind|name`. The companion bridge maps to those identifiers and structures.

- **Send build to optimizer** transfers the selected build's attributes, equipped weapons/shields, armor, talismans, starting class, and found-item inventory.
- **Import optimizer character** reads the currently selected optimizer profile and transfers attributes and equipment into the Build Planner.
- Existing companion storage keys are retained. Existing optimizer profiles are retained unless the user explicitly confirms replacing a full profile slot.

The optimizer HTML is fetched from `https://raw.githubusercontent.com/stefanodantas/er-optimizer/main/index.html` and cached by the service worker; it is not duplicated in this ZIP. Therefore, the first successful online load of the optimizer is required before it can be used offline. The optimizer page includes its own equipment database and calculation engine.

## Publish on GitHub Pages
1. Create a public GitHub repository (or use a repository you control) named `elden-ring-companion`.
2. Extract this ZIP on your computer.
3. Upload the **contents** of the extracted `btl_v13` folder to the repository root. `index.html`, `service-worker.js`, and `manifest.webmanifest` must be at the root, not inside an extra nested folder.
4. Commit the files to the `main` branch.
5. In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/(root)`, then Save.
6. Wait for GitHub Pages to publish. The app URL will look like `https://YOUR-USERNAME.github.io/elden-ring-companion/`.
7. Open that URL in Chrome on Android while online, load the app, open Equipment Optimizer once, and download the offline maps. Then test again in airplane mode.

Do not use `file://`: service workers and PWA installation require a secure context (HTTPS or localhost). Keep the repository public if you want GitHub Pages on the free plan without configuring a custom domain/paid plan.

## Local data
The following existing localStorage keys are preserved: `btll-inventory-v1`, `btll-location-progress-v1`, `btll-location-dataset-v1`, `btll-poi-progress-v1`, `btll-quest-progress-v1`, and `btll-builds-v1`. Optimizer profiles remain under `erao4`.

## Validation status
- Optimizer source schema: inspected against the repository's actual `index.html`.
- Companion and service-worker JavaScript syntax checks: passed.
- Browser-level integration, numerical optimizer result comparison, Android installation, and complete airplane-mode operation: still need end-to-end testing on the target device.
- Map tiles and community datasets are not all bundled in this ZIP; download/cache them while online before relying on full offline use.

This is an unofficial personal companion and is not affiliated with FromSoftware or Bandai Namco.
