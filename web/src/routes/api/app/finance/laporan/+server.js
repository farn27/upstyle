import { json } from '@sveltejs/kit';
import { pesanAman } from '$lib/server/pesanAman';
import { db } from '$lib/server/drizzle';
import { transaksi, journalEntries, journalEntryLines, chartOfAccounts } from '$lib/server/schema';
import { eq, and, desc, sql, gte, lte } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { log } from '$lib/server/logger';
import { buatLaporanKeuangan } from '$lib/server/laporanKeuangan';
import { thisMonthWIB, tanggalWIBPlusHari } from '$lib/server/dateUtils';

export async function GET({ url, cookies, request }) {
    const userId = await getCurrentUserId(cookies, request);
    if (!userId) {
        return json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const unitIdStr = url.searchParams.get('unitId');
    if (!unitIdStr) {
        return json({ success: false, message: 'unitId wajib diisi' }, { status: 400 });
    }

    const unitId = Number(unitIdStr);
    if (isNaN(unitId)) {
        return json({ success: false, message: 'unitId tidak valid' }, { status: 400 });
    }

    const type = url.searchParams.get('type') || 'summary';
    const start = url.searchParams.get('start');
    const end = url.searchParams.get('end');
    const tglSah = (/** @type {string | null} */ t) => !t || (/^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)));
    if (!tglSah(start) || !tglSah(end)) {
        return json({ success: false, message: 'Format tanggal YYYY-MM-DD' }, { status: 400 });
    }

    try {
        // Laporan lengkap sama dengan halaman web: dashboard analisis + laba rugi + neraca (double-entry)
        if (type === 'report') {
            const tahun = parseInt(url.searchParams.get('tahun') || String(thisMonthWIB().year));
            const bulanParam = url.searchParams.get('bulan') || 'all';
            const bulan = bulanParam === 'all' || (Number(bulanParam) >= 1 && Number(bulanParam) <= 12) ? bulanParam : 'all';
            if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
                return json({ success: false, message: 'tahun tidak valid' }, { status: 400 });
            }
            const { dashboard, labaRugi, neraca } = await buatLaporanKeuangan({ id: unitId }, tahun, bulan);
            return json({
                success: true,
                data: {
                    tahun,
                    bulan,
                    dashboard: {
                        ...dashboard,
                        produkTerlaris: dashboard.produkTerlaris.map(p => ({
                            productId: p.productId, namaProduk: p.namaProduk || p.productId,
                            totalRevenue: Number(p.totalRevenue || 0), totalQty: Number(p.totalQty || 0)
                        })),
                        metodeBayarStats: dashboard.metodeBayarStats.map(m => ({ metode: m.metode || 'KAS', total: Number(m.total || 0) })),
                        riwayatTrx: dashboard.riwayatTrx.map(t => ({
                            id: t.id, kategoriTrx: t.kategoriTrx, nominal: Number(t.nominal || 0),
                            keterangan: t.keterangan || '', tanggal: t.tanggal ? new Date(t.tanggal).getTime() : null
                        }))
                    },
                    labaRugi,
                    neraca
                }
            });
        }

        if (type === 'laba-rugi') {
            const whereConditions = [eq(transaksi.unitId, unitId)];
            if (start && end) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) BETWEEN ${start} AND ${end}`);
            } else if (start) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) >= ${start}`);
            } else if (end) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) <= ${end}`);
            }

            const [agg] = await db.select({
                totalPendapatan: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
                totalPengeluaran: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`
            })
            .from(transaksi)
            .where(and(...whereConditions));

            const totalPendapatan = Number(agg?.totalPendapatan || 0);
            const totalPengeluaran = Number(agg?.totalPengeluaran || 0);
            const labaKotor = totalPendapatan - totalPengeluaran;
            const labaPersentase = totalPendapatan > 0 ? Number(((labaKotor / totalPendapatan) * 100).toFixed(2)) : 0;

            const transactions = await db.select()
                .from(transaksi)
                .where(and(...whereConditions))
                .orderBy(desc(transaksi.tanggal), desc(transaksi.id));

            return json({
                success: true,
                data: {
                    totalPendapatan,
                    totalPengeluaran,
                    labaKotor,
                    labaPersentase,
                    transactions: transactions.map(t => ({
                        ...t,
                        nominal: Number(t.nominal || 0)
                    }))
                }
            });
        }

        if (type === 'arus-kas') {
            const whereConditions = [eq(transaksi.unitId, unitId)];
            if (start && end) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) BETWEEN ${start} AND ${end}`);
            } else if (start) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) >= ${start}`);
            } else if (end) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) <= ${end}`);
            }

            const grouped = await db.select({
                period: sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m')`,
                kategoriTrx: transaksi.kategoriTrx,
                total: sql`COALESCE(SUM(${transaksi.nominal}), 0)`
            })
            .from(transaksi)
            .where(and(...whereConditions))
            .groupBy(sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m')`, transaksi.kategoriTrx)
            .orderBy(sql`DATE_FORMAT(${transaksi.tanggal}, '%Y-%m')`);

            const periodMap = {};
            for (const row of grouped) {
                const p = row.period || 'Unknown';
                if (!periodMap[p]) {
                    periodMap[p] = { period: p, masuk: 0, keluar: 0 };
                }
                const val = Number(row.total || 0);
                if (row.kategoriTrx === 'MASUK') {
                    periodMap[p].masuk += val;
                } else if (row.kategoriTrx === 'KELUAR') {
                    periodMap[p].keluar += val;
                }
            }

            const sortedPeriods = Object.keys(periodMap).sort();
            const masuk = sortedPeriods.map(p => ({ period: p, total: periodMap[p].masuk, amount: periodMap[p].masuk }));
            const keluar = sortedPeriods.map(p => ({ period: p, total: periodMap[p].keluar, amount: periodMap[p].keluar }));

            const totalMasuk = masuk.reduce((acc, curr) => acc + curr.total, 0);
            const totalKeluar = keluar.reduce((acc, curr) => acc + curr.total, 0);
            const netFlow = totalMasuk - totalKeluar;

            return json({
                success: true,
                data: {
                    masuk,
                    keluar,
                    netFlow
                }
            });
        }

        if (type === 'neraca') {
            // Neraca double-entry yang sama dengan halaman web. (Dulu: "aset" = total uang masuk, "liabilitas" = total
            // uang keluar, dan memakai kolom transaksi.kategori yang tidak ada → selalu galat 500.)
            const { year, month } = thisMonthWIB();
            const [thn, bln] = end ? end.split('-').map(Number) : [year, month];
            const { neraca } = await buatLaporanKeuangan({ id: unitId }, thn, String(bln));
            const baris = (/** @type {any[]} */ a) => a.map((x) => ({ kategori: x.namaAkun, total: Number(x.saldo || 0) }));
            return json({
                success: true,
                data: {
                    totalAset: neraca.totalAset,
                    totalLiabilitas: neraca.totalLiabilitas,
                    totalEkuitas: neraca.totalEkuitas,
                    aset: baris([...neraca.asetLancar, ...neraca.asetTetap]),
                    liabilitas: baris([...neraca.liabilitasLancar, ...neraca.liabilitasJangkaPanjang])
                }
            });
        }

        if (type === 'analytics') {
            const whereConditions = [eq(transaksi.unitId, unitId)];
            let daysCount = 30;

            if (start && end) {
                whereConditions.push(sql`DATE(${transaksi.tanggal}) BETWEEN ${start} AND ${end}`);
                const startDateObj = new Date(start);
                const endDateObj = new Date(end);
                const diffTime = Math.abs(endDateObj - startDateObj);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                if (diffDays > 0) daysCount = diffDays;
            } else {
                whereConditions.push(sql`${transaksi.tanggal} >= ${tanggalWIBPlusHari(-30)}`);
            }

            const [analyticsRow] = await db.select({
                totalRevenue30d: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
                totalExpense30d: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`
            })
            .from(transaksi)
            .where(and(...whereConditions));

            const totalRevenue30d = Number(analyticsRow?.totalRevenue30d || 0);
            const totalExpense30d = Number(analyticsRow?.totalExpense30d || 0);
            const netProfit30d = totalRevenue30d - totalExpense30d;
            const avgDailyRevenue = Number((totalRevenue30d / daysCount).toFixed(2));

            return json({
                success: true,
                data: {
                    avgDailyRevenue,
                    totalRevenue30d,
                    totalExpense30d,
                    netProfit30d,
                    daysCount
                }
            });
        }

        // Default or type === 'summary'
        const whereConditions = [eq(transaksi.unitId, unitId)];
        if (start && end) {
            whereConditions.push(sql`DATE(${transaksi.tanggal}) BETWEEN ${start} AND ${end}`);
        } else if (start) {
            whereConditions.push(sql`DATE(${transaksi.tanggal}) >= ${start}`);
        } else if (end) {
            whereConditions.push(sql`DATE(${transaksi.tanggal}) <= ${end}`);
        }

        const [summaryRow] = await db.select({
            totalMasuk: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
            totalKeluar: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`
        })
        .from(transaksi)
        .where(and(...whereConditions));

        const [last30Row] = await db.select({
            last30dMasuk: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
            last30dKeluar: sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`
        })
        .from(transaksi)
        .where(and(
            eq(transaksi.unitId, unitId),
            sql`${transaksi.tanggal} >= ${tanggalWIBPlusHari(-30)}`
        ));

        const totalMasuk = Number(summaryRow?.totalMasuk || 0);
        const totalKeluar = Number(summaryRow?.totalKeluar || 0);
        const saldo = totalMasuk - totalKeluar;
        const last30dMasuk = Number(last30Row?.last30dMasuk || 0);
        const last30dKeluar = Number(last30Row?.last30dKeluar || 0);

        return json({
            success: true,
            data: {
                totalMasuk,
                totalKeluar,
                saldo,
                last30dMasuk,
                last30dKeluar
            }
        });

    } catch (err) {
        log.finance.error({ err }, 'API GET LAPORAN FINANCE ERROR');
        return json({ success: false, message: 'Gagal mengambil data laporan: ' + pesanAman(err) }, { status: 500 });
    }
}
