<script>
	/** Jendela pilih gambar: unggah, foto yang pernah dipakai, foto produk, atau tempel tautan. */
	import X from 'lucide-svelte/icons/x';
	import Upload from 'lucide-svelte/icons/upload';
	import { gambarAman } from '../alat.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, pilih: (url: string) => void, tutup: () => void }} */
	let { ed, pilih, tutup } = $props();
	let sibuk = $state(false);
	let galat = $state('');
	let tautan = $state('');
	let diatas = $state(false);

	const riwayat = () => { try { return /** @type {string[]} */ (JSON.parse(localStorage.getItem('lp_foto') || '[]')); } catch { return []; } };
	const dariHalaman = [...new Set(JSON.stringify(ed.dok.bagian).match(/"(?:src|gambar|foto|sampul)":"[^"]+"/g) || [])].map((x) => x.split('":"')[1].slice(0, -1)).filter((x) => !x.startsWith('/lp-contoh/'));
	const kelompok = [
		{ nama: 'Pernah dipakai', isi: [...new Set([...riwayat(), ...dariHalaman])].slice(0, 24) },
		{ nama: 'Foto produk', isi: [...new Set(ed.produk.map((p) => p.foto).filter(Boolean))].slice(0, 36) },
		{ nama: 'Gambar contoh', isi: ['produk', 'pakaian', 'makanan', 'kopi', 'kerja', 'kelas', 'rumah'].map((x) => `/lp-contoh/${x}.svg`) }
	];
	const pakai = (/** @type {string} */ url) => { pilih(url); tutup(); };

	/** Foto HP bisa 5–10 MB sedangkan batas kiriman server 4,5 MB: dikecilkan dulu di browser. @param {File} f */
	async function kecilkan(f) {
		if (f.type === 'image/gif' && f.size < 4e6) return f;
		const g = await createImageBitmap(f, { imageOrientation: 'from-image' });
		const s = Math.min(1, 1920 / Math.max(g.width, g.height));
		if (s === 1 && f.size < 3e6) return f;
		const c = document.createElement('canvas');
		c.width = Math.round(g.width * s); c.height = Math.round(g.height * s);
		c.getContext('2d')?.drawImage(g, 0, 0, c.width, c.height);
		const b = await new Promise((/** @type {(b: Blob | null) => void} */ r) => c.toBlob(r, 'image/webp', 0.88));
		return b ? new File([b], 'foto', { type: b.type }) : f;
	}
	async function unggah(/** @type {File | undefined | null} */ f) {
		if (!f || sibuk) return;
		sibuk = true; galat = '';
		try {
			const fd = new FormData();
			fd.append('image', await kecilkan(f), 'foto');
			const h = await (await fetch('/api/uploads/landing-image', { method: 'POST', body: fd })).json();
			if (!h.success) throw new Error(h.message);
			try { localStorage.setItem('lp_foto', JSON.stringify([h.data.url, ...riwayat()].slice(0, 40))); } catch { /* penuh */ }
			pakai(h.data.url);
		} catch (e) {
			galat = e instanceof DOMException || e instanceof TypeError || e instanceof SyntaxError ? 'Gambar tidak bisa dibaca atau koneksi terputus. Pakai JPG, PNG, atau WebP.' : /** @type {Error} */ (e).message;
		} finally { sibuk = false; }
	}
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); tutup(); } }} onpaste={(e) => unggah([...(e.clipboardData?.files || [])][0])} />
<div class="latar" role="presentation" onclick={(e) => e.target === e.currentTarget && tutup()}>
	<div class="kotak" role="dialog" aria-modal="true" aria-label="Pilih gambar">
		<header><h2>Pilih gambar</h2><button type="button" aria-label="Tutup" onclick={tutup}><X size={18} /></button></header>
		<div class="isi">
			<label class="unggah" class:diatas ondragover={(e) => { e.preventDefault(); diatas = true; }} ondragleave={() => (diatas = false)} ondrop={(e) => { e.preventDefault(); diatas = false; unggah(e.dataTransfer?.files[0]); }}>
				<Upload size={20} /><b>{sibuk ? 'Mengunggah…' : 'Unggah foto'}</b><span>Klik, seret ke sini, atau tempel dari papan klip</span>
				<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={sibuk} onchange={(e) => unggah(e.currentTarget.files?.[0])} />
			</label>
			{#if galat}<p class="galat" role="alert">{galat}</p>{/if}
			<form class="tautan" onsubmit={(e) => { e.preventDefault(); const u = gambarAman(tautan); if (u) pakai(u); else galat = 'Tautan gambar belum benar.'; }}><input aria-label="Tautan gambar" placeholder="Atau tempel tautan gambar https://…" bind:value={tautan} /><button type="submit">Pakai</button></form>
			{#each kelompok as k (k.nama)}{#if k.isi.length}<h3>{k.nama}</h3><div class="kisi">{#each k.isi as u (u)}<button type="button" aria-label="Pakai gambar ini" onclick={() => pakai(u)}><img src={u} alt="" loading="lazy" /></button>{/each}</div>{/if}{/each}
		</div>
	</div>
</div>

<style>
	.latar { position: fixed; inset: 0; z-index: 90; background: rgb(20 24 22/.5); display: grid; place-items: center; padding: 16px; }
	.kotak { width: min(680px, 100%); max-height: min(720px, 92dvh); background: #fff; color: #1b1f1d; border-radius: 16px; display: flex; flex-direction: column; overflow: hidden; }
	header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #e6e8e4; } h2 { font-size: 16px; font-weight: 700; } header button { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 8px; } header button:hover { background: #eff1ed; }
	.isi { padding: 20px; overflow: auto; display: grid; gap: 14px; }
	.unggah { display: grid; justify-items: center; gap: 4px; padding: 26px; border: 1.5px dashed #b9c0b9; border-radius: 12px; background: #f7f8f5; text-align: center; font-size: 13px; color: #59615c; } .unggah b { color: #1b1f1d; font-size: 14px; } .unggah.diatas, .unggah:focus-within { border-color: #2f6fed; background: #eef3fe; } .unggah input { position: absolute; opacity: 0; width: 1px; height: 1px; }
	.galat { color: #96281b; font-size: 13px; font-weight: 600; } h3 { font-size: 13px; font-weight: 700; margin-top: 4px; }
	.tautan { display: flex; gap: 8px; } .tautan input { flex: 1; min-width: 0; border: 1px solid #d9dcd7; border-radius: 9px; padding: 10px 12px; font-size: 13px; } .tautan button { padding: 0 18px; border-radius: 9px; background: #1b1f1d; color: #fff; font-weight: 600; font-size: 13px; }
	.kisi { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; } .kisi button { aspect-ratio: 1; border-radius: 10px; overflow: hidden; border: 1px solid #e3e5e1; background: #f6f7f4; } .kisi button:hover { outline: 2px solid #2f6fed; } .kisi img { width: 100%; height: 100%; object-fit: cover; }
</style>
