import { inngest } from '$lib/server/inngest';

/**
 * Kirim pekerjaan latar tanpa menahan pengguna. Datanya sudah tersimpan saat ini dipanggil, jadi Inngest yang mati
 * atau lambat tidak boleh membuat formulir menggantung atau terlihat gagal (pengguna akan mengirim ulang → data dobel).
 * @param {Parameters<typeof inngest.send>[0]} event
 * @param {number} [batasMs]
 */
export async function kirimLatar(event, batasMs = 1500) {
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	let jam;
	const kirim = Promise.resolve().then(() => inngest.send(event)).catch((err) => {
		console.error('[Inngest] Gagal kirim event:', err instanceof Error ? err.message : err);
	});
	await Promise.race([kirim, new Promise((r) => { jam = setTimeout(r, batasMs); })]);
	clearTimeout(jam);
}
