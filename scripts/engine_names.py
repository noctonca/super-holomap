#!/usr/bin/env python3
"""Writes agent/names.blood: what the engines call the numbers in scripts, from the COMMON.H of lba1-classic and lba2cc:
engine_names.py LBA1/SOURCES/COMMON.H LBA2/SOURCES/COMMON.H > agent/names.blood"""
import re, sys

KINDS = [("LM", "orders of life scripts"), ("TM", "orders of tracks"), ("LF", "what conditions ask"), ("MOVE", "how somebody goes about"), ("FLAG", "the story's notes that have a name")]
print("/// What the engines call the numbers in scripts, for whoever looks for them in their sources. Written by\n/// `scripts/engine_names.py` from `SOURCES/COMMON.H` of both games.\nnamespace agent.names\n")
for game, path in enumerate(sys.argv[1:3], 1):
    source = open(path, encoding="latin-1").read()
    # LBA2's list of flags goes on with other kinds after its last one.
    for kind, about in KINDS:
        names = {}
        for name, number in re.findall(rf"^[ \t]*#define[ \t]+({kind}_(?!INV_)\w+)[ \t]+(\d+)", source, re.M):
            if int(number) < 256:
                names.setdefault(int(number), []).append(name)
        if not names:
            continue
        print(f"/// LBA{game}: {about}.\nconst {kind}{game}: [str; {max(names) + 1}] = [")
        for i in range(0, max(names) + 1, 6):
            print("    " + ", ".join('"' + "/".join(names.get(n, [])) + '"' for n in range(i, min(i + 6, max(names) + 1))) + ",")
        print("]\n")
print('''/// The name of `number`, or `kind` and the number if it has none.
priv fn name(kind: str, list: [str], number: u64) -> str { if number < list.len && !list[number].is_empty() { list[number].clone() } else { "$kind $number" } }
''')
for fn, kind in (("life", "LM"), ("track", "TM"), ("asks", "LF"), ("mode", "MOVE"), ("flag", "FLAG")):
    print(f"fn {fn}(old: bool, number: u64) -> str {{ if old {{ name(\"{kind}\", {kind}1[..], number) }} else {{ name(\"{kind}\", {kind}2[..], number) }} }}")
