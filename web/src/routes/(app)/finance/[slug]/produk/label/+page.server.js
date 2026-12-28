import { error, fail } from '@sveltejs/kit';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { db } from '$lib/server/drizzle';
import { products, unitBisnis } from '$lib/server/schema';
import { getCurrentUserId } from '$lib/server/getUser';
import { kodeInternalBaru, kodeProduk } from '$lib/label';

/** @param {import('@sveltejs/kit').Cookies} cookies @param {string} slug */
async function unitMilik(cookies, slug) {
	const userId = await getCurrentUserId(cookies);
	if (!userId) return { userId: null, unit: null };
	const unit = await db.query.unitBisnis.findFirst({ where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, Number(userId))) });
	return { userId, unit };
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, cookies }) {
	const { userId, unit } = await unitMilik(cookies, params.slug);
	if (!userId) throw error(401, 'Silakan login ulang');
	if (!unit) throw error(404, 'Unit tidak ditemukan');

	const produk = await db
		.select({ id: products.id, nama: products.nama, barcode: products.barcode, sku: products.sku, harga: products.hargaJual, stok: products.stok })
		.from(products)
		.where(and(eq(products.unitId, unit.id), isNull(products.deletedAt)))
		.orderBy(asc(products.nama));
	return { unit, produk: produk.map((p) => ({ ...p, harga: Number(p.harga) || 0, stok: Number(p.stok) || 0 })) };
}

/** @type {import('./$types').Actions} */
export const actions = {
	/** Isi barcode untuk produk yang belum punya barcode maupun SKU. Kode yang sudah ada tidak pernah diganti. */
	buatKode: async ({ request, params, cookies }) => {
		const { userId, unit } = await unitMilik(cookies, params.slug);
		if (!userId) return fail(401, { message: 'Sesi berakhir, silakan masuk lagi' });
		if (!unit) return fail(404, { message: 'Unit tidak ditemukan' });

		const id = [...new Set((await request.formData()).getAll('id').map(String).filter(Boolean))].slice(0, 5000);
		if (!id.length) return fail(400, { message: 'Pilih produk dulu' });

		const jumlah = await db.transaction(async (tx) => {
			const semua = await tx.select({ id: products.id, barcode: products.barcode, sku: products.sku }).from(products).where(eq(products.unitId, unit.id));
			const terpakai = new Set(semua.map((p) => p.barcode).filter(Boolean));
			const kosong = semua.filter((p) => !kodeProduk(p)).map((p) => p.id);
			const sasaran = kosong.filter((x) => id.includes(x));
			for (const x of sasaran) {
				let kode = kodeInternalBaru();
				while (terpakai.has(kode)) kode = kodeInternalBaru();
				terpakai.add(kode);
				await tx.update(products).set({ barcode: kode }).where(and(eq(products.id, x), eq(products.unitId, unit.id)));
			}
			return sasaran.length;
		});
		return { success: true, jumlah };
	}
};
