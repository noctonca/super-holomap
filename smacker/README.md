# smacker

Reads LBA2's films. `smacker.blood` is what a program uses, `guard.blood` checks a film before C sees it.

`libsmacker/` is [libsmacker](https://libsmacker.sourceforge.net/) by Greg Kennedy, GNU LGPL 2.1 or later
(`libsmacker/COPYING.txt`), which this GPL-2.0 project may include. The files are those of
[lba2-classic-community](https://github.com/LBALab/lba2-classic-community), `LIB386/libsmacker` at commit
`28edebba588e2d1ef7abbede107d2a58cb25a155`, unchanged; its glue for the game (`smacker_compat.c`) is left out.

`bare/` is ours: the few parts of a C library that it needs in WebAssembly, where there is none. Elsewhere
those headers only pass on the system's.
