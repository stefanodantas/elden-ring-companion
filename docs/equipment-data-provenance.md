# Equipment data provenance and patch audit

## Target game regulation

- Target: Elden Ring Regulation **1.17.3** (the uploaded regulation file's internal version field was `11730034`).
- The official 1.17.2 notes state that the update contains bug fixes and no additional content; the official 1.17 notes are therefore the relevant equipment balance baseline.
- Official patch notes:
  - https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-117
  - https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-1172

## Weapons and shields

The `db_full.json` Collectible Database and the embedded `DB` in `optimizer-engine.txt` were synchronized from the regulation-derived weapon dataset in:

- Repository: https://github.com/oisis/EldenRing-SaveForge
- Release: `v1.8.2`
- File: `backend/db/data/weapon_stats_generated.go`
- Underlying source exports: Regulation 1.17 `EquipParamWeapon.csv`, `ReinforceParamWeapon.csv`, and `SpEffectParam.csv` (the generator records the SHA-256 hashes in the generated file header).

Updated fields: base weight, attribute requirements, base attack values by damage type, critical multiplier, and base guard boost. The update covers 487 of 487 weapon/shield entries with an unambiguous item-ID mapping. The app's legacy `Sacred Butchering Knife` label was matched to the source's `Butchering Knife` item ID (`0x00E6B680`) and updated.

The `gb` field is the **base/unupgraded** guard-boost value. Upgrade-level values are derived separately by the game's reinforcement parameters; for example, the Brass Shield's base value remains 61 while its +22 value is 72. The database does not store the +22 value in the base field.

Scaling-grade labels (`sc`) were not rewritten: the regulation export provides raw correction values, while converting them to the displayed letter grades requires the matching correction-graph calculation. Keeping the existing labels is safer than guessing.

## Armor and talismans

The official 1.17 balance list contains weapon and shield adjustments, but no armor-stat or talisman-stat adjustments. The 1.17.2 notes contain bug fixes only and no balance changes. Accordingly, armor defense/resistance/poise values and talisman effect descriptions were audited against the published patch scope and intentionally left unchanged rather than replacing them with unverified third-party values.

This is a balance-data refresh, not a claim that every item description or acquisition location has been re-audited.
