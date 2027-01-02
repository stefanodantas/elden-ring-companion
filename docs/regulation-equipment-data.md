# Regulation equipment data

## Verified source

The project owner supplied an Elden Ring `regulation.bin` whose internal game-data version is `11730034` (1.17.3). Its SHA-256 is recorded in `data/regulation-equipment-manifest.json`.

The regulation container was decrypted and decompressed successfully. The following five PARAM tables were extracted and their row boundaries validated:

| Table | Rows | Bytes per row |
|---|---:|---:|
| EquipParamWeapon | 3,636 | 664 |
| EquipParamProtector | 838 | 416 |
| EquipParamAccessory | 157 | 96 |
| ReinforceParamWeapon | 939 | 128 |
| ReinforceParamProtector | 17 | 64 |

Total: 5,587 equipment and reinforcement rows.

## Reproducing the extraction

Install Python's `cryptography` package and the `zstd` command-line utility, then run:

```sh
python scripts/extract-regulation-equipment.py regulation.bin data/regulation-equipment.json
```

The output preserves each PARAM row ID and its raw bytes as hexadecimal. It can be decoded against the matching Elden Ring PARAMDEF definitions without requiring another copy of the original regulation file once the generated JSON snapshot is retained.

The original regulation binary is not included in this repository.

## Guard Boost in the optimizer

The Upgrades view now displays the Guard Boost value already present in the local equipment database for weapons and shields. This is the regulation base value, not an upgrade-level result. The reinforcement PARAM table has been extracted and documented, but its `staminaGuardDefRate` field has not yet been decoded into a verified per-upgrade calculation. The UI explicitly labels this limitation rather than presenting a guessed multiplier.
