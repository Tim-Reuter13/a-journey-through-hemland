#!/bin/sh
# Rechenkern des Meeres übersetzen: einmal mit SIMD, einmal ohne (ältere Geräte)
cd "$(dirname "$0")"
F="--target=wasm32 -O3 -ffast-math -fno-builtin -mbulk-memory -nostdlib -Wl,--no-entry -Wl,--export-memory"
clang $F -msimd128 meer.c -o ../daten/meer.wasm && clang $F meer.c -o ../daten/meer1.wasm && ls -la ../daten/meer*.wasm
