<script>
	/** Buat halaman dari cerita usaha: pilih produk, ceritakan, lalu AI memilih template dan menulis isinya. */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ArrowLeft from 'lucide-svelte/icons/arrow-left';
	import X from 'lucide-svelte/icons/x';
	import Check from 'lucide-svelte/icons/check';
	import Bicara from './editor/Bicara.svelte';
	import { rupiah } from './alat.js';

	/** @type {{ template?: { kunci: string, nama: string } | null, kembali: () => void, tutup: () => void, pakaiTemplate: (kunci: string) => void }} */
	let { template = null, kembali, tutup, pakaiTemplate } = $props();
	const alamat = `/ecommerce/${page.params.slug}/landing-page/buat-ai`;
	let cerita = $state('');
	let produk = $state(/** @type {any[]} */ ([]));
	let pilih = $state(/** @type {string[]} */ ([]));
	let cari = $state('');
	let muat = $state('Memuat produk…');
	/** 0 = mengisi, 1 = memilih template, 2 = menulis isi */
	let langkah = $state(0);
	let galat = $state('');
	/** @type {{ template: string, nama: string, animasi: string, judul: string } | null} */
	let hasil = $state(null);
	const tampil = $derived(produk.filter((p) => !cari.trim() || p.nama.toLowerCase().includes(cari.trim().toLowerCase())));
	const siap = $derived(cerita.trim().length >= 8 || pilih.length > 0);

	const minta = async (/** @type {any} */ isi) => {
		try { return await (await fetch(alamat, isi && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(isi) })).json(); } catch { return { success: false, pesan: 'Tidak tersambung. Coba lagi.' }; }
	};
	$effect(() => { minta(null).then((h) => { produk = h.success ? h.data.produk : []; muat = h.success ? '' : h.pesan; }); });

	async function buat() {
		galat = '';
		const isi = { cerita, produk: pilih };
		if (template) hasil = { template: template.kunci, nama: template.nama, animasi: 'elegan', judul: '' };
		else if (!hasil) {
			langkah = 1;
			const h = await minta({ ...isi, langkah: 'pilih' });
			if (!h.success) { galat = h.pesan; langkah = 0; return; }
			hasil = h.data;
		}
		langkah = 2;
		const h = await minta({ ...isi, langkah: 'tulis', template: hasil?.template, animasi: hasil?.animasi, judul: hasil?.judul });
		if (!h.success) { galat = h.pesan; langkah = 0; return; }
		await goto(h.data.buka);
	}
</script>

<div class="buat">
	<header><button type="button" class="ik" aria-label="Kembali ke daftar" disabled={langkah > 0} onclick={kembali}><ArrowLeft size={18} /></button><h2>{template ? `Isi "${template.nama}" dengan AI` : 'Buatkan dengan AI'}</h2><button type="button" class="ik" aria-label="Tutup" disabled={langkah > 0} onclick={tutup}><X size={18} /></button></header>
	{#if langkah}
		<div class="jalan" role="status">
			{#if !template}<p class:selesai={langkah > 1}><span>{#if langkah > 1}<Check size={15} />{/if}</span>{langkah > 1 ? `Template dipilih: ${hasil?.nama}` : 'Memilih template yang cocok…'}</p>{/if}
			<p class:nanti={langkah < 2}><span></span>{langkah < 2 ? 'Menulis isinya' : 'Mengisi harga dan foto produk, lalu menulis isinya…'}</p>
			<small>Biasanya selesai kurang dari satu menit. Jangan tutup jendela ini.</small>
		</div>
	{:else}
		<form onsubmit={(e) => { e.preventDefault(); if (siap) buat(); }}>
			<div class="dua">
				<div class="kol">
					<label for="cerita">Ceritakan usahamu</label>
					<!-- svelte-ignore a11y_autofocus -->
					<textarea id="cerita" autofocus maxlength="1500" placeholder="Jual roti sourdough rumahan di Cirebon. Dipanggang tiap pagi, bisa dipesan lewat WhatsApp sehari sebelumnya. Pembelinya kebanyakan ibu muda dan kantor." bind:value={cerita} oninput={() => (hasil = null)}></textarea>
					<div class="suara"><Bicara nilai={cerita} ubah={(v) => { cerita = v.slice(0, 1500); hasil = null; }} /></div>
					<p class="kecil">Makin jelas makin bagus: apa yang dijual, siapa pembelinya, apa bedanya, dan bagaimana cara pesannya. AI tidak akan mengarang harga, izin, atau ulasan.</p>
				</div>
				<div class="kol">
					<div class="atas"><b>Produk di halaman ini</b><span>{pilih.length ? `${pilih.length} dipilih` : 'boleh dikosongkan'}</span></div>
					{#if produk.length > 8}<input type="search" aria-label="Cari produk" placeholder="Cari produk" bind:value={cari} />{/if}
					<div class="produk">{#each tampil as p (p.id)}<label class:aktif={pilih.includes(p.id)}><input type="checkbox" checked={pilih.includes(p.id)} disabled={pilih.length >= 24 && !pilih.includes(p.id)} onchange={() => { pilih = pilih.includes(p.id) ? pilih.filter((x) => x !== p.id) : [...pilih, p.id]; hasil = null; }} />{#if p.foto}<img src={p.foto} alt="" loading="lazy" />{:else}<i></i>{/if}<span>{p.nama}<small>{rupiah(p.hargaJual)}</small></span></label>{:else}<p class="kecil">{muat || (cari ? 'Tidak ada produk dengan nama itu.' : 'Belum ada produk aktif. Halaman tetap bisa dibuat dari ceritamu.')}</p>{/each}</div>
				</div>
			</div>
			<footer>
				{#if galat}<p class="galat" role="alert">{galat}{#if hasil}<button type="button" onclick={() => pakaiTemplate(hasil?.template || '')}>Pakai template {hasil.nama} tanpa AI</button>{/if}</p>{/if}
				<small>Cerita, nama usaha, serta nama dan harga produk dikirim ke layanan AI untuk diproses.</small>
				<button class="utama" disabled={!siap}>{galat ? 'Coba lagi' : 'Buatkan halaman'}</button>
			</footer>
		</form>
	{/if}
</div>

<style>
	.buat { position: absolute; inset: 0; background: inherit; display: flex; flex-direction: column; } header { display: flex; align-items: center; gap: 10px; padding: 10px 20px; border-bottom: 1px solid var(--garis); flex: none; } h2 { flex: 1; font-size: 17px; font-weight: 700; }
	.ik { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 9px; color: var(--redup); } button:disabled { opacity: .4; } button:focus-visible { outline: 2px solid #2f6fed; outline-offset: 2px; }
	form { flex: 1; min-height: 0; display: flex; flex-direction: column; } .dua { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template-columns: 1.1fr 1fr; gap: 32px; padding: 24px 28px; } .kol { display: flex; flex-direction: column; gap: 10px; min-height: 0; } label[for], b { font-size: 14px; font-weight: 700; }
	textarea, input[type='search'] { width: 100%; border: 1px solid var(--garis); border-radius: 11px; padding: 13px 15px; font-size: 15px; line-height: 1.55; background: transparent; color: inherit; } textarea { flex: 1; min-height: 190px; resize: none; } input[type='search'] { padding: 9px 13px; font-size: 14px; } :is(textarea, input[type='search']):focus { border-color: #2f6fed; outline: 1px solid #2f6fed; } ::placeholder { color: var(--redup); opacity: .8; }
	.suara { display: flex; align-items: center; gap: 10px; } .suara:empty { display: none; } .kecil, small { font-size: 12.5px; color: var(--redup); line-height: 1.5; } .atas { display: flex; justify-content: space-between; align-items: baseline; font-size: 12.5px; color: var(--redup); } .atas b { color: inherit; filter: none; }
	.produk { flex: 1; overflow: auto; display: grid; gap: 6px; align-content: start; min-height: 120px; } .produk label { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border: 1px solid var(--garis); border-radius: 10px; font-size: 13.5px; font-weight: 600; cursor: pointer; } .produk .aktif { border-color: #1d4d40; box-shadow: inset 0 0 0 1px #1d4d40; } .produk img, .produk i { width: 42px; height: 42px; border-radius: 7px; object-fit: cover; background: rgb(128 140 132/.18); flex: none; } .produk span { min-width: 0; overflow-wrap: anywhere; } .produk small { display: block; font-weight: 500; }
	footer { display: flex; align-items: center; gap: 12px; padding: 12px 28px; border-top: 1px solid var(--garis); flex-wrap: wrap; } footer small { flex: 1; min-width: 200px; } .utama { min-height: 44px; padding: 0 22px; border-radius: 9px; background: #1d4d40; color: #fff; font-weight: 600; font-size: 14px; } .utama:hover:not(:disabled) { background: #163c32; } .galat { width: 100%; color: #b3261e; font-size: 13.5px; font-weight: 600; } .galat button { margin-left: 10px; text-decoration: underline; text-underline-offset: 3px; }
	.jalan { flex: 1; display: grid; align-content: center; justify-content: center; gap: 16px; padding: 30px; font-size: 16px; font-weight: 600; } .jalan p { display: flex; align-items: center; gap: 13px; } .jalan span { width: 24px; height: 24px; border-radius: 50%; border: 3px solid var(--garis); border-top-color: #1d4d40; animation: putar .9s linear infinite; display: grid; place-items: center; flex: none; } .jalan .selesai span { animation: none; border: 0; background: #1d4d40; color: #fff; } .jalan .nanti { opacity: .45; } .jalan .nanti span { animation: none; border-top-color: var(--garis); } @keyframes putar { to { transform: rotate(360deg); } }
	@media (prefers-reduced-motion: reduce) { .jalan span { animation-duration: 4s; } }
	@media (max-width: 760px) { .dua { grid-template-columns: 1fr; gap: 22px; padding: 18px 16px; align-content: start; } textarea { min-height: 150px; font-size: 16px; flex: none; height: 170px; } .produk { max-height: 300px; } header { padding: 8px; } footer { padding: 10px 16px; } .utama { width: 100%; } }
</style>
