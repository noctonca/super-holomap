// What the page has to know of Blood's toolkit. Made from the toolkit itself by viewer/toolkit_tests.blood, which fails when
// a new version of it has something else: see docs/web.md. Not to be changed by hand.

// typedef struct QuadInst {
//     blood_f32x4 rect;
//     blood_f32x4 clip;
//     uint32_t kind;
//     uint32_t flags;
//     blood_f16x4 radii;
//     blood_f16x4 border;
//     blood_f16x4 fill;
//     blood_f16x4 second_ink;
//     blood_f16x4 shadow;
// } QuadInst;
export const QUAD = { size: 80, rect: 0, clip: 16, kind: 32, flags: 36, radii: 40, border: 48, fill: 56, second_ink: 64, shadow: 72 }

// typedef struct TextRun {
//     blood_f32x4 rect;
//     blood_f32x4 clip;
//     uint32_t byte_off;
//     uint32_t byte_len;
//     uint16_t size_milli;
//     uint8_t face;
//     uint8_t align;
//     uint8_t rgba[4];
//     blood_f32x2 shift;
//     float loose;
//     float fade_y;
// } TextRun;
export const RUN = { size: 64, rect: 0, clip: 16, byte_off: 32, byte_len: 36, size_milli: 40, face: 42, align: 43, rgba: 44, shift: 48, loose: 56, fade_y: 60 }

// typedef struct ImageInst {
//     blood_f32x4 rect;
//     blood_f32x4 clip;
//     blood_f32x4 uv;
//     blood_f16x4 tint;
//     uint32_t image;
//     uint32_t flags;
// } ImageInst;
export const IMAGE = { size: 64, rect: 0, clip: 16, uv: 32, tint: 48, image: 56, flags: 60 }

// typedef struct ClipRect {
//     blood_f32x4 rect;
//     blood_f32x4 radii;
// } ClipRect;
export const CLIP = { size: 32, rect: 0, radii: 16 }

// typedef struct DisplayMetrics {
//     blood_f32x4 frame;
//     blood_f32x4 visible;
//     blood_f32x4 safe_insets;
//     float aux_top_left_w;
//     float aux_top_right_w;
//     float scale;
//     uint32_t flags;
// } DisplayMetrics;
export const DISPLAY = { size: 64, frame: 0, visible: 16, safe_insets: 32, aux_top_left_w: 48, aux_top_right_w: 52, scale: 56, flags: 60 }

export const CLIP_INDEX = { quad: 32, image: 32, run: 64 }
export const RUN_BANDED = 8
/** So many of a run's `size_milli` are a point. */
export const RUN_UNITS = 64

/** What the toolkit's window tells the program. */
export const EVENT = { resize: 2, move: 3, down: 4, up: 5, scroll: 6, key: 7, blur: 12 }
/** So many of an event's units are a point. */
export const EVENT_UNITS = 16
export const REPEAT = 16, WHEEL_PRECISE = 4194304
/** The toolkit's codes for keys, under the browser's names for them. */
export const KEYS = {
  Tab: 9, Enter: 13, Backspace: 127, Escape: 27, ' ': 32,
  ArrowUp: 63232, ArrowDown: 63233, ArrowLeft: 63234, ArrowRight: 63235,
  Home: 63273, End: 63275, PageUp: 63276, PageDown: 63277,
}

// The functions that core.js answers for the toolkit's window.
// extern uint64_t blood_ui_now_ns(void);
// extern uint64_t blood_ui_present_frame(uint64_t host, const QuadInst *quads_ptr, size_t quads_len, const TriInst *tris_ptr, size_t tris_len, const IconRun *icons_ptr, size_t icons_len, const TextRun *runs_ptr, size_t runs_len, const uint8_t *text_bytes_ptr, size_t text_bytes_len, const StrokeInst *strokes_ptr, size_t strokes_len, const ImageInst *images_ptr, size_t images_len, const ClipRect *clips_ptr, size_t clips_len, uint64_t flags, uint64_t sidebar_w_milli);
// extern float blood_ui_measure_text(uint64_t host, const uint8_t *text_ptr, size_t text_len, float size_pt, uint64_t weight, const uint8_t *family_ptr, size_t family_len);
// extern uint64_t blood_ui_font_metrics(uint64_t host, float size_pt, uint64_t face, float *out_ptr, size_t out_len);
// extern uint64_t blood_ui_image(uint64_t host, uint64_t id, const uint8_t *rgba_ptr, size_t rgba_len, uint64_t w, uint64_t h);
// extern uint64_t blood_ui_read_pixels(uint64_t host, uint8_t *dst_ptr, size_t dst_len);
// extern uint64_t blood_ui_window_display(uint64_t host, DisplayMetrics *out_ptr, size_t out_len);
