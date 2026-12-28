// Compares the samples that `music samples` wrote with those that others' decoders make of the same pieces: stb_vorbis
// and lba2cc's WAV decoder, off the disk or, through flade's reader of CD images, off the CD, and for LBA1 the image's own bytes.
// Which file a number of LBA2 means is taken from lba2cc's MUSIC.CPP (LISTS_INC, cut out by scripts/build.sh).
//   GAME DIR SAMPLES      each piece against its file
//   same SAMPLES SAMPLES  two releases of a CD: their tracks begin a little apart, and here and there a few samples differ
#include "SDK.H"
#include "WAV_DECODE.H"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <string>
#include <vector>
#include STB_VORBIS_C
#undef C
#undef L
#undef R
extern "C" {
#include "iso9660.h"
}
#define NB_JINGLE 26
#define JINGLE 0x80
#include LISTS_INC

bool AIL_SetError(const char *, ...) { return false; }

struct Piece { U32 rate, channels; std::vector<S16> pcm; };
typedef std::vector<U8> Bytes;
static void refuse(const std::string &what) { fprintf(stderr, "%s\n", what.c_str()); exit(1); }

static bool read_file(const std::string &path, Bytes &out) {
    FILE *f = fopen(path.c_str(), "rb");
    if (!f) return false;
    fseek(f, 0, SEEK_END);
    out.resize(ftell(f));
    fseek(f, 0, SEEK_SET);
    size_t got = fread(out.data(), 1, out.size(), f);
    fclose(f);
    return got == out.size();
}

static std::map<U32, Piece> pieces(const std::string &path) {
    Bytes d;
    if (!read_file(path, d)) refuse(path + ": can't be read");
    std::map<U32, Piece> out;
    for (size_t at = 0; at < d.size();) {
        U32 head[4];
        if (d.size() - at < 16) refuse(path + ": cut short");
        memcpy(head, &d[at], 16);
        at += 16;
        if ((d.size() - at) / 2 < head[3]) refuse(path + ": not as many samples as it says");
        Piece &p = out[head[0]];
        p.rate = head[1], p.channels = head[2], p.pcm.resize(head[3]);
        memcpy(p.pcm.data(), &d[at], head[3] * 2);
        at += head[3] * 2;
    }
    return out;
}

static void vorbis(const std::string &path, Piece &p) {
    int error = 0;
    stb_vorbis *v = stb_vorbis_open_filename(path.c_str(), &error, NULL);
    if (!v) refuse(path + ": stb_vorbis can't read it");
    stb_vorbis_info info = stb_vorbis_get_info(v);
    p.rate = info.sample_rate, p.channels = info.channels;
    std::vector<S16> some(65536);
    while (int n = stb_vorbis_get_samples_short_interleaved(v, info.channels, some.data(), some.size()))
        p.pcm.insert(p.pcm.end(), some.begin(), some.begin() + n * info.channels);
    stb_vorbis_close(v);
}

static void wav(const Bytes &d, const std::string &name, Piece &p) {
    AILAudioSpec spec;
    U8 *pcm;
    U32 size;
    if (!AILWav_DecodeMemory(d.data(), (int)d.size(), &spec, &pcm, &size) || spec.format != AIL_AUDIO_S16) refuse(name + ": lba2cc can't read it");
    p.rate = spec.freq, p.channels = spec.channels;
    p.pcm.assign((S16 *)pcm, (S16 *)(pcm + size));
    free(pcm);
}

// The first sample that is `most` or more apart, or the end.
static size_t compare(const Piece &a, const Piece &b, int most, size_t *differ) {
    if (a.rate != b.rate || a.channels != b.channels || a.pcm.size() != b.pcm.size()) return 0;
    for (size_t i = 0; i < a.pcm.size(); i++) {
        int d = abs(a.pcm[i] - b.pcm[i]);
        if (d > most) return i;
        *differ += d != 0;
    }
    return a.pcm.size();
}

static void game2(const std::string &dir, std::map<U32, Piece> &ours) {
    iso9660_t *disc = iso_open((dir + "/LBA2.GOG").c_str());
    size_t packed = 0, plain = 0, differ = 0, none = 0;
    for (U32 n = 0; n < sizeof(TrackCD); n++) {
        std::string name = ListJingle[(TrackCD[n] & 0x7F) - 1], path;
        Piece theirs;
        Bytes d;
        size_t size;
        U8 *data;
        std::vector<std::string> tries = {dir + "/Music/" + name + ".ogg"};
        if (name[0] == 'T') tries.push_back(dir + "/Music/track" + name.substr(6) + ".ogg");
        // The only audio track of that CD.
        if (n == 6) tries.push_back(dir + "/LBA2.OGG");
        for (auto &t : tries)
            if (read_file(t, d)) path = t;
        if (!path.empty()) vorbis(path, theirs);
        else if (disc && iso_read(disc, ("LBA2/MUSIC/" + name + ".WAV").c_str(), &data, &size) == 0) {
            wav(Bytes(data, data + size), name, theirs);
            free(data);
        } else refuse(name + ": not found");
        if (!ours.count(n)) refuse(name + ": missing");
        if (compare(ours[n], theirs, path.empty() ? 0 : 1, path.empty() ? &none : &differ) != theirs.pcm.size() || theirs.pcm.empty())
            refuse(name + ": differs");
        (path.empty() ? plain : packed) += theirs.pcm.size();
    }
    if (ours.size() != sizeof(TrackCD)) refuse("more pieces than the game has");
    printf("same: the music of LBA2, %zu pieces: %zu samples of Ogg Vorbis as stb_vorbis has them, %zu of them off by 1, and %zu of WAV files as lba2cc has them\n",
           ours.size(), packed, differ, plain);
}

static void game1(const std::string &dir, std::map<U32, Piece> &ours) {
    Bytes cue;
    if (!read_file(dir + "/LBA.DAT", cue)) refuse("no cue sheet");
    FILE *image = fopen((dir + "/LBA.DOT").c_str(), "rb");
    if (!image) refuse("no image");
    std::string sheet(cue.begin(), cue.end());
    size_t bytes = 0;
    for (size_t at = 0; (at = sheet.find("TRACK ", at)) != std::string::npos; at++) {
        int number, m, s, f;
        if (sscanf(&sheet[at], "TRACK %d AUDIO INDEX 01 %d:%d:%d", &number, &m, &s, &f) != 4) continue;
        // The sheet is 150 sectors late from the second track of sound on, and the first 3 of those tracks are broken.
        long start = ((m * 60 + s) * 75 + f - (number > 2 ? 147 : 0)) * 2352L;
        if (!ours.count(number - 1)) refuse("track " + std::to_string(number) + ": missing");
        std::vector<S16> &mine = ours[number - 1].pcm, theirs(mine.size());
        fseek(image, start, SEEK_SET);
        if (fread(theirs.data(), 2, theirs.size(), image) != theirs.size() || theirs != mine) refuse("track " + std::to_string(number) + ": differs");
        bytes += 2 * mine.size();
    }
    if (ours.size() != 9) refuse("not 9 tracks");
    printf("same: %zu bytes of LBA1's 9 CD tracks, as they are in the image\n", bytes);
}

static void two(std::map<U32, Piece> a, std::map<U32, Piece> b) {
    size_t count = 0;
    long far = 0;
    size_t same = 0;
    for (auto &p : a) {
        std::vector<S16> &x = p.second.pcm, &y = b[p.first].pcm;
        // Of the one, 3 broken sectors of 588 samples were left out at the start.
        // A stretch from the middle of the one, looked for in the other, as far as 1 second away.
        long middle = std::min(x.size(), y.size()) / 4 * 2, by = 0;
        for (long k = 0; k <= 88200 && !by; k += 2)
            for (long to : {middle + k, middle - k})
                if (!memcmp(&x[middle], &y[to], 4096)) { by = to - middle; if (!by) by = 1; break; }
        if (!by) refuse("piece " + std::to_string(p.first) + ": another sound");
        by &= ~1L;
        size_t from = by < 0 ? -by : 0, to = std::min((long)x.size(), (long)y.size() - by);
        size_t alike = 0;
        for (size_t i = from; i < to; i++) alike += x[i] == y[i + by];
        if (alike < (to - from) / 10 * 9 || labs(by) / 2 >= 4 * 588) refuse("piece " + std::to_string(p.first) + ": differs");
        same += alike;
        count += to - from;
        far = std::max(far, labs(by) / 2);
    }
    printf("alike: %.2f%% of %zu samples of LBA1's %zu CD tracks in two releases, which begin at most %ld samples apart\n", 100.0 * same / count, count, a.size(), far);
}

int main(int argc, char **argv) {
    if (argc != 4) refuse("usage: hqr-cpp-music GAME DIR SAMPLES | same SAMPLES SAMPLES");
    std::string how = argv[1];
    if (how == "same") two(pieces(argv[2]), pieces(argv[3]));
    else {
        auto ours = pieces(argv[3]);
        if (how == "1") game1(argv[2], ours); else game2(argv[2], ours);
    }
}
