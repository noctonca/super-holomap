// Goes through the scripts of every scene of LBA2 with lba2cc's own DoTrack and DoLife, order by order, and writes for
// each where it starts, its number and where the game goes on after it, for comparison with `hqr-blood scripts`. An
// order that asks something is done three times, with an answer below, at and above what the script compares it with.
// Then the scene is as before. What an order does isn't looked at, but for those that start a track or a life elsewhere.
#define main scenes_main
#include "scenes.cpp"
#undef main
#include "GERELIFE.H"
#include "GERETRAK.H"
#include "RETAILSCRIPT.H"
#include <SVGA/SCREEN.H>
#include <SVGA/VIDEO.H>
#include <SYSTEM/KEYBOARD_KEYS.H>
#include <SYSTEM/LE.H>
#include <SYSTEM/LOG.H>
#include "step.h"
// What these do needs models and animations.
static S32 done(...) { return TRUE; }
#define InitBody done
#define InitAnim done
#define SetComportement done
#define PosObjetAroundAnother done
#define DesIncrustGrm done
#define SetAnim done
#define InitGrille done
#define IncrustGrm done
#define HitObj done
#define Dial(text, scene) says(text)
#define GameAskChoice says
#define EffectPcxMess(picture, screen, effect, text) says(text)
#include GERETRAK_CPP
#include GERELIFE_CPP
#undef switch

static T_OBJET *now;
static int stepped(const char *function, const char *what, int value) {
    if (!strcmp(function, "DoTest") && !strcmp(what, "TypeAnswer") && wanted) {
        Value = value == RET_S8 ? (S8)*PtrPrg : value == RET_U8 ? *PtrPrg : ReadLE_S16(PtrPrg);
        Value += off;
    }
    bool track = !strcmp(function, "DoTrack") && !strcmp(what, "macro");
    if (!track && (strcmp(function, "DoLife") || strcmp(what, "*PtrPrg++"))) return value;
    if (!begun++) return value;
    after = track ? now->OffsetTrack - 1 : PtrPrg - 1 - now->PtrLife;
    return track ? (int)TM_STOP : (int)LM_RETURN;
}

#define TICK() (TimerRefHR += 20000)
#define ARRIVE(o, point) (o->Obj.X = ListBrickTrack[point].X, o->Obj.Y = ListBrickTrack[point].Y, o->Obj.Z = ListBrickTrack[point].Z)
// The next frame, too, or the last, for a sprite that has any.
#define TURNED(o, angle) (o->Obj.Beta = angle, o->Flags & ANIM_3DS ? o->Sprite = n % 2 ? ListAnim3DS[o->Coord.A3DS.Num].Deb + n / 2 : o->Coord.A3DS.Fin : 0)
#define MEMORIES(o) o->MemoLabelTrack = o->MemoComportement
#define LEAVES(life, code) (life ? code == LM_OFFSET || code == LM_ELSE || code == LM_BREAK : code == TM_GOTO)
// The last time round of a loop, once.
#define PREPARE(life, order) if (!life && *(order) == TM_LOOP && !off) (order)[2] = 1
// What the last switch asked, for its cases: the game has room for one.
static void keep_switch(T_OBJET *o, T_OBJET &kept);
#define KEEP(n, life, o, k) if (n == 1 && life) keep_switch(o, k)
// Orders that start again something from before, which nothing was.
#define FROM_BEFORE(code) (code == LM_VAR_GAME_TO_TRACK || code == LM_RESTORE_COMPORTEMENT || code == LM_RESTORE_COMPORTEMENT_OBJ)
#include "walk.h"
static void keep_switch(T_OBJET *o, T_OBJET &kept) {
    if (code_now == LM_SWITCH) kept.ExeSwitch = o->ExeSwitch;
}

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: hqr-cpp-scripts LBA2DIR\n"); return 2; }
    dir = argv[1];
    static U8 scene_space[1 << 20];
    PtrScene = scene_space;
    auto &shared = file("RESS.HQR");
    BufferFile3D = shared[RESS_FILE3D].data();
    PtrZvExtra = (S16 *)shared[RESS_GOODIES_GPC].data(), PtrZvExtraRaw = (S16 *)shared[RESS_GOODRAW_GPC].data(), PtrZvAnim3DS = (S16 *)shared[RESS_ANIM3DS_GPC].data();
    ListAnim3DS = (T_ANIM_3DS *)file("ANIM3DS.HQR").rbegin()->second.data();
    for (auto &e : file("SCENE.HQR")) {
        if (e.first == 0) continue;
        NumCube = -1;
        LoadScene(e.first - 1);
        walk(e.first - 1, e.second.size());
    }
}
