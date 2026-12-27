<script>
	/**
	 * Latar selayar penuh: pita garis halus yang mengalir dan berpuntir pelan, senada dengan pola kartu usaha.
	 * Hemat baterai: 30 gambar per detik, berhenti saat tab tidak terlihat, dan diam bila pengguna meminta gerak dikurangi.
	 */
	import { onMount } from 'svelte';

	/** @type {{ warna?: string }} */
	let { warna = '#262033' } = $props();
	/** @type {HTMLCanvasElement} */ let kanvas;

	const GARIS = 26;
	/** Tiap pita: tinggi tengah (0–1), kemiringan, lebar, ayunan, jumlah gelombang, laju, fase */
	const PITA = [
		{ y: 0.24, miring: 0.22, lebar: 0.34, ayun: 0.09, gelombang: 0.85, laju: 0.2, fase: 0.4 },
		{ y: 0.8, miring: -0.3, lebar: 0.4, ayun: 0.1, gelombang: 0.7, laju: -0.16, fase: 2.6 }
	];

	onMount(() => {
		const k = /** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d'));
		const diam = matchMedia('(prefers-reduced-motion: reduce)').matches || /** @type {any} */ (navigator).connection?.saveData;
		let w = 0, h = 0, lalu = 0, nomor = 0;

		/** @param {number} t detik */
		function gambar(t) {
			const gelap = document.documentElement.classList.contains('dark');
			k.clearRect(0, 0, w, h);
			k.strokeStyle = gelap ? '#fff' : warna;
			k.globalAlpha = gelap ? 0.13 : 0.17;
			k.lineWidth = 1;
			const langkah = Math.max(10, w / 90), panjang = Math.max(w, 700);
			k.beginPath();
			for (const p of PITA) {
				for (let i = 0; i < GARIS; i++) {
					const s = i / (GARIS - 1) - 0.5;
					for (let x = -langkah; x <= w + langkah; x += langkah) {
						const u = (x / panjang) * Math.PI * 2 * p.gelombang, f = t * p.laju + p.fase;
						// lebar pita ikut berayun sampai berbalik arah, sehingga garis-garisnya bersilangan seperti pita yang dipuntir
						const puntir = Math.cos(u * 0.9 - f * 1.3) + 0.35 * Math.sin(u * 1.7 + f + s * 2.2);
						const y = h * (p.y + p.miring * (x / w - 0.5) + p.ayun * Math.sin(u + f) + s * p.lebar * puntir);
						if (x < 0) k.moveTo(x, y); else k.lineTo(x, y);
					}
				}
			}
			k.stroke();
		}

		function ukur() {
			const rapat = Math.min(devicePixelRatio || 1, 2);
			w = kanvas.clientWidth; h = kanvas.clientHeight;
			kanvas.width = Math.round(w * rapat); kanvas.height = Math.round(h * rapat);
			k.setTransform(rapat, 0, 0, rapat, 0, 0);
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
