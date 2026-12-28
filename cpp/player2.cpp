// What `reel play` writes and plays of LBA2's films, worked out from what flade's copy of libsmacker reads: a picture for
// every frame's time, and with each frame the sound that lba2cc plays (PushCurrentFrameVideoAudio of PLAYACF.CPP).
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <strings.h>
#include <AIL/VIDEO_AUDIO_RESAMPLE.H>
#include "archive.h"
extern "C" {
#include "smacker.h"
}

static std::vector<U8> sound;
static void PushVideoAudio(const void *data, U32 size) { sound.insert(sound.end(), (const U8 *)data, (const U8 *)data + size); }
#include PLAYACF_INC

static unsigned long long fnv(const void *data, size_t size) {
    uint64_t h = 14695981039346656037u;
    for (size_t i = 0; i < size; i++) h = (h ^ ((const U8 *)data)[i]) * 1099511628211u;
    return h;
}

int main(int argc, char **argv) {
    if (argc < 5) { fprintf(stderr, "usage: player2 VIDEO.HQR OUTDIR SLOT NAME...\n"); return 1; }
    auto archive = read_file(argv[1]);
    auto films = entries(archive);
    for (int i = 3; i + 1 < argc; i += 2) {
        const Entry *e = NULL;
        for (auto &f : films) if (f.slot == (U32)atoi(argv[i])) e = &f;
        smk s = e ? smk_open_memory(e->body, e->size) : NULL;
        if (!s) { fprintf(stderr, "no film in slot %s\n", argv[i]); return 1; }
        const char *name = argv[i + 1];
        unsigned long frames, rate[7];
        double us;
        U8 mask, channels[7], bits[7];
        smk_info_all(s, NULL, &frames, &us);
        smk_info_audio(s, &mask, channels, bits, rate);
        smk_enable_all(s, 0x80 | mask);
        // Track 0, and in the introduction the English voice, as PlayAcf chooses them.
        int tracks[7], count = 0;
        for (int t = 0; t < 7; t++) if (mask >> t & 1 && (t == 0 || t == 3 && !strncasecmp(name, "INTRO", 5))) tracks[count++] = t;
        printf("film %s\n", name);
        unsigned long long told[2] = {0, 0};
        int quiet = 0;
        sound.clear();
        for (unsigned long n = 0; n < frames; n++) {
            if ((n ? smk_next(s) : smk_first(s)) < 0) { fprintf(stderr, "film %s stops at %lu\n", name, n); return 1; }
            unsigned long long now[2] = {fnv(smk_get_video(s), 64000), fnv(smk_get_palette(s), 768)};
            if (now[0] != told[0] || now[1] != told[1]) printf("%lld %llu %llu\n", ((long long)(n * us) + 999) / 1000, now[0], now[1]);
            memcpy(told, now, sizeof now);
            // lba2cc fills up a frame without sound, though the first has enough for later ones.
            if (smk_get_audio_size(s, tracks[0])) PushCurrentFrameVideoAudio(s, tracks, count, bits, rate, channels, us);
            else quiet++;
        }
        printf("until %lld\n", (long long)(frames * us));
        // As long as the film: what is over is cut off, and what is missing is silence.
        size_t want = (size_t)((long long)(frames * us) * rate[tracks[0]] / 1000000) * 4;
        fprintf(stderr, "%s: %zu bytes of sound for %zu, %d frames without any\n", name, sound.size(), want, quiet);
        sound.resize(want);
        FILE *f = fopen((std::string(argv[2]) + "/" + name + ".raw").c_str(), "wb");
        if (!f || fwrite(sound.data(), 1, want, f) != want || fclose(f)) { perror(argv[2]); return 1; }
        smk_close(s);
    }
}
