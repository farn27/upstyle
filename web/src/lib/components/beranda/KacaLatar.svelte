<script>
	/**
	 * Latar selayar penuh: berkas cahaya yang bergerak pelan, seperti terlihat dari balik kaca buram.
	 * Cahaya dihitung per titik di gambar kecil lalu dibesarkan browser, jadi mulus tanpa filter blur yang berat.
	 * Berhenti saat tab tidak terlihat, dan diam bila gerak dikurangi atau mode hemat data.
	 */
	import { onMount } from 'svelte';

	/** @type {{ warna?: string[] }} dua warna cahaya, "R G B" */
	let { warna = ['139 108 240', '84 132 250'] } = $props();
	/** @type {HTMLCanvasElement} */ let kanvas;

	/** Satu titik gambar cahaya mewakili sekian px layar */
	const KECIL = 8;
	/** Tiap berkas: tinggi (0–1), kemiringan, ayunan, gelombang, laju ayun, laju luncur, tebal, fase, warna ke- */
	const BERKAS = [
		{ y: 0.14, miring: 0.4, ayun: 0.09, gel: 0.7, laju: 0.3, luncur: 0.05, tebal: 60, fase: 0.3, w: 0 },
		{ y: 0.4, miring: -0.46, ayun: 0.1, gel: 0.6, laju: -0.24, luncur: 0.042, tebal: 46, fase: 2.4, w: 1 },
		{ y: 0.66, miring: 0.34, ayun: 0.09, gel: 0.8, laju: 0.27, luncur: 0.055, tebal: 55, fase: 3.9, w: 0 },
		{ y: 0.92, miring: -0.3, ayun: 0.08, gel: 0.7, laju: -0.3, luncur: 0.038, tebal: 64, fase: 5.3, w: 1 }
	];

	onMount(() => {
		const k = /** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d', { alpha: false }));
		const diam = matchMedia('(prefers-reduced-motion: reduce)').matches || /** @type {any} */ (navigator).connection?.saveData;
		let w = 0, h = 0, lalu = 0, nomor = 0;
		/** @type {ImageData} */ let titik;

		/** @param {number} t detik */
		function gambar(t) {
			if (!titik) return;
			const gelap = document.documentElement.classList.contains('dark');
			const dasar = gelap ? [2, 6, 23] : [248, 250, 252], kuat = gelap ? 0.55 : 0.44;
			const { width: lw, height: lh, data } = titik, panjang = Math.max(w, 760), skala = Math.min(1.6, Math.max(0.9, w / 800));
			const berkas = BERKAS.map((b) => ({
				...b, rgb: warna[b.w].split(' ').map(Number), f: t * b.laju + b.fase, per: 1 / (b.tebal * skala) ** 2,
				// bagian terangnya meluncur bolak-balik, tidak pernah meloncat
				pusat: 0.5 + 0.5 * Math.sin(t * b.luncur * Math.PI * 2 + b.fase * 1.7)
			}));
			for (let i = 0; i < lw; i++) {
				const x = (i + 0.5) / lw;
				const kolom = berkas.map((b) => ({
					b, y: h * (b.y + b.miring * (x - 0.5) + b.ayun * Math.sin(((x * w) / panjang) * Math.PI * 2 * b.gel + b.f)),
					terang: kuat * (0.18 + 0.82 * Math.exp(-(((x - b.pusat) / 0.42) ** 2)))
				}));
				for (let j = 0; j < lh; j++) {
					let [m, g, u] = dasar;
					for (const { b, y, terang } of kolom) {
						const a = terang * Math.exp(-(((j + 0.5) * KECIL - y) ** 2) * b.per);
						if (gelap) { m += b.rgb[0] * a; g += b.rgb[1] * a; u += b.rgb[2] * a; }
						else { m += (b.rgb[0] - m) * a; g += (b.rgb[1] - g) * a; u += (b.rgb[2] - u) * a; }
					}
					const o = (j * lw + i) * 4;
					data[o] = m; data[o + 1] = g; data[o + 2] = u; data[o + 3] = 255;
				}
			}
			k.putImageData(titik, 0, 0);
		}

		function ukur() {
			w = kanvas.clientWidth; h = kanvas.clientHeight;
			if (!w || !h) return;
			kanvas.width = Math.ceil(w / KECIL); kanvas.height = Math.ceil(h / KECIL);
			titik = k.createImageData(kanvas.width, kanvas.height);
			gambar(lalu / 1000);
		}
		/** @param {number} kini */
		function putar(kini) {
			nomor = requestAnimationFrame(putar);
			if (kini - lalu < 32) return;
			lalu = kini;
			gambar(kini / 1000);
		}

		const pengukur = new ResizeObserver(ukur);
		pengukur.observe(kanvas);
		// mode gelap bisa diganti saat latar sedang diam
		const tema = new MutationObserver(() => gambar(lalu / 1000));
		tema.observe(document.documentElement, { attributeFilter: ['class'] });
		if (!diam) nomor = requestAnimationFrame(putar);
		return () => { cancelAnimationFrame(nomor); pengukur.disconnect(); tema.disconnect(); };
	});
</script>

<canvas bind:this={kanvas} aria-hidden="true"></canvas>

<style>
	canvas { position: fixed; inset: 0; z-index: 0; width: 100vw; height: 100vh; height: 100lvh; pointer-events: none; }
</style>
