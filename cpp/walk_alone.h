// For walks.cpp and outdoors.cpp: somebody walks by themselves for so many steps, by the game's own code, and what is
// noted of each is written to stdout. `anims` is room for the animations, and WALK_ANIM is DoAnim or DoAnimExt.
#include "walk_steps.h"

// What the orders that aren't about walking call.
extern "C" {
void StopOneSample(U32) {}
U32 IsSamplePlaying(U32) { return 0; }
}
U32 HQ_MixSample(S32, S32, S32, S32, S32, S32) { return 0; }
U32 HQ_3D_MixSample(S32, S32, S32, S32, S32, S32, S32) { return 0; }
void HQ_3D_ChangePanSample(S32, S32, S32, S32) {}
void SaveTimer() {}
void RestoreTimer() {}
S32 PlayAcf(const char *) { return 0; }
void RazListPartFlow() {}

// The games' random numbers, but the same ones for both, and again for each walk.
static U32 seed;
extern "C" S32 Rnd_Next(void) { return (seed = seed * 1103515245 + 12345) >> 16 & 0x7FFF; }

static T_OBJET kept[MAX_OBJETS];
static U8 script[1 << 16];
static S16 out[STEPS][FIELDS];

static void walk(int n, int i, int from, int size, int steps = STEPS) {
    T_OBJET *o = &ListObjet[i];
    memcpy(ListObjet, kept, sizeof kept);
    memcpy(o->PtrTrack, script, size);
    for (int k = 0; k < NbObjets; k++) if (k != i) ListObjet[k].Obj.Body.Num = -1;
    seed = 1, TimerRefHR = BEGIN;
    StartInitObj(i);
    InitMove(&RealFalling, -2560);
    o->OffsetTrack = from;
    for (int s = 0; s < steps; s++) {
        TimerRefHR += 40;
        StepFalling = GetDeltaMove(&RealFalling);
        DoDir(i);
        o->OldPosX = o->Obj.X, o->OldPosY = o->Obj.Y, o->OldPosZ = o->Obj.Z;
        if (o->OffsetTrack != -1) DoTrack(i);
        WALK_ANIM(i);
        bool body = o->Obj.Body.Num != -1 && !(o->Flags & SPRITE_3D);
        // As the game does before it draws them, which for a picture AffScene still will.
        if (steps < STEPS && s == steps - 1) return;
        if (body) ObjectSetInterFrame(&o->Obj);
        U32 pose = 0;
        if (body) for (U32 g = 0; g + 1 < o->Obj.NbGroups; g++) {
            T_GROUP_INFO &p = o->Obj.CurrentFrame[g];
            for (int v : {p.Alpha, p.Beta, p.Gamma}) pose = pose * 31 + (v & 65535);
        }
        S16 now[FIELDS] = {(S16)o->Obj.X, (S16)o->Obj.Y, (S16)o->Obj.Z, (S16)o->Obj.Beta, (S16)o->Obj.Alpha, o->OffsetTrack, (S16)o->Obj.Body.Num,
            (S16)(o->Flags & SPRITE_3D ? -1 : o->Obj.Anim.Num), (S16)((o->WorkFlags & FALLING ? 1 : 0) | (o->Flags & OBJ_BACKGROUND ? 2 : 0)), (S16)(pose ^ pose >> 16)};
        memcpy(out[s], now, sizeof now);
    }
    U32 head[3] = {(U32)n, (U32)i, (U32)from};
    fwrite(head, 4, 3, stdout);
    fwrite(out, sizeof out, 1, stdout);
}

static void set_out() {
    NbZones = 0;
    InitObjects(anims, sizeof anims, GivePtrBody, GivePtrAnim);
    T_OBJET *hero = &ListObjet[NUM_PERSO];
    hero->Obj.X = CubeStartX, hero->Obj.Y = CubeStartY, hero->Obj.Z = CubeStartZ;
    memcpy(kept, ListObjet, sizeof kept);
}

// Everybody in the scene that is there, from the start of their track and from each of its labels.
static void walk_all(int n) {
    // The zones are for life scripts, or for Twinsen.
    set_out();
    for (int i = 1; i < NbObjets; i++) {
        U8 *track = kept[i].PtrTrack;
        int size = track[-2] + track[-1] * 256;
        memcpy(script, track, size);
        if (i == NUM_PINGOUIN) continue;
        each_start(script, size, [&](int from) { walk(n, i, from, size); });
    }
}
