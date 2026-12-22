<script>
	/** Jendela pilih gambar: unggah, foto yang pernah dipakai, foto produk, atau tempel tautan. */
	import X from 'lucide-svelte/icons/x';
	import Upload from 'lucide-svelte/icons/upload';
	import Search from 'lucide-svelte/icons/search';
	import Check from 'lucide-svelte/icons/check';
	import { gambarAman } from '../alat.js';
	import { FOTO, keInggris, urlFoto } from '../foto.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, pilih: (url: any) => void, tutup: () => void, banyak?: boolean }} banyak = boleh memilih beberapa sekaligus */
	let { ed, pilih, tutup, banyak = false } = $props();
	let sibuk = $state(false);
	let galat = $state('');
	let tautan = $state('');
	let diatas = $state(false);

	const riwayat = () => { try { return /** @type {string[]} */ (JSON.parse(localStorage.getItem('lp_foto') || '[]')); } catch { return []; } };
	const dariHalaman = [...new Set(JSON.stringify(ed.dok.bagian).match(/"(?:src|gambar|foto|sampul)":"[^"]+"/g) || [])].map((x) => x.split('":"')[1].slice(0, -1)).filter((x) => !x.startsWith('/lp-contoh/'));
	const milik = [...new Set([...riwayat(), ...dariHalaman])].filter((x) => !x.startsWith('/lp-foto/')).slice(0, 48);
	const fotoProduk = [...new Set(ed.produk.map((p) => p.foto).filter(Boolean))].slice(0, 60);
	let tab = $state('galeri');
	let cari = $state('');
	let terpilih = $state(/** @type {string[]} */ ([]));
	const saring = $derived(Object.entries(FOTO).map(([n, d]) => /** @type {[string, string[]]} */ ([n, d.filter((x) => !cari.trim() || `${n} ${x.replace(/-/g, ' ')}`.toLowerCase().includes(cari.toLowerCase().trim()))])).filter(([, d]) => d.length));

	const pakai = (/** @type {string} */ url) => {
		if (banyak) { terpilih = terpilih.includes(url) ? terpilih.filter((x) => x !== url) : [...terpilih, url]; return; }
		pilih(url); tutup();
	};

	/**
	 * Openverse: jutaan foto bebas pakai. Hanya CC0 dan domain publik yang dicari, jadi tidak perlu mencantumkan nama fotografer.
	 * Dipanggil dari browser karena batas pemakaiannya dihitung per alamat internet.
	 * @type {{ id: string, title: string }[]}
	 */
	let hasil = $state([]);
	let halamanKe = $state(1);
	let lagi = $state(false);
	let mencari = $state(false);
	let pesanCari = $state('');
	async function cariDaring(ke = 1) {
		if (!cari.trim()) return;
		mencari = true; pesanCari = '';
		try {
			const r = await fetch(`https://api.openverse.org/v1/images/?${new URLSearchParams({ q: keInggris(cari), license: 'cc0,pdm', page_size: '20', page: String(ke), mature: 'false' })}`);
			if (r.status === 429) throw new Error('Pencarian foto sedang penuh. Coba lagi nanti, atau pakai foto pilihan di atas.');
			if (!r.ok) throw new Error('Pencarian foto sedang tidak bisa dibuka.');
			const h = await r.json();
			const baru = h.results.filter((/** @type {any} */ x) => /^[\w-]{36}$/.test(x.id)).map((/** @type {any} */ x) => ({ id: x.id, title: String(x.title || '') }));
			hasil = ke === 1 ? baru : [...hasil, ...baru.filter((/** @type {any} */ x) => !hasil.some((y) => y.id === x.id))];
			halamanKe = ke; lagi = ke < h.page_count;
			if (!hasil.length) pesanCari = 'Tidak ada foto yang cocok. Coba kata lain yang lebih umum.';
		} catch (e) { pesanCari = e instanceof TypeError ? 'Tidak tersambung ke perpustakaan foto.' : /** @type {Error} */ (e).message; }
		mencari = false;
	}
	const thumb = (/** @type {string} */ id, penuh = false) => `https://api.openverse.org/v1/images/${id}/thumb/${penuh ? '?full_size=true&compressed=true' : ''}`;
	/** Foto daring disalin ke penyimpanan sendiri supaya halaman tidak bergantung pada situs lain. @param {string} id */
	async function ambilDaring(id) {
		if (sibuk) return;
		sibuk = true; galat = '';
		try {
			const r = await fetch(thumb(id, true));
			if (!r.ok) throw new Error();
			const b = await r.blob();
			sibuk = false;
			await unggah(new File([b], 'foto', { type: b.type }));
		} catch { galat = 'Foto itu gagal diambil. Coba foto lain.'; sibuk = false; }
	}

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
	async function unggahSemua(/** @type {FileList | null | undefined} */ d) { for (const f of [...(d || [])].slice(0, banyak ? 12 : 1)) await unggah(f); }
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
		<div class="tab" role="tablist">{#each [['galeri', 'Foto gratis'], ['unggah', 'Unggah'], ['milik', 'Foto saya'], ['produk', 'Foto produk']] as [k, n] (k)}<button type="button" role="tab" aria-selected={tab === k} class:aktif={tab === k} onclick={() => (tab = k)}>{n}</button>{/each}</div>
		<div class="isi">
			{#if tab === 'galeri'}
				<form class="cari" onsubmit={(e) => { e.preventDefault(); cariDaring(); }}><Search size={16} /><input aria-label="Cari foto" placeholder="Cari foto, mis. kopi, batik, sepatu" bind:value={cari} /><button type="submit" disabled={mencari || !cari.trim()}>{mencari ? 'Mencari…' : 'Cari'}</button></form>
				{#if galat}<p class="galat" role="alert">{galat}</p>{/if}
				{#if hasil.length || pesanCari}<h3>Hasil pencarian daring</h3>{#if pesanCari}<p class="info">{pesanCari}</p>{/if}
					<div class="kisi">{#each hasil as h (h.id)}<button type="button" disabled={sibuk} title={h.title} aria-label="Pakai foto {h.title}" onclick={() => ambilDaring(h.id)}><img src={thumb(h.id)} alt="" loading="lazy" /></button>{/each}</div>
					{#if sibuk}<p class="info">Menyalin foto…</p>{/if}{#if lagi}<button type="button" class="lagi" disabled={mencari} onclick={() => cariDaring(halamanKe + 1)}>Tampilkan lagi</button>{/if}{/if}
				{#each saring as [n, d] (n)}<h3>{n}</h3>{@render kisi(d.map((x) => urlFoto(x)))}{/each}
				{#if !saring.length && !hasil.length && !pesanCari}<p class="info">Tidak ada di foto pilihan. Tekan Cari untuk mencari di perpustakaan daring.</p>{/if}
			{:else if tab === 'unggah'}
			<label class="unggah" class:diatas ondragover={(e) => { e.preventDefault(); diatas = true; }} ondragleave={() => (diatas = false)} ondrop={(e) => { e.preventDefault(); diatas = false; unggahSemua(e.dataTransfer?.files); }}>
				<Upload size={20} /><b>{sibuk ? 'Mengunggah…' : 'Unggah foto'}</b><span>Klik, seret ke sini, atau tempel dari papan klip</span>
				<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple={banyak} disabled={sibuk} onchange={(e) => unggahSemua(e.currentTarget.files)} />
			</label>
			{#if galat}<p class="galat" role="alert">{galat}</p>{/if}
			<form class="tautan" onsubmit={(e) => { e.preventDefault(); const u = gambarAman(tautan); if (u) pakai(u); else galat = 'Tautan gambar belum benar.'; }}><input aria-label="Tautan gambar" placeholder="Atau tempel tautan gambar https://…" bind:value={tautan} /><button type="submit">Pakai</button></form>
			{:else if tab === 'milik'}{#if milik.length}{@render kisi(milik)}{:else}<p class="info">Foto yang pernah kamu unggah akan muncul di sini.</p>{/if}
			{:else}{#if fotoProduk.length}{@render kisi(fotoProduk)}{:else}<p class="info">Belum ada produk yang punya foto.</p>{/if}{/if}
		</div>
		{#if banyak}<footer><span>{terpilih.length} foto dipilih</span><button type="button" disabled={!terpilih.length} onclick={() => { pilih(terpilih); tutup(); }}>Tambahkan</button></footer>{/if}
	</div>
</div>

{#snippet kisi(/** @type {string[]} */ d)}<div class="kisi">{#each d as u (u)}<button type="button" class:aktif={terpilih.includes(u)} aria-pressed={banyak ? terpilih.includes(u) : undefined} aria-label="Pakai foto {u.split('/').pop()?.replace('.webp', '')}" onclick={() => pakai(u)}><img src={u.startsWith('/lp-foto/') ? u.replace('.webp', '-k.webp') : u} alt="" loading="lazy" />{#if terpilih.includes(u)}<i><Check size={15} /></i>{/if}</button>{/each}</div>{/snippet}

<style>
	.latar { position: fixed; inset: 0; z-index: 90; background: rgb(20 24 22/.5); display: grid; place-items: center; padding: 16px; }
	.kotak { width: min(860px, 100%); height: min(760px, 92dvh); background: #fff; color: #1b1f1d; border-radius: 16px; display: flex; flex-direction: column; overflow: hidden; }
	header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #e6e8e4; } h2 { font-size: 16px; font-weight: 700; } header button { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 8px; } header button:hover { background: #eff1ed; }
	.isi { padding: 18px 20px; overflow: auto; display: grid; gap: 14px; align-content: start; flex: 1; }
	.tab { display: flex; gap: 22px; padding: 0 20px; border-bottom: 1px solid #e6e8e4; overflow-x: auto; flex: none; } .tab button { padding: 12px 0; font-size: 13.5px; font-weight: 600; color: #6c746f; border-bottom: 2px solid transparent; white-space: nowrap; } .tab .aktif { color: #1b1f1d; border-color: #1b1f1d; }
	.cari { display: flex; align-items: center; gap: 10px; border: 1px solid #d0d4ce; border-radius: 11px; padding: 4px 4px 4px 14px; } .cari:focus-within { border-color: #2f6fed; } .cari input { flex: 1; min-width: 0; font-size: 14px; padding: 8px 0; outline: none; background: none; } .cari button, footer button { background: #1d4d40; color: #fff; font-weight: 600; font-size: 13px; padding: 9px 18px; border-radius: 8px; } button:disabled { opacity: .45; } .info { font-size: 13px; color: #59615c; } .lagi { justify-self: center; border: 1px solid #d9dcd7; padding: 9px 18px; border-radius: 9px; font-weight: 600; font-size: 13px; }
	footer { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; border-top: 1px solid #e6e8e4; font-size: 13px; font-weight: 600; }
	.unggah { display: grid; justify-items: center; gap: 4px; padding: 26px; border: 1.5px dashed #b9c0b9; border-radius: 12px; background: #f7f8f5; text-align: center; font-size: 13px; color: #59615c; } .unggah b { color: #1b1f1d; font-size: 14px; } .unggah.diatas, .unggah:focus-within { border-color: #2f6fed; background: #eef3fe; } .unggah input { position: absolute; opacity: 0; width: 1px; height: 1px; }
	.galat { color: #96281b; font-size: 13px; font-weight: 600; } h3 { font-size: 13px; font-weight: 700; margin-top: 4px; }
	.tautan { display: flex; gap: 8px; } .tautan input { flex: 1; min-width: 0; border: 1px solid #d9dcd7; border-radius: 9px; padding: 10px 12px; font-size: 13px; } .tautan button { padding: 0 18px; border-radius: 9px; background: #1b1f1d; color: #fff; font-weight: 600; font-size: 13px; }
	.kisi { display: grid; grid-template-columns: repeat(auto-fill, minmax(136px, 1fr)); gap: 8px; } .kisi button { position: relative; aspect-ratio: 4/3; border-radius: 10px; overflow: hidden; border: 1px solid #e3e5e1; background: #f6f7f4; } .kisi button:hover { outline: 2px solid #2f6fed; } .kisi .aktif { outline: 3px solid #2f6fed; } .kisi i { position: absolute; top: 7px; right: 7px; width: 24px; height: 24px; display: grid; place-items: center; background: #2f6fed; color: #fff; border-radius: 50%; } .kisi img { width: 100%; height: 100%; object-fit: cover; }
</style>
