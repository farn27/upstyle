/** Klip video dari AI dipakai sebagai adegan: bingkainya dibuka berurutan ke satu kanvas, seirama dengan pembuat video. */
export class Klip {
	/** @param {any} masukan @param {any} sumber @param {number} lebar @param {number} tinggi @param {number} lama */
	constructor(masukan, sumber, lebar, tinggi, lama) {
		this.masukan = masukan; this.sumber = sumber; this.lama = lama; this.kanvas = document.createElement('canvas'); this.kanvas.width = lebar; this.kanvas.height = tinggi;
		/** @type {AsyncGenerator<any> | null} */ this.jalan = null; /** @type {any} */ this.berikut = null; this.posisi = -1; this.awal = 0;
	}
	/** @param {Blob} b */
	static async buka(b) {
		const M = await import('mediabunny'), i = new M.Input({ source: new M.BlobSource(b), formats: M.ALL_FORMATS });
		try {
			const t = await i.getPrimaryVideoTrack();
			if (!t || !(await t.canDecode())) throw new Error('Klip ini tidak bisa dibuka di peramban ini.');
			const k = new Klip(i, new M.CanvasSink(t, { poolSize: 3 }), await t.getDisplayWidth(), await t.getDisplayHeight(), await t.computeDuration()); k.awal = await t.getFirstTimestamp(); await k.ke(0); return k;
		} catch (e) { i.dispose(); throw e; }
	}
	/** Gambar bingkai pada detik t. Bila t mundur, dimulai lagi dari depan. Sesudah klip habis, bingkai terakhir ditahan. @param {number} t */
	async ke(t) {
		if (!this.jalan || t < this.posisi) { await this.jalan?.return(undefined); this.jalan = this.sumber.canvases(this.awal); this.berikut = (await this.jalan?.next())?.value ?? null; }
		this.posisi = t; const x = /** @type {CanvasRenderingContext2D} */ (this.kanvas.getContext('2d'));
		while (this.berikut && this.berikut.timestamp - this.awal <= t + 0.001) { x.drawImage(this.berikut.canvas, 0, 0, this.kanvas.width, this.kanvas.height); this.berikut = (await this.jalan?.next())?.value ?? null; }
	}
	async tutup() { await this.jalan?.return(undefined).catch(() => {}); this.masukan.dispose(); }
}
