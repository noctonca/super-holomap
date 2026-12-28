// Reading the archives, for both C++ programs. It trusts its input.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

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
