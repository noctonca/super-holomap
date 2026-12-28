// The entries of an archive, for a C program.
#include LZ_CPP
#include "archive.h"
#include <map>

extern "C" const U8 *entry(const char *path, U32 slot, U32 *size) {
    static std::map<std::string, std::map<U32, std::vector<U8>>> files;
    auto &f = files[path];
    if (f.empty()) {
        auto archive = read_file(path);
        for (auto &e : entries(archive)) {
            // Room to spare, as lba2cc's unpacking may write past the end.
            auto &out = f[e.slot];
            out.resize(e.size + 1024);
            if (e.method == 0) memcpy(out.data(), e.body, e.size);
            else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
            out.resize(e.size);
        }
    }
    auto found = f.find(slot);
    if (found == f.end()) return NULL;
    *size = found->second.size();
    return found->second.data();
}
