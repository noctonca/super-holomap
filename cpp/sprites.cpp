// Draws every sprite and brick with lba2cc's own AffGraph and ScaleSprite, for comparison with
// `hqr-blood pictures`. Each is drawn on a screen of 0s and one of 255s: a pixel that comes out the
// same on both is solid. The GPL-2.0 sources come from a checkout at build time (SVGA_DIR, LZ_CPP).
#include GRAPH_CPP
#include SCALESPI_CPP
#include LZ_CPP
#include "archive.h"

const int W = 512, H = 512;
static U8 screen[W * H];
extern "C" {
void *Log = screen;
U32 ModeDesiredX = W, ModeDesiredY = H, TabOffLine[ADELINE_MAX_Y_RES];
S32 ClipXMin = 0, ClipYMin = 0, ClipXMax = W - 1, ClipYMax = H - 1;
S32 ScreenXMin, ScreenYMin, ScreenXMax, ScreenYMax;
}

static std::vector<U8> unpack(const Entry &e) {
    std::vector<U8> out(e.size);
    if (e.method == 0) memcpy(out.data(), e.body, e.size);
    else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
    return out;
}

static void draw(std::vector<U8> bank, U32 number, bool brick, bool plain) {
    if (brick) bank.insert(bank.begin(), {4, 0, 0, 0});
    const U8 *head = &bank[u32_at(bank, 0)];
    int w = head[0], h = head[1], hx = (S8)head[2], hy = (S8)head[3];
    std::vector<U8> seen[2];
    for (int pass = 0; pass < 2; pass++) {
        memset(screen, pass ? 255 : 0, sizeof screen);
        if (plain) ScaleSprite(0, 128 - hx, 128 - hy, 65536, 65536, bank.data());
        else AffGraph(0, 128 - hx, 128 - hy, bank.data());
        for (int y = 0; y < h; y++)
            seen[pass].insert(seen[pass].end(), &screen[(128 + y) * W + 128], &screen[(128 + y) * W + 128 + w]);
    }
    fwrite(&number, 4, 1, stdout);
    fwrite(head, 1, 4, stdout);
    for (int i = 0; i < w * h; i++) {
        bool solid = seen[0][i] == seen[1][i];
        putchar(solid ? seen[0][i] : 0);
        putchar(solid);
    }
}

int main(int argc, char **argv) {
    if (argc != 3) { fprintf(stderr, "usage: hqr-cpp-sprites LBA1DIR LBA2DIR\n"); return 2; }
    for (int y = 0; y < ADELINE_MAX_Y_RES; y++) TabOffLine[y] = y * W;
    std::string one = argv[1], two = argv[2];
    struct { std::string path; bool brick, plain; int drop; } sets[] = {
        {one + "/SPRITES.HQR", false, false, 0}, {one + "/LBA_BRK.HQR", true, false, 0},
        {two + "/SPRITES.HQR", false, false, 0}, {two + "/SPRIRAW.HQR", false, true, 0},
        {two + "/ANIM3DS.HQR", false, false, 1}, {two + "/LBA_BKG.HQR", true, false, 0},
    };
    for (auto &s : sets) {
        auto file = read_file(s.path.c_str());
        auto all = entries(file);
        U32 first = 0, count = all.size() - s.drop;
        if (s.path.find("LBA_BKG") != std::string::npos) {
            auto head = unpack(all[0]);
            first = head[6] | head[7] << 8;
            count = head[8] | head[9] << 8;
        }
        for (U32 i = 0; i < count; i++) draw(unpack(all[first + i]), i, s.brick, s.plain);
    }
}
