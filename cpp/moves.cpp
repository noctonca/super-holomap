// Runs LBA2's animations with lba2cc's own code (ObjectInitAnim and ObjectSetInterAnim), for comparison
// with `hqr-blood moves`. The GPL-2.0 sources come from a checkout.
#include <3D/CAMERA.H>
#include <ANIM.H>
#include <ANIM/INTANIM.H>
#include <OBJECT/AFF_OBJ.H>
#include <SVGA/SCREEN.H>
#include <SYSTEM/TIMER.H>
#include LZ_CPP
#include "archive.h"

// What the game's other files would supply.
volatile U32 TimerRefHR = 0;
Func_TransNumPtr *TransFctBody = NULL;
static U8 poses[1 << 16];

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: hqr-cpp-moves LBA2DIR\n"); return 2; }
    auto archive = read_file((std::string(argv[1]) + "/ANIM.HQR").c_str());
    InitObjects(poses, sizeof poses, NULL, NULL);
    for (auto &e : entries(archive)) {
        std::vector<U8> anim(e.size + 4096);
        if (e.method == 0) memcpy(anim.data(), e.body, e.size);
        else ExpandLZ(anim.data(), (void *)e.body, e.size, e.method + 1);
        const U32 begin = 1000;
        static T_OBJ_3D obj;
        memset(&obj, 0, sizeof obj);
        TimerRefHR = begin;
        ObjectInitAnim(&obj, anim.data());
        for (U32 step = 0; step < 2 * obj.NbFrames + 2; step++) {
            U32 from = TimerRefHR, wait = obj.NextTimer - from;
            if (wait == 0) break;
            for (U32 part : {wait / 3, wait * 2 / 3, wait}) {
                TimerRefHR = from + part;
                ObjectSetInterAnim(&obj);
                // Two poses hold at once here: the frame, and the one after that takes no time.
                if (part == wait && obj.NextTimer == TimerRefHR) break;
                U32 head[3] = {(U32)e.slot, TimerRefHR - begin, obj.NbGroups - 1};
                fwrite(head, 4, 3, stdout);
                fwrite(obj.CurrentFrame, 8, obj.NbGroups - 1, stdout);
            }
        }
    }
}
