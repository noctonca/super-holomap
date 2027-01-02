#!/usr/bin/env python3
"""Checks what sort of thing each object is that Twinsen carries (items.blood) against both engines' sources and all scripts:
   the engine acts on exactly those said to do something, LBA2's table gives the same amounts and bars, and scripts wait for the use of every
   key item, and of nothing that is worn, counted or only had.
   items.py SERVER LBA1DIR LBA2DIR LBA1SRC LBA2SRC"""
import json, os, re, subprocess, sys

server, old_dir, new_dir, old_src, new_src = sys.argv[1:]
wrong = []

def source(folder, name):
    return open(os.path.join(folder, "SOURCES", name), encoding="latin-1").read()

def numbers(header):
    """The engine's names for the objects."""
    return {m[1]: int(m[2]) for m in re.finditer(r"#define\s+(FLAG_\w+)\s+\(?(?:\(\w+\))?\s*(\d+)", header)}

def acted_on(text, names):
    """The cases of `switch (InventoryAction)` itself, not of what is inside them."""
    at = text.index("{", re.search(r"switch\s*\(\s*InventoryAction\s*\)", text).end())
    depth, out, i = 0, set(), at
    while True:
        if text[i] == "{": depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0: return out
        elif depth == 1 and (m := re.match(r"case\s+(\w+)\s*:", text[i:])) and not text[i - 1].isalnum():
            out.add(int(m[1]) if m[1].isdigit() else names[m[1]])
        i += 1

def told(game, folder):
    ask = [{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "items", "version": "0"}}},
           {"jsonrpc": "2.0", "method": "notifications/initialized"},
           {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "items", "arguments": {"game": game}}}]
    ran = subprocess.run([server, folder], input="".join(json.dumps(a) + "\n" for a in ask), capture_output=True, text=True, timeout=60)
    text = next(a["result"]["content"][0]["text"] for a in map(json.loads, ran.stdout.splitlines()) if a.get("id") == 2)
    out = {}
    for m in re.finditer(r"^(\d+) .*?: (weapon|spell|way|tool|key item|worn|counted|only had)(.*)\n  scripts wait for its use in (.*?);", text, re.M):
        out[int(m[1])] = (m[2], m[3], m[4] != "no scene")
    return out

def compare(game, folder, text, count, names):
    items = told(game, folder)
    if sorted(items) != list(range(count)): wrong.append(f"LBA{game}: {len(items)} objects, and the engine has {count}")
    acts = acted_on(text, names)
    for n, (kind, does, used) in items.items():
        says = does.startswith(", ")
        if says != (n in acts): wrong.append(f"LBA{game}, {n}: said to do {'something' if says else 'nothing'}, and the engine {'acts' if n in acts else 'does not act'}")
        if kind == "key item" and not used: wrong.append(f"LBA{game}, {n}: a key item that no script waits for")
        if kind in ("worn", "counted", "only had") and used: wrong.append(f"LBA{game}, {n}: {kind}, and a script waits for its use")
    print(f"LBA{game}: {len(items)} objects, the engine acts on {len(acts)}, scripts wait for {sum(u for _, _, u in items.values())}")
    return items

compare(1, old_dir, source(old_src, "PERSO.C"), 28, {})
names = numbers(source(new_src, "COMMON.H"))
items = compare(2, new_dir, source(new_src, "PERSO.CPP"), 40, names)
table = source(new_src, "INVENT.CPP")
table = table[table.index("InitTabInv[MAX_INVENTORY]"):]
flags = re.findall(r"^\s*(\w+),\s*//\s*S32 FlagInv", table[:table.index("};")], re.M)
if len(flags) != 40: wrong.append(f"LBA2's table has {len(flags)} objects")
for n, flag in enumerate(flags):
    special = {"FLAG_INV_FEWER": "with how many there are", "FLAG_INV_VALUE": "with a bar", "FLAG_INV_AUTO_USE": "counts as used everywhere"}.get(flag)
    said = items[n][1]
    if special and special not in said or not special and re.search("with how many|with a bar|counts as used", said): wrong.append(f"LBA2, {n}: {flag} in the engine, and said is {said!r}")
print("\n".join(wrong) if wrong else "same: what the engines do with each object, and what scripts wait for")
sys.exit(bool(wrong))
