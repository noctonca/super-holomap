// Where in its file the voice of each text of an island starts, by the code of the games that says it: `InitDial`, `InitSpeak`,
// `InitFileNar`, `FindText` and `Speak`, cut out of the MESSAGE file of both by scripts/build.sh. For comparison with
// `hqr-blood lines`, in the first language, English. Usage: hqr-cpp-lines DIR 1|2
#include <SYSTEM/ADELINE_TYPES.H>
#include LZ_CPP
#include "archive.h"
#include <cctype>
#include <ctime>
#include <map>

static std::string dir;
static std::map<int, std::vector<U8>> texts;
static std::vector<U8> voices;
static size_t at;
static U32 said;

// The files, as the games ask for them.
static U32 load(const char *, void *to, int slot) {
    auto &d = texts[slot];
    memcpy(to, d.data(), d.size());
    return d.size();
}
static std::string path_of(const char *name) {
    std::string out;
    for (const char *c = name; *c; c++) out += *c == '\\' ? '/' : toupper(*c);
    return dir + "/" + (out.compare(0, 4, "VOX/") ? "VOX/" : "") + out;
}
static long size_of(const char *name) {
    FILE *f = fopen(path_of(name).c_str(), "rb");
    if (!f) return 0;
    fseek(f, 0, SEEK_END);
    long size = ftell(f);
    fclose(f);
    return size;
}
static int open_voices(const char *name) { return !size_of(name) ? 0 : (voices = read_file(path_of(name).c_str()), at = 0, 1); }
static U32 read_voices(void *to, U32 size) { return memcpy(to, &voices[at], size), at += size, size; }

#define AND &&
#define OR ||
#define FROM_HD 0
#define FROM_CD 1
#define TRUE 1
#define FALSE 0
#define START_FILE_ISLAND 3
#define Load_HQR(name, to, slot) load(name, to, slot)
#define FileSize(name) size_of(name)
#define OpenRead(name) open_voices(name)
#define Read(file, to, size) read_voices(to, size)
#define Seek(file, to, from) (at = (to))
// What is about to be played is where the file is.
#define PlaySpeakVoc(file) (said = at)

namespace lba1 {
typedef int LONG;
typedef unsigned ULONG;
typedef unsigned short UWORD;
#define PATH_TXT ""
#define PATH_NAR_CD ""
#define PATH_NAR_HD "VOX\\"
#define EXT_NAR ".VOX"
#define NAME_HQR_TEXT "TEXT.HQR"
#define MAX_TEXT_LANG 14
#define CloseFdNar() 0
#define GetMusicCD() -1
#define StopMusicCD() 0
#define AddExt(name, ext) strcat(name, ext)
#define AddFileNameOnHD(...) 0
#define Touch(name) 0
#define TryCopyFileCD_HD(from, to) 0
static char FileText[256];
static LONG Language, LanguageCD, LastFileInit = -1, MaxVoice, FlagVoiceCD, FlagSpeak = 1, CDEnable = 1, DriveCDR, FileCD_Size, FdNar;
static UWORD MaxText, BufOrder[1 << 16];
static unsigned char BufText[1 << 20];
static int BufMemoSeek[1 << 14];
#include LBA1_INC
#undef MAX_TEXT_LANG
}

namespace lba2 {
#define MAX_TEXT_LANG 15
#define TEXT_HQR_NAME "TEXT.HQR"
#define EXT_VOX ".VOX"
#define ADELINE_MAX_PATH 256
#define SEEK_FROM_START 0
#define DIAL_SAY 1
#define NormalWinDial() 0
#define PauseMusic(x) 0
#define ResumeMusic(x) 0
#define SetVolumeCD(x) 0
#define SetVolumeJingle(x) 0
#define FromLE16InPlace(...) 0
#define FromLE32InPlace(...) 0
#define ReadLE_U32(raw) (*(U32 *)(raw))
static void GetResPath(char *to, int, const char *name) { strcpy(to, name); }
static void GetVoicePath(char *to, int, const char *name, bool = false) { strcpy(to, name); }
static char FileText[256];
static S32 Language, LanguageCD, LastFileInit = -1, MaxVoice, FlagVoiceCD, FlagSpeak = 1, FlagRestoreCD, FlagDial, CDVolume, JingleVolume, FdNar;
static S32 Island, PLAY_THE_END;
static U16 MaxText, BufOrder[1 << 16];
static U8 BufText[1 << 20];
static U32 BufMemoSeek[1 << 14];
#include LBA2_INC
}

int main(int argc, char **argv) {
    if (argc != 3) { fprintf(stderr, "usage: hqr-cpp-lines DIR 1|2\n"); return 2; }
    dir = argv[1];
    bool old = atoi(argv[2]) == 1;
    auto archive = read_file((dir + "/TEXT.HQR").c_str());
    for (auto &e : entries(archive)) {
        std::vector<U8> &d = texts[e.slot];
        d.resize(e.size + 4096);
        if (e.method == 0) memcpy(d.data(), e.body, e.size);
        else ExpandLZ(d.data(), (void *)e.body, e.size, e.method + 1);
        d.resize(e.size);
    }
    for (int island = 0; island < (old ? 11 : 12); island++) {
        int file = START_FILE_ISLAND + island;
        if (texts[file * 2].empty()) continue;
        if (old) lba1::InitDial(file);
        else lba2::InitDial(file);
        std::map<int, bool> done;
        for (int i = 0; i < (old ? lba1::MaxText : lba2::MaxText); i++) {
            int number = old ? lba1::BufOrder[i] : lba2::BufOrder[i];
            if (done[number]) continue;
            done[number] = true, said = 0;
            if (old) lba1::Speak(number);
            else lba2::Speak(number);
            printf("%d %d %u\n", file, number, said);
        }
    }
}
