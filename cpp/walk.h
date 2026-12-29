/* For scripts.cpp and scripts1.c, which have the game's own names in: a script at a time, an order at a time. */
#include <signal.h>
#include <unistd.h>
static unsigned char kept[1 << 20];
static T_OBJET people_kept[MAX_OBJETS];
static int scene_now, at_now, code_now, scene_size;
/* Where nobody's scripts are, so that it shows when an order moves one. */
#define NOWHERE 7777

static void crashed(int signal) {
    fflush(stdout);
    fprintf(stderr, "scene %d object %d at %d: order %d: signal %d\n", scene_now, (int)(now - ListObjet), at_now, code_now, signal);
    _exit(1);
}

/* Where the game goes on after the order at `at`: -1 if the script is over, -2 if it waits for ever. */
static int one(int i, int life, int at) {
    int n;
    begun = 0, after = -1;
    if (life) {
        now->OffsetLife = at;
        DoLife(i);
        return begun > 1 ? after : (int)(PtrPrg - now->PtrLife);
    }
    now->OffsetTrack = at;
    for (n = 0; n < 1000; n++) {
        begun = 0;
        DoTrack(i);
        if (begun > 1) return after;
        /* It is over, or it doesn't wait but ends the turn. */
        if (now->OffsetTrack != at) return now->OffsetTrack;
        /* Whatever it waits for happens. */
        now->WorkFlags |= ANIM_END;
        TICK();
        ARRIVE(now, now->PtrTrack[at + 1]);
        /* The angle is in the order, or put there by the game, in the first two bytes or the second. */
        TURNED(now, *(short *)(now->PtrTrack + at + 1 + n % 2 * 2) & 0x7FFF);
    }
    return -2;
}

/* Answers where the next order is. That is the nearest place after this one that the game went to, unless it only ever
   goes elsewhere: then what it passed is the two bytes of the jump, or nothing. */
static int order(int i, int life, int at) {
    int found[3], count = 0, next = 1 << 30, n, k;
    for (n = -1; n <= 1; n++) {
        int to;
        wanted = 1, off = n, spoken = -1, GameNbChoices = 0;
        PREPARE(life, now->PtrTrack + at);
        to = one(i, life, at);
        for (k = 0; k < count && found[k] != to; k++) {}
        if (k == count) found[count++] = to;
        if (n == 1) {
            printf("%d %d to", at, code_now);
            if (count == 2 && found[0] > found[1]) k = found[0], found[0] = found[1], found[1] = k;
            for (k = 0; k < count; k++) printf(" %d", found[k]);
            /* An answer to choose from is said once it is chosen. */
            if (GameNbChoices) says(GameListChoice[0]);
            if (life && spoken >= 0) printf(" says %d", spoken);
            /* Its own place moves anyway. */
            for (k = life && FROM_BEFORE(code_now) ? NbObjets : 0; k < NbObjets; k++) {
                if (ListObjet[k].OffsetTrack != people_kept[k].OffsetTrack && !(k == i && !life)) printf(" track %d %d", k, ListObjet[k].OffsetTrack);
                if (ListObjet[k].OffsetLife != (k == i && life ? at : people_kept[k].OffsetLife)) printf(" life %d %d", k, ListObjet[k].OffsetLife);
            }
            printf("\n");
        }
        memcpy(PtrScene, kept, scene_size);
        KEEP(n, life, now, people_kept[i]);
        memcpy(ListObjet, people_kept, sizeof people_kept);
    }
    for (k = 0; k < count; k++) if (found[k] > at && found[k] < next) next = found[k];
    if (LEAVES(life, code_now)) return at + 3;
    return next == 1 << 30 ? at + 1 : next;
}

/* How long a script is, the file says before it. */
static void script(int i, int life) {
    unsigned char *from = life ? now->PtrLife : now->PtrTrack;
    int size = from[-2] + from[-1] * 256, at = 0;
    printf("%s %d %d\n", life ? "life" : "track", i, size);
    while (at < size) {
        at_now = at, code_now = from[at];
        at = order(i, life, at);
    }
}

static void walk(int number, int size) {
    int i;
    signal(SIGSEGV, crashed), signal(SIGBUS, crashed), signal(SIGILL, crashed), signal(SIGTRAP, crashed), signal(SIGFPE, crashed);
    scene_now = number, scene_size = size;
    printf("scene %d\n", number);
    /* So that every order finds somebody alive. */
    for (i = 0; i < MAX_OBJETS; i++) {
        T_OBJET *o = &ListObjet[i];
        o->LifePoint = 50, o->OffsetTrack = o->OffsetLife = MEMORIES(o) = NOWHERE;
    }
    memcpy(kept, PtrScene, size);
    memcpy(people_kept, ListObjet, sizeof people_kept);
    for (i = 0; i < NbObjets; i++) now = &ListObjet[i], script(i, 0), script(i, 1);
}
