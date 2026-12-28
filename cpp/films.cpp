// Writes what `hqr-blood films` writes, with others' code: flade reads the disc, the films and their sounds.
// The pictures are drawn a second time by LBA1's own C (ADFLI_A.C, GPL-2.0), which has to agree with flade.
// What the game does and flade doesn't report, a new light or volume, comes from the walk over the blocks
// below, which is retyped from the game's PLAYFLA.C.
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <strings.h>
#include <vector>
extern "C" {
#include "fla.h"
#include "hqr.h"
#include "iso9660.h"
#include "voc.h"
}
typedef uint8_t UBYTE;
typedef int8_t BYTE;
typedef int16_t WORD;
typedef int32_t LONG;
// Room for a line that goes on past its end.
static UBYTE Screen[320 * 201 + 65536], *Log = Screen;
#include ADFLI_INC

static uint64_t fnv(const void *data, size_t size) {
    uint64_t h = 14695981039346656037u;
    for (size_t i = 0; i < size; i++) h = (h ^ ((const uint8_t *)data)[i]) * 1099511628211u;
    return h;
}
static void refuse(const char *what, const char *name) { fprintf(stderr, "%s: %s\n", name, what); exit(1); }

static std::vector<uint8_t> file(iso9660_t *disc, const std::string &name) {
    uint8_t *data = NULL;
    size_t size = 0;
    if (iso_read(disc, ("LBA/FLA/" + name).c_str(), &data, &size) != 0) refuse("not on the disc", name.c_str());
    std::vector<uint8_t> out(data, data + size);
    free(data);
    return out;
}

static void film(iso9660_t *disc, const char *name) {
    auto d = file(disc, name);
    static fla_t f;
    if (fla_open(&f, d.data(), d.size()) != 0 || f.width != 320 || f.height != 200) refuse("flade can't read it", name);
    printf("%s %u", name, f.num_frames);
    for (int i = 0, n = d[16] | d[17] << 8; i < n; i++) printf(" %dx%d", d[20 + i * 4] | d[21 + i * 4] << 8, d[22 + i * 4] | d[23 + i * 4] << 8);
    puts("");
    memset(Screen, 0, sizeof Screen);
    size_t at = f.pos;
    while (fla_step(&f)) {
        printf("%u %llu %llu", f.cur_frame - 1, fnv(f.frame, sizeof f.frame), fnv(f.palette, sizeof f.palette));
        if (f.palette_dirty) printf(" palette");
        if (f.fade_out) printf(" dark");
        if (f.midi_play) printf(" music");
        if (f.midi_fade) printf(" fades");
        for (int i = 0; i < f.n_plays; i++) {
            auto &p = f.plays[i];
            printf(" play %d,%d,%d,%d,%d", p.num, p.freq, p.repeat, p.balance_l, p.balance_r);
        }
        for (int i = 0; i < f.n_stops; i++) printf(" stop %d", f.stops[i]);
        std::string volumes;
        uint8_t *p = &d[at + 6];
        for (int i = 0; i < d[at]; i++) {
            uint8_t *data = p + 4;
            switch (p[0]) {
                case 2: if (data[0] == 3) printf(" light"); break;
                case 4: {
                    char text[64];
                    snprintf(text, sizeof text, " volume %d,%d,%d", (int16_t)(data[0] | data[1] << 8), data[6], data[7]);
                    volumes += text;
                    break;
                }
                case 6: UpdateFrame(data, 320); break;
                case 8: DrawFrame(data, 320, 200); break;
            }
            p = data + (p[2] | p[3] << 8);
        }
        at = f.pos;
        if (memcmp(Screen, f.frame, sizeof f.frame) != 0) refuse("flade and the game's code draw another picture", name);
        printf("%s\n", volumes.c_str());
    }
    if (f.cur_frame != f.num_frames) refuse("flade stops early", name);
}

int main(int argc, char **argv) {
    iso9660_t *disc = argc > 1 ? iso_open(argv[1]) : NULL;
    if (!disc) refuse("not a disc", argc > 1 ? argv[1] : "usage: films IMAGE [NAME...]");
    for (int i = 2; i < argc; i++) film(disc, argv[i]);
    if (argc > 2) return 0;
    iso_walk(disc, [](void *, const char *path, uint32_t size) { printf("%s %u\n", path, size); }, NULL);
    uint8_t *any;
    size_t none;
    if (iso_read(disc, "LBA/FLA/FLASAMP.HQR", &any, &none) != 0) return 0;
    auto bank = file(disc, "FLASAMP.HQR");
    for (int i = 0; i < hqr_count(bank.data(), bank.size()); i++) {
        if (((uint32_t *)bank.data())[i] == 0) continue;
        uint8_t *data;
        size_t size;
        voc_t v;
        if (hqr_entry(bank.data(), bank.size(), i, &data, &size) != 0) refuse("no entry", "FLASAMP.HQR");
        // flade wants the first letter, which these files don't all have.
        data[0] = 'C';
        if (voc_parse(data, size, &v) != 0) refuse("not a sound", "FLASAMP.HQR");
        printf("sample %d %d %zu %llu\n", i, v.rate, v.frames, fnv(v.pcm, v.frames * 2));
        voc_free(&v);
        free(data);
    }
}
