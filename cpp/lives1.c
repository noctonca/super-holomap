// The part of LBA1's MainLoop (SOURCES/PERSO.C) in which everybody of a room moves and lives, for scripts/lives1.py to put
// beside RELENT.EXE in its emulator, as walks1.c is. What runs in it is the game's own code: DoDir, DoTrack, DoAnim,
// CheckZoneSce and DoLife. Twinsen doesn't move, but his zones and his life are looked at if he is there.
#include "walks1.c"

enum { MOST = 100, FIELDS = 22 };
#define SetComportement CALL(0x12230)
#define DoLife CALL(0x22a2c)
#define CheckZoneSce CALL(0x165bc)
#define CheckCarrier CALL(0x12e44)
#define WorldCodeBrick CALL(0x171b3)
#define Value AT(volatile S16, 0x4c2a0)
#define ActionNormal AT(volatile S16, 0x40e0a)
#define NbObjets AT(S32, 0x40e4c)
#define NumObjSpeak AT(S16, 0x411d4)
#define BufferAnim AT(U8 *, 0x4c27c)
#define PtrBufferAnim AT(U8 *, 0x4c280)
#define CubeVars ((U8 *)0x4c9b8)
#define Inventory ((U8 *)0x50d56)
#define GameVars ((U8 *)0x50d7b)
#define NbLittleKeys AT(S16, 0x40e2e)
#define NbGoldPieces AT(S16, 0x40e2c)
#define MagicLevel AT(S16, 0x40e28)
#define MagicPoint AT(S16, 0x40e2a)
#define Chapitre AT(S16, 0x40e30)
#define Fuel AT(S16, 0x40e38)

// Where the steps go, after what walks1.c has there. The trail comes first, as `note` finds it at its place.
struct Lives {
    volatile U32 trail; S32 step; U32 size;
    U32 trails[MOST], sum, drawn, beyond;
    S16 last[MOST][FIELDS];
    U8 poses[64][5000];
    S16 out[1];
};
#define lives ((struct Lives *)0x05100000)

static void put(S32 v) { lives->out[lives->size++] = v; }
static void says(S32 who, S32 text) { put(lives->step), put(1001), put(who), put(text); }

// Instead of the game's own: what is said is noted, and what is shown beside it isn't.
void Dial(S32 text) { says(NumObjSpeak, (S16)text); }
void InitIncrustDisp(S32 type, S32 num, S32 x, S32 y, S32 info, S32 move, S32 timeout) { if ((S16)type == 4) says((S16)info, (S16)num); }

// Called in DoLife where it takes the next order, instead of `mov esi, [PtrPrg]`: the order's place in the script and the
// last answer go into the trail.
__attribute__((naked)) void note(void) {
    __asm__("mov 0x5cd74, %esi\n push %eax\n push %ecx\n mov %esi, %eax\n sub 0x48(%ebx), %eax\n inc %eax\n imul $31, %eax, %eax\n"
            "movzwl 0x4c2a0, %ecx\n add %ecx, %eax\n imul $961, 0x05100000, %ecx\n add %ecx, %eax\n mov %eax, 0x05100000\n pop %ecx\n pop %eax\n ret");
}

static S32 drawn(S32 most) { return ((lives->drawn = lives->drawn * 1103515245 + 12345) >> 16 & 0x7FFF) % most; }

static U32 posed(U8 *o) {
    int body = AT(S16, o + 0x18), anim = AT(S16, o + 0x74);
    if (AT(S16, o + 0x60) & 1024 || body == -1 || anim == -1) return 0;
    U8 *a = work->animations[anim], *b = PtrBody[body];
    U32 pose = 0;
    SetInterAnimObjet2(AT(S16, o + 0x76), a, b);
    U8 *p = b + 16 + AT(unsigned short, b + 14);
    p += 2 + 6 * AT(unsigned short, p);
    int groups = AT(unsigned short, p), has = AT(unsigned short, a + 2);
    p += 2 + 38;
    for (int i = 1; i < groups && i < has; i++, p += 38)
        for (int v = 1; v < 4; v++) pose = pose * 31 + AT(unsigned short, p + 8 + 2 * v);
    return pose ^ pose >> 16;
}

static void noted(S32 i, S16 *n) {
    U8 *o = (U8 *)(OBJECTS + SIZE * i);
    int flags = AT(S16, o + 0x60), now = AT(S16, o + 0x62), body = AT(S16, o + 0x18), sprite = flags & 1024;
    for (int f = 0; f < FIELDS; f++) n[f] = 0;
    n[7] = AT(S16, o + 0x4C);
    n[11] = AT(S16, o + 0x68);
    n[13] = AT(S16, o + 0x5A);
    n[21] = lives->trails[i] ^ lives->trails[i] >> 16;
    if (!i) return;
    for (int c = 0; c < 3; c++) n[c] = AT(S16, o + 0x1A + 2 * c);
    n[3] = AT(S16, o + 0x32);
    n[4] = sprite ? AT(S16, o + 0x78) : 0;
    n[5] = AT(S16, o + 0x46);
    n[6] = AT(S16, o + 0x5C);
    n[8] = body == -1 ? -1 : sprite ? body : 0;
    n[9] = sprite ? -1 : AT(S16, o + 0x74);
    n[10] = !!(now & 256) | !!(flags & 8192) << 1 | !!(now & 32) << 2 | !!(flags & 512) << 3 | !!(flags & 2048) << 4 | (flags & 3) << 5;
    n[12] = AT(S16, o + 0x56);
    n[14] = AT(S16, o + 0x58);
    n[15] = posed(o);
    n[16] = AT(S16, o + 0x0A);
    n[17] = AT(S16, o + 0x5E);
    n[18] = sprite ? 0 : o[0];
    n[19] = sprite ? 0 : o[1];
    n[20] = AT(S16, o + 0x40);
}

static void counts(void) {
    U32 sum = work->seed;
    for (int i = 0; i < 80; i++) sum = sum * 31 + CubeVars[i];
    for (int i = 0; i < 256; i++) sum = sum * 31 + (i < 255 ? GameVars[i] : lives->beyond);
    S16 all[] = {NbLittleKeys, MagicLevel, MagicPoint, NbGoldPieces, Fuel, Chapitre};
    for (int i = 0; i < 6; i++) sum = sum * 31 + (all[i] & 65535);
    if (sum == lives->sum && lives->step) return;
    lives->sum = sum;
    put(lives->step), put(1000), put(sum), put(sum >> 16);
}

// A minute in the room as ChangeCube leaves it. The variables are 0, or drawn from 0 to below `most`.
void live(S32 him, S32 x, S32 y, S32 z, S32 story, S32 most) {
    U8 *o = (U8 *)OBJECTS;
    work->seed = 1, TimerRef = BEGIN;
    // These two are left from the room before.
    for (int i = 0; i < NbObjets; i++) AT(S16, OBJECTS + SIZE * i + 0x0A) = 0, AT(S16, OBJECTS + SIZE * i + 0x5E) = 0;
    for (int i = 1; i < NbObjets; i++) StartInitObj(i);
    AT(S16, o + 0x68) = him ? 50 : 0;
    AT(S16, o + 0x4C) = him ? 0 : -1;
    AT(S16, o + 0x62) = him ? 0 : 32;
    AT(S16, o + 0x5A) = -1;
    // InitPerso, when a game begins: he touches nobody, and nobody carries or hits him.
    AT(S16, o + 0x56) = AT(S16, o + 0x58) = AT(S16, o + 0x64) = -1;
    if (him) SetComportement(0), AT(S16, o + 0x1A) = x, AT(S16, o + 0x1C) = y, AT(S16, o + 0x1E) = z, AT(S16, o + 0x32) = him >> 1;
    else AT(S16, o + 0x18) = -1;
    lives->drawn = story;
    for (int i = 0; i < 255; i++) GameVars[i] = most ? drawn(most) : 0;
    for (int i = 0; i < 80; i++) CubeVars[i] = 0;
    for (int i = 0; i < 28; i++) Inventory[i] = 0;
    NbLittleKeys = NbGoldPieces = MagicLevel = MagicPoint = Chapitre = Fuel = 0;
    if (most) {
        // The viewer has one more than the game.
        lives->beyond = drawn(most);
        for (int i = 0; i < 80; i++) CubeVars[i] = drawn(most);
        NbLittleKeys = drawn(most), NbGoldPieces = drawn(most) * 20;
    }
    InitRealValue(0, -256, 5, RealFalling);
    for (lives->step = 0; lives->step < STEPS; lives->step++) {
        TimerRef += 2;
        StepFalling = GetRealValue(RealFalling);
        if (!StepFalling) StepFalling = 1;
        InitRealValue(0, -256, 5, RealFalling);
        ActionNormal = him && lives->step % 50 == 49;
        // The game's own ring of poses is too short for so many people at once: a new one for each round.
        PtrBufferAnim = BufferAnim = lives->poses[lives->step & 63];
        o = (U8 *)OBJECTS;
        for (int i = 0; i < NbObjets; i++, o += SIZE) {
            lives->trails[i] = 0;
            if (AT(S16, o + 0x62) & 32) continue;
            if (i) DoDir(i);
            for (int c = 0; c < 3; c++) AT(S16, o + 0x20 + 2 * c) = AT(S16, o + 0x1A + 2 * c);
            if (i && AT(S16, o + 0x46) != -1) DoTrack(i);
            if (i) DoAnim(i);
            if (!i) NumObjSpeak = 0;
            if (AT(S16, o + 0x60) & 4) CheckZoneSce(o, i);
            lives->trail = 0, Value = 0;
            if (AT(S16, o + 0x4C) != -1) DoLife(i);
            lives->trails[i] = lives->trail;
            // An order gives him all his life back, also when he isn't there.
            AT(S16, OBJECTS + 0x68) = him ? 50 : 0;
            if (!i) continue;
            if (AT(S16, o + 0x60) & 64 && (WorldCodeBrick(AT(S16, o + 0x1A), AT(S16, o + 0x1C) - 1, AT(S16, o + 0x1E)) & 255) == 0xF1) AT(S16, o + 0x68) = 0;
            if (AT(S16, o + 0x68) > 0) continue;
            CheckCarrier(i);
            AT(S16, o + 0x62) |= 32, AT(S16, o + 0x18) = -1, AT(S16, o + 0x5A) = -1;
        }
        for (int i = 0; i < NbObjets; i++) {
            S16 n[FIELDS];
            noted(i, n);
            int same = lives->step != 0;
            for (int f = 0; f < FIELDS; f++) if (n[f] != lives->last[i][f]) same = 0, lives->last[i][f] = n[f];
            if (same) continue;
            put(lives->step), put(i);
            for (int f = 0; f < FIELDS; f++) put(n[f]);
        }
        counts();
    }
}
