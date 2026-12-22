/** pekerja.js — mesin 3D di Web Worker, terpisah dari jalur utama halaman. */
import { terima } from './mesin.js';
onmessage = (e) => terima(e.data, (d) => postMessage(d));
