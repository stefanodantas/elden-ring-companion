#!/usr/bin/env python3
"""Derive normal R1 poise values from the extracted 1.17.3 PARAM snapshot.

Usage:
  python scripts/derive-regulation-r1-poise.py data/regulation-equipment.json

The output is a base64-encoded raw DEFLATE stream. The original regulation.bin
is not copied into the repository.
"""
import argparse
import base64
import json
import struct
import zlib
from pathlib import Path

GAME_VERSION = "1.17.3"
GAME_DATA_VERSION = "11730034"
WEAPON_VARIATION_OFFSET = 4
WEAPON_SA_DAMAGE_OFFSET = 210  # u16; regulation's 12-unit scale
BEHAVIOR_VARIATION_OFFSET = 0
BEHAVIOR_JUDGE_OFFSET = 4
BEHAVIOR_ATTACK_ID_OFFSET = 12
ATK_SUPER_ARMOR_OFFSET = 26  # u16
ATK_SUPER_ARMOR_CORRECTION_OFFSET = 432  # f32
PVP_POISE_MULTIPLIER = 8.1
POISE_SCALE = 1200


def row_map(table):
    return {
        row["id"]: bytes.fromhex(row["data"])
        for row in table["rows"]
        if row.get("data")
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("snapshot", type=Path, help="JSON produced by extract-regulation-equipment.py")
    parser.add_argument("--output", type=Path, default=Path("data/regulation-r1-poise.json.deflate.base64"))
    args = parser.parse_args()

    snapshot = json.loads(args.snapshot.read_text(encoding="utf-8"))
    if snapshot.get("gameDataVersion") != GAME_DATA_VERSION:
        raise ValueError("Expected regulation game-data version 11730034 (1.17.3)")

    weapons = row_map(snapshot["tables"]["EquipParamWeapon"])
    behaviors = row_map(snapshot["tables"]["BehaviorParam_PC"])
    attacks = row_map(snapshot["tables"]["AtkParam_Pc"])

    attack_by_variation = {}
    for behavior in behaviors.values():
        if len(behavior) < 16:
            continue
        variation = struct.unpack_from("<i", behavior, BEHAVIOR_VARIATION_OFFSET)[0]
        judge = struct.unpack_from("<i", behavior, BEHAVIOR_JUDGE_OFFSET)[0]
        attack_id = struct.unpack_from("<i", behavior, BEHAVIOR_ATTACK_ID_OFFSET)[0]
        if judge in (0, 200):
            attack_by_variation.setdefault(variation, {})[judge] = attack_id

    records = []
    for weapon_id, weapon in sorted(weapons.items()):
        if len(weapon) <= WEAPON_SA_DAMAGE_OFFSET + 1:
            continue
        variation = struct.unpack_from("<i", weapon, WEAPON_VARIATION_OFFSET)[0]
        base_poise = struct.unpack_from("<H", weapon, WEAPON_SA_DAMAGE_OFFSET)[0]
        mapped = attack_by_variation.get(variation, {})
        values = []
        for judge in (0, 200):
            attack_id = mapped.get(judge)
            attack = attacks.get(attack_id) if attack_id is not None and attack_id >= 0 else None
            if attack is None or len(attack) <= ATK_SUPER_ARMOR_CORRECTION_OFFSET + 3:
                values.append(None)
                continue
            flat = struct.unpack_from("<H", attack, ATK_SUPER_ARMOR_OFFSET)[0]
            correction = struct.unpack_from("<f", attack, ATK_SUPER_ARMOR_CORRECTION_OFFSET)[0]
            pve = round(flat + base_poise * correction / POISE_SCALE, 1)
            values.append(pve)

        pve_1h, pve_2h = values
        if pve_1h is None and pve_2h is None:
            continue
        pvp_1h = round(pve_1h * PVP_POISE_MULTIPLIER, 1) if pve_1h is not None else None
        pvp_2h = round(pve_2h * PVP_POISE_MULTIPLIER, 1) if pve_2h is not None else None
        records.append([weapon_id, pve_1h, pvp_1h, pve_2h, pvp_2h])

    payload = {
        "gameVersion": GAME_VERSION,
        "gameDataVersion": GAME_DATA_VERSION,
        "records": records,
    }
    raw = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    compressor = zlib.compressobj(level=9, wbits=-15)
    compressed = compressor.compress(raw) + compressor.flush()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(base64.b64encode(compressed).decode("ascii"), encoding="ascii")
    dagger = next((row for row in records if row[0] == 1000000), None)
    if dagger != [1000000, 5.0, 40.5, 6.5, 52.6]:
        raise ValueError(f"Unexpected Dagger R1 reference values: {dagger}")
    print(f"Wrote {len(records)} records ({len(compressed)} compressed bytes) to {args.output}")


if __name__ == "__main__":
    main()
