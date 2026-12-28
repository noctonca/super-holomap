/* See stdio.h. Memory comes from Blood's own runtime. Running out of it stops the program. */
#ifndef __wasm__
#include_next <stdlib.h>
#else
#pragma once
#include <stddef.h>
void *blood_alloc(size_t size, size_t align);
void blood_free(void *p, size_t size);
void *bare_calloc(size_t count, size_t size);
void bare_free(void *p);
#define calloc bare_calloc
#define free bare_free
#define EXIT_FAILURE 1
#define exit(...) __builtin_trap()
#endif
