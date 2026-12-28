#ifdef __wasm__
#include <stdlib.h>
#include <string.h>

/* `blood_free` wants to know how much there was, so that stands before what is given out. */
#define HEAD 16

void *bare_calloc(size_t count, size_t size) {
	size_t all;
	if (__builtin_mul_overflow(count, size, &all) || __builtin_add_overflow(all, HEAD, &all)) return NULL;
	unsigned char *p = blood_alloc(all, HEAD);
	if (!p) return NULL;
	memset(p, 0, all);
	*(size_t *)p = all;
	return p + HEAD;
}

void bare_free(void *p) {
	unsigned char *from = p;
	if (p) blood_free(from - HEAD, *(size_t *)(from - HEAD));
}
#endif
