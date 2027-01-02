#!/usr/bin/env python3
"""Extract equipment and player-attack PARAM tables from Elden Ring regulation.bin.

Usage: python scripts/extract-regulation-equipment.py regulation.bin data/regulation-equipment.json
Requires the cryptography Python package and the zstd CLI. The original regulation.bin is not copied.
"""
import argparse, json, struct, subprocess, tempfile
from pathlib import Path
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KEY = bytes.fromhex("99bffc366a6bc8c6f5827d093602d676c42892a01c207fb024d3af4e493fef99")
TARGETS = {"EquipParamWeapon.param", "EquipParamProtector.param", "EquipParamAccessory.param", "ReinforceParamWeapon.param", "ReinforceParamProtector.param", "AtkParam_Pc.param", "BehaviorParam_PC.param"}

def reverse8(v): return int(f"{v:08b}"[::-1], 2)
def utf16z(data, off):
    end=off
    while end+1<len(data) and data[end:end+2]!=bytes((0,0)): end+=2
    return data[off:end].decode("utf-16le","replace")

def bnd4(data):
    if data[:4]!=b"BND4": raise ValueError("Expected BND4")
    endian=">" if data[9] else "<"; bitbe=not bool(data[10])
    fmt=data[0x31] if bitbe else reverse8(data[0x31])
    count=struct.unpack_from(endian+"i",data,12)[0]; pos=0x40; out={}
    for _ in range(count):
        flags=data[pos]; pos+=8
        csize=struct.unpack_from(endian+"q",data,pos)[0]; pos+=8
        if fmt&0x20: pos+=8
        off=struct.unpack_from(endian+("q" if fmt&0x10 else "I"),data,pos)[0]; pos+=8 if fmt&0x10 else 4
        if fmt&2: pos+=4
        no=struct.unpack_from(endian+"I",data,pos)[0] if fmt&0x0c else 0
        if fmt&0x0c: pos+=4
        name=utf16z(data,no).replace("/",chr(92)).split(chr(92))[-1] if no else ""
        if name in TARGETS: out[name]=data[off:off+csize]
    if set(out)!=TARGETS: raise ValueError("Missing equipment/attack PARAM tables: "+str(TARGETS-set(out)))
    return out

def param_rows(name,data):
    strings=struct.unpack_from("<I",data,0)[0]; flags=data[0x2d]
    version=struct.unpack_from("<H",data,8)[0]; count=struct.unpack_from("<H",data,10)[0]
    pos=0x30 + (16 if flags&0x04 or (flags&0x03)==0x03 else 0); rows=[]
    for _ in range(count):
        rid=struct.unpack_from("<i",data,pos)[0]
        if flags&0x04: off=struct.unpack_from("<q",data,pos+8)[0]; no=struct.unpack_from("<q",data,pos+16)[0]; pos+=24
        else: off=struct.unpack_from("<I",data,pos+4)[0]; no=struct.unpack_from("<I",data,pos+8)[0]; pos+=12
        nm=""
        if no:
            if data[0x2e]&1: nm=utf16z(data,no)
            else:
                end=data.find(bytes((0,)),no); nm=data[no:end].decode("shift_jis","replace")
        rows.append((rid,off,nm))
    offsets=sorted(set(o for _,o,_ in rows if o)); ends={o:(offsets[i+1] if i+1<len(offsets) else strings) for i,o in enumerate(offsets)}
    return {"paramdefDataVersion":version,"rowCount":count,"rows":[{"id":rid,"name":nm or None,"data":data[off:ends[off]].hex()} for rid,off,nm in rows if off]}

def main():
    p=argparse.ArgumentParser(); p.add_argument("regulation",type=Path); p.add_argument("output",type=Path); a=p.parse_args()
    encrypted=a.regulation.read_bytes(); dec=Cipher(algorithms.AES(KEY),modes.CBC(encrypted[:16])).decryptor().update(encrypted[16:])
    with tempfile.TemporaryDirectory() as td:
        z=Path(td)/"reg.zst"; b=Path(td)/"reg.bnd"; z.write_bytes(dec[76:])
        subprocess.run(["zstd","-d","-f",str(z),"-o",str(b)],check=True,stdout=subprocess.DEVNULL)
        tables=bnd4(b.read_bytes())
    result={"gameVersion":"1.17.3","gameDataVersion":"11730034","encoding":"raw PARAM row bytes as hex","tables":{}}
    for name,data in sorted(tables.items()): result["tables"][name.removesuffix(".param")]=param_rows(name,data)
    a.output.parent.mkdir(parents=True,exist_ok=True); a.output.write_text(json.dumps(result,separators=(",",":")),encoding="utf-8")
    print({k:v["rowCount"] for k,v in result["tables"].items()})
if __name__=="__main__": main()
