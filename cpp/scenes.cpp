// Reads every scene of LBA2 with lba2cc's own loader (LoadScene) and starts its objects with its own code
// (StartInitAllObjs), and writes what they left, for comparison with `hqr-blood scenes`. Also asks its own
// code which room or island goes with a scene (InitGrille, InitGrilleExt) and where a point of a room is
// on the screen (PtrProjectSprite, Map2Screen). The GPL-2.0 sources come from a checkout; three routines
// are cut out of their files by scripts/build.sh, because the rest of those files needs the whole game.
#include GRILLE_CPP
#include "AMBIANCE.H"
#include "DIRECTORIES.H"
#include "DISKFUNC.H"
#include "EXTFUNC.H"
#include "INTEXT.H"
#include "PATCH.H"
#include LZ_CPP
#include "archive.h"
#include <map>

extern U8 *PtrScene, *PtrSce;

static std::string dir;
static std::map<std::string, std::map<int, std::vector<U8>>> files;
static int asked;

static std::map<int, std::vector<U8>> &file(const std::string &name) {
    auto &f = files[name];
    if (f.empty()) {
        auto archive = read_file((dir + "/" + name).c_str());
        for (auto &e : entries(archive)) {
            // Room to spare, as lba2cc's unpacking may write past the end.
            auto &out = f[e.slot];
            out.resize(e.size + 1024);
            if (e.method == 0) memcpy(out.data(), e.body, e.size);
            else ExpandLZ(out.data(), (void *)e.body, e.size, e.method + 1);
            out.resize(e.size);
        }
    }
    return f;
}

// What the game's other files would supply.
char IslandName[ADELINE_MAX_PATH];
S32 CurrentCubeX, CurrentCubeY;
U8 *SearchPtrAnimAction;
S16 M_XMin, M_XMax, M_YMin, M_YMax, M_ZMin, M_ZMax;
S32 SecondMin, SecondEcart;
S16 SampleAmbiance[4], SampleRepeat[4], SampleRnd[4], SampleFreq[4], SampleVol[4];
U8 PingouinActif, *SkySeaTexture;
T_ARROW TabArrow[MAX_OBJECTIF + MAX_CUBE];
T_INV_OBJ TabInv[MAX_INVENTORY];
extern "C" {
S32 ScreenXMin, ScreenYMin, ScreenXMax, ScreenYMax;
S32 BoxClipXMin, BoxClipYMin, BoxClipXMax, BoxClipYMax;
U32 ModeDesiredX = 640, ModeDesiredY = 480;
volatile U32 TimerRefHR = 1;
static U8 screen[1 << 20];
void *Screen = screen;
void BoxReset(void) {}
void BoxUpdate(void) {}
void ManageEvents(void) {}
void ManageTime(void) {}
void LogPrintf(const char *, ...) {}
}
T_PATCH *ListPatches;
S32 NbPatches;
void HQ_StopSample() {}
void FadeToBlackAndSamples(U8 *) {}
void ChoicePalette() {}
void PtrInit3DGame() {}
void TheEndCheckFile(const char *name) { fprintf(stderr, "%s: no such entry\n", name); exit(1); }
void GereAnimAction(T_OBJET *, U8) {}
void FollowCamIsoPan(S32 *x, S32 *y) { *x = *y = 0; }
void CalculeScaleFactorSprite(S32, S32, S32, S32) {}
void LoadIsland() {}
S32 LoadCube(S32, S32) { return 1; }
void InitSeaCube() {}
void FixeObjetsDecorsInvisibles() {}
extern "C" void GpuRenderer_SetBrickBank(const void *) {}
void GetResPath(char *out, U16 size, const char *name) { snprintf(out, size, "%s", name); }
extern "C" U32 Load_HQR(const char *name, void *to, S32 index) {
    std::string upper = name;
    for (auto &c : upper) c = toupper(c);
    auto &f = file(upper);
    if (!f.count(index)) return 0;
    if (asked < 0) asked = index;
    memcpy(to, f[index].data(), f[index].size());
    return f[index].size();
}

static S32 LastIsland = -1;
#include SCENES_INC

// cpp/people.cpp includes this file and has these for real.
#ifndef PEOPLE_INC
void InitBodyZV(T_OBJET *) {}
extern "C" {
void BoxCls(S32, S32, S32, S32) {}
S32 OpenRead(const char *) { return 0; }
S32 Close(S32) { return 0; }
S32 Read(S32, void *, U32) { return 0; }
S32 Seek(S32, S32, ESeekOrigin) { return 0; }
void *HQR_Get(T_HQR_HEADER *, S32, S32 *) { return NULL; }
S32 CalcGraphMsk(S32, U8 *, U8 *) { return 0; }
}
// The library's own would start the animation's first frame; only its number is wanted.
void ObjectInitAnim(T_OBJ_3D *obj, void *anim) { obj->Anim.Num = (S32)(intptr_t)anim; }
#endif

static void scene(int n) {
    // As its own scene the game would put 94 on the island that the hero left; -1 keeps what the file says.
    NumCube = -1;
    LoadScene(n);
    U8 *base = PtrScene;
    printf("scene %d island %d square %d %d shadow %d maze %d outdoors %d\n", n, Island, CurrentCubeX, CurrentCubeY, ShadowLevel, ModeLabyrinthe, CubeMode);
    printf("light %d %d every %d %d music %d\n", AlphaLight, BetaLight, SecondMin, SecondEcart, CubeJingle);
    for (int i = 0; i < 4; i++) printf("sound %d %d %d %d %d\n", SampleAmbiance[i], SampleRepeat[i], SampleRnd[i], SampleFreq[i], SampleVol[i]);
    T_OBJET *h = &ListObjet[0];
    printf("hero %d %d %d track %d life %d\n", CubeStartX, CubeStartY, CubeStartZ, int(h->PtrTrack - base), int(h->PtrLife - base));
    for (int i = 1; i < NbObjets; i++) {
        T_OBJET *o = &ListObjet[i];
        printf("object %d flags %u file %d body %d anim %d sprite %d at %d %d %d", i, o->Flags, o->Flags & SPRITE_3D ? -1 : o->IndexFile3D, o->GenBody, o->GenAnim, o->Sprite, o->Obj.X, o->Obj.Y, o->Obj.Z);
        printf(" hit %d options %d turn %d speed %d move %d info %d %d %d %d", o->HitForce, o->OptionFlags, o->Obj.Beta, o->SRot, o->Move, o->Info, o->Info1, o->Info2, o->Info3);
        printf(" bonus %d colour %d", o->NbBonus, o->CoulObj);
        if (o->Flags & ANIM_3DS) printf(" animated %d %d", o->Coord.A3DS.Num, o->SizeSHit);
        printf(" armour %d points %d track %d life %d\n", o->Armure, o->LifePoint, int(o->PtrTrack - base), int(o->PtrLife - base));
    }
    printf("checksum %u\n", Checksum);
    for (int i = 0; i < NbZones; i++) {
        T_ZONE *z = &ListZone[i];
        printf("zone %d %d from %d %d %d to %d %d %d info %d %d %d %d %d %d %d %d\n", z->Type, z->Num, z->X0, z->Y0, z->Z0, z->X1, z->Y1, z->Z1, z->Info0, z->Info1, z->Info2, z->Info3, z->Info4, z->Info5, z->Info6, z->Info7);
    }
    for (int i = 0; i < NbBrickTrack; i++) printf("point %d %d %d\n", ListBrickTrack[i].X, ListBrickTrack[i].Y, ListBrickTrack[i].Z);
    for (int i = 0; i < NbPatches; i++) printf("patch %d %d\n", ListPatches[i].Size, ListPatches[i].Offset);
    printf("end %d\n", int(PtrSce - base));

    if (CubeMode == CUBE_INTERIEUR) {
        asked = -1;
        InitGrille(n);
        printf("room %d\n", asked - BkgHeader.Gri_Start);
    } else {
        // Before and after the storm on the first island, and before and after the feast on another.
        for (int late = 0; late < 2; late++) {
            ListVarGame[FLAG_CHAPTER] = late * 2, ListVarGame[FLAG_CELEBRATION] = late;
            InitGrilleExt(n);
            printf("isle %s\n", IslandName);
        }
        ListVarGame[FLAG_CHAPTER] = ListVarGame[FLAG_CELEBRATION] = 0;
    }

    StartInitAllObjs();
    // Where the picture of the brick in the first cell goes.
    Map2Screen(0, 0, 0);
    for (int i = 1; i < NbObjets; i++) {
        T_OBJET *o = &ListObjet[i];
        bool sprite = o->Flags & SPRITE_3D, frames = o->Flags & ANIM_3DS;
        // The condition is AffScene's.
        printf("start %d body %d", i, (int)o->Obj.Body.Num);
        if (o->Obj.Body.Num != -1) printf(" anim %d facing %d", sprite ? -1 : (int)o->Obj.Anim.Num, o->Obj.Beta);
        printf(" shown %d", o->Obj.Body.Num != -1 && !(o->Flags & INVISIBLE));
        if (sprite && frames) printf(" to %d", o->Coord.A3DS.Fin);
        if (CubeMode == CUBE_INTERIEUR && o->Obj.Body.Num != -1) {
            if (sprite && !frames) PtrProjectSprite(o->Obj.X, o->Obj.Y, o->Obj.Z, o->Obj.Body.Num);
            else {
                PtrProjectPoint(o->Obj.X, o->Obj.Y, o->Obj.Z);
                // As AffOneObject does for TYPE_OBJ_ANIM_3DS.
                SpriteX = Xp + (sprite ? PtrZvAnim3DS[o->Obj.Body.Num * 8] : 0), SpriteY = Yp + (sprite ? PtrZvAnim3DS[o->Obj.Body.Num * 8 + 1] : 0);
            }
            printf(" on %d %d", SpriteX - XScreen, SpriteY - YScreen);
            if (o->Flags & SPRITE_CLIP) {
                // SetClip's arguments for it, with the origin that AffGrille takes.
                PtrProjectPoint(0, 0, 0);
                printf(" window %d %d %d %d", o->Info + Xp - XScreen, o->Info1 + Yp - YScreen, o->Info2 + Xp - XScreen, o->Info3 + Yp - YScreen);
            }
        }
        printf("\n");
    }
}

int main(int argc, char **argv) {
    if (argc != 2) { fprintf(stderr, "usage: hqr-cpp-scenes LBA2DIR\n"); return 2; }
    dir = argv[1];
    static U8 scene_space[1 << 20], map[1 << 20], blocks[1 << 20], sky[1 << 20];
    PtrScene = scene_space, BufMap = map, TabBlock = blocks, SkySeaTexture = sky;
    auto &shared = file("RESS.HQR");
    BufferFile3D = shared[RESS_FILE3D].data();
    PtrZvExtra = (S16 *)shared[RESS_GOODIES_GPC].data(), PtrZvExtraRaw = (S16 *)shared[RESS_GOODRAW_GPC].data(), PtrZvAnim3DS = (S16 *)shared[RESS_ANIM3DS_GPC].data();
    ListAnim3DS = (T_ANIM_3DS *)file("ANIM3DS.HQR").rbegin()->second.data();
    BkgHeader = *(T_BKG_HEADER *)file("LBA_BKG.HQR")[0].data();
    Load_HQR("LBA_BKG.HQR", TabAllCube, BkgHeader.Brk_Start + BkgHeader.Max_Brk);
    SetIsoProjection(ModeDesiredX / 2 - 9, ModeDesiredY / 2);
    SetPosCamera(0, 0, 0);
    // Entry 0 is the size of the largest scene.
    for (auto &e : file("SCENE.HQR")) if (e.first > 0) scene(e.first - 1);
}
