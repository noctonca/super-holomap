/* See stdio.h. */
#ifndef __wasm__
#include_next <errno.h>
#else
#pragma once
#define errno 0
#endif
