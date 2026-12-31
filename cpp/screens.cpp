// Shows every full-screen picture with the games' own functions, for comparison with `hqr-blood screens`: lba2cc's
// EffectPcx and LBA1's RessPict, cut out of their files by scripts/build.sh, on lba2cc's archive reader. What is on screen
// and in the palette when a picture fades in is written as the picture's slot, its palette and its pixels. The functions
// around them, which wait, clear or fade, are empty here. The GPL-2.0 sources come from checkouts.
#include <SYSTEM/ADELINE_TYPES.H>
#include <SYSTEM/HQRLOAD.H>
#include <SVGA/SCREEN.H>
#include <SYSTEM/FILES.H>
#include <SYSTEM/LOG.H>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <string>
#include "HQR_NAMES.H"
#include "IMAGE_LOAD.H"
#include "VIDEO_FIT.H"

static U8 log_[640 * 480 + 4096], screen_[640 * 480 + 4096], staging[640 * 480 + 4096], PalettePcx[768 + 4096], main_[768 + 4096];
static std::string dir;
static U32 slot;
extern "C" {
void *Log = log_, *Screen = screen_;
U32 ModeDesiredX = 640, ModeDesiredY = 480;
// For the archive reader, in place of lba2cc's files, which can also be in a disc image.
S32 OpenRead(const char *name) { return open(name, O_RDONLY) + 1; }
S32 Close(S32 f) { return close(f - 1); }
S32 Read(S32 f, void *to, U32 size) { return read(f - 1, to, size); }
S32 Seek(S32 f, S32 at, ESeekOrigin from) { return lseek(f - 1, at, from); }
void Log_Warn(const char *, ...) {}
}
static U8 *PtrPal = main_;

static void FadeToPal(void *palette) {
    fwrite(&slot, 4, 1, stdout);
    fwrite(palette, 1, 768, stdout);
    fwrite(Log, 1, 640 * 480, stdout);
}
#undef CopyScreen
static void CopyScreen(void *from, void *to) { memcpy(to, from, 640 * 480); }
static void Flip() {}
static void SetBlackPal() {}

namespace two {
enum { PCX_FADE = 0, PCX_V_SHADE = 1, FALSE_ = 0, AFF_ALL_FLIP = 0 };
static S32 Dial_Letterbox, FlagFade = 1;
static void GetResPath(char *out, size_t size, const char *name) {
    std::string up = name;
    for (char &c : up) c = toupper(c);
    snprintf(out, size, "%s/%s", dir.c_str(), up.c_str());
}
static void TheEndCheckFile(const char *path) { fprintf(stderr, "%s: slot %u can't be read\n", path, slot); exit(1); }
template <class... T> static void nothing(T...) {}
#define SaveTimer nothing
#define RestoreTimer nothing
#define FadeToBlackAndSamples nothing
#define FadeToBlack nothing
#define GpuRenderer_SetSceneClearIndex nothing
#define GpuRenderer_ClearFBO nothing
#define BoxReset nothing
#define BoxStaticFullflip nothing
#define BoxStaticAdd nothing
#define BoxUpdate nothing
#define PaletteSync nothing
#define WaitVideoSync nothing
#define WaitNoInput nothing
#define WaitInput nothing
#define AffScene nothing
#define CopyBlock nothing
#define Renderer_OweRedraw nothing
#define Canvas_BeginPlay nothing
#include EFFECT_PCX
}

namespace one {
#include LBA1_CONSTANTS
typedef short WORD;
#define PATH_RESSOURCE ""
static void load(const char *name, void *to, S32 index) {
    std::string up = name;
    for (char &c : up) c = toupper(c);
    if (!Load_HQR((dir + "/" + up).c_str(), to, index)) { fprintf(stderr, "%s: no slot %d\n", name, index); exit(1); }
}
#define Load_HQR load
#include RESS_PICT
static void menu() {
    // As PERSO.C and GAMEMENU.C do.
    load("ress.hqr", PtrPal, RESS_PAL);
    load("ress.hqr", Screen, RESS_MENU_PCR);
    CopyScreen(Screen, Log);
    FadeToPal(PtrPal);
}
#undef Load_HQR
}

int main(int argc, char **argv) {
    if (argc != 3) { fprintf(stderr, "usage: hqr-cpp-screens LBA1DIR LBA2DIR\n"); return 2; }
    ImageStaging = staging;
    dir = argv[1];
    for (int n : {RESS_BUMPER_PCR, RESS_MENU_PCR, RESS_TWINSUN_PCR, RESS_INTRO_2_PCR, RESS_INTRO_3_PCR, RESS_SENDELL_PCR, RESS_LOGO_PCR,
                  RESS_BUMPER2_PCR, RESS_BUMPER_EA_PCR}) {
        slot = n;
        if (n == RESS_MENU_PCR) one::menu(); else one::RessPict(n);
    }
    dir = argv[2];
    FILE *f = fopen((dir + "/SCREEN.HQR").c_str(), "rb");
    U32 table;
    if (!f || fread(&table, 4, 1, f) != 1) { perror("SCREEN.HQR"); return 1; }
    fclose(f);
    for (U32 n = 0; n < table / 4 / 2; n++) {
        slot = n * 2;
        two::EffectPcx(n, screen_, two::PCX_FADE, 0);
    }
}
