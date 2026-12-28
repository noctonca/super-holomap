#!/bin/sh
# Blood's own flags can't export the table of functions, which the page needs to call the viewer back.
exec "$WASM_LD" "$@" --export-table
