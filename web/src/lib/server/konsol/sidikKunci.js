import { createHash } from 'node:crypto';

/** Sidik SHA-256 dari kunci enkripsi lama yang tidak boleh dipakai lagi. Konsol memberi peringatan bila masih terpasang. */
const SIDIK_LAMA = 'f9f2cf0e158b4ac3cba996c49fc0568620615bf55d1d9708715702b3c9d2b689';

/** @param {string | undefined} kunci @param {string} [sidik] */
export const kunciBocor = (kunci, sidik = SIDIK_LAMA) => Boolean(kunci) && createHash('sha256').update(String(kunci).trim()).digest('hex') === sidik;
