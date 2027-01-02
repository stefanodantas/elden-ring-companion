#!/usr/bin/env python3
"""Validate the bundled regulation-derived normal R1 poise dataset.

Usage: python scripts/verify-regulation-r1-poise.py
"""
import base64
import zlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAYLOAD = ROOT / "data/regulation-r1-poise.json.deflate.base64"
NAMES = ROOT / "data/equip-param-weapon-names.txt"
GUARD = ROOT / "data/regulation-guard-boost-rates.json"

def main():
    encoded = PAYLOAD.read_text(encoding="ascii").strip()
    compressed = base64.b64decode(encoded, validate=True)
    inflater = zlib.decompressobj(wbits=-15)
    raw = inflater.decompress(compressed) + inflater.flush()
    assert inflater.eof, "Raw DEFLATE stream is incomplete"
    assert not inflater.unused_data, "Unexpected trailing bytes after DEFLATE stream"
    data = json.loads(raw)
    guard = json.loads(GUARD.read_text(encoding="utf-8"))
    assert guard["gameDataVersion"] == "11730034"
    assert guard["fieldOffset"] == 76
    assert len(guard["rates"]) == 14
    assert all(len(values) >= 11 for values in guard["rates"].values())
    assert data["gameVersion"] == "1.17.3"
    assert data["gameDataVersion"] == "11730034"
    assert len(data["records"]) == 2479
    dagger = next((row for row in data["records"] if row[0] == 1000000), None)
    assert dagger == [1000000, 5.0, 40.5, 6.5, 52.6], f"Unexpected Dagger R1 regression values: {dagger}"
    ids = set()
    for row in data["records"]:
        assert len(row) == 5
        weapon_id, pve_1h, pvp_1h, pve_2h, pvp_2h = row
        assert weapon_id not in ids
        ids.add(weapon_id)
        for value in (pve_1h, pvp_1h, pve_2h, pvp_2h):
            assert value is None or (isinstance(value, (int, float)) and value >= 0)
    names = {}
    for line in NAMES.read_text(encoding="utf-8").splitlines():
        parts = line.split(maxsplit=1)
        if len(parts) == 2 and parts[0].isdigit():
            names[int(parts[0])] = parts[1]
    matched = sum(1 for row in data["records"] if row[0] in names)
    assert matched > 2000, f"Only {matched} weapon IDs have names"
    print(f"OK: {len(ids)} R1 records; {matched} names resolved.")

if __name__ == "__main__":
    main()
