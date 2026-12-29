// Lets all people of LBA2's rooms, or built with OUTDOORS_MAIN of its scenes outdoors, live together with lba2cc's own code: DoDir, DoTrack, DoAnim, CheckZoneSce and DoLife
// in the order MainLoop has them, every 40 ms for a minute, first without Twinsen and then with him standing in a few
// places. For comparison with `hqr-blood lives`. Nobody hits anybody here (HitObj returns at once in the copy of
// OBJECT.CPP), rooms aren't rebuilt, wagons don't roll, and whoever asks the player something, or takes him elsewhere,
// lives no further. Twinsen stays as he is, whatever a script does to him; only his zone and his life go on. What else
// a script calls that isn't here is a stand-in (cpp/stand_ins.py).
#ifdef OUTDOORS_MAIN
#include "outdoors.cpp"
#include <initializer_list>
#else
#define PEOPLE_MAIN people_main
#include "people.cpp"
#endif
#undef main
#include "COMPORTE.H"
#include "GERETRAK.H"
#include "GERELIFE.H"
#include "RETAILSCRIPT.H"
#include <ANIM/INTFRAME.H>
#include <SVGA/SCREEN.H>
#include <SVGA/VIDEO.H>
#include <SYSTEM/KEYBOARD_KEYS.H>
#include <SYSTEM/LE.H>
#include <SYSTEM/LOG.H>
#include <signal.h>
#include <unistd.h>
#ifdef OUTDOORS_MAIN
enum { WHERE = CUBE_EXTERIEUR };
#else
enum { WHERE = CUBE_INTERIEUR };
#define WALK_ANIM DoAnim
#include "walk_steps.h"

extern "C" {
void StopOneSample(U32) {}
U32 IsSamplePlaying(U32) { return 0; }
static U32 seed;
S32 Rnd_Next(void) { return (seed = seed * 1103515245 + 12345) >> 16 & 0x7FFF; }
}
U32 HQ_MixSample(S32, S32, S32, S32, S32, S32) { return 0; }
U32 HQ_3D_MixSample(S32, S32, S32, S32, S32, S32, S32) { return 0; }
void HQ_3D_ChangePanSample(S32, S32, S32, S32) {}
void SaveTimer() {}
void RestoreTimer() {}
S32 PlayAcf(const char *) { return 0; }
void RazListPartFlow() {}

// As INTEXT.CPP has them for a room.
Func_WorldColBrick *PtrWorldColBrick = WorldColBrick;
U8 PtrWorldCodeBrick(S32 x, S32 y, S32 z) {
    return x < 0 || x >= SIZE_BRICK_XZ * SIZE_CUBE_X || y < 0 || y >= SIZE_BRICK_Y * SIZE_CUBE_Y || z < 0 || z >= SIZE_BRICK_XZ * SIZE_CUBE_Z ? 0 : WorldCodeBrick(x, y, z);
}
#endif

static void put(std::initializer_list<int> some) {
    S16 out[32];
    int n = 0;
    for (int v : some) out[n++] = (S16)v;
    fwrite(out, 2, n, stdout);
}

// What is said, when and by whom.
static int step_now;
extern S32 Col1;
void Dial(S32 text, S32) { put({step_now, 1001, NumObjDial, text}); }

// Twinsen as he was put there, and what of him may change.
static T_OBJET him;
static void stays() {
    T_OBJET *h = ListObjet, was = *h;
    *h = him;
    h->OffsetLife = was.OffsetLife, h->MemoComportement = was.MemoComportement, h->ExeSwitch = was.ExeSwitch;
}

// Which orders ran in this step and what questions were answered.
static U32 ran, all_ran[MAX_OBJETS];
static T_OBJET *now;
static int order_now, scene_now;
static int stepped(const char *function, const char *what, int value);
#define switch(x) switch (stepped(__func__, #x, (int)(x)))
#define SetComportement(n) ((void)(n))
#define InitGrille(n) ((void)0)
#define IncrustGrm(z) ((void)0)
#define DesIncrustGrm(z) ((void)0)
#include GERELIFE_CPP
#undef SetComportement
#undef InitGrille
#undef switch
static int stepped(const char *function, const char *what, int value) {
    if (!strcmp(function, "DoTest") && !strcmp(what, "TypeAnswer")) ran = ran * 31 + (Value & 65535);
    if (strcmp(function, "DoLife") || strcmp(what, "*PtrPrg++")) return value;
    order_now = value;
    stays();
    ran = ran * 31 + (U32)(PtrPrg - 1 - now->PtrLife) + 1;
    switch (value) {
    // Scene 188 names point 255, and the game takes whatever is behind the last one.
    case LM_POS_POINT:
        if (*PtrPrg < NbBrickTrack) break;
        PtrPrg++;
        return LM_NOP;
    // For somebody dead the game skips the way they are to go, but not whom to follow, and runs that as an order.
    case LM_SET_DIR_OBJ: {
        if (ListObjet[*PtrPrg].LifePoint > 0) break;
        int way = PtrPrg[1];
        PtrPrg += way == MOVE_FOLLOW || way == MOVE_SAME_XZ || way == MOVE_SAME_XZ_BETA || way == MOVE_CIRCLE || way == MOVE_CIRCLE2 ? 3 : 2;
        return LM_NOP;
    }
    case LM_ASK_CHOICE: case LM_ASK_CHOICE_OBJ: case LM_CHANGE_CUBE: case LM_GAME_OVER: case LM_THE_END: case LM_BRUTAL_EXIT:
        now->OffsetLife = -1;
        return LM_RETURN;
    }
    return value;
}

enum { NOTED = 23 };
static S16 last[MAX_OBJETS][NOTED];

static void note(int i) {
    T_OBJET *o = &ListObjet[i];
    bool body = i && o->Obj.Body.Num != -1 && !(o->Flags & SPRITE_3D);
    if (body) ObjectSetInterFrame(&o->Obj);
    U32 pose = 0;
    if (body) for (U32 g = 0; g + 1 < o->Obj.NbGroups; g++) {
        T_GROUP_INFO &p = o->Obj.CurrentFrame[g];
        for (int v : {p.Alpha, p.Beta, p.Gamma}) pose = pose * 31 + (v & 65535);
    }
    int flags = (o->WorkFlags & FALLING ? 1 : 0) | (o->Flags & OBJ_BACKGROUND ? 2 : 0) | (o->WorkFlags & OBJ_DEAD ? 4 : 0) | (o->Flags & INVISIBLE ? 8 : 0) |
        (o->Flags & OBJ_FALLABLE ? 16 : 0) | (o->Flags & CHECK_OBJ_COL ? 32 : 0) | (o->Flags & CHECK_BRICK_COL ? 64 : 0);
    S16 out[NOTED] = {(S16)o->Obj.X, (S16)o->Obj.Y, (S16)o->Obj.Z, (S16)o->Obj.Beta, (S16)o->Obj.Alpha, o->OffsetTrack, o->LabelTrack, o->OffsetLife,
        (S16)o->Obj.Body.Num, (S16)(o->Flags & SPRITE_3D ? -1 : o->Obj.Anim.Num), (S16)flags, o->LifePoint, (S16)o->ObjCol, (S16)(o->Col & 128), o->ZoneSce, o->CarryBy,
        (S16)(pose ^ pose >> 16), o->MemoLabelTrack, o->MemoComportement, (S16)(o->Flags & SPRITE_3D ? 0 : o->GenBody), (S16)(o->Flags & SPRITE_3D ? 0 : o->GenAnim),
        (S16)o->Move, (S16)(all_ran[i] ^ all_ran[i] >> 16)};
    if (!i) memset(out, 0, 14), out[8] = out[9] = out[10] = out[12] = out[13] = out[15] = out[17] = out[19] = out[20] = out[21] = 0;
    if (!step_now || memcmp(last[i], out, sizeof out)) put({step_now, i}), fwrite(out, sizeof out, 1, stdout);
    memcpy(last[i], out, sizeof out);
}

// The last thing noted of a step: the clock, the random numbers and the variables.
static void note_rest() {
    U32 all = seed;
    for (int i = 0; i < 80; i++) all = all * 31 + ListVarCube[i];
    for (int i = 0; i < 256; i++) all = all * 31 + (ListVarGame[i] & 65535);
    for (int v : {(int)NbLittleKeys, (int)MagicLevel, (int)MagicPoint, (int)NbGoldPieces, (int)NbZlitosPieces}) all = all * 31 + (v & 65535);
    static U32 was;
    if (!step_now || all != was) put({step_now, 1000, (int)(all & 65535), (int)(all >> 16)});
    was = all;
}

static void crashed(int signal) {
    fprintf(stderr, "scene %d step %d object %d order %d: signal %d\n", scene_now, step_now, now ? (int)(now - ListObjet) : -1, order_now, signal);
    _exit(1);
}

struct Place { int x, y, z, beta; };

// `story` is 0 for its beginning, or a number for variables at random.
static void live(int n, int number, const Place *place, int story) {
    scene_now = n, NumCube = -1, TimerRefHR = BEGIN;
    // An island is as the story has it by then, and here always as at its beginning.
    memset(ListVarGame, 0, sizeof(S16) * MAX_VARS_GAME);
#ifdef OUTDOORS_MAIN
    enter(n, false);
#else
    LoadScene(n);
    InitGrille(n);
    InitObjects(anims, sizeof anims, GivePtrBody, GivePtrAnim);
#endif
    memset(ListVarCube, 0, sizeof(U8) * MAX_VARS_CUBE), memset(ListVarGame, 0, sizeof(S16) * MAX_VARS_GAME);
    ListVarGame[FLAG_CLOVER] = 1;
    NbLittleKeys = 0, NbGoldPieces = NbZlitosPieces = 0, MagicLevel = MagicPoint = 0, Comportement = 0, GameNbChoices = 0, NumObjFollow = -1, ActionNormal = 0, InventoryAction = -1, CinemaMode = FALSE;
    if (story) {
        U32 r = n * 16 + story;
        auto some = [&] { return (S32)((r = r * 1103515245 + 12345) >> 16 & 0x7FFF) % (story > 2 ? 16 : 4); };
        for (int i = 0; i < MAX_VARS_GAME; i++) ListVarGame[i] = some();
        for (int i = 0; i < MAX_VARS_CUBE; i++) ListVarCube[i] = some();
        NbLittleKeys = some(), NbGoldPieces = some() * 20;
    }
    memset(TabInv, 0, MAX_INVENTORY * sizeof *TabInv);
    ProcessorSignature.Family = 5;
    seed = 1, Col1 = 0;
    InitMove(&RealFalling, -2560), InitMove(&RealShifting, 640);
    FirstLoop = TRUE;
    ListObjet[NUM_PINGOUIN].Info1 = -1;
    StartInitAllObjs();
    T_OBJET *h = ListObjet;
    U8 *life = h->PtrLife, *track = h->PtrTrack;
    InitObject(NUM_PERSO);
    h->PtrLife = life, h->PtrTrack = track, h->PtrFile3D = LoadFile3D(0);
    h->Flags = OBJ_FALLABLE + CHECK_ZONE + CHECK_OBJ_COL + CHECK_BRICK_COL + CHECK_CODE_JEU;
    if (place) {
        h->GenAnim = 255, h->Move = MOVE_MANUAL;
        InitBody(GEN_BODY_NORMAL, NUM_PERSO);
        InitAnim(GEN_ANIM_RIEN, ANIM_REPEAT, NUM_PERSO);
        h->Obj.X = h->OldPosX = place->x, h->Obj.Y = h->OldPosY = place->y, h->Obj.Z = h->OldPosZ = place->z, h->Obj.Beta = place->beta;
    } else {
        h->Obj.X = CubeStartX, h->Obj.Y = CubeStartY, h->Obj.Z = CubeStartZ;
        h->WorkFlags |= OBJ_DEAD, h->LifePoint = 0, h->OffsetLife = -1;
    }
    h->ObjCol = 255, h->LabelTrack = -1, h->LifePoint = place ? 200 : 0;
    him = *h;
    put({-1, n, number, NbObjets});
    for (int s = 0; s < STEPS; s++) {
        step_now = s;
        TimerRefHR += 40;
        StepFalling = GetDeltaMove(&RealFalling), StepShifting = GetDeltaMove(&RealShifting);
        // As his DoDir has it with the action key held for a moment every two seconds.
        ActionNormal = place && s % 50 == 49;
        for (int i = 0; i < NbObjets; i++) {
            T_OBJET *o = now = &ListObjet[i];
            ran = 0;
            if (!i) {
                if (place) {
                    // No door takes him away.
                    o->LifePoint = 0;
                    CheckZoneSce(o, 0);
                    him.ZoneSce = o->ZoneSce;
                    stays();
                    if (o->OffsetLife != -1) DoLife(0);
                    stays();
                }
            } else if (!(o->WorkFlags & OBJ_DEAD)) {
                if (o->CarryBy == -1) o->OldBeta = o->Obj.Beta;
                DoDir(i);
                o->OldPosX = o->Obj.X, o->OldPosY = o->Obj.Y, o->OldPosZ = o->Obj.Z;
                if (o->OffsetTrack != -1) DoTrack(i);
                if (!FirstLoop) WALK_ANIM(i);
                if (o->Flags & CHECK_ZONE) CheckZoneSce(o, i);
                if (o->OffsetLife != -1) DoLife(i);
                stays();
                if (o->LifePoint <= 0) {
                    CheckCarrier(i);
                    o->WorkFlags |= OBJ_DEAD, o->Obj.Body.Num = -1, o->ZoneSce = -1;
                }
            }
            all_ran[i] = ran;
        }
        for (int i = 0; i < NbObjets; i++) note(i);
        FirstLoop = FALSE;
        note_rest();
    }
}

int main(int argc, char **argv) {
    if (argc != 3) { fprintf(stderr, "usage: hqr-cpp-lives LBA2DIR EVERY\n"); return 2; }
    begin(argv[1]);
    signal(SIGSEGV, crashed), signal(SIGBUS, crashed), signal(SIGTRAP, crashed);
    static U8 big[1 << 20];
    setvbuf(stdout, (char *)big, _IOFBF, sizeof big);
    for (auto &e : file("SCENE.HQR")) {
        if (e.first == 0) continue;
        int n = e.first - 1;
        if (n % atoi(argv[2])) continue;
        NumCube = -1, TimerRefHR = BEGIN;
        LoadScene(n);
        if (CubeMode != WHERE) continue;
        // Where he comes in, and a step before two of the others, facing them.
        std::vector<Place> places = {{CubeStartX, CubeStartY, CubeStartZ, 0}};
        for (int part : {1, 2}) {
            int i = 2 + (NbObjets - 2) * part / 3;
            if (i >= NbObjets) continue;
            places.push_back({ListObjet[i].Obj.X, ListObjet[i].Obj.Y, ListObjet[i].Obj.Z + 700, 2048});
        }
        // And in the middle of each place that scripts ask about.
        for (S32 i = 0; i < NbZones; i++) {
            T_ZONE &z = ListZone[i];
            if (z.Type == 2) places.push_back({(z.X0 + z.X1) / 2, z.Y0, (z.Z0 + z.Z1) / 2, 0});
        }
        live(n, 0, NULL, 0);
        for (size_t p = 0; p < places.size(); p++) live(n, p + 1, &places[p], 0);
        // And with the story anywhere, without him and with him.
        for (int k = 1; k <= 4; k++) live(n, places.size() + k, k & 1 ? NULL : &places[0], k);
    }
}
