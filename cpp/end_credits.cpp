// LBA2's end credits by lba2cc's own GamePlayCredits (CREDITS.CPP), as it is after the story's end, for comparison with
// `hqr-blood credits`: reads that from stdin, the number of a step and its picture each time, and says which differ. A round
// of its loop is a step of 40 ms, and both have the same random numbers. The rest is outdoors.cpp's.
#include "outdoors.cpp"
#undef main
#include <SVGA/FONT.H>

S32 GamePlayCredits(const char *file_name, S32 mode);

static U32 calls, step;
static U32 next_step;
static std::vector<U8> theirs(640 * 480);
static int same = 0, wrong = 0;

// Whether there is another one to compare.
static bool wanted() { return fread(&next_step, 4, 1, stdin) == 1 && fread(theirs.data(), 1, theirs.size(), stdin) == theirs.size(); }

// In ManageSystem, which comes before the loop, then at the start and the end of each round.
extern "C" void ManageTime() { if (calls++ % 2) TimerRefHR += 40, step++; }
void BoxUpdate() {
    if (step && step == next_step) {
        int bad = 0;
        for (int i = 0; i < 640 * 480; i++) bad += canvas[i] != theirs[i];
        if (!bad) same++;
        else if (wrong++ < 10) printf("step %u: %d pixels differ\n", step, bad);
        if (!wanted()) next_step = 0;
    }
    memcpy(canvas, plate, 640 * 480);
}
S32 HQF_ResSize(const char *name, S32 index) { auto &f = file(name); return f.count(index) ? f[index].size() - 131072 : 0; }
S32 UiRoom_W(void) { return 640; }
S32 UiRoom_H(void) { return 480; }

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: hqr-cpp-credits LBA2DIR < steps\n"); return 2; }
    begin(argv[1]);
    static U8 aux[1 << 22];
    ScreenAux = aux;
    for (int y = 0; y < 480; y++) TabOffLine[y] = y * 640;
    PTR_TabOffLine = TabOffLine, ScreenPitch = 640, PtrTruePal = NULL, TypeProj = TYPE_3D;
    ClipXMin = ClipYMin = ClipWindowXMin = ClipWindowYMin = 0, ClipXMax = ClipWindowXMax = 639, ClipYMax = ClipWindowYMax = 479;
    SetFont(file("RESS.HQR")[1].data(), 2, 8);
    // A step is a round.
    seed = 1, FixedTimestep = 0;
    if (!wanted()) return 1;
    GamePlayCredits("LBA2.HQR", 1);
    printf("LBA2 credits: %d of %u steps the same, %d not\n", same, step, wrong);
    return same != step;
}
