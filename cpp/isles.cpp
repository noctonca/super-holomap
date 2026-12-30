// Draws LBA2's islands with lba2cc's own code (SOURCES/3DEXT and what it stands on), for comparison
// with `hqr-blood isles`: reads what that drew from stdin, a header of 21 numbers and the picture's
// pixels for each view, and says which differ. A view is as the 1997 game has it, or with lba2cc's fix_near_scenery
// and somebody to be seen through what hides them. The GPL-2.0 sources come from a checkout.
#include TERRAIN_CPP
#include VAR_EXT_CPP
#include LOADISLE_CPP
#include DECORS_CPP
#include NEARSCENERY_CPP
#include LZ_CPP
#include "archive.h"
#include <algorithm>
#include <map>

const int MAX_SIDE = 2048;
alignas(16) static U8 canvas[MAX_SIDE * MAX_SIDE];
static U16 depths[MAX_SIDE * MAX_SIDE];

// What the game's other files would supply.
void *Log = canvas, *Screen = canvas;
U32 ModeDesiredX = 640, ModeDesiredY = 480, ModeResX = 640, ModeResY = 480;
U32 TabOffLine[ADELINE_MAX_Y_RES];
volatile U32 TimerRefHR = 0;
char IslandName[ADELINE_MAX_PATH];
S32 CurrentCubeX, CurrentCubeY, FlagDrawHorizon = 1;
S16 ListVarGame[1024];
U32 IsleObjMem, CubeInfosMem, ListDecorsMem, MapPGroundMem, ListTexDefMem, MapSommetYMem, MapIntensityMem;
extern "C" { PTR_U8 BufSpeak; }
S32 RetailFix_On(T_RETAIL_FIX) { return 1; }
static U32 clear_colour;
void SetClearColor(U32 c) { clear_colour = c; }
void BoxCls(S32, S32, S32, S32) { memset(canvas, clear_colour, ModeDesiredX * ModeDesiredY); }
void BoxStaticAdd(S32, S32, S32, S32) {}
S32 GpuRenderer_IsActive(void) { return 0; }
S32 GpuRenderer_GetSoftwarePolys(void) { return 1; }
S32 Min3(S32 a, S32 b, S32 c) { return std::min(a, std::min(b, c)); }
S32 Max3(S32 a, S32 b, S32 c) { return std::max(a, std::max(b, c)); }

static std::vector<U8> unpack(const std::vector<U8> &archive, const Entry &e) {
    // Room to spare, all zero: some tiles name a texture past the end of their list.
    std::vector<U8> out(e.size + 131072);
    if (e.method == 0) memcpy(out.data(), e.body, e.size);
    else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
    std::fill(out.begin() + e.size, out.end(), 0);
    return out;
}
static std::map<int, std::vector<U8>> load(const std::string &path) {
    auto archive = read_file(path.c_str());
    std::map<int, std::vector<U8>> out;
    for (auto &e : entries(archive)) out[e.slot] = unpack(archive, e);
    return out;
}

// MOON.ILE keeps the places in the ground's texture as whole texels, a byte each, in records of 8 bytes, and has
// zeros where the other islands say that there is no moving water. The game has no reader for that, so it is
// given in the others' layout: 12 bytes, a texel being 256.
static void relay(std::map<int, std::vector<U8>> &isle) {
    const size_t spare = 131072;
    for (auto &one : isle) {
        int slot = one.first;
        auto &part = one.second;
        size_t size = part.size() - spare;
        if (slot < 6 || slot % 6 != 0 || size % 12 == 0 || size % 8 != 0) continue;
        std::vector<U8> out;
        for (size_t i = 0; i < size; i++) if (i % 8 < 6) out.push_back(0), out.push_back(part[i]);
        out.resize(out.size() + spare);
        part = out;
        S32 *facts = (S32 *)isle[slot - 3].data();
        for (int i = 6; i < 10; i++) facts[i] = -1;
    }
}

static std::map<int, std::vector<U8>> ground, things;
static T_HQR_HEADER *const GROUND = (T_HQR_HEADER *)1, *const THINGS = (T_HQR_HEADER *)2;
extern "C" void *HQR_Get(T_HQR_HEADER *h, S32 i, S32 *) { return (h == THINGS ? things : ground)[i].data(); }

int main(int argc, char **argv) {
    if (argc < 5) { fprintf(stderr, "usage: hqr-cpp-isles LBA2DIR NAME WAVES LOOK < views\n"); return 2; }
    std::string dir = argv[1], name = argv[2];
    ground = load(dir + "/" + name + ".ILE"), things = load(dir + "/" + name + ".OBL");
    relay(ground);
    auto ress = load(dir + "/RESS.HQR");
    std::vector<U8> &waves = ress[atoi(argv[3])], &look = ress[atoi(argv[4])], speak(1 << 17);
    S32 *head = (S32 *)look.data();

    BufSpeak = speak.data(), IsleMapIndex = ground[0].data(), GroundTexture = ground[1].data(), ObjTexture = ground[2].data();
    SkySeaTexture = waves.data(), PtrZBuffer = depths, MaxPolySea = 0;
    HQR_Isle_Obj = THINGS;
    HQR_CubeInfos = HQR_ListDecors = HQR_MapPGround = HQR_ListTexDef = HQR_MapSommetY = HQR_MapIntensity = GROUND;
    std::vector<T_LIST_TRI> order(1024);
    ListTriExt = order.data();
    PtrCLUTFog = PtrCLUTGouraud = look.data() + head[3], PalLevel = head[6], FogCoul = head[8];

    S32 h[21], same = 0, wrong = 0, close = 0, through = 0;
    while (fread(h, 4, 21, stdin) == 21) {
        int W = h[0], H = h[1];
        std::vector<U8> mine(W * H);
        if (fread(mine.data(), 1, mine.size(), stdin) != mine.size()) return 1;
        ModeDesiredX = ModeResX = W, ModeDesiredY = ModeResY = H;
        for (int y = 0; y < H; y++) TabOffLine[y] = y * W;
        PTR_TabOffLine = TabOffLine, ScreenPitch = W, PtrTruePal = NULL;
        ClipXMin = ClipYMin = ClipWindowXMin = ClipWindowYMin = 0, ClipXMax = ClipWindowXMax = W - 1, ClipYMax = ClipWindowYMax = H - 1;
        CurrentCubeX = h[2], CurrentCubeY = h[3], BetaCam = h[7];
        SetProjection(W / 2, H / 2, 3000, h[10], h[10]);
        LoadCube(CurrentCubeX, CurrentCubeY);
        SetFollowCamera(h[4], h[5], h[6], h[8], h[7], 0, h[9]);
        SetLightVector(AlphaLight, BetaLight, 0);
        Switch_Fillers(FILL_POLY_FOG_ZBUFFER);
        // The water's step, by the game's own routine. That only runs if water was drawn, so it is told so.
        if (h[12]) {
            CntAniPoly8 = (h[12] - 1) % 8, CntAniPoly6 = (h[12] - 1) % 6;
            TimerAniPoly = 0, TimerRefHR = 1, NbAniPoly = MaxPolySea = 1;
            DoAnimatedPolys();
            MaxPolySea = 0;
        }
        ClearAniPoly();
        ClsTerrainZBuf();
        LoadCube(CurrentCubeX, CurrentCubeY);
        // As AffGrilleExt has it. 13 is whether, 14 whether what hid them in the view before counts, then who it is.
        if (h[13]) {
            NearCut = NearScenery_Distance(), close++;
            if (!h[14]) NearScenery_Reset();
            T_NEAR_FOLLOWED who = {h[15], h[16], h[17], h[18], h[19], h[18] > 0, h[20]};
            NearScenery_Begin(&who);
        }
        DrawHorizon2ZBuf();
        AffichageTerrainZBuf();
        DrawSkySeaZBuf();
        if (NearCut) {
            int any = 0;
            for (int c = 0; c < CubeCount; c++) for (int i = 0; i < Cubes[c].Count; i++) any |= Pieces[Cubes[c].First + i].Hides;
            through += any, NearCut = 0;
        }
        int bad = 0, first = -1;
        for (int i = 0; i < W * H; i++) if (canvas[i] != mine[i]) { if (!bad++) first = i; }
        if (!bad) { same++; continue; }
        if (wrong++ < 6) fprintf(stderr, "%s view %d%s: %d of %d differ, first at %d,%d: %d not %d\n", argv[2], h[11], h[14] ? " (goes on)" : h[13] ? " (close)" : "", bad, W * H, first % W, first / W, mine[first], canvas[first]);
        if (getenv("SHOW") && atoi(getenv("SHOW")) == h[11]) {
            FILE *f = fopen("theirs.raw", "wb"); fwrite(canvas, 1, W * H, f); fclose(f);
            f = fopen("ours.raw", "wb"); fwrite(mine.data(), 1, W * H, f); fclose(f);
        }
    }
    printf("%s: %d views the same, %d differ, %d close by, %d of them through something\n", argv[2], same, wrong, close, through);
    return wrong || !same;
}
