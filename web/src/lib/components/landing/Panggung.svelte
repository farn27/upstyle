<script>
	/**
	 * Satu adegan 3D di dalam alur halaman. Mesin baru diunduh setelah halaman selesai dimuat dan bagian ini
	 * hampir terlihat. Tanpa WebGL, gambar cadangan (`poster`) yang tampil.
	 */
	import { onMount } from 'svelte';

	/** @type {{ adegan: string, opsi?: any, kabar?: Record<string, (nilai: any) => void>, poster?: string, segera?: boolean, kelas?: string, panggung?: any }} */
	let { adegan, opsi = {}, kabar = {}, poster = '', segera = false, kelas = '', panggung = $bindable(null) } = $props();
	/** @type {HTMLDivElement} */ let el;
	/** @type {HTMLCanvasElement} */ let kanvas;
	let gagal = $state(false);

	onMount(() => {
		let batal = false;
		/** @type {any} */ let p = null;
		const mulai = async () => {
			try {
				const { pasang } = await import('./tiga-d/jembatan.js');
				if (batal) return;
				const hasil = await pasang(el, kanvas, adegan, $state.snapshot(opsi), kabar);
				if (batal) return hasil?.hancur();
				if (hasil) panggung = p = hasil; else gagal = true;
			} catch { gagal = true; }
		};
		const io = new IntersectionObserver(([e]) => {
			if (!e.isIntersecting) return;
			io.disconnect();
			const nanti = () => ('requestIdleCallback' in window ? requestIdleCallback(mulai, { timeout: 1200 }) : setTimeout(mulai, 200));
			if (document.readyState === 'complete') nanti(); else addEventListener('load', nanti, { once: true });
		}, { rootMargin: '900px 0px' });
		io.observe(el);
		return () => { batal = true; io.disconnect(); p?.hancur(); };
	});
</script>

<div class="pg {kelas}" bind:this={el} data-adegan={adegan} data-geser={['pembuka', 'ponsel', 'asisten'].includes(adegan) ? 1 : undefined} aria-hidden="true">
	{#if poster && (segera || gagal)}
		<picture>
			<source media="(max-width: 719px)" srcset="/landing/3d/{poster}-hp.webp" />
			<img src="/landing/3d/{poster}.webp" alt="" fetchpriority={segera ? 'high' : 'auto'} decoding="async" />
		</picture>
	{/if}
	<canvas bind:this={kanvas}></canvas>
</div>

<style>
	.pg { position: relative; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
	canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity 0.5s; }
	.pg:global(.siap) canvas { opacity: 1; }
	img { position: absolute; left: 50%; top: 0; height: 100%; width: auto; max-width: none; transform: translateX(-50%); pointer-events: none; }
	.pg:global(.siap) img { opacity: 0; transition: opacity 0.5s 0.15s; }
</style>
