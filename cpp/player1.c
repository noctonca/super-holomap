/* Plays LBA1's films with the game's own loop and fades (PLAYFLA.C, AMBIANCE.C and ADFLI_A.C, GPL-2.0, from a checkout
   of lba1-classic), on a clock that only moves when the game waits. Writes what `reel play` writes: a film's length,
   and what the screen shows after each change. The sounds that the game starts and stops go to OUTDIR, for
   scripts/lba1films.py to play. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include "iso9660.h"
typedef uint8_t UBYTE;
typedef int8_t BYTE;
typedef uint16_t UWORD;
typedef int16_t WORD;
typedef uint32_t ULONG;
typedef int32_t LONG;
#define TRUE 1
#define FALSE 0
#define OR ||
#define AND &&
#define _MAX_PATH 256
#define K_ESC 1
#define FLI_COPY 16

/* A tick of the game's clock, and a picture of its screen at 70.086 a second, in microseconds. */
#define TICK 20000
#define PICTURE 14268
static long long Now;
static int fresh;
static ULONG Ticks() { fresh = 1; return Now / TICK; }
static ULONG Wait() {
    if (!fresh) Now = (Now / TICK + 1) * TICK;
    fresh = 0;
    return Now / TICK;
}
static void Vsync() { Now += PICTURE; }

/* Room for a line that goes on past its end. */
static UBYTE Screen[320 * 201 + 65536], Work[320 * 201 + 65536], *Log = Work, Phys[320 * 200], Colours[768];
static FILE *sounds;

static unsigned long long fnv(const void *data, size_t size) {
    uint64_t h = 14695981039346656037ull;
    size_t i;
    for (i = 0; i < size; i++) h = (h ^ ((const UBYTE *)data)[i]) * 1099511628211ull;
    return h;
}
/* What is seen in each thousandth of a second is what was there last in it. */
static long long seen_at = -1;
static unsigned long long seen[2], told[2];
static void tell() {
    if (seen_at >= 0 && (seen[0] != told[0] || seen[1] != told[1])) printf("%lld %llu %llu\n", seen_at, seen[0], seen[1]);
    told[0] = seen[0];
    told[1] = seen[1];
}
static void see() {
    long long ms = (Now + 999) / 1000;
    if (ms != seen_at) tell();
    seen_at = ms;
    seen[0] = fnv(Phys, sizeof Phys);
    seen[1] = fnv(Colours, sizeof Colours);
}
static void PalMulti(int from, int count, UBYTE *palette) {
    int i;
    for (i = 0; i < count * 3; i++) Colours[from * 3 + i] = palette[i] >> 2 << 2;
    see();
}
static void Palette(UBYTE *palette) { PalMulti(0, 256, palette); }
static void Mcga_Flip() { memcpy(Phys, Log, sizeof Phys); see(); }
static void Mcga_Cls() { memset(Log, 0, sizeof Phys); }

/* What the game's other files would supply. */
static WORD FlagBlackPal, SamplesEnable = TRUE, Midi_Driver_Enable = TRUE, NumXmi = -1, FlaFromCD = TRUE, CDEnable, Key;
static UBYTE *PtrXmi, *HQR_Midi, *HQR_Samples, PathFla[] = "";
static void SetBlackPal() { memset(Colours, 0, sizeof Colours); FlagBlackPal = TRUE; }
static LONG RegleTrois32(LONG from, LONG to, LONG steps, LONG step) { return steps <= 0 ? to : (LONG)((long long)(to - from) * step / steps) + from; }
static ULONG HQ_MixSample(WORD number, WORD pitch, WORD repeat, WORD left, WORD right) {
    fprintf(sounds, "play %lld %d %d %d %d %d\n", Now, number, pitch, repeat, left, right);
    return 0;
}
static void HQ_StopSample() { fprintf(sounds, "stop %lld -1\n", Now); }
static void HQ_StopOneSample(LONG number) { fprintf(sounds, "stop %lld %d\n", Now, (int)number); }
static void ChangeBalance(WORD number, UBYTE offset, UBYTE left, UBYTE right) {}
static void MovMem(UBYTE *from, UBYTE *to, LONG size) { memmove(to, from, size); }
/* AMBIANCE.C has these. What plays goes on for longer than any film. */
static void StopMusicMidi() { NumXmi = -1; }
static void PlayMidi(UBYTE *p) { fprintf(sounds, "music %lld %d\n", Now, NumXmi); }
static void VolumeMidi(int v) {}
static void FadeMusicMidi(int n) { if (NumXmi != -1) fprintf(sounds, "fade %lld %d\n", Now, n); NumXmi = -1; }
static int IsMidiPlaying() { return NumXmi != -1; }
static UBYTE *HQR_Get(UBYTE *h, int n) { return h; }
static UBYTE *HQR_GetSample(UBYTE *h, int n) { return h; }
static void HQR_Change_Ressource(UBYTE *h, UBYTE *name) {}
static void StopMusicCD() {}
static void PlayDiskFla(char *name) {}
static void AddExt(UBYTE *name, char *ext) {}
static void ExtInitMcga() {}
static void ExtInitSvga() {}
static void Cls() {}
static void ClearFla() {}
static UBYTE *data;
static size_t size, at;
static FILE *OpenRead(UBYTE *name) { at = 0; return stdin; }
static void Read(FILE *f, void *to, ULONG count) {
    if (count > size - at) { fprintf(stderr, "a film ends early\n"); exit(1); }
    memcpy(to, data + at, count);
    at += count;
}

#include ADFLI_INC
#include FADES_INC
/* As the game's compiler lays out what is read from a file. */
#pragma pack(push, 2)
#include PLAYFLA_INC
#pragma pack(pop)

int main(int argc, char **argv) {
    iso9660_t *disc = argc > 3 ? iso_open(argv[1]) : NULL;
    int i;
    if (!disc) { fprintf(stderr, "usage: player1 IMAGE OUTDIR NAME...\n"); return 1; }
    for (i = 2; i < argc; i++) {
        char path[256];
        if (i == 2) {
            /* What the sounds are in goes with them. */
            FILE *bank;
            snprintf(path, sizeof path, "%s/FLASAMP.HQR", argv[2]);
            if (iso_read(disc, "LBA/FLA/FLASAMP.HQR", &data, &size) != 0 || !(bank = fopen(path, "wb"))) { perror(path); return 1; }
            fwrite(data, 1, size, bank);
            fclose(bank);
            free(data);
            continue;
        }
        snprintf(path, sizeof path, "LBA/FLA/%s.FLA", argv[i]);
        if (iso_read(disc, path, &data, &size) != 0) { fprintf(stderr, "%s: not on the disc\n", path); return 1; }
        snprintf(path, sizeof path, "%s/%s.events", argv[2], argv[i]);
        if (!(sounds = fopen(path, "w"))) { perror(path); return 1; }
        printf("film %s\n", argv[i]);
        Now = 0;
        seen_at = NumXmi = -1;
        told[0] = told[1] = 0;
        PlayAnimFla(argv[i]);
        fclose(sounds);
        printf("until %lld\n", Now);
        free(data);
    }
    return 0;
}
