/** Huruf judul iklan bergerak dan poster, disajikan dari server ini sendiri. */
import anton from './bahan/anton.woff2?url';
import serif from './bahan/instrument-serif.woff2?url';
import serifMiring from './bahan/instrument-serif-miring.woff2?url';
import unbounded from './bahan/unbounded.woff2?url';
import { lupakanUkuran } from './gerak.js';
/** @type {Promise<unknown> | null} */ let muat = null;
/** Menunggu semua huruf siap, supaya bingkai pertama tidak memakai huruf pengganti. */
export function siapkanHurufGerak() {
	muat ??= Promise.all([...[['Anton', anton, '400', 'normal'], ['Instrument Serif', serif, '400', 'normal'], ['Instrument Serif', serifMiring, '400', 'italic'], ['Unbounded', unbounded, '800', 'normal']].map(async ([n, u, weight, style]) => { const f = new FontFace(n, `url(${u})`, { weight, style }); document.fonts.add(await f.load()); }), ...[500, 700].map((t) => document.fonts.load(`${t} 40px "Manrope"`))]).then(lupakanUkuran).catch((e) => { muat = null; throw e; });
	return muat.catch(() => {});
}
