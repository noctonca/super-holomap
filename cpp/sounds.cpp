// Writes every sound of the archives given, for comparison with `hqr-blood sounds`: the Creative Voice
// files of LBA1 as flade decodes them, the WAV files of LBA2 as lba2cc does. The GPL-2.0 sources come
// from checkouts; SAMPLE_INC is lba2cc's WAV reader and ADPCM decoder, cut out of its mixer by
// scripts/build.sh.
#include <SYSTEM/ADELINE_TYPES.H>
#include LZ_CPP
#include VOC_CPP
#include SAMPLE_INC
extern "C" {
#include VOC_H
}
#include "archive.h"

struct Sound { U32 rate = 0, channels = 1; std::vector<S16> pcm; };

static std::vector<U8> unpack(const Entry &e) {
    std::vector<U8> out(e.size + 4096);
    if (e.method == 0) memcpy(out.data(), e.body, e.size);
    else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
    out.resize(e.size);
    return out;
}

static void refuse(const char *what, U32 slot) { fprintf(stderr, "slot %u: %s\n", slot, what); exit(1); }

static void decode(std::vector<U8> &d, U32 slot, Sound &s) {
    const U8 *data = NULL;
    S32 size = 0, hz = 0, had = 0, channels = 1, bits = 8, tag = 1, align = 0;
    int is8 = 1;
    if (ParseVocHeader(d.data(), d.size(), &data, &size, &hz, &is8, 0)) {
        // flade wants the first letter, which a voice uses for something else.
        U8 first = d[0];
        d[0] = 'C';
        voc_t v;
        if (voc_parse(d.data(), d.size(), &v) != 0) refuse("flade can't read it", slot);
        d[0] = first;
        // The two must agree on how long it is and how fast.
        if (v.frames != (size_t)size || v.rate != hz || !is8) refuse("flade and lba2cc differ", slot);
        s.rate = v.rate;
        s.pcm.insert(s.pcm.end(), v.pcm, v.pcm + v.frames);
        voc_free(&v);
        return;
    }
    SkipWavHeaderIfPresent(d.data(), d.size(), &data, &size, &had, &hz, &channels, &bits, &tag, &align);
    if (!had) refuse("no samples", slot);
    s.rate = hz;
    s.channels = channels;
    if (tag == 17) {
        S32 count = 0;
        S16 *pcm = DecodeImaAdpcm(data, size, align, &count);
        s.pcm.insert(s.pcm.end(), pcm, pcm + count);
        free(pcm);
    } else if (bits == 8) {
        // As its mixer reads 8-bit samples.
        for (S32 i = 0; i < size; i++) s.pcm.push_back(((int)data[i] - 128) * 256);
    } else refuse("16-bit samples, which no sound of the games has", slot);
}

int main(int argc, char **argv) {
    for (int i = 1; i < argc; i++) {
        std::string path = argv[i];
        bool voices = path.size() > 4 && path.substr(path.size() - 4) == ".VOX";
        auto archive = read_file(path.c_str());
        for (auto e : entries(archive)) {
            Sound s;
            for (;;) {
                auto d = unpack(e);
                decode(d, e.slot, s);
                if (!voices || d[0] == 0) break;
                // A voice goes on in the entry that lies next in the file.
                U32 stored;
                memcpy(&stored, e.body - 6, 4);
                size_t at = e.body - archive.data() + (e.method ? stored : e.size);
                e = {&archive[at] + 10, e.slot, u32_at(archive, at), (U32)(archive[at + 8] | archive[at + 9] << 8)};
            }
            U32 head[4] = {e.slot, s.rate, s.channels, (U32)s.pcm.size()};
            fwrite(head, 4, 4, stdout);
            fwrite(s.pcm.data(), 2, s.pcm.size(), stdout);
        }
    }
}
