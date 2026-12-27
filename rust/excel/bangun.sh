#!/usr/bin/env bash
# Bangun ulang penulis Excel setelah src/ berubah. Hasilnya ikut di-commit, jadi build web tidak butuh Rust.
# Prasyarat: rustup target add wasm32-unknown-unknown && cargo install wasm-bindgen-cli --version 0.2.131
set -euo pipefail
cd "$(dirname "$0")"
cargo build --release --locked --target wasm32-unknown-unknown
wasm-bindgen --target web --no-typescript --out-dir ../../web/src/lib/server/excel \
  "${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/bizgrow_excel.wasm"
sed -i.bak '1i\
// @ts-nocheck -- dibuat otomatis oleh rust/excel/bangun.sh
' ../../web/src/lib/server/excel/bizgrow_excel.js && rm ../../web/src/lib/server/excel/bizgrow_excel.js.bak
