<script>
	/**
	 * Latar selayar penuh: berkas cahaya yang bergerak pelan di balik kaca bergaris (fluted glass).
	 * Cahaya dihitung per titik di gambar sangat kecil (mulus tanpa filter blur), lalu tiap bilah kaca mengambil potongan yang lebih lebar dari dirinya,
	 * persis seperti kaca sungguhan membiaskan benda di belakangnya. Kilau tepi bilah cukup dengan CSS.
	 * Berhenti saat tab tidak terlihat, dan diam bila gerak dikurangi atau mode hemat data.
	 */
	import { onMount } from 'svelte';

	/** @type {{ warna?: string[] }} dua warna cahaya, "R G B" */
	let { warna = ['139 108 240', '84 132 250'] } = $props();
	/** @type {HTMLCanvasElement} */ let kanvas;

	/** Satu titik gambar cahaya mewakili sekian px layar */
	const KECIL = 12;
	/** Lebar satu bilah kaca (px); sama dengan --bilah di CSS */
	const BILAH = 36;
	/** Seberapa lebar pemandangan yang dimampatkan ke dalam satu bilah */
	const BIAS = 5;
	/** Tiap berkas: tinggi (0–1), kemiringan, ayunan, gelombang, laju ayun, laju luncur, tebal, fase, warna ke- */
	const BERKAS = [
		{ y: 0.14, miring: 0.4, ayun: 0.09, gel: 0.7, laju: 0.3, luncur: 0.05, tebal: 60, fase: 0.3, w: 0 },
		{ y: 0.4, miring: -0.46, ayun: 0.1, gel: 0.6, laju: -0.24, luncur: 0.042, tebal: 46, fase: 2.4, w: 1 },
		{ y: 0.66, miring: 0.34, ayun: 0.09, gel: 0.8, laju: 0.27, luncur: 0.055, tebal: 55, fase: 3.9, w: 0 },
		{ y: 0.92, miring: -0.3, ayun: 0.08, gel: 0.7, laju: -0.3, luncur: 0.038, tebal: 64, fase: 5.3, w: 1 }
	];

	onMount(() => {
		const layar = /** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d', { alpha: false }));
		const sumber = document.createElement('canvas');
		const k = /** @type {CanvasRenderingContext2D} */ (sumber.getContext('2d'));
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
			// kaca: potongan selebar BIAS bilah dimampatkan (dan dibalik, seperti lensa) ke satu bilah
			const s = 1 / KECIL, lebar = BILAH * BIAS;
			for (let x = 0; x < w; x += BILAH) {
				const kiri = Math.min(Math.max(0, x + BILAH / 2 - lebar / 2), Math.max(0, w - lebar));
				layar.save();
				layar.translate(x + BILAH, 0);
				layar.scale(-1, 1);
				layar.drawImage(sumber, kiri * s, 0, Math.min(lebar, w) * s, h * s, 0, 0, BILAH, kanvas.height);
				layar.restore();
			}
		}

		function ukur() {
			w = kanvas.clientWidth; h = kanvas.clientHeight;
			if (!w || !h) return;
			sumber.width = Math.ceil(w / KECIL); sumber.height = Math.ceil(h / KECIL);
			// mendatar setajam layar supaya batas bilah rapi, tegak cukup setengahnya
			kanvas.width = w; kanvas.height = Math.ceil(h / 2);
			layar.imageSmoothingQuality = 'high';
			titik = k.createImageData(sumber.width, sumber.height);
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

<div aria-hidden="true"><canvas bind:this={kanvas}></canvas></div>

<style>
	div { --bilah: 36px; position: fixed; inset: 0; z-index: 0; height: 100vh; height: 100lvh; pointer-events: none; }
	canvas { display: block; width: 100%; height: 100%; }
	/* kilau dan bayangan di tiap tepi bilah kaca */
	div::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.42) 0, rgb(255 255 255 / 0.1) 8px, transparent 18px, rgb(28 25 38 / 0.012) calc(var(--bilah) - 7px), rgb(28 25 38 / 0.04) var(--bilah)); }
	:global(html.dark) div::after { background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.07) 0, rgb(255 255 255 / 0.02) 8px, transparent 18px, rgb(0 0 0 / 0.08) calc(var(--bilah) - 7px), rgb(0 0 0 / 0.22) var(--bilah)); }
</style>
