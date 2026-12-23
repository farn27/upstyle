/**
 * Perlindungan CSRF untuk kiriman formulir. Aturannya sama persis dengan bawaan SvelteKit (Origin harus sama
 * dengan alamat situs), ditambah satu pengecualian: aplikasi Android/desktop yang mengunggah foto dengan token.
 *
 * Kenapa pengecualian itu aman: serangan CSRF menumpang cookie yang dikirim otomatis oleh browser. Situs lain tidak
 * bisa menambahkan header Authorization tanpa izin CORS, dan browser selalu mengirim Origin pada kiriman lintas situs.
 * Permintaan dengan token, tanpa Origin, dan tanpa cookie hanya bisa datang dari aplikasi, bukan dari halaman web lain.
 */
const JENIS_FORMULIR = [
	'application/x-www-form-urlencoded',
	'multipart/form-data',
	'text/plain',
	'application/x-sveltekit-formdata'
];
const METODE_MENGUBAH = ['POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * @param {Request} request
 * @param {URL} url
 * @returns {boolean} true bila kiriman harus ditolak
 */
export function kirimanLintasSitus(request, url) {
	if (!METODE_MENGUBAH.includes(request.method)) return false;
	const jenis = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
	if (!JENIS_FORMULIR.includes(jenis)) return false;

	const asal = request.headers.get('origin');
	if (asal === url.origin) return false;

	const dariAplikasi =
		asal === null &&
		!request.headers.has('cookie') &&
		url.pathname.startsWith('/api/') &&
		/^Bearer \S+$/.test(request.headers.get('authorization') ?? '');
	return !dariAplikasi;
}

/** @param {Request} request */
export function tolakLintasSitus(request) {
	const message = `Cross-site ${request.method} form submissions are forbidden`;
	return request.headers.get('accept') === 'application/json'
		? new Response(JSON.stringify({ message }), { status: 403, headers: { 'Content-Type': 'application/json' } })
		: new Response(message, { status: 403, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } });
}
