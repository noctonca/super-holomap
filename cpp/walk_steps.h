// For walks.cpp: how long everybody walks, from which moment on the clock, and what is noted of each step; and how long
// for a picture.
enum { STEPS = 1500, BEGIN = 10000, FIELDS = 10, PICTURE = 100 };
// The start of a track, and wherever it has a label.
template <class F> static void each_start(const U8 *track, int size, F f) {
    int at = 0;
    f(0);
    while (at < size) {
        int code = track[at];
        if (code == TM_LABEL && at > 0) f(at);
        at++;
        switch (code) {
        case TM_BODY: case TM_GOTO_POINT: case TM_GOTO_POINT_3D: case TM_GOTO_SYM_POINT: case TM_POS_POINT: case TM_BACKGROUND: case TM_LABEL:
        case TM_SET_FRAME: case TM_SET_FRAME_3DS: case TM_SET_START_3DS: case TM_SET_END_3DS: case TM_START_ANIM_3DS: case TM_WAIT_FRAME_3DS: case TM_VOLUME:
            at++; break;
        case TM_ANIM: case TM_SAMPLE: case TM_SAMPLE_RND: case TM_SAMPLE_ALWAYS: case TM_SAMPLE_STOP: case TM_REPEAT_SAMPLE: case TM_SIMPLE_SAMPLE:
        case TM_WAIT_NB_ANIM: case TM_ANGLE: case TM_FACE_TWINSEN: case TM_OPEN_LEFT: case TM_OPEN_RIGHT: case TM_OPEN_UP: case TM_OPEN_DOWN:
        case TM_BETA: case TM_GOTO: case TM_SPEED: case TM_SPRITE: case TM_DECALAGE: case TM_FREQUENCE:
            at += 2; break;
        case TM_ANGLE_RND: case TM_LOOP: at += 4; break;
        case TM_WAIT_NB_SECOND: case TM_WAIT_NB_SECOND_RND: case TM_WAIT_NB_DIZIEME: case TM_WAIT_NB_DIZIEME_RND: at += 5; break;
        case TM_PLAY_ACF: while (track[at++]) {} break;
        }
    }
}
