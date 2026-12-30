"""Only for trying out on new/windows. drive.py OUT screen|own KEYS PROGRAM ARGS...: starts it, sends its window the keys and
takes pictures: of the whole screen, or of its own window alone. In KEYS "2" or "Left*3" is a key, "+1.5" waits, "=name" takes a
picture, "?" lists its windows, "~" says how much of a core it uses in 3 s, and "#" closes it."""
import ctypes as c
import ctypes.wintypes as w
import struct
import subprocess
import sys
import time
import zlib
from pathlib import Path

user, gdi, kernel, winmm = (c.WinDLL(n) for n in ('user32', 'gdi32', 'kernel32', 'winmm'))
P = c.c_void_p
user.SetProcessDpiAwarenessContext(P(-4))
for f in ('GetDC', 'GetForegroundWindow'): getattr(user, f).restype = P
for f in ('CreateCompatibleDC', 'CreateCompatibleBitmap', 'SelectObject'): getattr(gdi, f).restype = P
EACH = c.WINFUNCTYPE(c.c_bool, P, P)
KEYS = {'Esc': 0x1B, 'Enter': 0x0D, 'Tab': 0x09, 'Left': 0x25, 'Up': 0x26, 'Right': 0x27, 'Down': 0x28, 'Space': 0x20, 'PgUp': 0x21, 'PgDn': 0x22}


def text(call, h):
    t = c.create_unicode_buffer(600); call(P(h), t, 600); return t.value


def windows(pid):
    found = []
    def one(h, _):
        p = w.DWORD(); user.GetWindowThreadProcessId(P(h), c.byref(p))
        if p.value == pid and user.IsWindowVisible(P(h)):
            r = w.RECT(); user.GetWindowRect(P(h), c.byref(r))
            found.append((h, text(user.GetClassNameW, h), text(user.GetWindowTextW, h), (r.left, r.top, r.right, r.bottom)))
        return True
    user.EnumWindows(EACH(one), None)
    return found


def inside(h):
    got = []
    user.EnumChildWindows(P(h), EACH(lambda k, _: got.append(text(user.GetWindowTextW, k)) or True), None)
    return [g for g in got if g]


def png(path, wide, high, rgb):
    rows = b''.join(b'\0' + rgb[y * wide * 3:(y + 1) * wide * 3] for y in range(high))
    part = lambda n, d: struct.pack('>I', len(d)) + n + d + struct.pack('>I', zlib.crc32(n + d))
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + part(b'IHDR', struct.pack('>IIBBBBB', wide, high, 8, 2, 0, 0, 0)) + part(b'IDAT', zlib.compress(rows, 6)) + part(b'IEND', b''))


def picture(name, h):
    if whole: wide, high = user.GetSystemMetrics(0), user.GetSystemMetrics(1)
    else:
        r = w.RECT(); user.GetWindowRect(P(h), c.byref(r)); wide, high = r.right - r.left, r.bottom - r.top
    dc = P(user.GetDC(None)); mem = P(gdi.CreateCompatibleDC(dc)); bit = P(gdi.CreateCompatibleBitmap(dc, wide, high)); gdi.SelectObject(mem, bit)
    if whole: gdi.BitBlt(mem, 0, 0, wide, high, dc, 0, 0, 0x40CC0020)
    else: user.PrintWindow(P(h), mem, 2)
    head = c.create_string_buffer(struct.pack('<IiiHHIIiiII', 40, wide, -high, 1, 32, 0, 0, 0, 0, 0, 0), 44)
    buf = c.create_string_buffer(wide * high * 4); gdi.GetDIBits(mem, bit, 0, high, buf, head, 0)
    raw = buf.raw; rgb = bytearray(wide * high * 3)
    rgb[0::3], rgb[1::3], rgb[2::3] = raw[2:wide * high * 4:4], raw[1:wide * high * 4:4], raw[0:wide * high * 4:4]
    png(out / f'{name}.png', wide, high, bytes(rgb))
    gdi.DeleteDC(mem); gdi.DeleteObject(bit); user.ReleaseDC(None, dc)


def cpu(p):
    a = [w.FILETIME() for _ in range(4)]; kernel.GetProcessTimes(P(int(p._handle)), *map(c.byref, a))
    return sum(f.dwLowDateTime + (f.dwHighDateTime << 32) for f in a[2:]) / 1e7


out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); whole = sys.argv[2] == 'screen'
start = time.time(); at = lambda: f'{time.time() - start:6.2f}'
p = subprocess.Popen(sys.argv[4:])
try:
    while p.poll() is None and time.time() < start + 30 and not windows(p.pid): time.sleep(0.05)
    print(at(), 'window', windows(p.pid), 'sound devices', winmm.waveOutGetNumDevs(), 'dpi', user.GetDpiForSystem(), flush=True)
    for word in sys.argv[3].split():
        if p.poll() is not None: break
        there = windows(p.pid)
        if word[0] == '+': time.sleep(float(word[1:])); continue
        if word == '~': a = cpu(p); time.sleep(3); print(at(), 'of one core', round((cpu(p) - a) / 3, 3), flush=True); continue
        if not there: print(at(), 'no window'); break
        h = there[0][0]
        if word[0] == '=': picture(word[1:], h)
        elif word == '?': print(at(), [(t, inside(t[0])) for t in there], 'in front', user.GetForegroundWindow() == h, flush=True)
        elif word == '#': user.PostMessageW(P(h), 0x10, None, None); time.sleep(1.5)
        else:
            name, _, count = word.partition('*'); code = KEYS.get(name) or ord(name); scan = user.MapVirtualKeyW(code, 0) << 16 | 1
            for _ in range(int(count or 1)):
                user.PostMessageW(P(h), 0x100, P(code), P(scan)); time.sleep(0.03)
                user.PostMessageW(P(h), 0x101, P(code), P(scan | 0xC0000000)); time.sleep(0.12)
            print(at(), word, flush=True)
    print(at(), 'ends with', p.poll())
finally:
    if p.poll() is None: p.kill(); print('had to be stopped')
