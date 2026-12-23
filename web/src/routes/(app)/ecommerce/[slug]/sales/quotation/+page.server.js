import { kontakMilikUnit } from '$lib/server/kontakUnit';
import { error, fail } from '@sveltejs/kit';
import { pesanAman } from '$lib/server/pesanAman';
import { versiCache } from '$lib/server/cacheVersi';
import { db } from '$lib/server/drizzle';
import { unitBisnis, quotations, quotationItems, salesOrders, salesOrderItems, crmContacts, products, riwayatAksi } from '$lib/server/schema';
import { eq, and, desc } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { todayStrWIB, nowWIB } from '$lib/server/dateUtils';
import { redis } from '$lib/server/redis';
import { pusherServer } from '$lib/server/pusher';

class SudahDikonversi extends Error {}

export const load = async ({ params, cookies, depends }) => {
    const userId = await getCurrentUserId(cookies);
    if (!userId) throw error(401, 'Silakan login ulang');
    const { slug } = params;
    depends('sales:quotation');

    const unit = await db.query.unitBisnis.findFirst({
        where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))
    });
    if (!unit) throw error(404, 'Unit tidak ditemukan');

    const cacheKey = `sales_quotation:${unit.id}:${await versiCache(userId, slug)}`;
    const cached = await redis.get(cacheKey);

    let quotationList, contactList, productList;
    if (cached) {
        quotationList = cached.quotationList;
        contactList = cached.contactList;
        productList = cached.productList;
    } else {
        [quotationList, contactList, productList] = await Promise.all([
            db.query.quotations.findMany({
                where: eq(quotations.unitId, unit.id),
                orderBy: [desc(quotations.createdAt)],
                with: { customer: true, items: { with: { product: true } } }
            }),
            db.query.crmContacts.findMany({
                where: eq(crmContacts.unitId, unit.id),
                columns: { id: true, nama: true, telepon: true }
            }),
            db.query.products.findMany({
                where: and(eq(products.unitId, unit.id), eq(products.jenis, 'BARANG_JADI')),
                columns: { id: true, nama: true, hargaJual: true, stok: true }
            })
        ]);
        await redis.set(cacheKey, { quotationList, contactList, productList }, { ex: 180 });
    }

    return { unit, quotationList, contactList, productList };
};

export const actions = {
    create: async ({ request, params, cookies }) => {
        const userId = await getCurrentUserId(cookies);
        if (!userId) return fail(401, { error: 'Unauthorized' });
        const { slug } = params;
        const data = await request.formData();

        const customerId = data.get('customer_id') ? Number(data.get('customer_id')) : null;
        const validUntil = String(data.get('valid_until') || todayStrWIB());
        const notes = String(data.get('notes') || '');
        const itemsRaw = String(data.get('items_json') || '[]');

        try {
            const unit = await db.query.unitBisnis.findFirst({
                where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))
            });
            if (!unit) return fail(404, { error: 'Unit tidak ditemukan' });

            if (!(await kontakMilikUnit(db, unit.id, customerId))) return fail(400, { error: 'Pelanggan tidak ditemukan di unit ini' });
            let mentah;
            try { mentah = JSON.parse(itemsRaw); } catch { mentah = null; }
            if (!Array.isArray(mentah) || !mentah.length || mentah.length > 200) return fail(400, { error: 'Isi 1–200 item produk' });
            // jumlah, harga, dan total dihitung ulang di server; produk harus milik unit ini
            const milik = new Set((await db.select({ id: products.id }).from(products).where(eq(products.unitId, unit.id))).map((p) => p.id));
            const items = mentah.map((i) => {
                const qty = Number(i?.qty), price = Number(i?.price), id = i?.product_id ? String(i.product_id) : null;
                return { product_id: id, product_name: String(i?.product_name || '').trim(), qty, price, total: qty * price };
            });
            if (items.some((i) => !Number.isInteger(i.qty) || i.qty <= 0 || !Number.isFinite(i.price) || i.price < 0)) return fail(400, { error: 'Jumlah harus lebih dari 0 dan harga tidak boleh minus' });
            if (items.some((i) => i.product_id && !milik.has(i.product_id))) return fail(400, { error: 'Produk tidak ditemukan di unit ini' });

            const totalAmount = items.reduce((s, i) => s + i.total, 0);
            const quotationNumber = `QUO-${unit.id}-${Date.now()}`;

            await db.transaction(async (tx) => {
                const [result] = await tx.insert(quotations).values({
                    quotationNumber, unitId: unit.id, customerId,
                    totalAmount: String(totalAmount), status: 'DRAFT',
                    validUntil, notes
                });
                const qId = result.insertId;
                for (const item of items) {
                    await tx.insert(quotationItems).values({
                        quotationId: qId,
                        productId: item.product_id || null,
                        productName: item.product_name || 'Item',
                        qty: Number(item.qty),
                        price: String(item.price),
                        total: String(item.total)
                    });
                }
            });
            await redis.del(`sales_quotation:${unit.id}`);
            pusherServer.trigger(`unit-${unit.id}`, 'quotation-created', {}).catch(() => {});
            return { success: true };
        } catch (err) {
            console.error(err);
            return fail(500, { error: 'Gagal buat penawaran: ' + pesanAman(err) });
        }
    },

    updateStatus: async ({ request, params, cookies }) => {
        const userId = await getCurrentUserId(cookies);
        if (!userId) return fail(401, { error: 'Unauthorized' });
        const { slug } = params;
        const data = await request.formData();
        const qId = Number(data.get('quotation_id'));
        const status = String(data.get('status'));

        try {
            const unit = await db.query.unitBisnis.findFirst({
                where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))
            });
            if (!unit) return fail(404, { error: 'Unit tidak ditemukan' });
            await db.update(quotations).set({ status }).where(and(eq(quotations.id, qId), eq(quotations.unitId, unit.id)));
            await redis.del(`sales_quotation:${unit.id}`);
            pusherServer.trigger(`unit-${unit.id}`, 'quotation-updated', { qId, status }).catch(() => {});
            return { success: true };
        } catch (err) {
            return fail(500, { error: 'Gagal update status' });
        }
    },

    // ─── CONVERT QUOTATION → SALES ORDER ─────────────────────────────────────
    convertToOrder: async ({ request, params, cookies }) => {
        const userId = await getCurrentUserId(cookies);
        if (!userId) return fail(401, { error: 'Unauthorized' });
        const { slug } = params;
        const data = await request.formData();
        const qId = Number(data.get('quotation_id'));

        try {
            const unit = await db.query.unitBisnis.findFirst({
                where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))
            });
            if (!unit) return fail(404, { error: 'Unit tidak ditemukan' });

            const q = await db.query.quotations.findFirst({
                where: and(eq(quotations.id, qId), eq(quotations.unitId, unit.id)),
                with: { items: true }
            });
            if (!q) return fail(404, { error: 'Quotation tidak ditemukan' });
            if (q.status !== 'ACCEPTED') return fail(400, { error: 'Hanya quotation ACCEPTED yang bisa dikonversi' });

            let soId;
            const penanda = `Dari Quotation #${q.quotationNumber}`;
            await db.transaction(async (tx) => {
                // kunci penawarannya dulu: dua klik bersamaan tidak membuat dua sales order
                await tx.select({ id: quotations.id }).from(quotations).where(eq(quotations.id, qId)).for('update');
                const [sudah] = await tx.select({ nomor: salesOrders.orderNumber }).from(salesOrders)
                    .where(and(eq(salesOrders.unitId, unit.id), eq(salesOrders.notes, penanda))).limit(1);
                if (sudah) throw new SudahDikonversi(`Penawaran ini sudah menjadi sales order ${sudah.nomor}`);
                const orderNumber = `SO-${unit.id}-${Date.now()}`;
                const [res] = await tx.insert(salesOrders).values({
                    orderNumber,
                    unitId: unit.id,
                    customerId: q.customerId,
                    totalAmount: q.totalAmount,
                    status: 'PENDING',
                    notes: penanda
                });
                soId = res.insertId;

                for (const item of q.items) {
                    await tx.insert(salesOrderItems).values({
                        salesOrderId: soId,
                        productId: item.productId,
                        productName: item.productName || 'Item',
                        qty: item.qty,
                        price: item.price,
                        total: item.total
                    });
                }

                await tx.update(quotations)
                    .set({ status: 'ACCEPTED' })
                    .where(eq(quotations.id, qId));

                await tx.insert(riwayatAksi).values({
                    userId,
                    unitId: unit.id,
                    pesan: `Quotation #${q.quotationNumber} menjadi Sales Order #${orderNumber}`,
                    tipe: 'success',
                    kategori: 'SALES',
                    link: `/ecommerce/${slug}/sales/order`
                });
            });

            await redis.del(`sales_quotation:${unit.id}`);
            const soKeys = await redis.keys(`sales_orders:${unit.id}:*`);
            if (soKeys.length) await redis.del(...soKeys);
            pusherServer.trigger(`unit-${unit.id}`, 'order-created', { soId }).catch(() => {});

            return { success: true, message: `Sales Order berhasil dibuat dari Quotation!`, soId };
        } catch (err) {
            if (err instanceof SudahDikonversi) return fail(400, { error: err.message });
            console.error('[Convert Quotation]', err);
            return fail(500, { error: 'Gagal konversi: ' + pesanAman(err) });
        }
    }
};
