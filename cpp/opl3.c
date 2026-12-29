// Compares our sound chip with Nuked OPL3 (opl3/, which only this check has in it), sample for sample.
//
//     hqr-c-opl3 random SEED COUNT        logs of made-up writes to any register but those of the rhythm mode
//     hqr-c-opl3 same LOGS SAMPLES        what `music tones` made of them
//
// A log is what `music notes` prints: how many writes, the turn it ends in, and for each its turn, register and value.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "opl3/opl3.h"

struct write { uint32_t turn; uint16_t reg; uint8_t value, pad; };
enum { TAIL = 99432 };

static uint64_t state;
static uint32_t next(uint32_t n) {
    state ^= state << 13; state ^= state >> 7; state ^= state << 17;
    return (state >> 11) % n;
}

static void random_logs(uint64_t seed, int count) {
    for (int k = 0; k < count; k++) {
        state = (seed + k + 1) * 0x9e3779b97f4a7c15u;
        uint32_t head[2] = {4000 + next(4000), 1 + next(900)};
        fwrite(head, 4, 2, stdout);
        // Some are as LBA1's driver has it from the start, and others are left to chance.
        int plain = next(2);
        uint32_t turn = 0;
        for (uint32_t i = 0; i < head[0]; i++) {
            struct write w = {0, 0, (uint8_t)next(256), 0};
            uint32_t what = next(100), bank = next(2) << 8;
            if (what < 35) w.reg = 0xb0 + next(9);
            else if (what < 45) w.reg = 0xa0 + next(9);
            else if (what < 55) w.reg = 0xc0 + next(9);
            else if (what < 90) { static const uint8_t of[5] = {0x20, 0x40, 0x60, 0x80, 0xe0}; w.reg = of[next(5)] + next(22); }
            else if (what < 92) { w.reg = 0x104; bank = 0; }
            else if (what < 94) { w.reg = 0xbd; bank = 0; w.value &= ~0x20; }
            else if (what < 95 && !plain) { w.reg = 0x105; bank = 0; }
            else if (what < 96) { w.reg = 8; bank = 0; }
            else w.reg = next(256);
            // Loud and quick more often than not, or little would be heard.
            if ((w.reg & 0xe0) == 0x40 && next(3)) w.value &= 0xc7;
            if ((w.reg & 0xe0) == 0x60 && next(3)) w.value |= 0x80;
            if (w.reg == 0xbd) w.value &= ~0x20;
            w.reg |= bank;
            if (w.reg == 0x105 && plain) w.value |= 1;
            if (i == 0) { w.reg = 0x105; w.value = 1; }
            w.turn = turn;
            if (next(4) == 0) turn = (uint64_t)head[1] * i / head[0];
            fwrite(&w, sizeof w, 1, stdout);
        }
    }
}

static void *whole(const char *path, size_t *size) {
    FILE *f = fopen(path, "rb");
    if (!f) { perror(path); exit(1); }
    fseek(f, 0, SEEK_END);
    *size = ftell(f);
    rewind(f);
    void *all = malloc(*size + 1);
    if (fread(all, 1, *size, f) != *size) { perror(path); exit(1); }
    fclose(f);
    return all;
}

static int same(const char *logs, const char *samples) {
    size_t size, left;
    char *log = whole(logs, &size), *end = log + size;
    int16_t *ours = whole(samples, &left);
    left /= 4;
    uint64_t compared = 0, loud = 0;
    int pieces = 0, peak = 0;
    static opl3_chip chip;
    for (; log < end; pieces++) {
        uint32_t count = ((uint32_t *)log)[0], turns = ((uint32_t *)log)[1], i = 0;
        struct write *w = (struct write *)(log + 8);
        OPL3_Reset(&chip, 49716);
        // 9943 ticks of the PC's timer a turn, 24 for each sample, and a write takes as long as a sample.
        uint64_t at = 0, stop = (uint64_t)(turns - 1) * 9943 / 24;
        for (;; at++, ours += 2, left--) {
            while (i < count && w[i].turn == 0) { OPL3_WriteReg(&chip, w[i].reg, w[i].value); i++; }
            if (i < count && (uint64_t)(w[i].turn - 1) * 9943 / 24 <= at) { OPL3_WriteReg(&chip, w[i].reg, w[i].value); i++; }
            else if (i == count && at >= stop) break;
            if (left == 0) { printf("piece %d stops at sample %llu\n", pieces, (unsigned long long)at); return 1; }
            int16_t theirs[2];
            OPL3_Generate(&chip, theirs);
            if (memcmp(theirs, ours, 4)) {
                printf("piece %d, sample %llu: %d %d, and Nuked OPL3's %d %d\n", pieces, (unsigned long long)at, ours[0], ours[1], theirs[0], theirs[1]);
                return 1;
            }
            for (int c = 0; c < 2; c++) { int v = abs(ours[c]); if (v > peak) peak = v; loud += v > 100; }
            compared++;
        }
        for (int k = 0; k < TAIL; k++, ours += 2, left--) {
            int16_t theirs[2];
            OPL3_Generate(&chip, theirs);
            if (left == 0 || memcmp(theirs, ours, 4)) { printf("piece %d differs %d samples after its end\n", pieces, k); return 1; }
            compared++;
        }
        log += 8 + 8 * (size_t)count;
    }
    if (left) { printf("%zu samples too many\n", left); return 1; }
    printf("%d %llu %llu %d\n", pieces, (unsigned long long)compared, (unsigned long long)loud, peak);
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 4 && !strcmp(argv[1], "random")) { random_logs(strtoull(argv[2], 0, 10), atoi(argv[3])); return 0; }
    if (argc == 4 && !strcmp(argv[1], "same")) return same(argv[2], argv[3]);
    fprintf(stderr, "usage: hqr-c-opl3 random SEED COUNT | same LOGS SAMPLES\n");
    return 2;
}
