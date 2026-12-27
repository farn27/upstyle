import { getCurrentUserId } from '$lib/server/getUser';
import { unitBeranda } from '$lib/server/beranda';
import { log } from '$lib/server/logger';

/** @type {import('./$types').PageServerLoad} */
export async function load({ cookies }) {
	const userId = await getCurrentUserId(cookies);
	if (!userId) return { units: [] };
	try {
		return { units: await unitBeranda(Number(userId)), terakhir: cookies.get('unit_terakhir') ?? '' };
	} catch (err) {
		log.api.error({ err }, 'GAGAL LOAD BERANDA');
		return { units: null };
	}
}
