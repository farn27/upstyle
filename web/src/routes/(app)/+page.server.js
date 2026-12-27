import { getCurrentUserId } from '$lib/server/getUser';
import { dataBeranda } from '$lib/server/beranda';
import { todayStrWIB } from '$lib/server/dateUtils';
import { log } from '$lib/server/logger';
import { redis } from '$lib/server/redis';
import { versiCache } from '$lib/server/cacheVersi';

/** @type {import('./$types').PageServerLoad} */
export async function load({ cookies }) {
	const userId = await getCurrentUserId(cookies);
	if (!userId) return { beranda: null };

	// Tanggal ikut di kunci: lewat tengah malam angka "hari ini" harus dihitung ulang
	const kunci = `beranda_v1:${userId}:${todayStrWIB()}:${await versiCache(userId, null)}`;
	if (redis) {
		try {
			const ada = await redis.get(kunci);
			if (ada) return { beranda: typeof ada === 'string' ? JSON.parse(ada) : ada };
		} catch (/** @type {any} */ e) {
			log.api.warn({ err: e?.message }, '[Redis] Gagal get cache beranda');
		}
	}

	try {
		const beranda = await dataBeranda(Number(userId));
		if (redis) await redis.set(kunci, beranda, { ex: 300 }).catch((/** @type {any} */ e) => log.api.warn({ err: e?.message }, '[Redis] Gagal set cache beranda'));
		return { beranda };
	} catch (err) {
		log.api.error({ err }, 'GAGAL LOAD BERANDA');
		return { beranda: null };
	}
}
