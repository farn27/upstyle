/**
 * Laporan keuangan satu unit (dashboard analisis + laba rugi + neraca double-entry).
 * Dipakai halaman web (laporan) dan API mobile (type=report) supaya angkanya sama.
 */
import { db } from '$lib/server/drizzle';
import { journalEntries, journalEntryLines, chartOfAccounts, transaksi, products } from '$lib/server/schema';
import { eq, and, sql, desc, inArray } from 'drizzle-orm';

/**
 * @param {{ id: number }} unit
 * @param {number} tahun
 * @param {string} bulan 'all' atau 1-12
 */
export async function buatLaporanKeuangan(unit, tahun, bulan) {
    let dateFilterJurnal = sql`YEAR(${journalEntries.tanggal}) = ${tahun}`;
    let dateFilterTrx = sql`YEAR(${transaksi.tanggal}) = ${tahun}`;
    
    if (bulan !== 'all') {
        dateFilterJurnal = and(dateFilterJurnal, sql`MONTH(${journalEntries.tanggal}) = ${parseInt(bulan)}`);
        dateFilterTrx = and(dateFilterTrx, sql`MONTH(${transaksi.tanggal}) = ${parseInt(bulan)}`);
    }

    const baseFilterJurnal = and(eq(journalEntries.unitId, unit.id), dateFilterJurnal);
    const baseFilterTrx = and(eq(transaksi.unitId, unit.id), dateFilterTrx);

    // ==========================================
    // 1. DATA DASHBOARD ANALISIS 
    // ==========================================

    const [summaryRow] = await db.select({
        totalMasuk:   sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
        totalKeluar:  sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
        totalHpp:     sql`COALESCE(SUM(${transaksi.hppTotal}), 0)`,
        // Uang yang dikembalikan ke pembeli (retur/pembatalan) ditandai qty negatif: mengurangi penjualan, bukan biaya
        totalRetur:   sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' AND ${transaksi.qty} < 0 THEN ${transaksi.nominal} ELSE 0 END), 0)`,
        jumlahTrx:    sql`COUNT(*)`,
    }).from(transaksi).where(baseFilterTrx);

    const arusKasPerBulan = await db.select({
        bulan:   sql`MONTH(${transaksi.tanggal})`,
        masuk:   sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'MASUK' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
        keluar:  sql`COALESCE(SUM(CASE WHEN ${transaksi.kategoriTrx} = 'KELUAR' THEN ${transaksi.nominal} ELSE 0 END), 0)`,
    })
    .from(transaksi)
    .where(and(eq(transaksi.unitId, unit.id), sql`YEAR(${transaksi.tanggal}) = ${tahun}`))
    .groupBy(sql`MONTH(${transaksi.tanggal})`);

    const arusKas12Bulan = Array.from({ length: 12 }, (_, i) => {
        const bln = i + 1;
        const found = arusKasPerBulan.find(x => Number(x.bulan) === bln);
        return {
            bulan: bln,
            masuk: found ? Number(found.masuk) : 0,
            keluar: found ? Number(found.keluar) : 0
        };
    });

    const produkTerlaris = await db.select({
        productId:    transaksi.productId,
        namaProduk:   products.nama,
        totalRevenue: sql`COALESCE(SUM(${transaksi.nominal}), 0)`,
        totalQty:     sql`COALESCE(SUM(${transaksi.qty}), 0)`,
    })
    .from(transaksi)
    .leftJoin(products, eq(transaksi.productId, products.id))
    .where(and(baseFilterTrx, sql`${transaksi.productId} IS NOT NULL`))
    .groupBy(transaksi.productId, products.nama)
    .orderBy(desc(sql`SUM(${transaksi.nominal})`))
    .limit(5);

    const metodeBayarMentah = await db.select({
        metode: transaksi.metodeBayar,
        total: sql`COALESCE(SUM(${transaksi.nominal}), 0)`
    })
    .from(transaksi)
    .where(and(baseFilterTrx, eq(transaksi.kategoriTrx, 'MASUK')))
    .groupBy(transaksi.metodeBayar);

    // Entri manual menyimpan ID akun kas di metode_bayar ("1"), kasir menyimpan "TUNAI"/"QRIS".
    // Tanpa pemetaan grafik menampilkan "1" — ubah ID ke nama akun lalu gabungkan label yang sama.
    const idAkun = [...new Set(metodeBayarMentah.map((/** @type {any} */ m) => String(m.metode ?? '')).filter((m) => /^\d+$/.test(m)).map(Number))];
    const namaAkun = new Map();
    if (idAkun.length) {
        const akun = await db.select({ id: chartOfAccounts.id, nama: chartOfAccounts.namaAkun })
            .from(chartOfAccounts)
            .where(and(eq(chartOfAccounts.unitId, unit.id), inArray(chartOfAccounts.id, idAkun)));
        for (const a of akun) namaAkun.set(String(a.id), a.nama);
    }
    /** @param {string} m */
    const labelMetode = (m) => {
        const t = String(m ?? '').trim();
        if (!t) return 'Kas';
        if (namaAkun.has(t)) return namaAkun.get(t);
        if (/^\d+$/.test(t)) return 'Kas';
        if (/^(TUNAI|CASH|KAS)$/i.test(t)) return 'Kas Tunai'; // penjualan tunai kasir masuk akun Kas Tunai
        return t;
    };
    const gabung = new Map();
    for (const m of metodeBayarMentah) {
        const l = labelMetode(/** @type {any} */ (m).metode);
        gabung.set(l, (gabung.get(l) || 0) + Number(/** @type {any} */ (m).total || 0));
    }
    const metodeBayarStats = [...gabung].map(([metode, total]) => ({ metode, total })).sort((a, b) => b.total - a.total);

    const riwayatTrx = await db.select()
        .from(transaksi)
        .where(baseFilterTrx)
        .orderBy(desc(transaksi.createdAt))
        .limit(10);

    const dashboard = {
        summary: {
            totalMasuk: Number(summaryRow?.totalMasuk || 0),
            totalKeluar: Number(summaryRow?.totalKeluar || 0),
            totalHpp: Number(summaryRow?.totalHpp || 0),
            jumlahTrx: Number(summaryRow?.jumlahTrx || 0),
            labaKotor: Number(summaryRow?.totalMasuk || 0) - Number(summaryRow?.totalRetur || 0) - Number(summaryRow?.totalHpp || 0)
        },
        arusKas: arusKas12Bulan,
        produkTerlaris,
        metodeBayarStats,
        riwayatTrx
    };

    // ==========================================
    // 2. DATA LAPORAN AKUNTANSI (DOUBLE-ENTRY)
    // ==========================================

    const balancesRaw = await db.select({
        coaId: chartOfAccounts.id,
        kodeAkun: chartOfAccounts.kodeAkun,
        namaAkun: chartOfAccounts.namaAkun,
        tipeAkun: chartOfAccounts.tipeAkun,
        normalBalance: chartOfAccounts.normalBalance,
        totalDebit: sql`COALESCE(SUM(${journalEntryLines.debit}), 0)`,
        totalKredit: sql`COALESCE(SUM(${journalEntryLines.kredit}), 0)`
    })
    .from(journalEntryLines)
    .innerJoin(journalEntries, eq(journalEntryLines.journalId, journalEntries.id))
    .innerJoin(chartOfAccounts, eq(journalEntryLines.coaId, chartOfAccounts.id))
    .where(baseFilterJurnal)
    .groupBy(chartOfAccounts.id, chartOfAccounts.kodeAkun, chartOfAccounts.namaAkun, chartOfAccounts.tipeAkun, chartOfAccounts.normalBalance);

    let labaRugi = {
        pendapatan: [], hpp: [], beban: [], pendapatanLainnya: [], bebanLainnya: [],
        totalPendapatan: 0, totalHpp: 0, totalBeban: 0, totalPendapatanLainnya: 0, totalBebanLainnya: 0,
        labaKotor: 0, labaBersih: 0
    };

    let neraca = {
        asetLancar: [], asetTetap: [], liabilitasLancar: [], liabilitasJangkaPanjang: [], ekuitas: [],
        totalAsetLancar: 0, totalAsetTetap: 0, totalAset: 0, totalLiabilitasLancar: 0, totalLiabilitasPanjang: 0, totalLiabilitas: 0, totalEkuitas: 0
    };

    // Neraca bersifat KUMULATIF: saldo semua jurnal sampai akhir periode (dulu hanya mutasi di periode
    // terpilih, sehingga neraca bulan tertentu tidak memuat saldo awal dan laba bulan-bulan sebelumnya).
    const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
    const awalPeriode = bulan === 'all' ? `${tahun}-01-01` : `${tahun}-${pad(parseInt(bulan))}-01`;
    const akhirPeriode = bulan === 'all'
        ? `${tahun}-12-31`
        : `${tahun}-${pad(parseInt(bulan))}-${pad(new Date(Date.UTC(Number(tahun), parseInt(bulan), 0)).getUTCDate())}`;

    const saldoKumulatif = await db.select({
        coaId: chartOfAccounts.id,
        kodeAkun: chartOfAccounts.kodeAkun,
        namaAkun: chartOfAccounts.namaAkun,
        tipeAkun: chartOfAccounts.tipeAkun,
        normalBalance: chartOfAccounts.normalBalance,
        totalDebit: sql`COALESCE(SUM(${journalEntryLines.debit}), 0)`,
        totalKredit: sql`COALESCE(SUM(${journalEntryLines.kredit}), 0)`
    })
    .from(journalEntryLines)
    .innerJoin(journalEntries, eq(journalEntryLines.journalId, journalEntries.id))
    .innerJoin(chartOfAccounts, eq(journalEntryLines.coaId, chartOfAccounts.id))
    .where(and(eq(journalEntries.unitId, unit.id), sql`${journalEntries.tanggal} <= ${akhirPeriode}`))
    .groupBy(chartOfAccounts.id, chartOfAccounts.kodeAkun, chartOfAccounts.namaAkun, chartOfAccounts.tipeAkun, chartOfAccounts.normalBalance);

    // Laba (rugi) periode-periode sebelumnya → laba ditahan (tutup buku tidak membuat jurnal penutup)
    const [rowLabaLalu] = await db.select({
        nilai: sql`COALESCE(SUM(${journalEntryLines.kredit} - ${journalEntryLines.debit}), 0)`
    })
    .from(journalEntryLines)
    .innerJoin(journalEntries, eq(journalEntryLines.journalId, journalEntries.id))
    .innerJoin(chartOfAccounts, eq(journalEntryLines.coaId, chartOfAccounts.id))
    .where(and(
        eq(journalEntries.unitId, unit.id),
        sql`${journalEntries.tanggal} < ${awalPeriode}`,
        sql`${chartOfAccounts.tipeAkun} IN ('PENDAPATAN','HPP','BEBAN_OPERASIONAL','PENDAPATAN_LAINNYA','BEBAN_LAINNYA')`
    ));
    const labaDitahan = Number(rowLabaLalu?.nilai || 0);

    saldoKumulatif.forEach(b => {
        const saldo = b.normalBalance === 'DEBIT' ? (Number(b.totalDebit) - Number(b.totalKredit)) : (Number(b.totalKredit) - Number(b.totalDebit));
        const data = { id: b.coaId, kodeAkun: b.kodeAkun, namaAkun: b.namaAkun, saldo };
        if (b.tipeAkun === 'ASET_LANCAR') { neraca.asetLancar.push(data); neraca.totalAsetLancar += saldo; }
        else if (b.tipeAkun === 'ASET_TETAP') { neraca.asetTetap.push(data); neraca.totalAsetTetap += saldo; }
        else if (b.tipeAkun === 'LIABILITAS_LANCAR') { neraca.liabilitasLancar.push(data); neraca.totalLiabilitasLancar += saldo; }
        else if (b.tipeAkun === 'LIABILITAS_JANGKA_PANJANG') { neraca.liabilitasJangkaPanjang.push(data); neraca.totalLiabilitasPanjang += saldo; }
        else if (b.tipeAkun === 'EKUITAS') { neraca.ekuitas.push(data); neraca.totalEkuitas += saldo; }
    });
    if (Math.abs(labaDitahan) >= 0.5) {
        neraca.ekuitas.push({ id: 0, kodeAkun: '', namaAkun: 'Laba (rugi) ditahan periode sebelumnya', saldo: labaDitahan });
        neraca.totalEkuitas += labaDitahan;
    }

    balancesRaw.forEach(b => {
        const saldo = b.normalBalance === 'DEBIT' ? (Number(b.totalDebit) - Number(b.totalKredit)) : (Number(b.totalKredit) - Number(b.totalDebit));
        const data = { id: b.coaId, kodeAkun: b.kodeAkun, namaAkun: b.namaAkun, saldo };

        if (b.tipeAkun === 'PENDAPATAN') { labaRugi.pendapatan.push(data); labaRugi.totalPendapatan += saldo; }
        else if (b.tipeAkun === 'HPP') { labaRugi.hpp.push(data); labaRugi.totalHpp += saldo; }
        else if (b.tipeAkun === 'BEBAN_OPERASIONAL') { labaRugi.beban.push(data); labaRugi.totalBeban += saldo; }
        else if (b.tipeAkun === 'PENDAPATAN_LAINNYA') { labaRugi.pendapatanLainnya.push(data); labaRugi.totalPendapatanLainnya += saldo; }
        else if (b.tipeAkun === 'BEBAN_LAINNYA') { labaRugi.bebanLainnya.push(data); labaRugi.totalBebanLainnya += saldo; }
    });

    labaRugi.labaKotor = labaRugi.totalPendapatan - labaRugi.totalHpp;
    labaRugi.labaBersih = labaRugi.labaKotor - labaRugi.totalBeban + labaRugi.totalPendapatanLainnya - labaRugi.totalBebanLainnya;

    neraca.totalAset = neraca.totalAsetLancar + neraca.totalAsetTetap;
    neraca.totalLiabilitas = neraca.totalLiabilitasLancar + neraca.totalLiabilitasPanjang;
    neraca.totalEkuitas += labaRugi.labaBersih;

    return { dashboard, labaRugi, neraca };
}
