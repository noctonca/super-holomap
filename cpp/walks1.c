// The part of LBA1's MainLoop (SOURCES/PERSO.C) that moves somebody, for scripts/walks1.py to put beside RELENT.EXE in its
// emulator: a call from there for each step would take minutes. Everything is at a fixed address, so this needs no linker.
// The names without one in the disassembly are what MainLoop's own instructions work on.
typedef unsigned char U8;
typedef short S16;
typedef int S32;
typedef unsigned int U32;

#define AT(type, address) (*(type *)(address))
// From a register: a direct call counts from where it is, which a linker would have to work out.
#define CALL(address) ({ S32 (*f)() = (S32 (*)())(address); __asm__("" : "+r"(f)); f; })
enum { SIZE = 0x7C, STEPS = 1500, BEGIN = 10000 };
#define OBJECTS 0x4d4f4
#define TimerRef AT(volatile U32, 0x42b9c)
#define StepFalling AT(volatile S16, 0x40e40)
#define RealFalling 0x50858
#define PtrBody ((U8 **)0x4d144)
#define StartInitObj CALL(0x11fd4)
#define GetRealValue CALL(0x28147)
#define InitRealValue CALL(0x280ac)
#define DoDir CALL(0x14780)
#define DoTrack CALL(0x217c4)
#define DoAnim CALL(0x13af4)
#define SetInterAnimObjet2 CALL(0x2887f)

// What the script fills in: where the animations are, by their slot, and where the steps go.
#define WORK 0x05000000
struct Work { U32 seed; U8 *animations[4096]; S16 out[STEPS][10]; };
#define work ((struct Work *)WORK)

// These two take the places of the game's own: the files are in memory, and each walk has the same numbers.
U8 *HQR_Get(S32 file, S32 slot) { return work->animations[slot]; }
S32 rand(void) { return (work->seed = work->seed * 1103515245 + 12345) >> 16 & 0x7FFF; }

void walk(S32 who, S32 from) {
    U8 *o = (U8 *)(OBJECTS + SIZE * who);
    S16 *out = work->out[0];
    work->seed = 1, TimerRef = BEGIN;
    StartInitObj(who);
    InitRealValue(0, -256, 5, RealFalling);
    AT(S16, o + 0x46) = from;
    for (int s = 0; s < STEPS; s++, out += 10) {
        TimerRef += 2;
        StepFalling = GetRealValue(RealFalling);
        if (!StepFalling) StepFalling = 1;
        InitRealValue(0, -256, 5, RealFalling);
        DoDir(who);
        for (int i = 0; i < 3; i++) AT(S16, o + 0x20 + 2 * i) = AT(S16, o + 0x1A + 2 * i);
        if (AT(S16, o + 0x46) != -1) DoTrack(who);
        DoAnim(who);
        int flags = AT(S16, o + 0x60), body = AT(S16, o + 0x18), anim = AT(S16, o + 0x74), sprite = flags & 1024;
        U32 pose = 0;
        if (!sprite && body != -1 && anim != -1) {
            U8 *a = work->animations[anim], *b = PtrBody[body];
            // As AffScene does before it draws them.
            SetInterAnimObjet2(AT(S16, o + 0x76), a, b);
            U8 *p = b + 16 + AT(unsigned short, b + 14);
            p += 2 + 6 * AT(unsigned short, p);
            int groups = AT(unsigned short, p), has = AT(unsigned short, a + 2);
            p += 2 + 38;
            for (int i = 1; i < groups && i < has; i++, p += 38)
                for (int v = 1; v < 4; v++) pose = pose * 31 + AT(unsigned short, p + 8 + 2 * v);
        }
        for (int i = 0; i < 3; i++) out[i] = AT(S16, o + 0x1A + 2 * i);
        out[3] = AT(S16, o + 0x32);
        out[4] = sprite ? AT(S16, o + 0x78) : 0;
        out[5] = AT(S16, o + 0x46);
        // Which of the character's looks: the bodies are numbered as each room loads them.
        out[6] = sprite || body == -1 ? body : o[0];
        out[7] = sprite ? -1 : anim;
        out[8] = (AT(S16, o + 0x62) & 256 ? 1 : 0) | (flags & 8192 ? 2 : 0);
        out[9] = pose ^ pose >> 16;
    }
}
