/**
 * Jurnal otomatis di balik penjualan — dipakai bersama oleh kasir (POS), form entri, dan toko online:
 *  - HPP: Dr Harga Pokok Penjualan, Kr Persediaan
 *  - pembalikan sebagian/penuh jurnal penjualan (retur kasir, pesanan online dibatalkan)
 *
 * Dulu penjualan hanya menjurnal pendapatan. Persediaan hasil pembelian tidak pernah berkurang dan HPP di
 * laba rugi selalu 0, sehingga beli 60.000 lalu jual separuhnya 50.000 dilaporkan untung 50.000 (bukan 20.000).
 *
 * Aturan HPP (supaya biaya tidak terhitung dua kali):
 *  - hanya barang yang pernah ditagih supplier lewat Pengadaan, karena hanya itu yang nilainya masuk akun
 *    Persediaan. Usaha yang mencatat belanja langsung sebagai pengeluaran tidak dijurnal HPP lagi;
 *  - tidak pernah melebihi saldo Persediaan yang tercatat.
 */
import { and, desc, eq, inArray, like, sql } from 'drizzle-orm';
import { chartOfAccounts, journalEntries, journalEntryLines, purchaseInvoiceItems, purchaseInvoices } from '$lib/server/schema';
import { pastikanAkunHpp } from '$lib/server/pajak';
import { todayStrWIB } from '$lib/server/dateUtils';

/** @param {unknown} n */
export const bulat2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Bagi `total` ke tiap bobot secara proporsional (2 desimal); sisa pembulatan masuk ke bobot terbesar,
 * sehingga jumlah hasilnya selalu SAMA PERSIS dengan total.
 * @param {number[]} bobot @param {number} total
 * @returns {number[]}
 */
export function bagiProporsional(bobot, total) {
	const jumlah = bobot.reduce((s, b) => s + b, 0);
	if (bobot.length === 0 || jumlah <= 0) return bobot.map(() => 0);
	const hasil = bobot.map((b) => bulat2((b / jumlah) * total));
	const terbesar = bobot.indexOf(Math.max(...bobot));
	hasil[terbesar] = bulat2(hasil[terbesar] + total - hasil.reduce((s, h) => s + h, 0));
	return hasil;
}

/**
 * @typedef {{ unitId: number, userId: number, nomor: string, referensi: string, memo: string, sourceType: string, sourceId: string | number, tanggal?: string }} InfoJurnal
 * @typedef {{ coaId: number, keterangan: string, debit?: number, kredit?: number }} BarisJurnal
 */

/**
 * Simpan satu jurnal POSTED. Menolak jurnal yang tidak seimbang.
 * @param {any} tx @param {InfoJurnal} info @param {BarisJurnal[]} baris
 * @returns {Promise<number>} id jurnal
 */
export async function tulisJurnal(tx, info, baris) {
	const isi = baris.filter((b) => bulat2(b.debit) > 0 || bulat2(b.kredit) > 0);
	const debit = bulat2(isi.reduce((s, b) => s + bulat2(b.debit), 0));
	const kredit = bulat2(isi.reduce((s, b) => s + bulat2(b.kredit), 0));
	if (debit !== kredit) throw new Error(`Jurnal ${info.sourceType} tidak seimbang: ${debit} != ${kredit}`);
	const [hasil] = await tx.insert(journalEntries).values({
		unitId: info.unitId,
		userId: info.userId,
		tanggal: info.tanggal || todayStrWIB(),
		nomorJurnal: info.nomor.slice(0, 50),
		referensi: info.referensi.slice(0, 100),
		memo: info.memo,
		sourceType: info.sourceType,
		sourceId: String(info.sourceId),
		totalDebit: String(debit),
		totalKredit: String(kredit),
		status: 'POSTED'
	});
	const journalId = hasil.insertId;
	if (isi.length > 0) {
		await tx.insert(journalEntryLines).values(
			isi.map((b) => ({ journalId, coaId: b.coaId, keterangan: b.keterangan.slice(0, 255), debit: String(bulat2(b.debit)), kredit: String(bulat2(b.kredit)) }))
		);
	}
	return journalId;
}

/** Penanda baris HPP per barang, dipakai lagi saat barang itu diretur. @param {string | number} kunci */
const tandaBarang = (kunci) => `#${kunci} `;

/**
 * Jurnal HPP untuk barang yang terjual (lihat aturan di atas). Tidak membuat apa pun bila tidak ada yang memenuhi.
 * @param {any} tx @param {InfoJurnal} info
 * @param {{ productId: string | null, nilai: number, kunci: string | number, nama: string }[]} barang  nilai = harga beli × qty
 * @returns {Promise<number>} nilai HPP yang dijurnal
 */
export async function jurnalHpp(tx, info, barang) {
	const calon = barang.filter((b) => b.productId && bulat2(b.nilai) > 0);
	if (calon.length === 0) return 0;
	const pernahDitagih = await tx
		.selectDistinct({ productId: purchaseInvoiceItems.productId })
		.from(purchaseInvoiceItems)
		.innerJoin(purchaseInvoices, eq(purchaseInvoiceItems.invoiceId, purchaseInvoices.id))
		.where(and(eq(purchaseInvoices.unitId, info.unitId), inArray(purchaseInvoiceItems.productId, [...new Set(calon.map((b) => String(b.productId)))])));
	const berpersediaan = new Set(pernahDitagih.map((/** @type {any} */ p) => String(p.productId)));
	const dipakai = calon.filter((b) => berpersediaan.has(String(b.productId)));
	if (dipakai.length === 0) return 0;

	// Akun yang sama dengan yang didebit saat tagihan supplier dicatat (pastikanAkunPengadaan)
	const [persediaan] = await tx
		.select({ id: chartOfAccounts.id })
		.from(chartOfAccounts)
		.where(and(eq(chartOfAccounts.unitId, info.unitId), eq(chartOfAccounts.isActive, 1), eq(chartOfAccounts.tipeAkun, 'ASET_LANCAR'), like(chartOfAccounts.namaAkun, '%ersediaan%')))
		.orderBy(chartOfAccounts.kodeAkun)
		.limit(1);
	if (!persediaan) return 0;
	const [{ saldo }] = await tx
		.select({ saldo: sql`COALESCE(SUM(${journalEntryLines.debit} - ${journalEntryLines.kredit}), 0)` })
		.from(journalEntryLines)
		.where(eq(journalEntryLines.coaId, persediaan.id));

	let sisa = Math.max(0, bulat2(saldo));
	/** @type {BarisJurnal[]} */
	const baris = [];
	const coaHpp = sisa > 0 ? await pastikanAkunHpp(tx, info.unitId) : 0;
	for (const b of dipakai) {
		const nilai = Math.min(sisa, bulat2(b.nilai));
		if (nilai <= 0) continue;
		sisa = bulat2(sisa - nilai);
		baris.push({ coaId: coaHpp, keterangan: `${tandaBarang(b.kunci)}HPP ${b.nama}`, debit: nilai });
	}
	const total = bulat2(baris.reduce((s, b) => s + bulat2(b.debit), 0));
	if (total <= 0) return 0;
	await tulisJurnal(tx, info, [...baris, { coaId: persediaan.id, keterangan: info.memo, kredit: total }]);
	return total;
}

/**
 * Jurnal terakhir dari satu sumber beserta barisnya.
 * @param {any} tx @param {number} unitId @param {string} sourceType @param {string | number} sourceId
 * @returns {Promise<{ id: number, baris: { coaId: number, keterangan: string, debit: number, kredit: number }[] } | null>}
 */
export async function ambilJurnal(tx, unitId, sourceType, sourceId) {
	const [j] = await tx
		.select({ id: journalEntries.id })
		.from(journalEntries)
		.where(and(eq(journalEntries.unitId, unitId), eq(journalEntries.sourceType, sourceType), eq(journalEntries.sourceId, String(sourceId))))
		.orderBy(desc(journalEntries.id))
		.limit(1);
	if (!j) return null;
	const baris = await tx.select().from(journalEntryLines).where(eq(journalEntryLines.journalId, j.id)).orderBy(journalEntryLines.id);
	return { id: j.id, baris: baris.map((/** @type {any} */ b) => ({ coaId: b.coaId, keterangan: String(b.keterangan || ''), debit: Number(b.debit || 0), kredit: Number(b.kredit || 0) })) };
}

/**
 * Balik jurnal penjualan sebesar `nilai` (debit ↔ kredit), dibagi proporsional ke akun aslinya: pendapatan,
 * PPN, service charge dan pajak restoran ikut berkurang, dan uang keluar dari kas/bank yang dulu menerimanya.
 * @param {any} tx @param {InfoJurnal} info
 * @param {{ baris: { coaId: number, debit: number, kredit: number }[] }} asal @param {number} nilai
 */
export async function balikJurnal(tx, info, asal, nilai) {
	const debitAsal = asal.baris.filter((b) => b.debit > 0);
	const kreditAsal = asal.baris.filter((b) => b.kredit > 0);
	const kredit = bagiProporsional(debitAsal.map((b) => b.debit), nilai);
	const debit = bagiProporsional(kreditAsal.map((b) => b.kredit), nilai);
	return tulisJurnal(tx, info, [
		...kreditAsal.map((b, i) => ({ coaId: b.coaId, keterangan: info.memo, debit: debit[i] })),
		...debitAsal.map((b, i) => ({ coaId: b.coaId, keterangan: info.memo, kredit: kredit[i] }))
	]);
}

/**
 * Balik HPP barang yang kembali. Hanya sebesar yang dulu benar-benar dijurnal untuk barang itu.
 * @param {any} tx @param {InfoJurnal} info
 * @param {{ baris: { coaId: number, keterangan: string, debit: number, kredit: number }[] } | null} asal jurnal HPP penjualannya
 * @param {{ kunci: string | number, bagian: number }[]} kembali  bagian = porsi 0..1 dari barang yang terjual
 */
export async function balikHpp(tx, info, asal, kembali) {
	const persediaan = asal?.baris.find((b) => b.kredit > 0);
	if (!asal || !persediaan) return 0;
	/** @type {BarisJurnal[]} */
	const baris = [];
	for (const k of kembali) {
		const hpp = asal.baris.find((b) => b.debit > 0 && b.keterangan.startsWith(tandaBarang(k.kunci)));
		if (hpp) baris.push({ coaId: hpp.coaId, keterangan: hpp.keterangan, kredit: bulat2(hpp.debit * k.bagian) });
	}
	const total = bulat2(baris.reduce((s, b) => s + bulat2(b.kredit), 0));
	if (total <= 0) return 0;
	await tulisJurnal(tx, info, [{ coaId: persediaan.coaId, keterangan: info.memo, debit: total }, ...baris]);
	return total;
}
