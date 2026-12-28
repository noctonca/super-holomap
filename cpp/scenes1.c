/* Reads every scene of LBA1 with the game's own loader (LoadScene) and starts its objects with its own
   code (StartInitAllObjs), and writes what they left, for comparison with `hqr-blood scenes`. The GPL-2.0
   sources come from a checkout of lba1-classic. Where a point of a room is on the screen is Proj_ISO of
   P_TRIGO.ASM, which is assembly and is written again here; scripts/lba1.py runs the original. */
#include "C_EXTERN.H"
#undef main
#ifdef SCENES_MAIN /* cpp/scripts1.c, which has this file in it */
#define main SCENES_MAIN
#endif

extern const UBYTE *entry(const char *path, unsigned slot, unsigned *size);
extern UBYTE *PtrScene;
extern LONG XScreen, YScreen;
extern void Map2Screen(LONG, LONG, LONG);
static char *dir;
static WORD bodies[MAX_BODYS], files[MAX_OBJETS];

static UBYTE *load(const char *name, LONG slot, unsigned *size) {
    char path[1024], *p;
    const UBYTE *found;
    UBYTE *copy;
    snprintf(path, sizeof path, "%s/%s", dir, name);
    for (p = path + strlen(dir); *p; p++) *p = toupper(*p);
    found = entry(path, slot, size);
    if (!found) { fprintf(stderr, "%s: no entry %d\n", path, (int)slot); exit(1); }
    copy = calloc(*size + 64, 1);
    memcpy(copy, found, *size);
    return copy;
}

/* What the game's other files would supply. */
LONG AlphaLight, BetaLight;
UBYTE *SearchPtrAnimAction;
WORD M_Xmin, M_Xmax, M_Ymin, M_Ymax, M_Zmin, M_Zmax;
LONG HQRM_Load(UBYTE *name, UWORD index, void **to) {
    unsigned size;
    const char *last = strrchr((char *)name, '\\');
    last = last ? last + 1 : (char *)name;
    if (!strcasecmp(last, "body.hqr")) bodies[NbBodys] = index;
    if (!strcasecmp(last, "file3d.hqr")) files[((UBYTE *)to - (UBYTE *)ListObjet) / sizeof(T_OBJET)] = index;
    *to = load(last, index, &size);
    return size;
}
void *HQR_Get(T_HQR_HEADER *header, UWORD index) { return header; }
void Message(UBYTE *text, WORD wait) { fprintf(stderr, "%s\n", text); exit(1); }
void TheEnd(WORD num, UBYTE *text) { Message(text, 0); }
void PatchObjet(void *body) {}
void CopyInterAnim(UBYTE *from, UBYTE *to) {}
WORD StockInterAnim(UBYTE *anim, UBYTE *body) { return 0; }
void SetAnimObjet(WORD frame, void *anim, void *body) {}
void GereAnimAction(T_OBJET *object, WORD number) {}
void InitRealAngle(WORD start, WORD end, WORD speed, T_REAL_VALUE *value) {}

#include SEARCH_INC

int main(int argc, char **argv) {
    unsigned size;
    int n, i;
    if (argc != 2) { fprintf(stderr, "usage: hqr-cpp-scenes1 LBA1DIR\n"); return 2; }
    dir = argv[1];
    PtrZvExtra = (WORD *)load("ress.hqr", RESS_GOODIES_GPC, &size);
    HQR_Anims = calloc(65536, 1);
    for (n = 0; n < 120; n++) {
        LONG x, y;
        NbBodys = 0;
        LoadScene(n);
        printf("scene %d island %d over %d\n", n, Island, GameOverCube);
        printf("light %d %d every %d %d music %d\n", AlphaLight, BetaLight, SecondMin, SecondEcart, CubeJingle);
        for (i = 0; i < 4; i++) printf("sound %d %d %d\n", SampleAmbiance[i], SampleRepeat[i], SampleRnd[i]);
        printf("hero %d %d %d track %d life %d\n", CubeStartX, CubeStartY, CubeStartZ, (int)(ListObjet[0].PtrTrack - PtrScene), (int)(ListObjet[0].PtrLife - PtrScene));
        for (i = 1; i < NbObjets; i++) {
            T_OBJET *o = &ListObjet[i];
            printf("object %d flags %d file %d body %d anim %d sprite %d at %d %d %d", i, (UWORD)o->Flags, o->Flags & SPRITE_3D ? -1 : files[i], o->GenBody, o->GenAnim, o->Sprite, o->PosObjX, o->PosObjY, o->PosObjZ);
            printf(" hit %d options %d turn %d speed %d move %d info %d %d %d %d", o->HitForce, o->OptionFlags, o->Beta, o->SRot, o->Move, o->Info, o->Info1, o->Info2, o->Info3);
            printf(" bonus %d colour %d armour %d points %d", o->NbBonus, o->CoulObj, o->Armure, o->LifePoint);
            printf(" track %d life %d\n", (int)(o->PtrTrack - PtrScene), (int)(o->PtrLife - PtrScene));
        }
        for (i = 0; i < NbZones; i++) {
            T_ZONE *z = &ListZone[i];
            printf("zone %d %d from %d %d %d to %d %d %d info %d %d %d %d\n", z->Type, z->Num, z->X0, z->Y0, z->Z0, z->X1, z->Y1, z->Z1, z->Info0, z->Info1, z->Info2, z->Info3);
        }
        for (i = 0; i < NbBrickTrack; i++) printf("point %d %d %d\n", ListBrickTrack[i].X, ListBrickTrack[i].Y, ListBrickTrack[i].Z);
        printf("end %d\n", (int)((UBYTE *)(ListBrickTrack + NbBrickTrack) - PtrScene));

        StartInitAllObjs();
        Map2Screen(0, 0, 0);
        for (i = 1; i < NbObjets; i++) {
            T_OBJET *o = &ListObjet[i];
            int sprite = o->Flags & SPRITE_3D;
            printf("start %d body %d", i, o->Body == -1 ? -1 : sprite ? o->Body : bodies[o->Body]);
            if (o->Body != -1) printf(" anim %d facing %d", sprite ? -1 : o->Anim, o->Beta * 4);
            printf(" shown %d", o->Body != -1 && !(o->Flags & INVISIBLE));
            if (o->Body != -1) {
                /* Proj_ISO with GAMEMENU.C's centre, then the sprite's corner as AffScene has it. */
                x = (((LONG)o->PosObjX - o->PosObjZ) * 24 >> 9) + 320 - 8 - 1;
                y = -(((LONG)o->PosObjY * 30 - ((LONG)o->PosObjX + o->PosObjZ) * 12) >> 9) + 240;
                if (sprite) x += PtrZvExtra[o->Body * 8], y += PtrZvExtra[o->Body * 8 + 1];
                printf(" on %d %d", (int)(x - XScreen), (int)(y - YScreen));
                /* SetClip's arguments for it, with the origin that AffGrille takes. */
                x = 320 - 8 - 1 - XScreen, y = 240 - YScreen;
                if (o->Flags & SPRITE_CLIP) printf(" window %d %d %d %d", (int)(o->Info + x), (int)(o->Info1 + y), (int)(o->Info2 + x), (int)(o->Info3 + y));
            }
            printf("\n");
        }
    }
    return 0;
}
