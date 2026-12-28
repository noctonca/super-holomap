"""Writes a C file with a stand-in for everything that some object files ask for and neither they nor the system have: a
function that returns 0 for what is called, and empty room for the rest. For parts of a game that call much of its rest.
usage: stand_ins.py OUT.c OBJECT..."""
import ctypes, subprocess, sys

out, objects = sys.argv[1], sys.argv[2:]
have, want, called = set(), {}, set()
for line in subprocess.run(["nm", "-A", *objects], capture_output=True, text=True, check=True).stdout.splitlines():
    kind, name = line.split()[-2:]
    if kind == "U": want[name] = True
    else: have.add(name)
for line in subprocess.run(["objdump", "-r", *objects], capture_output=True, text=True, check=True).stdout.splitlines():
    if "BRANCH" in line: called.add(line.split()[-1])
system = [ctypes.CDLL(None), ctypes.CDLL("libc++.1.dylib")]
missing = [n for n in want if n not in have and n != "___dso_handle" and not any(hasattr(s, n[1:]) for s in system)]
with open(out, "w") as f:
    for i, n in enumerate(sorted(missing)):
        if n in called: f.write(f'long f{i}(void) __asm__("{n}"); long f{i}(void) {{ return 0; }}\n')
        else: f.write(f'char d{i}[1 << 16] __asm__("{n}") __attribute__((aligned(16)));\n')
