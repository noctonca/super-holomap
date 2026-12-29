// Draws the outdoor scenes of LBA2 with the people and things in them, by lba2cc's own code from the files to the pixel:
// LoadScene, InitGrilleExt, StartInitAllObjs, then AffScene with its land (3DEXT), its sorting (SORT.CPP), its bodies and
// sprites, and the land again over each (ZBufBoxOverWrite2). For comparison with `hqr-blood outdoors`: reads what that
// drew from stdin, a header of 11 numbers and the picture's pixels for each view, and says which differ. Of a scene its
// own square is the one that counts, as in the game. What these files ask for of the rest of the game is a stand-in
// (cpp/stand_ins.py) unless it is here. With `walks`, everybody walks their tracks over the land instead, as cpp/walks.cpp
// has them do in rooms, for comparison with `hqr-blood walks DIR outdoors`.
#include "C_EXTERN.H"
#include "AMBIANCE.H"
#include "DIRECTORIES.H"
#include "DISKFUNC.H"
#include "EXTFUNC.H"
#include "INTEXT.H"
#include "GERETRAK.H"
#include "RETAILFIX.H"
#include "3DEXT/EXTERN.H"
#include <ANIM/INTFRAME.H>
#include LZ_CPP
#include "archive.h"
#include <map>

extern U8 *PtrScene, *PtrSce;
extern S16 *PtrZvAnim3DS;

static std::string dir;
static std::map<std::string, std::map<int, std::vector<U8>>> files;
static std::map<int, std::vector<U8>> &file(std::string name) {
    for (auto &c : name) c = toupper(c);
    auto &f = files[name];
    if (f.empty()) {
        auto archive = read_file((dir + "/" + name).c_str());
        for (auto &e : entries(archive)) {
            // Room to spare, all zero: some tiles name a texture past the end of their list.
            auto &out = f[e.slot];
            out.resize(e.size + 131072);
            if (e.method == 0) memcpy(out.data(), e.body, e.size);
            else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
            std::fill(out.begin() + e.size, out.end(), 0);
        }
    }
    return f;
}

const int MAX_SIDE = 2048;
alignas(16) static U8 canvas[MAX_SIDE * MAX_SIDE];
static U8 plate[MAX_SIDE * MAX_SIDE], anims[1 << 20];
static U16 depths[MAX_SIDE * MAX_SIDE];

static T_HQR_HEADER things, ground;
void GetResPath(char *out, U16 size, const char *name) { snprintf(out, size, "%s", name); }
void TheEndCheckFile(const char *name) { fprintf(stderr, "%s: no such entry\n", name); exit(1); }
// Where the camera is, instead of where it would follow the hero.
static S32 view[11];
void FollowCamSetView(void) { SetFollowCamera(view[3], view[4], view[5], view[7], view[6], 0, view[8]); }
S32 RetailFix_On(T_RETAIL_FIX) { return 1; }
static U32 clear_colour;
void SetClearColor(U32 c) { clear_colour = c; }
extern "C" {
void *Log = canvas, *Screen = plate;
U32 TabOffLine[ADELINE_MAX_Y_RES], ModeDesiredX = 640, ModeDesiredY = 480, ModeResX = 640, ModeResY = 480;
volatile U32 TimerRefHR = 1;
void LogPrintf(const char *, ...) {}
void BoxCls(S32, S32, S32, S32) { memset(canvas, clear_colour, ModeDesiredX * ModeDesiredY); }
S32 GpuRenderer_GetSoftwarePolys(void) { return 1; }
S32 HQR_Change_Ressource(T_HQR_HEADER *, const char *) { return 1; }
U32 Load_HQR(const char *name, void *to, S32 index) {
    auto &f = file(name);
    if (!f.count(index)) return 0;
    U32 size = f[index].size() - 131072;
    memcpy(to, f[index].data(), size);
    return size;
}
void *HQR_Get(T_HQR_HEADER *header, S32 index, S32 *) {
    auto &f = header == &things ? file(std::string(IslandName) + ".OBL") : header == &ground ? file(std::string(IslandName) + ".ILE") : file((const char *)header);
    return f.count(index) ? f[index].data() : NULL;
}
}

// Everything that is the same for all scenes.
static void begin(const char *game) {
    dir = game;
    static U8 scene_space[1 << 20], sky[1 << 20], speak[1 << 17];
    static T_LIST_TRI order[1024];
    static U8 map[1 << 18], pages[2][1 << 18];
    IsleMapIndex = map, GroundTexture = pages[0], ObjTexture = pages[1];
    PtrScene = scene_space, SkySeaTexture = sky, BufSpeak = speak, ListTriExt = order, PtrZBuffer = depths, MaxPolySea = 0;
    auto &shared = file("RESS.HQR");
    BufferFile3D = shared[RESS_FILE3D].data();
    PtrZvExtra = (S16 *)shared[RESS_GOODIES_GPC].data(), PtrZvExtraRaw = (S16 *)shared[RESS_GOODRAW_GPC].data(), PtrZvAnim3DS = (S16 *)shared[RESS_ANIM3DS_GPC].data();
    ListAnim3DS = (T_ANIM_3DS *)file("ANIM3DS.HQR").rbegin()->second.data();
    HQR_Bodys = (T_HQR_HEADER *)"BODY.HQR", HQR_Anims = (T_HQR_HEADER *)"ANIM.HQR", HQR_ObjFix = (T_HQR_HEADER *)"OBJFIX.HQR";
    HQRPtrSprite = (T_HQR_HEADER *)"SPRITES.HQR", HQRPtrSpriteRaw = (T_HQR_HEADER *)"SPRIRAW.HQR", HQRPtrAnim3DS = (T_HQR_HEADER *)"ANIM3DS.HQR";
    HQR_Isle_Obj = &things;
    HQR_CubeInfos = HQR_ListDecors = HQR_MapPGround = HQR_ListTexDef = HQR_MapSommetY = HQR_MapIntensity = &ground;
    BufferTexture = shared[6].data();
    Shadow = getenv("SHADOW") ? atoi(getenv("SHADOW")) : 0, DebugFps = 0, FlagDrawHorizon = 1, FirstLoop = TRUE;
    for (int i = 0; i < MAX_EXTRAS; i++) ListExtra[i].Sprite = -1;
    for (int i = 0; i < MAX_INCRUST_DISP; i++) ListIncrustDisp[i].Num = -1;
}

// `look` is the entry of RESS.HQR with an island's palette, shades and fog, as ChoicePalette has it.
static void enter(int n, bool start = true) {
    NumCube = -1;
    LoadScene(n);
    InitGrilleExt(n);
    std::string name = IslandName;
    int look = name == "citabau" ? 42 : name == "citadel" ? 27 : 27 + Island;
    auto &shades = file("RESS.HQR")[look];
    S32 *head = (S32 *)shades.data();
    PtrCLUTFog = PtrCLUTGouraud = shades.data() + head[3], PalLevel = head[6], FogCoul = head[8];
    InitObjects(anims, sizeof anims, GivePtrBody, GivePtrAnim);
    PtrDoAnim = DoAnimExt;
    PtrGetShadow = GetShadowExt, PtrProjectShadow = ProjectShadowExt;
    PtrReajustPos = ReajustPosExt, PtrWorldColBrick = WorldColBrickExt;
    if (start) StartInitAllObjs();
    // The hero isn't among them.
    ListObjet[NUM_PERSO].Obj.Body.Num = -1;
}

#define WALK_ANIM DoAnimExt
#include "walk_alone.h"
#ifdef OUTDOORS_MAIN
#define main OUTDOORS_MAIN
#endif

int main(int argc, char **argv) {
    if (argc != 2 && argc != 3) { fprintf(stderr, "usage: hqr-cpp-outdoors LBA2DIR < views | hqr-cpp-outdoors LBA2DIR walks\n"); return 2; }
    begin(argv[1]);
    if (argc == 3) {
        for (auto &e : file("SCENE.HQR")) {
            if (e.first == 0) continue;
            NumCube = -1;
            TimerRefHR = BEGIN;
            LoadScene(e.first - 1);
            if (CubeMode != CUBE_EXTERIEUR) continue;
            enter(e.first - 1, false);
            walk_all(e.first - 1);
        }
        return 0;
    }
    int same = 0, wrong = 0, last = -1;
    while (fread(view, 4, 11, stdin) == 11) {
        int W = view[0], H = view[1];
        std::vector<U8> mine(W * H);
        if (fread(mine.data(), 1, mine.size(), stdin) != mine.size()) return 1;
        ModeDesiredX = ModeResX = W, ModeDesiredY = ModeResY = H;
        for (int y = 0; y < H; y++) TabOffLine[y] = y * W;
        PTR_TabOffLine = TabOffLine, ScreenPitch = W, PtrTruePal = NULL;
        ClipXMin = ClipYMin = ClipWindowXMin = ClipWindowYMin = 0, ClipXMax = ClipWindowXMax = W - 1, ClipYMax = ClipWindowYMax = H - 1;
        TypeProj = TYPE_3D;
        if (view[2] != last) enter(last = view[2]);
        BetaCam = view[6];
        SetProjection(W / 2, H / 2, 3000, view[9], view[9]);
        AffScene(AFF_ALL_NO_FLIP);
        int bad = 0, first = -1;
        for (int i = 0; i < W * H; i++) if (canvas[i] != mine[i]) { if (!bad++) first = i; }
        if (getenv("SHOW") && atoi(getenv("SHOW")) == view[10]) {
            FILE *f = fopen("theirs.raw", "wb"); fwrite(canvas, 1, W * H, f); fclose(f);
            f = fopen("ours.raw", "wb"); fwrite(mine.data(), 1, W * H, f); fclose(f);
            f = fopen("land.raw", "wb"); fwrite(plate, 1, W * H, f); fclose(f);
        }
        if (!bad) { same++; continue; }
        if (wrong++ < 12) fprintf(stderr, "scene %d view %d: %d of %d differ, first at %d,%d: %d not %d\n", view[2], view[10], bad, W * H, first % W, first / W, mine[first], canvas[first]);
    }
    printf("outdoor scenes: %d views the same, %d differ\n", same, wrong);
    return wrong || !same;
}
