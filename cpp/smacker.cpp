// Writes what `reel frames` writes, with flade's copy of libsmacker. That one is older than the copy in
// smacker/, which finds its way down the trees of codes in another manner.
#include <cstdint>
#include <string>
typedef uint8_t U8;
typedef uint32_t U32;
#include "archive.h"
extern "C" {
#include "smacker.h"
}

static unsigned long long fnv(const void *data, size_t size) {
    uint64_t h = 14695981039346656037u;
    for (size_t i = 0; i < size; i++) h = (h ^ ((const U8 *)data)[i]) * 1099511628211u;
    return h;
}

int main(int argc, char **argv) {
    if (argc < 3) { fprintf(stderr, "usage: smacker FILE SLOT...\n"); return 1; }
    auto archive = read_file(argv[1]);
    auto films = entries(archive);
    for (int i = 2; i < argc; i++) {
        const Entry *e = NULL;
        for (auto &f : films) if (f.slot == (U32)atoi(argv[i])) e = &f;
        smk s = e ? smk_open_memory(e->body, e->size) : NULL;
        if (!s) { fprintf(stderr, "no film in slot %s\n", argv[i]); return 1; }
        unsigned long frames, w, h, rate[7];
        double us;
        U8 mask, channels[7], bits[7];
        smk_info_all(s, NULL, &frames, &us);
        smk_info_video(s, &w, &h, NULL);
        smk_info_audio(s, &mask, channels, bits, rate);
        smk_enable_all(s, 0x80 | mask);
        printf("film %s %lu %lu %lu %.0f", argv[i], frames, w, h, us);
        for (int t = 0; t < 7; t++) if (mask >> t & 1) printf(" %d,%d,%d,%lu", t, channels[t], bits[t], rate[t]);
        for (unsigned long n = 0; n < frames; n++) {
            if ((n ? smk_next(s) : smk_first(s)) < 0) { fprintf(stderr, "film %s stops at %lu\n", argv[i], n); return 1; }
            printf("\n%lu %llu %llu", n, fnv(smk_get_video(s), w * h), fnv(smk_get_palette(s), 768));
            for (int t = 0; t < 7; t++) if (mask >> t & 1) printf(" %llu", fnv(smk_get_audio(s, t), smk_get_audio_size(s, t)));
        }
        puts("");
        smk_close(s);
    }
}
