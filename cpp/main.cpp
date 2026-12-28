// The C++ reference: lba2cc's ExpandLZ, taken from a checkout at build time (LZ_CPP), never copied
// here, since it is GPL-2.0. It trusts its input, so it only runs on the real archives.
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include LZ_CPP

struct Entry { const U8 *body; U32 slot, size, method; };

static U32 u32_at(const std::vector<U8> &d, size_t at) {
    U32 v;
    if (at + 4 > d.size()) { fprintf(stderr, "short archive\n"); exit(1); }
    memcpy(&v, &d[at], 4);
    return v;
}

static std::vector<U8> read_file(const char *path) {
    FILE *f = fopen(path, "rb");
    if (!f) { perror(path); exit(1); }
    fseek(f, 0, SEEK_END);
    std::vector<U8> d(ftell(f));
    rewind(f);
    if (fread(d.data(), 1, d.size(), f) != d.size()) { perror(path); exit(1); }
    fclose(f);
    return d;
}

static std::vector<Entry> entries(const std::vector<U8> &d) {
    std::vector<Entry> out;
    for (U32 i = 0; i < u32_at(d, 0) / 4; i++) {
        U32 at = u32_at(d, i * 4);
        if (at == 0 || at == d.size()) continue;
        out.push_back({&d[at] + 10, i, u32_at(d, at), (U32)(d[at + 8] | d[at + 9] << 8)});
    }
    return out;
}

int main(int argc, char **argv) {
    std::string mode = argc > 1 ? argv[1] : "";
    int first = mode == "bench" ? 3 : 2;
    std::vector<std::vector<U8>> files;
    std::vector<Entry> all;
    for (int i = first; i < argc; i++) files.push_back(read_file(argv[i]));
    for (auto &d : files) for (auto &e : entries(d)) all.push_back(e);
    if (mode == "dump") {
        for (auto &e : all) {
            std::vector<U8> out(e.size);
            if (e.method == 0) memcpy(out.data(), e.body, e.size);
            else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
            fwrite(&e.slot, 4, 1, stdout);
            fwrite(&e.size, 4, 1, stdout);
            fwrite(out.data(), 1, e.size, stdout);
        }
    } else if (mode == "bench") {
        unsigned long long bytes = 0;
        for (auto &e : all) if (e.method) bytes += e.size;
        printf("bytes %llu\n", bytes);
        for (int r = atoi(argv[2]); r > 0; r--) {
            auto start = std::chrono::steady_clock::now();
            unsigned long long sum = 0;
            for (auto &e : all) {
                if (!e.method) continue;
                U8 *out = (U8 *)malloc(e.size ? e.size : 1);
                ExpandLZ(out, (void *)e.body, e.size, e.method + 1);
                if (e.size) sum += out[e.size - 1];
                free(out);
            }
            auto ns = std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now() - start);
            printf("ns %lld sum %llu\n", (long long)ns.count(), sum);
        }
    } else {
        fprintf(stderr, "usage: dump FILE... | bench ROUNDS FILE...\n");
        return 2;
    }
}
