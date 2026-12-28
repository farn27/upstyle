/** Unduh daftar objek sebagai berkas .xlsx langsung dari browser. Kunci objek pertama menjadi judul kolom. */

/** @param {Record<string, string | number>[]} baris @param {string} [lembar] @returns {Promise<Uint8Array>} */
export async function buatExcel(baris, lembar = 'Data') {
	const { writeXlsx } = await import('hucre/xlsx');
	const kolom = Object.keys(baris[0] || {});
	return writeXlsx({
		sheets: [{
			name: lembar.slice(0, 31), // batas nama lembar di Excel
			columns: kolom.map((k) => ({ header: k, key: k, width: Math.min(60, baris.reduce((m, b) => Math.max(m, String(b[k] ?? '').length), k.length) + 3) })),
			data: baris
		}]
	});
}

/** @param {Record<string, string | number>[]} baris @param {string} namaBerkas @param {string} [lembar] */
export async function unduhExcel(baris, namaBerkas, lembar = 'Data') {
	const isi = await buatExcel(baris, lembar);
	const url = URL.createObjectURL(new Blob([/** @type {any} */ (isi)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
	const a = document.createElement('a');
	a.href = url;
	a.download = namaBerkas;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
