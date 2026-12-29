// Lets everybody in LBA2's rooms walk each of their tracks with lba2cc's own code, by itself: DoDir, DoTrack and DoAnim
// in the order MainLoop has them, every 40 ms for a minute, from the start of the track and from each of its labels.
// For comparison with `hqr-blood walks`. Whoever walks is alone in the room, as life scripts don't run and somebody in
// the way would only stand there. With `pictures`, the rooms as cpp/people.cpp draws them, but with everybody where the
// track they start with has taken them after PICTURE steps. cpp/people.cpp has the rest of the game that this needs.
#define PEOPLE_MAIN people_main
#include "people.cpp"
#undef main
#include "GERETRAK.H"
#include <ANIM/INTFRAME.H>
#define WALK_ANIM DoAnim
#include "walk_alone.h"

// Everybody walks alone, and then all are there together.
static void all_walk(int n) {
    static T_OBJET there[MAX_OBJETS];
    LoadScene(n);
    TimerRefHR = BEGIN;
    set_out();
    memcpy(there, kept, sizeof there);
    for (int i = 1; i < NbObjets; i++) {
        there[i].Obj.Body.Num = -1;
        if (i == NUM_PINGOUIN) continue;
        U8 *track = kept[i].PtrTrack;
        int size = track[-2] + track[-1] * 256;
        memcpy(script, track, size);
        walk(n, i, 0, size, PICTURE);
        there[i] = ListObjet[i];
    }
    memcpy(ListObjet, there, sizeof there);
    ModeLabyrinthe = 0;
}

int main(int argc, char **argv) {
    if (argc != 2 && argc != 3) { fprintf(stderr, "usage: hqr-cpp-walks LBA2DIR [pictures]\n"); return 2; }
    begin(argv[1]);
    if (argc == 3) {
        arrange = all_walk;
        for (auto &e : file("SCENE.HQR")) if (e.first > 0) room(e.first - 1);
        return 0;
    }
    for (auto &e : file("SCENE.HQR")) {
        if (e.first == 0) continue;
        int n = e.first - 1;
        NumCube = -1;
        TimerRefHR = BEGIN;
        LoadScene(n);
        if (CubeMode != CUBE_INTERIEUR) continue;
        InitGrille(n);
        walk_all(n);
    }
}
