/* See stdio.h. These come from Blood's own runtime. */
#ifndef __wasm__
#include_next <string.h>
#else
#pragma once
#include <stddef.h>
void *memcpy(void *to, const void *from, size_t size);
void *memmove(void *to, const void *from, size_t size);
void *memset(void *to, int byte, size_t size);
#define strerror(...) ""
#endif
