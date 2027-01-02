# Regulation equipment and attack data

## Verified source

The project owner supplied an Elden Ring `regulation.bin` with internal game-data version `11730034` (1.17.3). Its SHA-256 is recorded in `data/regulation-equipment-manifest.json`.

The regulation container was decrypted and decompressed successfully. The extraction script retains the raw PARAM row bytes (hex) for the five equipment/reinforcement tables and the two player-attack tables used to resolve normal R1 behavior:

| Table | Rows | Bytes per row |
|---|---:|---:|
| EquipParamWeapon | 3,636 | 664 |
| EquipParamProtector | 838 | 416 |
| EquipParamAccessory | 157 | 96 |
| ReinforceParamWeapon | 939 | 128 |
| ReinforceParamProtector | 17 | 64 |
| AtkParam_Pc | extracted from regulation.bin | 456 |
| BehaviorParam_PC | extracted from regulation.bin | — |

The five equipment/reinforcement tables contain 5,587 rows. The derived R1 dataset contains 2,479 weapon records with an applicable normal R1 mapping.

## Reproducing the extraction

Install Python's `cryptography` package and the `zstd` command-line utility, then run:

```sh
python scripts/extract-regulation-equipment.py regulation.bin data/regulation-equipment.json
python scripts/derive-regulation-r1-poise.py data/regulation-equipment.json
```

The output preserves each PARAM row ID and its raw bytes as hexadecimal. It can be decoded against the matching Elden Ring PARAMDEF definitions. Validate the bundled derived R1 data with `python scripts/verify-regulation-r1-poise.py`. The original regulation binary is not included in this repository.

## Guard Boost

For each upgrade path and level, the Upgrades view loads the multipliers from `data/regulation-guard-boost-rates.json` and calculates:

`Guard Boost = round(staminaGuardDef × staminaGuardDefRate)`

- `staminaGuardDef` comes from `EquipParamWeapon`.
- `staminaGuardDefRate` comes from the matching `ReinforceParamWeapon` row for that upgrade type and level.
- The multiplier is decoded from the PARAM field at byte offset 76 (`0x4c`) and bundled as a compact JSON lookup table.
- The app displays the calculated result rounded to the nearest integer.

This applies to weapons and shields represented by `EquipParamWeapon`; equipment without a positive base Guard Boost continues to show a dash.

## Poise damage

The Upgrades view shows **normal R1 only**, with PvE and PvP values separated and each split into `1h` and `2h`.

- Weapon base poise comes from `EquipParamWeapon.saWeaponDamage`.
- The normal R1 attack is resolved through `EquipParamWeapon.behaviorVariationId`, `BehaviorParam_PC`, and `AtkParam_Pc`.
- The attack's flat poise value (`AtkParam_Pc.atkSuperArmor`, `u16` at offset `0x1a`) and `atkSuperArmorCorrection` (`f32` at offset `0x1b0`) are applied to the weapon base value (`EquipParamWeapon.saWeaponDamage`, `u16` at offset `0xd2`). The regulation stores the weapon value in the game's 12-unit scale, so `PvE = atkSuperArmor + saWeaponDamage × atkSuperArmorCorrection / 1200`; the PvP normal-R1 result is `PvP = PvE × 8.1`.
- PvP values apply the PvP normal-attack poise multiplier used by the game. The derived values are retained as a base64-encoded raw DEFLATE stream in `data/regulation-r1-poise.json.deflate.base64`. Rebuild it from the extracted PARAM snapshot with `scripts/derive-regulation-r1-poise.py`; the script includes a Dagger reference-value assertion.
- The Paramdex weapon-name list is included in `data/equip-param-weapon-names.txt`. The loader matches the weapon PARAM row IDs directly to the name index; unnamed NPC-only rows are ignored.

Values are for normal R1 attacks only; other attacks, running/jumping attacks, charged attacks, skills, and multi-hit follow-ups may differ. The R1 values do not scale with weapon upgrade level in the supplied regulation data.

## Offline behavior

The derived poise dataset and its name index are part of the service-worker app shell and are cached with the app. They remain available offline after the updated service worker has installed.
