<script>
	/**
	 * Papan kanban (svelte-dnd-action): kartu digeser dengan mouse, jari, atau keyboard (Enter/Spasi lalu panah).
	 * Di layar sentuh kartu baru terangkat setelah ditahan sebentar, supaya menggulir halaman tidak ikut menggeser kartu.
	 */
	import { dndzone, SHADOW_ITEM_MARKER_PROPERTY_NAME, TRIGGERS } from 'svelte-dnd-action';
	import { flip } from 'svelte/animate';
	import { untrack } from 'svelte';
	import { deserialize } from '$app/forms';
	import { kabari } from '$lib/notifStore';

	/**
	 * @type {{
	 *   kolom: { id: string, [k: string]: any }[], isi: Record<string, any[]>,
	 *   aksi: string, kirim: (id: any, ke: string) => Record<string, string>,
	 *   kepala: import('svelte').Snippet<[any, any[]]>, kartu: import('svelte').Snippet<[any]>,
	 *   kelasKolom?: string, kelasDaftar?: string, kelasKartu?: string
	 * }}
	 */
	let { kolom, isi, aksi, kirim, kepala, kartu, kelasKolom = '', kelasDaftar = '', kelasKartu = '' } = $props();

	const salin = () => Object.fromEntries(kolom.map((k) => [k.id, [...(isi[k.id] || [])]]));
	/** @type {Record<string, any[]>} */
	let papan = $state.raw(untrack(salin));
	let digeser = false;
	$effect.pre(() => { const baru = salin(); if (!digeser) papan = baru; });

	const cepat = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160;

	/** @param {string} id @param {CustomEvent} e */
	function lihat(id, e) {
		digeser = true;
		papan = { ...papan, [id]: e.detail.items };
	}
	/** @param {string} id @param {CustomEvent} e */
	async function jatuh(id, e) {
		papan = { ...papan, [id]: e.detail.items };
		digeser = false;
		const kartuId = e.detail.info.id;
		if (e.detail.info.trigger !== TRIGGERS.DROPPED_INTO_ZONE || (isi[id] || []).some((k) => String(k.id) === String(kartuId))) return;
		const asal = kolom.find((k) => (isi[k.id] || []).some((d) => String(d.id) === String(kartuId)))?.id;
		if (await simpan(kartuId, id)) return;
		kabari('Kartu gagal dipindahkan. Dikembalikan ke tempat semula.', 'error');
		const k = papan[id].find((d) => String(d.id) === String(kartuId));
		if (k && asal) papan = { ...papan, [id]: papan[id].filter((d) => d !== k), [asal]: [k, ...papan[asal]] };
	}
	/** @param {any} kartuId @param {string} ke */
	async function simpan(kartuId, ke) {
		try {
			const r = await fetch(aksi, { method: 'POST', body: new URLSearchParams(kirim(kartuId, ke)), headers: { 'x-sveltekit-action': 'true' } });
			const h = deserialize(await r.text());
			if (h.type !== 'success' || h.data?.success === false) return false;
			// Data halaman ikut diperbarui supaya geseran berikutnya tahu posisi terbaru
			for (const k of kolom) {
				const i = (isi[k.id] || []).findIndex((d) => String(d.id) === String(kartuId));
				if (i >= 0 && k.id !== ke) { const [d] = isi[k.id].splice(i, 1); (isi[ke] ||= []).unshift(d); break; }
			}
			return true;
		} catch {
			return false;
		}
	}
</script>

{#each kolom as k (k.id)}
	<div class={kelasKolom}>
		{@render kepala(k, papan[k.id].filter((d) => !d[SHADOW_ITEM_MARKER_PROPERTY_NAME]))}
		<div class={kelasDaftar} data-kolom={k.id} aria-label={k.judul || k.id}
			use:dndzone={{ items: papan[k.id], flipDurationMs: cepat, delayTouchStart: 180, dropTargetStyle: {}, dropTargetClasses: ['papan-tujuan'], type: 'papan' }}
			onconsider={(/** @type {any} */ e) => lihat(k.id, e)} onfinalize={(/** @type {any} */ e) => jatuh(k.id, e)}>
			{#each papan[k.id] as d (d.id)}
				<div class={kelasKartu} animate:flip={{ duration: cepat }}>{@render kartu(d)}</div>
			{/each}
		</div>
	</div>
{/each}

<style>
	:global(.papan-tujuan) { outline: 2px solid rgb(99 102 241 / 0.55); outline-offset: -2px; }
</style>
