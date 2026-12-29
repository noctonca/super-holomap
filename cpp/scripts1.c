/* Goes through the scripts of every scene of LBA1 with the game's own DoTrack and DoLife: see cpp/scripts.cpp and
   cpp/walk.h. The GPL-2.0 sources come from a checkout of lba1-classic. */
#define SCENES_MAIN scenes_main
#include "scenes1.c"
#undef main
#include "step.h"
/* What these do needs models, animations and rooms. */
static int done() { return 1; }
#define InitBody done
#define InitAnim done
#define SetComportement done
#define CopyMapToCube done
#define IncrustGrm done
#define DesIncrustGrm done
#define HitObj done
#define AffScene done
#define Dial says
#define Speak says
#define GameAskChoice says
#include GERETRAK_C
#include GERELIFE_C
#undef switch

static T_OBJET *now;
static int stepped(const char *function, const char *what, int value) {
    int track = !strcmp(function, "DoTrack") && !strcmp(what, "macro");
    if (!strcmp(function, "DoTest") && !strcmp(what, "TypeAnswer") && wanted) Value = (value == RET_BYTE ? *(BYTE *)PtrPrg : *(WORD *)PtrPrg) + off;
    if (!track && (strcmp(function, "DoLife") || strcmp(what, "*PtrPrg++"))) return value;
    if (!begun++) return value;
    after = track ? now->OffsetTrack - 1 : PtrPrg - 1 - now->PtrLife;
    return track ? TM_STOP : LM_RETURN;
}

#define TICK() (TimerRef += 20000)
/* `Distance` is what GetAngle leaves, which is assembly. */
#define ARRIVE(o, point) (Distance = 0)
#define TURNED(o, angle) (o->Beta = angle)
#define MEMORIES(o) o->MemoLabelTrack
#define LEAVES(life, code) (life ? code == LM_OFFSET || code == LM_ELSE : code == TM_GOTO)
/* Only as long as there is room on the screen does LM_TEXT pass its own bytes. */
#define PREPARE(life, order) (TextLig = 0)
#define KEEP(n, life, o, k)
#define FROM_BEFORE(code) 0
#include "walk.h"

int main(int argc, char **argv) {
    unsigned size;
    int n;
    if (argc != 2) { fprintf(stderr, "usage: hqr-c-scripts1 LBA1DIR\n"); return 2; }
    dir = argv[1];
    PtrZvExtra = (WORD *)load("ress.hqr", RESS_GOODIES_GPC, &size);
    HQR_Anims = calloc(65536, 1);
    CDEnable = 1;
    for (n = 0; n < 120; n++) {
        NbBodys = 0;
        LoadScene(n);
        free(load("scene.hqr", n, &size));
        walk(n, size);
    }
    return 0;
}
