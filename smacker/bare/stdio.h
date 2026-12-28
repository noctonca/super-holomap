/* What libsmacker wants of a C library, for WebAssembly, where there is none: no files, and nobody to read
   its messages. Everywhere else the system's own headers are used. */
#ifndef __wasm__
#include_next <stdio.h>
#else
#pragma once
#include <stddef.h>
typedef struct FILE FILE;
#define stderr ((FILE *)0)
#define SEEK_SET 0
#define SEEK_CUR 1
#define SEEK_END 2
#define fprintf(...) ((void)0)
#define fputs(...) ((void)0)
#define perror(...) ((void)0)
#define fopen(...) ((FILE *)0)
#define fclose(...) ((void)0)
#define fread(...) ((size_t)0)
#define fseek(...) (-1)
#define ftell(...) (-1L)
#endif
