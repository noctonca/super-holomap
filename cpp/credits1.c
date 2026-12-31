// The rounds of LBA1's MainLoop (SOURCES/PERSO.C) for its end credits, scene 119, for scripts/credits1.py to put beside
// RELENT.EXE in its emulator, as lives1.c is. Here Twinsen acts by his script like everybody else, and all orders count.
#include "lives1.c"

#define FlagTheEnd AT(volatile S16, 0x40e08)

// The scene as ChangeCube leaves it. InitGame has done this to Twinsen (InitPerso).
void begins(S32 beta) {
    U8 *o = (U8 *)OBJECTS;
    work->seed = 1, TimerRef = BEGIN, FlagTheEnd = -1;
    for (int i = 0; i < NbObjets; i++) AT(S16, OBJECTS + SIZE * i + 0x0A) = 0, AT(S16, OBJECTS + SIZE * i + 0x5E) = 0;
    for (int i = 1; i < NbObjets; i++) StartInitObj(i);
    AT(S16, o + 0x68) = 50, AT(S16, o + 0x4C) = 0, AT(S16, o + 0x62) = 0, AT(S16, o + 0x5A) = -1;
    AT(S16, o + 0x56) = AT(S16, o + 0x58) = AT(S16, o + 0x64) = -1;
    AT(S16, o + 0x34) = 40, AT(S16, o + 0x74) = -1;
    SetComportement(0);
    AT(S16, o + 0x32) = beta;
    InitRealValue(0, -256, 5, RealFalling);
    lives->step = 0;
}

// Everybody's part of one round, before the picture. Whether the show goes on.
S32 goes_round(void) {
    U8 *o = (U8 *)OBJECTS;
    TimerRef += 2;
    StepFalling = GetRealValue(RealFalling);
    if (!StepFalling) StepFalling = 1;
    InitRealValue(0, -256, 5, RealFalling);
    ActionNormal = 0;
    PtrBufferAnim = BufferAnim = lives->poses[lives->step++ & 63];
    for (int i = 0; i < NbObjets; i++, o += SIZE) {
        if (AT(S16, o + 0x62) & 32) continue;
        DoDir(i);
        for (int c = 0; c < 3; c++) AT(S16, o + 0x20 + 2 * c) = AT(S16, o + 0x1A + 2 * c);
        if (AT(S16, o + 0x46) != -1) DoTrack(i);
        DoAnim(i);
        if (AT(S16, o + 0x60) & 4) CheckZoneSce(o, i);
        if (AT(S16, o + 0x4C) != -1) DoLife(i);
        if (FlagTheEnd != -1) return 0;
        if (AT(S16, o + 0x68) > 0) continue;
        CheckCarrier(i);
        AT(S16, o + 0x62) |= 32, AT(S16, o + 0x18) = -1, AT(S16, o + 0x5A) = -1;
    }
    return 1;
}
