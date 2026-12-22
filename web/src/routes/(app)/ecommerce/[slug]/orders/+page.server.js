import { error, fail } from '@sveltejs/kit';
import { versiCache, tandaiBerubah } from '$lib/server/cacheVersi';
import { ubahStatusPesanan } from '$lib/server/bukuPesananOnline';
import { TransaksiError } from '$lib/server/catatTransaksi';
import { log } from '$lib/server/logger';
import { db } from '$lib/server/drizzle';
import { unitBisnis, ecommerceOrders, ecommerceOrderItems, products } from '$lib/server/schema';
import { eq, and, desc, inArray, sql } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { redis } from '$lib/server/redis';
import { pusherServer } from '$lib/server/pusher';

export const load = async ({ params, cookies, url, depends }) => {
    const userId = await getCurrentUserId(cookies);
    if (!userId) throw error(401, 'Silakan login ulang');
    const { slug } = params;
    const statusFilter = url.searchParams.get('status') || 'all';
    const shippingFilter = url.searchParams.get('shipping') || 'all';
    depends('ecommerce:orders');

    const unit = await db.query.unitBisnis.findFirst({
        where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))
    });
    if (!unit) throw error(404, 'Unit tidak ditemukan');

    const cacheKey = `ecommerce_orders_v2:${unit.id}:${statusFilter}:${shippingFilter}:${await versiCache(userId, slug)}`;
    const cached = await redis.get(cacheKey);
    if (cached) return { unit, ...cached, statusFilter, shippingFilter };

    // Cek tabel ada (sprint 2)
    const tableCheck = await db.execute(
        sql`SELECT COUNT(*) as cnt FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ecommerce_orders'`
    );
    if (!Number(tableCheck[0]?.[0]?.cnt || 0)) {
        return { unit, orders: [], stats: {}, statusFilter, shippingFilter, migrationNeeded: true };
    }

    // Stats
    const [statsRows] = await Promise.all([
        db.select({
            totalOrders: sql`COUNT(*)`,
            totalRevenue: sql`COALESCE(SUM(CASE WHEN payment_status = 'PAID' THEN total_amount ELSE 0 END), 0)`,
            pendingCount: sql`SUM(CASE WHEN payment_status = 'PENDING' THEN 1 ELSE 0 END)`,
            paidCount: sql`SUM(CASE WHEN payment_status = 'PAID' THEN 1 ELSE 0 END)`,
        }).from(ecommerceOrders).where(eq(ecommerceOrders.unitId, unit.id))
    ]);

    // Orders dengan filter
    let orderQuery = db.select().from(ecommerceOrders)
        .where(eq(ecommerceOrders.unitId, unit.id))
        .orderBy(desc(ecommerceOrders.createdAt))
        .limit(100);

    let orders = await orderQuery;
    if (statusFilter !== 'all') orders = orders.filter(o => o.paymentStatus === statusFilter);
    if (shippingFilter !== 'all') orders = orders.filter(o => o.shippingStatus === shippingFilter);

    // Batch fetch items
    const orderIds = orders.map(o => o.id);
    let itemsMap = {};
    if (orderIds.length > 0) {
        const allItems = await db.select().from(ecommerceOrderItems)
            .where(sql`${ecommerceOrderItems.ecommerceOrderId} IN (${sql.join(orderIds.map(id => sql`${id}`), sql`, `)})`);
        for (const item of allItems) {
            if (!itemsMap[item.ecommerceOrderId]) itemsMap[item.ecommerceOrderId] = [];
            itemsMap[item.ecommerceOrderId].push(item);
        }
    }

    // Nama produk untuk rincian pesanan (dulu tampil "undefined × 2")
    const idProduk = [...new Set(Object.values(itemsMap).flat().map((i) => i.productId).filter(Boolean))];
    const daftarNama = idProduk.length ? await db.select({ id: products.id, nama: products.nama }).from(products).where(inArray(products.id, idProduk)) : [];
    const petaNama = new Map(daftarNama.map((p) => [p.id, p.nama]));
    for (const daftar of Object.values(itemsMap)) for (const i of daftar) i.productName = petaNama.get(i.productId) || 'Produk';

    const ordersWithItems = orders.map(o => ({ ...o, items: itemsMap[o.id] || [] }));
    const stats = statsRows[0] || {};

    const result = { orders: ordersWithItems, stats };
    await redis.set(cacheKey, result, { ex: 60 });
    return { unit, ...result, statusFilter, shippingFilter, migrationNeeded: false };
};

/**
 * Satu jalan untuk semua perubahan status di halaman ini (logikanya sama dengan aplikasi HP).
 * @param {any} event @param {(data: FormData) => { paymentStatus?: string, shippingStatus?: string }} ambil
 */
async function ubahStatus({ request, params, cookies }, ambil) {
    const userId = await getCurrentUserId(cookies);
    if (!userId) return fail(401, { error: 'Unauthorized' });
    const { slug } = params;
    const data = await request.formData();
    const orderId = Number(data.get('order_id'));
    const ubah = ambil(data);

    try {
        const unit = await db.query.unitBisnis.findFirst({
            where: and(eq(unitBisnis.slug, slug), eq(unitBisnis.userId, userId))
        });
        if (!unit) return fail(404, { error: 'Unit tidak ditemukan' });

        await ubahStatusPesanan(db, { unitId: unit.id, userId }, orderId, ubah);

        await tandaiBerubah({ userId, slug });
        pusherServer.trigger(`unit-${unit.id}`, 'ecommerce-order-updated', { orderId, ...ubah }).catch(() => {});
        return { success: true };
    } catch (err) {
        if (err instanceof TransaksiError) return fail(err.status, { error: err.message });
        log.api.error({ err }, 'Ubah status pesanan online');
        return fail(500, { error: 'Gagal mengubah status pesanan' });
    }
}

export const actions = {
    updateShipping: (event) => ubahStatus(event, (data) => ({ shippingStatus: String(data.get('shipping_status') || '') })),
    updatePayment: (event) => ubahStatus(event, (data) => ({ paymentStatus: String(data.get('payment_status') || '') }))
};
