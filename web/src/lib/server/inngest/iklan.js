import { inngest } from '$lib/server/inngest';
import { akunUntukSinkron, jalankanAutopilot, sinkronSatu } from '$lib/server/iklan/autopilot.js';
import { cekVideoAI, videoTertunda } from '$lib/server/iklan/ai.js';

/** Tiap jam: tarik data akun iklan, jalankan Autopilot, dan ambil video AI yang sudah jadi. Satu akun gagal tidak menghentikan yang lain. */
export const iklanTiapJam = inngest.createFunction({ id: 'iklan-tiap-jam', retries: 1, concurrency: 1, triggers: [{ cron: '23 * * * *' }] }, async ({ step }) => {
	const akun = await step.run('daftar-akun', akunUntukSinkron);
	for (const a of akun) await step.run(`tarik-${a.id}`, () => sinkronSatu(a.id)).catch(() => null);
	const unit = [...new Set(akun.map((/** @type {any} */ a) => a.unitId))];
	for (const u of unit) await step.run(`autopilot-${u}`, () => jalankanAutopilot(u)).catch(() => null);
	for (const v of await step.run('daftar-video', videoTertunda)) await step.run(`video-${v.id}`, async () => (await cekVideoAI(v.unitId, v.id)).status).catch(() => null);
	return { akun: akun.length, unit: unit.length };
});
