"""Draws the program's icon, a globe with a way across it, and writes app/icon.icns and app/icon.ico: python3 scripts/icon.py.
Both are committed, so a build needn't run this. Nothing in it comes from the games."""
import math, os, struct, zlib

TILT, SPIN = math.radians(24), math.radians(-20)
A, B = (math.radians(38), math.radians(-32)), (math.radians(-8), math.radians(38))  # The way's ends: latitude, longitude.


def point(lat, lon):
    return (math.cos(lat) * math.sin(lon), math.sin(lat), math.cos(lat) * math.cos(lon))


def colour(x, y, step, line):
    """What is at x, y, from -1 to 1 over the square: red, green, blue and whether there is anything."""
    # A square with round corners, as a Mac has them, and some room around it.
    side, corner = 0.805, 0.36
    ox, oy = max(abs(x) - side + corner, 0), max(abs(y) - side + corner, 0)
    if math.hypot(ox, oy) > corner:
        return (0, 0, 0, 0)
    shade = (1 - y) / 2
    back = (10 + 14 * shade, 24 + 30 * shade, 44 + 40 * shade, 1)
    r = math.hypot(x, y) / 0.62
    if r > 1:
        return (171, 255, 255, 1) if r < 1 + line * 0.9 else back
    px, py = x / 0.62, y / 0.62
    pz = math.sqrt(1 - r * r)
    # The globe leans towards us.
    qy, qz = py * math.cos(TILT) + pz * math.sin(TILT), pz * math.cos(TILT) - py * math.sin(TILT)
    lat, lon = math.asin(max(-1, min(1, qy))), math.atan2(px, qz) + SPIN
    here = point(lat, lon)
    a, b = point(*A), point(*B)
    if any(math.dist(here, end) < line * 2.6 for end in (a, b)):
        return (255, 190, 70, 1)
    # The way is the part between its ends of the circle through both.
    n = (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    size = math.hypot(*n)
    off = abs(sum(p * q for p, q in zip(here, n))) / size
    reach = math.dist(a, b)
    if off < line * 0.8 and math.dist(here, a) < reach and math.dist(here, b) < reach:
        return (255, 190, 70, 1)
    grid = math.radians(step)
    to_lat = abs(lat - round(lat / grid) * grid)
    to_lon = abs(lon - round(lon / grid) * grid) * math.cos(lat)
    light = 0.45 + 0.55 * max(0, 0.75 * pz + 0.4 * py - 0.45 * px)
    if min(to_lat, to_lon) < line / 2:
        return (110 * light + 30, 225 * light, 230 * light, 1)
    return (24 * light, 92 * light + 8, 128 * light + 16, 1)


def png(size):
    # The small ones have fewer and thicker lines.
    step, line = (45, 0.13) if size <= 32 else (30, 0.07) if size <= 64 else (30, 0.04)
    n = 6 if size <= 64 else 3 if size <= 256 else 2
    rows = bytearray()
    for row in range(size):
        rows.append(0)
        for col in range(size):
            r = g = b = a = 0
            for i in range(n * n):
                x = (col + (i % n + 0.5) / n) / size * 2 - 1
                y = 1 - (row + (i // n + 0.5) / n) / size * 2
                c = colour(x, y, step, line)
                r, g, b, a = r + c[0], g + c[1], b + c[2], a + c[3]
            rows += bytes([round(r / a), round(g / a), round(b / a), round(255 * a / (n * n))] if a else [0, 0, 0, 0])

    def chunk(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + \
        chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")


app = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app")
made = {size: png(size) for size in (16, 32, 48, 64, 128, 256, 512, 1024)}
kinds = {b"icp4": 16, b"ic11": 32, b"ic12": 64, b"ic07": 128, b"ic08": 256, b"ic09": 512, b"ic10": 1024}
parts = b"".join(kind + struct.pack(">I", len(made[size]) + 8) + made[size] for kind, size in kinds.items())
with open(os.path.join(app, "icon.icns"), "wb") as f:
    f.write(b"icns" + struct.pack(">I", len(parts) + 8) + parts)
sizes = (16, 32, 48, 64, 256)
head, body = struct.pack("<HHH", 0, 1, len(sizes)), b""
for size in sizes:
    head += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(made[size]), 6 + 16 * len(sizes) + len(body))
    body += made[size]
with open(os.path.join(app, "icon.ico"), "wb") as f:
    f.write(head + body)
