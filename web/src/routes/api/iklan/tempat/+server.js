import { cariTempat } from '$lib/server/iklan/buat.js';
import { balasJson, unitMilikSaya } from '$lib/server/iklan/unit.js';

/** Cari kota atau provinsi untuk sasaran iklan. */
export const GET = ({ url, cookies }) => balasJson('tempat', async () => cariTempat((await unitMilikSaya(cookies, url.searchParams.get('unit'))).id, url.searchParams.get('q')));
