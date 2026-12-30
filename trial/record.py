"""Only for trying out on new/windows. record.py SECONDS OUT.wav: records what comes out of the virtual cable."""
import ctypes as c
import struct
import sys
import time
import wave

mm = c.WinDLL('winmm'); P = c.c_void_p


class Caps(c.Structure):
    _pack_ = 1
    _fields_ = [('m', c.c_ushort), ('p', c.c_ushort), ('v', c.c_uint), ('name', c.c_wchar * 32), ('f', c.c_uint), ('ch', c.c_ushort), ('r', c.c_ushort)]


class Head(c.Structure):
    _fields_ = [('data', P), ('size', c.c_uint), ('got', c.c_uint), ('user', P), ('flags', c.c_uint), ('loops', c.c_uint), ('next', P), ('res', P)]


which = 0xFFFFFFFF
for i in range(mm.waveInGetNumDevs()):
    k = Caps(); mm.waveInGetDevCapsW(P(i), c.byref(k), c.sizeof(k)); print('in', i, k.name)
    if 'CABLE' in k.name: which = i
rate = 22050; size = int(float(sys.argv[1]) * rate) * 4
form = c.create_string_buffer(struct.pack('<HHIIHHH', 1, 2, rate, rate * 4, 4, 16, 0)); h = P(); buf = c.create_string_buffer(size)
print('open', mm.waveInOpen(c.byref(h), which, form, None, None, 0))
head = Head(c.addressof(buf), size, 0, None, 0, 0, None, None)
print(mm.waveInPrepareHeader(h, c.byref(head), c.sizeof(head)), mm.waveInAddBuffer(h, c.byref(head), c.sizeof(head)), mm.waveInStart(h), flush=True)
time.sleep(float(sys.argv[1]) + 0.3); mm.waveInReset(h)
with wave.open(sys.argv[2], 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(rate); f.writeframes(buf.raw[:head.got])
