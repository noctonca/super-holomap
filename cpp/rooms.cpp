// Draws every room with lba2cc's own loader and painter (LoadUsedBrick, CopyMapToCube, AffGrille), for
// comparison with `hqr-blood rooms`. The canvas is large enough for a whole room, not one screen.
// Rooms are drawn over 0s and over 255s, to tell solid pixels from see-through ones. LBA1's rooms go
// through the same LBA2 code, their data put in LBA2's order. The GPL-2.0 sources come from a checkout.
#include <SYSTEM/LIMITS.H>
#undef ADELINE_MAX_Y_RES
#define ADELINE_MAX_Y_RES 2048
#include GRILLE_CPP
#include GRILLE_A_CPP
#include GRAPH_CPP
#include LZ_CPP
#include "archive.h"

const int W = 3088, H = 2048;
static U8 canvas[W * H], work[W * H];
static std::string brick_file;

// What the game's other files would supply.
extern "C" {
void *Log = canvas, *Screen = work;
U32 ModeDesiredX = W, ModeDesiredY = H, TabOffLine[ADELINE_MAX_Y_RES];
S32 ClipXMin = 0, ClipYMin = 0, ClipXMax = W - 1, ClipYMax = H - 1;
S32 ScreenXMin, ScreenYMin, ScreenXMax, ScreenYMax;
S32 IsoScale = ISO_SCALE_ONE, Xp, Yp;
void Projrec_Map2Screen(S32, S32, S32, S32, S32) {}
S32 GpuRenderer_DrawBrick(S32, S32, S32, U16) { return FALSE; }
static FILE *file;
S32 OpenRead(const char *name) { return (file = fopen(name, "rb")) ? 1 : 0; }
S32 Close(S32) { return fclose(file); }
S32 Read(S32, void *to, U32 size) { return fread(to, 1, size, file); }
S32 Seek(S32, S32 offset, ESeekOrigin origin) { return fseek(file, offset, (int)origin); }
}
S32 StartXCube = 32, StartYCube = 8, StartZCube = 32;
void GetResPath(char *out, U16 size, const char *) { snprintf(out, size, "%s", brick_file.c_str()); }
void FollowCamIsoPan(int *x, int *y) { *x = *y = 0; }
S32 PtrProjectPoint(S32, S32, S32) { return 0; }
void Message(const char *, S32) {}

static std::vector<U8> unpack(const Entry &e) {
    std::vector<U8> out(e.size);
    if (e.method == 0) memcpy(out.data(), e.body, e.size);
    else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
    return out;
}

static void room(U32 number, std::vector<U8> map, std::vector<U8> blocks) {
    static std::vector<U8> bricks(8 << 20), cube(64 * 64 * 25 * 2);
    map.resize(map.size() + 1024);
    BufMap = map.data(), TabBlock = blocks.data(), BufferBrick = bricks.data(), BufCube = cube.data();
    GriHeader = (T_GRI_HEADER *)BufMap;
    if (!LoadUsedBrick()) { fprintf(stderr, "room %u: no bricks\n", number); exit(1); }
    CopyMapToCube();
    std::vector<U8> seen[2];
    for (int pass = 0; pass < 2; pass++) {
        memset(canvas, pass ? 255 : 0, sizeof canvas);
        Log = canvas;
        AffGrille();
        seen[pass].assign(canvas, canvas + sizeof canvas);
    }
    int x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++)
        if (seen[0][y * W + x] == seen[1][y * W + x])
            x0 = std::min(x0, x), y0 = std::min(y0, y), x1 = std::max(x1, x + 1), y1 = std::max(y1, y + 1);
    // Row 0 of `hqr-blood rooms` is row 2 here.
    U32 head[5] = {number, (U32)x0, (U32)y0 - 2, (U32)x1, (U32)y1 - 2};
    fwrite(head, 4, 5, stdout);
    for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) {
        bool solid = seen[0][y * W + x] == seen[1][y * W + x];
        putchar_unlocked(solid ? seen[0][y * W + x] : 0);
        putchar_unlocked(solid);
    }
}

int main(int argc, char **argv) {
    if (argc != 3) { fprintf(stderr, "usage: hqr-cpp-rooms LBA1DIR LBA2DIR\n"); return 2; }
    for (int y = 0; y < H; y++) TabOffLine[y] = y * W;
    std::string one = argv[1], two = argv[2];

    auto gri = read_file((one + "/LBA_GRI.HQR").c_str()), bll = read_file((one + "/LBA_BLL.HQR").c_str());
    auto grids = entries(gri), sets = entries(bll);
    brick_file = one + "/LBA_BRK.HQR";
    BkgHeader = T_BKG_HEADER();
    BkgHeader.Max_Brk = entries(read_file(brick_file.c_str())).size();
    BkgHeader.ForbidenBrick = MAX_BRICK_GAME - 1;
    for (U32 i = 0; i < 120; i++) {
        // LBA1 has no header, and keeps the used blocks in the last 32 bytes.
        auto map = unpack(grids[i]);
        std::vector<U8> front(2);
        front.insert(front.end(), map.end() - 32, map.end());
        map.insert(map.begin(), front.begin(), front.end());
        room(i, map, unpack(sets[i]));
    }

    brick_file = two + "/LBA_BKG.HQR";
    auto bkg = read_file(brick_file.c_str());
    auto all = entries(bkg);
    auto head = unpack(all[0]);
    memcpy(&BkgHeader, head.data(), sizeof BkgHeader);
    for (U32 i = 0; i < U32(BkgHeader.Grm_Start - BkgHeader.Gri_Start); i++) {
        auto map = unpack(all[BkgHeader.Gri_Start + i]);
        room(i, map, unpack(all[BkgHeader.Bll_Start + map[0]]));
    }
}
