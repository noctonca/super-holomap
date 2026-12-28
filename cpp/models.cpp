// Draws LBA2 models or objects with lba2cc's own code (ObjectDisplay and the fillers under it), for comparison
// with `hqr-blood models` or `objects`: 32 views at rest, then 32 in the first picture of animation 0. Drawn over
// 0s and over 255s, to tell solid pixels from see-through ones. The GPL-2.0 sources come from a
// checkout.
#include <3D/CAMERA.H>
#include <3D/LIGHT.H>
#include <3D/PROJ.H>
#include <OBJECT/AFF_OBJ.H>
#include <POLYGON/POLY.H>
#include <SVGA/CLIP.H>
#include <SVGA/SCREEN.H>
#include <SVGA/VIDEO.H>
#include <SYSTEM/TIMER.H>
#include LZ_CPP
#include "archive.h"
#include <algorithm>

const int W = 2048, H = ADELINE_MAX_Y_RES;
alignas(16) static U8 canvas[W * H];
// What a pixel is, by how it came out over 0s and over 255s: 0 see-through, 1 solid, 2 glass, which
// keeps the low half of what is behind it.
static U8 kind(U8 over0, U8 over255) { return over0 == over255 ? 1 : (over0 ^ over255) == 15 ? 2 : 0; }

// What the game's other files would supply.
void *Log = canvas, *Screen = canvas;
U32 ModeDesiredX = W, ModeDesiredY = H, ModeResX = W, ModeResY = H;
U32 TabOffLine[ADELINE_MAX_Y_RES];
volatile U32 TimerRefHR = 0;

static std::vector<U8> unpack(const std::vector<U8> &archive, U32 slot) {
    for (auto &e : entries(archive)) if (e.slot == slot) {
        // Room to spare: the drawing code reads whole records.
        std::vector<U8> out(e.size + 4096);
        if (e.method == 0) memcpy(out.data(), e.body, e.size);
        else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
        return out;
    }
    fprintf(stderr, "no slot %u\n", slot);
    exit(1);
}

static void draw(U32 slot, S32 reach, std::vector<U8> body, const std::vector<U8> &anim) {
    S32 *head = (S32 *)body.data();
    S32 middle = (head[4] + head[5]) >> 1;
    static std::vector<U8> seen[2];
    for (int k = 0; k < 64; k++) {
        int v = k % 32;
        static const int zooms[] = {400, 700, 1000}, tilts[] = {0, 100, 300, 4000};
        if (v % 8 == 7 && reach < 8000) {
            SetIsoProjection(W / 2, H / 2);
            SetPosCamera(0, 0, 0);
            SetAngleCamera(0, 0, 0);
        } else {
            SetProjection(W / 2, H / 2, 16, zooms[v % 3], zooms[v % 3]);
            SetFollowCamera(0, 0, 0, tilts[v % 4], 0, 0, reach * (4 + v % 5));
        }
        SetLightVector(414, 136, 0);
        static T_OBJ_3D obj;
        memset(&obj, 0, sizeof obj);
        obj.Y = -middle, obj.Beta = v * 131, obj.Body.Ptr = body.data();
        if (k >= 32) memcpy(obj.CurrentFrame, &anim[24], std::min<size_t>(sizeof obj.CurrentFrame, (*(U16 *)&anim[2] - 1) * 8));
        TransFctBody = NULL;
        for (int pass = 0; pass < 2; pass++) {
            memset(canvas, pass ? 255 : 0, sizeof canvas);
            ObjectDisplay(&obj);
            seen[pass].assign(canvas, canvas + sizeof canvas);
        }
        int x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++)
            if (kind(seen[0][y * W + x], seen[1][y * W + x]))
                x0 = std::min(x0, x), y0 = std::min(y0, y), x1 = std::max(x1, x + 1), y1 = std::max(y1, y + 1);
        if (x1 == 0) x0 = y0 = 0;
        // Counted from the canvas's corner, W / 2 left of the middle and H / 2 above it.
        U32 box[5] = {slot * 64 + k, (U32)x0, (U32)y0, (U32)x1, (U32)y1};
        fwrite(box, 4, 5, stdout);
        for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) {
            U8 solid = kind(seen[0][y * W + x], seen[1][y * W + x]);
            putchar_unlocked(solid ? seen[0][y * W + x] : 0);
            putchar_unlocked(solid);
        }
    }
}

int main(int argc, char **argv) {
    if (argc < 4) { fprintf(stderr, "usage: hqr-cpp-models LBA2DIR BODY|OBJFIX SLOT,REACH...\n"); return 2; }
    std::string dir = argv[1];
    auto bodies = read_file((dir + "/" + argv[2] + ".HQR").c_str());
    auto anim = unpack(read_file((dir + "/ANIM.HQR").c_str()), 0);
    auto ress = read_file((dir + "/RESS.HQR").c_str());
    auto page = unpack(ress, 6), look = unpack(ress, 42);

    ScreenPitch = W;
    for (U32 y = 0; y < H; y++) TabOffLine[y] = y * W;
    PTR_TabOffLine = TabOffLine;
    ClipXMin = ClipYMin = 0, ClipXMax = W - 1, ClipYMax = H - 1;
    Switch_Fillers(FILL_POLY_TEXTURES);
    ObjPtrMap = PtrMap = page.data();
    PtrCLUTFog = PtrCLUTGouraud = look.data() + *(S32 *)&look[12];
    for (int i = 3; i < argc; i++) draw(atoi(argv[i]), atoi(strchr(argv[i], ',') + 1), unpack(bodies, atoi(argv[i])), anim);
}
