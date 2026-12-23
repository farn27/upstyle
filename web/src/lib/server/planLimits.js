import { eq, sql } from 'drizzle-orm';
import { users, unitBisnis } from '$lib/server/schema';

/** @param {string | null | undefined} role */
export function getPlanLimits(role) {
	const r = String(role || 'free').toLowerCase();

	if (r === 'enterprise') {
		return { unitLimit: 999, storageLimitGB: 100, planName: 'Enterprise' };
	}
	if (r === 'pro') {
		return { unitLimit: 10, storageLimitGB: 20, planName: 'Pro Hub' };
	}
	return { unitLimit: 3, storageLimitGB: 2, planName: 'Free Tier' };
}

/**
 * Jatah asisten AI landing page per hari. Terpisah dari kuota AI umum karena satu permintaan di sini jauh lebih panjang.
 * @param {string | null | undefined} role
 */
export function batasAsistenHalaman(role) {
	const r = String(role || 'free').toLowerCase();
	if (r === 'enterprise') return { buat: 100, ubah: 500 };
	return r === 'pro' ? { buat: 30, ubah: 150 } : { buat: 5, ubah: 25 };
}

/**
 * Jatah foto dan video AI di Studio Iklan per bulan. Tiap pembuatan dibayar ke penyedia AI, jadi angkanya sengaja kecil.
 * @param {string | null | undefined} role
 */
export function batasMediaAI(role) {
	const r = String(role || 'free').toLowerCase();
	if (r === 'enterprise') return { foto: 100, video: 10 };
	return r === 'pro' ? { foto: 30, video: 3 } : { foto: 3, video: 0 };
}

/**
 * Estimasi storage dari jumlah record (GB).
 * @param {{ products?: number, employees?: number, transactions?: number }} counts
 */
export function estimateStorageGB(counts) {
	const products = Number(counts.products) || 0;
	const employees = Number(counts.employees) || 0;
	const transactions = Number(counts.transactions) || 0;
	const estimated = products * 0.05 + employees * 0.002 + transactions * 0.001;
	return Math.round(Math.max(0.01, estimated) * 100) / 100;
}

/** @param {string | Date} createdAt */
export function getNextBillingDate(createdAt) {
	const base = new Date(createdAt);
	const next = new Date(base);
	next.setDate(15);
	if (next <= new Date()) {
		next.setMonth(next.getMonth() + 1);
	}
	return next.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Cek apakah user masih boleh membuat unit bisnis baru sesuai paketnya.
 * @param {any} db  db atau tx Drizzle
 * @param {number} userId
 * @returns {Promise<{ boleh: boolean, batas: number, terpakai: number, planName: string, pesan: string }>}
 */
export async function cekBatasUnit(db, userId) {
	const [user] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
	const { unitLimit, planName } = getPlanLimits(user?.role);
	const [{ jumlah }] = await db
		.select({ jumlah: sql`COUNT(*)` })
		.from(unitBisnis)
		.where(eq(unitBisnis.userId, userId));
	const terpakai = Number(jumlah) || 0;
	const boleh = terpakai < unitLimit;
	return {
		boleh,
		batas: unitLimit,
		terpakai,
		planName,
		pesan: boleh ? '' : `Paket ${planName} maksimal ${unitLimit} unit bisnis. Upgrade paket untuk menambah unit.`
	};
}
