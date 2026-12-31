// Draws every room of LBA2 with the people and things in it, by lba2cc's own code from the file to the pixel:
// LoadScene, InitGrille, StartInitAllObjs, then AffScene with its sorting (SORT.CPP), its bodies and sprites, and the
// bricks again over each (DrawOverBrick and its kin). For comparison with `hqr-blood people`. The canvas takes a whole
// room, so nothing is cut off at a screen's edge, and rooms are drawn over 0s and over 255s to tell solid pixels from
// see-through ones. `Shadow` is off, as the game's own option has it, and mazes are drawn as other rooms are. The rest
// of the game that these files ask for is in cpp/scenes.cpp.
#define main scenes_main
#include "scenes.cpp"
#undef main
#ifdef PEOPLE_MAIN
#define main PEOPLE_MAIN
#endif

const int W = 3088, H = 2048;
static U8 canvas[W * H], work[W * H], room_space[24 << 20], cube[64 * 64 * 25 * 2], masks[16 << 20], anims[1 << 20], fill;

extern "C" {
U32 TabOffLine[ADELINE_MAX_Y_RES], ModeResX = W, ModeResY = H;
// An archive's header is its name here.
void *HQR_Get(T_HQR_HEADER *header, S32 index, S32 *) {
    auto &f = file((const char *)header);
    return f.count(index) ? f[index].data() : NULL;
}
void BoxCls(S32, S32, S32, S32) { memset(Log, fill, W * H); }
static FILE *bricks;
S32 OpenRead(const char *name) { return (bricks = fopen((dir + "/" + name).c_str(), "rb")) ? 1 : 0; }
S32 Close(S32) { return fclose(bricks); }
S32 Read(S32, void *to, U32 size) { return fread(to, 1, size, bricks); }
S32 Seek(S32, S32 offset, ESeekOrigin origin) { return fseek(bricks, offset, (int)origin); }
}

#include PEOPLE_INC

// What AffScene asks of the screen, the clock and the rest, none of which matters to a room's picture. What isn't
// here either isn't in the program: running into it stops it.
extern "C" {
void *Log;


BOX_FUNC *BoxOneBlit, *BoxOneClean;
void DefaultBoxOneClean(T_BOX *) {}
void DefaultBoxOneClear(T_BOX *) {}
void BoxMovingAdd(S32, S32, S32, S32) {}
void BoxStaticAdd(S32, S32, S32, S32) {}
void BoxClean() {}
void BoxBlit() {}
void LockTimer() {}
void UnlockTimer() {}
S32 GpuScene;
U8 ColMask, TextInk, TextPaper;
volatile S32 NbFramePerSecond;
void GpuRenderer_BeginFrame() {}
S32 GpuRenderer_IsActive() { return 0; }
S32 GpuRenderer_IsSceneInterior() { return 0; }
void GpuRenderer_SetSceneClearIndex(U8) {}
void GpuRenderer_SetSceneInterior(S32) {}
void GpuRenderer_ClearFBO() {}
S32 GpuRenderer_DrawBrick(S32, S32, S32, U16) { return 0; }
}
S32 FlagAnimWhoSpeak, FlagDisplayText, FlagRestoreCD, KeepImpactRain, ProtectActif, ClipZFar, StartZFog, PalLevel, FogCoul;
S_PART_FLOW ListPartFlow[MAX_FLOWS];
Func_GetShadow *PtrGetShadow;
Func_ProjectShadow *PtrProjectShadow;
Func_Init3DView *PtrInit3DView;
void FollowCamIsoBricksRedrawn() {}
void FollowCamNoteHidden(S32) {}
void ChangeIncrustPos(S32, S32, S32, S32) {}
void Canvas_BeginPlay() {}

// Moves whom it wants to before they are drawn, for walks.cpp.
static void (*arrange)(int n);

static void room(int n) {
    std::vector<U8> seen[2];
    for (int pass = 0; pass < 2; pass++) {
        NumCube = -1;
        LoadScene(n);
        if (CubeMode != CUBE_INTERIEUR) return;
        ModeLabyrinthe = 0;
        InitGrille(n);
        InitObjects(anims, sizeof anims, GivePtrBody, GivePtrAnim);
        StartInitAllObjs();
        if (arrange) arrange(n);
        // The hero isn't among them.
        ListObjet[NUM_PERSO].Obj.Body.Num = -1;
        SetPosCamera(StartXCube * SIZE_BRICK_XZ, StartYCube * SIZE_BRICK_Y, StartZCube * SIZE_BRICK_XZ);
        SetAngleCamera(0, 0, 0);
        SetLightVector(AlphaLight, BetaLight, 0);
        fill = pass ? 255 : 0;
        AffScene(AFF_ALL_NO_FLIP);
        seen[pass].assign(canvas, canvas + sizeof canvas);
    }
    // A see-through colour shows in part what is behind it, so it differs too, but isn't 0 over 0s.
    auto solid = [&](int at) { return seen[0][at] == seen[1][at] || seen[0][at]; };
    int x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++)
        if (solid(y * W + x)) x0 = std::min(x0, x), y0 = std::min(y0, y), x1 = std::max(x1, x + 1), y1 = std::max(y1, y + 1);
    // As in cpp/rooms.cpp.
    U32 head[5] = {(U32)n, (U32)x0, (U32)y0 - 2, (U32)x1, (U32)y1 - 2};
    fwrite(head, 4, 5, stdout);
    for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) {
        putchar_unlocked(seen[0][y * W + x]);
        putchar_unlocked(solid(y * W + x));
    }
}

// Everything that is the same for all rooms.
static void begin(const char *game) {
    dir = game;
    static U8 scene_space[1 << 20], map[1 << 20], blocks[1 << 20], sky[1 << 20];
    PtrScene = scene_space, BufMap = map, TabBlock = blocks, SkySeaTexture = sky, BufferBrick = room_space, BufCube = cube, BufferMaskBrick = masks;
    auto &shared = file("RESS.HQR");
    BufferFile3D = shared[RESS_FILE3D].data();
    PtrZvExtra = (S16 *)shared[RESS_GOODIES_GPC].data(), PtrZvExtraRaw = (S16 *)shared[RESS_GOODRAW_GPC].data(), PtrZvAnim3DS = (S16 *)shared[RESS_ANIM3DS_GPC].data();
    ListAnim3DS = (T_ANIM_3DS *)file("ANIM3DS.HQR").rbegin()->second.data();
    HQR_Bodys = (T_HQR_HEADER *)"BODY.HQR", HQR_Anims = (T_HQR_HEADER *)"ANIM.HQR";
    HQRPtrSprite = (T_HQR_HEADER *)"SPRITES.HQR", HQRPtrSpriteRaw = (T_HQR_HEADER *)"SPRIRAW.HQR", HQRPtrAnim3DS = (T_HQR_HEADER *)"ANIM3DS.HQR";
    BkgHeader = *(T_BKG_HEADER *)file("LBA_BKG.HQR")[0].data();
    Load_HQR("LBA_BKG.HQR", TabAllCube, BkgHeader.Brk_Start + BkgHeader.Max_Brk);

    Log = canvas, Screen = work, ModeDesiredX = W, ModeDesiredY = H, ScreenPitch = W;
    for (int y = 0; y < H; y++) TabOffLine[y] = y * W;
    PTR_TabOffLine = TabOffLine;
    UnsetClipWindow();
    SetIsoProjection(W / 2 - 9, H / 2);
    Switch_Fillers(FILL_POLY_TEXTURES);
    // The texture page and the shades that cpp/models.cpp takes.
    BufferTexture = shared[6].data();
    PtrCLUTFog = PtrCLUTGouraud = shared[42].data() + *(S32 *)&shared[42][12];
    StartXCube = 32, StartYCube = 8, StartZCube = 32;
    Shadow = 0, DebugFps = 0;
    for (int i = 0; i < MAX_EXTRAS; i++) ListExtra[i].Sprite = -1;
    for (int i = 0; i < MAX_INCRUST_DISP; i++) ListIncrustDisp[i].Num = -1;
}

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: hqr-cpp-people LBA2DIR\n"); return 2; }
    begin(argv[1]);
    for (auto &e : file("SCENE.HQR")) if (e.first > 0) room(e.first - 1);
}
