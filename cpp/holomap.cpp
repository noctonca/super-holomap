// Draws LBA2's holomap with lba2cc's own code (SOURCES/HOLOGLOB.CPP, HOLOPLAN.CPP and HOLOBODY.CPP, and the 3D and
// fill code under them), for comparison with `hqr-blood holomap`, and with `roam` how it moves, for `hqr-blood roam`.
// With another third argument it writes instead what `hqr-blood old-holomap` and `hqr-blood texts` do, by the few functions of both games that find a journey or
// a text, cut out of their sources by scripts/build.sh. The sources come from checkouts.
#include <OBJECT/AFF_OBJ.H>
// Twinsen is left out: he isn't part of the holomap's file.
#define ObjectDisplay(object) 0
#include HOLOGLOB_CPP
#include "UI_CANVAS.H"
#include HOLOPLAN_CPP
#include HOLOBODY_CPP
#include LZ_CPP
#include "archive.h"
#include <map>

const int MAX_SIDE = 1024;
alignas(16) static U8 canvas[MAX_SIDE * MAX_SIDE], work[1 << 22];
static U16 depths[MAX_SIDE * MAX_SIDE];
static std::map<int, std::vector<U8>> holo;

static std::map<int, std::vector<U8>> load(const std::string &path) {
    auto archive = read_file(path.c_str());
    std::map<int, std::vector<U8>> out;
    for (auto &e : entries(archive)) {
        // Room to spare: unpacking writes a little past the end.
        std::vector<U8> &data = out[e.slot];
        data.resize(e.size + 4096);
        if (e.method == 0) memcpy(data.data(), e.body, e.size);
        else ExpandLZ(data.data(), (void *)e.body, e.size, e.method + 1);
        data.resize(e.size);
    }
    return out;
}

// What the game's other files would supply.
void *Log = canvas, *Screen = work;
U8 *ScreenAux = work + (1 << 20);
U32 ModeDesiredX, ModeDesiredY, ModeResX, ModeResY, TabOffLine[ADELINE_MAX_Y_RES];
volatile U32 TimerRefHR = 0;
S32 Dial_Y0, Planet, Island = 0, NumCube, CurrentCubeX, CurrentCubeY;
S32 BoxClipXMin, BoxClipXMax, BoxClipYMin, BoxClipYMax;
U8 FlagRain = 0, NumBuggy = 0;
S16 ListVarGame[1024];
S_BUGGY ListBuggy[MAX_BUGGYS];
T_OBJET ListObjet[100];
T_SORT ListTri[1024];
Struc_Point Tab_Points[64];
void BoxCls(S32, S32, S32, S32) {}
void BoxMovingAdd(S32, S32, S32, S32) {}
void BoxUpdate() {}
// What HoloPlan() calls while a plan grows. It ends at the name's window, which comes after that.
static U8 spare[MAX_SIDE * MAX_SIDE];
U8 *BufSpeak = spare;
static bool growing;
void HoloInitDialWindow() { FlagHoloEnd = growing; }
void FastCopy(void *to, void *from, U32 size) { if (growing && to == spare) memcpy(to, from, size); }
void ManageTime() { TimerRefHR += 16; }
BOX_FUNC *BoxOneClean;
S32 FlagFade, MyKey, X_Dial;
U32 Input;
char *PtDial;
U8 *PtrPal;
void DefaultBoxOneClean(T_BOX *) {}
void BoxReset() {}
void BoxStaticFullflip() {}
void Control_ScreenshotTo(const char *) {}
void GetInput(U32) {}
void MyGetInput() {}
U32 MenuInput_Get() { return 0; }
U32 MenuInput_Held() { return 0; }
S32 ObjectSetInterAnim(T_OBJ_3D *) { return 0; }
void SetTimerHR(U32) {}
S32 SizeFont(char *) { return 0; }
S32 GetText(S32) { return 0; }
void CommonOpenDial(S32) {}
void NextDialWindow() {}
S32 NextDialCar() { return 0; }
void CheckSaveLogPcx(U8 *) {}
void FadeToPal(U8 *) {}
void GpuRenderer_ClearFBO() {}
void GpuRenderer_SetSceneClearIndex(U8) {}
void GpuRenderer_SetSoftwarePolys(S32) {}
void ObjectClear(T_OBJ_3D *) {}
void ObjectInitAnim(T_OBJ_3D *, void *) {}
void ObjectInitBody(T_OBJ_3D *, void *) {}
void GetResPath(char *, U16, const char *) {}
void TheEndCheckFile(const char *) { exit(1); }
S32 HQF_ResSize(const char *, S32 slot) { return holo[slot].size(); }
U32 Load_HQR(const char *, void *to, S32 slot) {
    memcpy(to, holo[slot].data(), holo[slot].size());
    return holo[slot].size();
}
// At 640x480 centred is as it is.
// lba2cc can draw the holomap larger, to suit the screen. Here it has the game's own size.
bool Canvas_ScalesUi() { return false; }
S32 Canvas_X(S32 x) { return x; }
S32 Canvas_Y(S32 y) { return y; }
void Canvas_Fit(float *s, float *x, float *y) { *s = 1, *x = *y = 0; }
void Canvas_BeginFrame() {}
S32 UiRoom_W() { return ModeDesiredX; }
S32 UiRoom_H() { return ModeDesiredY; }
UiScaleHold::UiScaleHold() {}
UiScaleHold::~UiScaleHold() {}
U32 Image_LoadInBox(const char *, void *to, S32 slot, S32, S32, S32, S32) { return Load_HQR("", to, slot); }
U32 Image_LoadCentered(const char *, void *to, S32 slot) { return Load_HQR("", to, slot); }

static void put(S32 n) { fwrite(&n, 4, 1, stdout); }
static void put(const std::vector<U8> &data) { fwrite(data.data(), 1, data.size(), stdout); }

static void size(int width, int height) {
    ModeDesiredX = ModeResX = width, ModeDesiredY = ModeResY = height;
    for (int y = 0; y < height; y++) TabOffLine[y] = y * width;
    PTR_TabOffLine = TabOffLine, ScreenPitch = width;
    ClipWindowXMin = ClipWindowYMin = 0, ClipWindowXMax = width - 1, ClipWindowYMax = height - 1;
    SetClip(0, 0, width - 1, height - 1);
    // No dialogue below: the picture goes on to its end.
    Dial_Y0 = height;
}

// Arrows over any places, by giving them to the slots the game looks in.
static T_ARROW all[MAX_OBJECTIF + MAX_CUBE];
static void mark(int slot, int place, int swing, bool small, int planet, int island) {
    TabArrow[slot] = all[place];
    TabArrow[slot].FlagHolo = 1, TabArrow[slot].Planet = planet, TabArrow[slot].Island = island;
    DecalTimerRef[slot] = swing;
    if (small) TwinsenLinkArrow = slot;
}
static void unmark() {
    memcpy(TabArrow, all, sizeof all);
    for (auto &a : TabArrow) a.FlagHolo = 0;
    // Neither linked to an arrow, nor alone.
    TwinsenLinkArrow = -2, NumObjectif = OldObjectif = -1;
}

static void holomap() {
    InitHoloMap();
    memcpy(all, TabArrow, sizeof all);
    for (auto &a : all) for (S32 n : {a.X, a.Y, a.Z, a.Alpha, a.Beta, a.Alt, a.Mess, (S32)a.FlagHolo, (S32)a.Planet, (S32)a.Island}) put(n);
    size(640, 480);
    static std::vector<U8> nobody(4096);
    PtCurrentBody = PtCurrentAnim = nobody.data(), SizeCurrentBody = SizeCurrentAnim = 4096;
    PtrZBuffer = depths;
    SetFog(12000, 48000);
    for (int planet = 0; planet < 4; planet++) {
        InitHoloGlobe(planet);
        for (int i = 0; i < 33 * 17 * 2; i++) put(PtrMapping[i]);
        for (int i = 0; i < 33 * 17 * 3; i++) put((S16)PtrCoorGlobe[i]);
        fwrite(PtrTextMap, 1, 65536, stdout);
    }
    for (int plan = 0; plan < 14; plan++) if (holo.count(19 + plan * 2)) put(holo[19 + plan * 2]);
    put(holo[HQR_SUN_HMG]);
    ZoomPlanet = 8000;
    for (int i = 0; i < MAX_OBJECTIF + MAX_CUBE; i++) DestAlpha = DestBeta = 0, FindAngleIsland(i), put(DestAlpha), put(DestBeta);

    static const int distances[] = {8000, 12000, 3000, 5000, 20000}, sizes[][2] = {{640, 480}, {800, 600}, {641, 482}};
    for (int k = 0; k < 4 * 60; k++) {
        size(sizes[k % 3][0], sizes[k % 3][1]);
        InitHoloGlobe(k / 60);
        SetProjection((S32)ModeDesiredX / 2, CENTERY + UI_VCENTER_OFS, 128, k % 4 == 3 ? 1600 : 1024, k % 4 == 3 ? 1600 : 1024);
        HoloAlpha = k * 577 % 4096, HoloBeta = k * 1319 % 4096, HoloGamma = 0, ZoomPlanet = distances[k % 5];
        unmark();
        for (int j = 0; j < 8; j++) mark(j, j < 4 ? (k + j * 3) % 12 : (k * 37 + j * 61) % 305, (k * 411 + j * 700) % 4096, j == 5, Planet, 0);
        memset(canvas, 0, sizeof canvas), memset(depths, 255, sizeof depths);
        // As HoloGlobe() goes about a frame.
        DrawListHoloGlobe(0);
        SetFollowCamera(0, 0, 0, HoloAlpha, HoloBeta, HoloGamma, ZoomPlanet);
        SetLightVector(HoloAlpha, HoloBeta, HoloGamma);
        ComputeGlobeProj();
        DrawHolomap();
        DrawListHoloGlobe(1);
        for (int j = 0; j < 8; j++) {
            DistObjectif = 0xFFFFFFFF;
            ComputeObjectifPlanet(j);
            bool front = Z0 > 0;
            put(front ? XpNextObjectif : -32768), put(front ? YpNextObjectif : -32768);
        }
        fwrite(canvas, 1, ModeDesiredX * ModeDesiredY, stdout);
    }

    size(640, 480);
    Switch_Fillers(FILL_POLY_TEXTURES);
    FlagMap = 1;
    for (int plan = 0; plan < 14; plan++) {
        if (!holo.count(18 + plan * 2)) continue;
        ZoomedIsland = plan == 12 ? 0 : plan == 13 ? 5 : plan;
        ListVarGame[FLAG_CHAPTER] = plan == 12 ? 2 : 0, ListVarGame[FLAG_CELEBRATION] = plan == 13;
        for (int v = 0; v < 8; v++) {
            InitHoloPlan();
            unmark();
            int marks = 0;
            for (int i = 50; i < MAX_OBJECTIF + MAX_CUBE; i++) {
                if (all[i].Island != ZoomedIsland) continue;
                mark(i, i, (v * 500 + i * 77) % 4096, marks++ == v * 3, 0, ZoomedIsland);
                LongWorldRotatePoint(all[i].X, all[i].Y, all[i].Z);
                bool seen = LongProjectPoint(X0, Y0, Z0);
                put(seen ? Xp : -32768), put(seen ? Yp : -32768);
            }
            DrawListHoloPlan();
            fwrite(canvas, 1, 640 * 480, stdout);
        }
    }
}

// Turning to a place, being turned past it, choosing the next one, and a plan that grows: the game's own functions
// and the order of its loops.
static void roam() {
    InitHoloMap();
    memcpy(all, TabArrow, sizeof all);
    size(640, 480);
    static std::vector<U8> nobody(4096);
    PtCurrentBody = PtCurrentAnim = nobody.data(), SizeCurrentBody = SizeCurrentAnim = 4096;
    PtrZBuffer = depths;
    SetFog(12000, 48000);
    Island = 99;
    for (int k = 0; k < 200; k++) {
        HoloAlpha = k * 577 % 4096, HoloBeta = k * 1319 % 4096, DestAlpha = k * 911 % 4096, DestBeta = k * 331 % 4096;
        MemoTimerRot = TimerRefHR = 0;
        if (HoloAlpha == DestAlpha && HoloBeta == DestBeta) continue;
        for (int there = 0; !there;) TimerRefHR += 7 + k % 40, there = GoToArrow(), put(HoloAlpha), put(HoloBeta);
    }
    for (int i = 0; i < 60; i++) for (int far : {ZOOM_PLANET, ZOOM_PLANET_SOUSGAZ}) put(BoundRegleTrois(ZOOM_INIT_PLANET, far, 500, i * 10));

    for (int planet = 0; planet < 4; planet++) {
        InitHoloGlobe(planet);
        InitAngleArrow();
        ZoomPlanet = ZOOM_PLANET;
        unmark();
        InitAngleArrow();
        std::vector<int> places;
        for (int i = 0; i < 12; i++) if (all[i].Planet == planet) places.push_back(i), TabArrow[i].FlagHolo = 1;
        DestAlpha = DestBeta = 0, FindAngleIsland(places[0]);
        NumObjectif = -1, OldObjectif = -2, FlagMap = 0;
        for (int k = 0; k < 150; k++) {
            TimerRefHR = 5000 + planet * 77 + k * 20;
            HoloAlpha = (DestAlpha + abs(k - 60) * 6 - 200) & 4095, HoloBeta = (DestBeta + abs(k - 75) * 9 - 100) & 4095, HoloGamma = 0;
            // The game finds it while it draws the frame before.
            DistObjectif = 100, NextObjectif = -1;
            for (int i : places) {
                S32 memo[] = {NextObjectif, (S32)DistObjectif, XpNextObjectif, YpNextObjectif};
                ComputeObjectifPlanet(i);
                if (Z0 <= 0) NextObjectif = memo[0], DistObjectif = memo[1], XpNextObjectif = memo[2], YpNextObjectif = memo[3];
            }
            PrepareObjectifPlanet();
            memset(canvas, 0, sizeof canvas), memset(depths, 255, sizeof depths);
            DrawListHoloGlobe(0);
            SetFollowCamera(0, 0, 0, HoloAlpha, HoloBeta, HoloGamma, ZoomPlanet);
            SetLightVector(HoloAlpha, HoloBeta, HoloGamma);
            ComputeGlobeProj();
            DrawHolomap();
            AffReticule();
            DrawListHoloGlobe(1);
            OldObjectif = NumObjectif;
            put(NumObjectif);
            fwrite(canvas, 1, ModeDesiredX * ModeDesiredY, stdout);
        }
    }

    size(640, 480);
    Switch_Fillers(FILL_POLY_TEXTURES);
    for (int plan = 0; plan < 12; plan++) {
        if (!holo.count(18 + plan * 2)) continue;
        ZoomedIsland = plan, FlagMap = 1;
        InitHoloPlan();
        unmark();
        std::vector<int> places;
        for (int i = 50; i < MAX_OBJECTIF + MAX_CUBE; i++) {
            if (all[i].Island != plan) continue;
            LongWorldRotatePoint(all[i].X, all[i].Y, all[i].Z);
            if (LongProjectPoint(X0, Y0, Z0)) places.push_back(i), TabArrow[i].FlagHolo = 1;
        }
        for (int i : places) for (int dir : {1, 2, 4, 8}) {
            LongWorldRotatePoint(all[i].X, all[i].Y, all[i].Z);
            LongProjectPoint(X0, Y0, Z0);
            NumObjectif = i, XpObjectif = Xp, YpObjectif = Yp;
            SearchObjectifIsland(dir);
            put(NumObjectif);
        }
        if (plan != 0 && plan != 4) continue;
        // InitAngleArrow() leaves out the last places, whose arrows then come to their rest once, the first time.
        for (auto &d : DecalTimerRef) d = 3072;
        growing = true, FlagHoloEnd = 0;
        HoloPlan(plan);
        growing = false;
    }
}
// Each picture of a plan that grows ends here, and so does the first, of all of the screen.
void BoxStaticAdd(S32 x0, S32 y0, S32 x1, S32 y1) {
    if (!growing) return;
    for (S32 n : {x0, y0, x1, y1}) put(n);
    for (int y = y0; y <= y1; y++) fwrite(canvas + y * 640 + x0, 1, x1 - x0 + 1, stdout);
}

namespace lba1 {
typedef S32 LONG;
typedef U16 UWORD;
typedef U8 UBYTE;
typedef S16 WORD;
static UBYTE *ListTraj, *BufText, *PtText;
static UWORD *BufOrder;
static LONG MaxText, SizeText;
#include LBA1_INC

static void holomap(const std::string &dir) {
    auto ress = load(dir + "/RESS.HQR");
    for (int slot : {5, 6, 7}) put(ress[slot]);
    WORD *places = (WORD *)ress[8].data();
    for (size_t i = 0; i < ress[8].size() / 2; i++) put(places[i]);
    ListTraj = ress[30].data();
    for (int n = 0; (U8 *)GiveTrajPtr(n) < ListTraj + ress[30].size(); n++) {
        WORD *route = GiveTrajPtr(n);
        for (int i = 0; i < 7 + route[6] * 2; i++) put(route[i]);
    }
}
}

namespace lba2 {
static U16 *BufOrder;
static U8 *BufText, *PtText, FlagDial;
static S32 MaxText, SizeText;
#include LBA2_INC
}

static void texts(const std::string &path, int game) {
    auto all = load(path);
    int files = game == 1 ? 14 : 15;
    for (int slot = 0; slot < 6 * files * 2; slot += 2) {
        if (!all.count(slot)) continue;
        std::vector<U8> &order = all[slot], &data = all[slot + 1];
        lba1::BufOrder = lba2::BufOrder = (U16 *)order.data(), lba1::BufText = lba2::BufText = data.data();
        lba1::MaxText = lba2::MaxText = order.size() / 2;
        for (size_t i = 0; i < order.size() / 2; i++) {
            int number = lba2::BufOrder[i];
            if (!(game == 1 ? lba1::GetText(number) : lba2::GetText(number))) exit(1);
            int length = game == 1 ? lba1::SizeText : lba2::SizeText;
            put(slot / 2 / files), put(slot / 2 % files), put(number), put(length);
            fwrite(game == 1 ? lba1::PtText : lba2::PtText, 1, length, stdout);
        }
    }
}

int main(int argc, char **argv) {
    if (argc < 2) { fprintf(stderr, "usage: hqr-cpp-holomap LBA2DIR | LBA1DIR old | TEXT.HQR 1|2\n"); return 2; }
    if (argc == 2) holo = load(std::string(argv[1]) + "/HOLOMAP.HQR"), holomap();
    else if (!strcmp(argv[2], "roam")) holo = load(std::string(argv[1]) + "/HOLOMAP.HQR"), roam();
    else if (!strcmp(argv[2], "old")) lba1::holomap(argv[1]);
    else texts(argv[1], atoi(argv[2]));
}
