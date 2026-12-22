<script>
	/** Panel Asisten: tulis atau ucapkan perintah, halamannya berubah, dan bisa dibatalkan sekali klik. */
	import { tick } from 'svelte';
	import Bicara from './Bicara.svelte';
	import Kirim from 'lucide-svelte/icons/arrow-up';
	import Undo from 'lucide-svelte/icons/undo-2';
	import { ELEMEN } from '../model.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, putar: () => void, baru?: boolean }} baru = halaman ini baru saja dibuat AI */
	let { ed, putar, baru = false } = $props();
	let tulis = $state('');
	/** @type {HTMLElement} */ let daftar;
	const sibuk = $derived(ed.obrolan.some((x) => x.status === 'tunggu'));
	const t = $derived(ed.terpilih);
	const dipilih = $derived(t ? (t.jenis === 'e' ? ELEMEN[t.e.jenis].label : t.jenis === 'k' ? 'Kolom' : t.b.nama || 'Section') : '');
	const CONTOH = ['Bikin lebih mewah, warnanya hijau tua', 'Tambah pengumuman promo Lebaran di paling atas', 'Singkatkan tulisan di pembuka', 'Tambah tanya jawab soal cara pesan', 'Beri animasi yang tenang', 'Pindahkan harga ke atas'];

	async function kirim(/** @type {string} */ v) {
		const p = v.trim();
		if (p.length < 3 || sibuk) return;
		tulis = '';
		const kerja = ed.perintahkan(p);
		await tick(); daftar?.scrollTo({ top: daftar.scrollHeight });
		const h = await kerja;
		await tick(); daftar?.scrollTo({ top: daftar.scrollHeight, behavior: 'smooth' });
		if (h.status !== 'jadi') { tulis ||= p; return; }
		if (h.gerak) putar();
		else { const id = h.ubahan.find((/** @type {any} */ x) => x.id && ed.cari(x.id))?.id; if (id) ed.pilihId(id); }
	}
</script>

<div class="asisten">
	<div class="obrol" bind:this={daftar} aria-live="polite">
		{#if !ed.obrolan.length}
			{#if baru}<div class="kabar"><b>Halamanmu sudah jadi</b><p>Harga, produk, dan alamat diambil dari BizGrow. Tulisannya dibuat AI dari ceritamu, jadi baca ulang dulu. Yang belum diketahui, misalnya jam buka, masih berisi contoh dan akan diingatkan sebelum terbit.</p></div>{/if}
			<h3>Mau diubah bagaimana?</h3>
			<p class="bantu">Tulis seperti menyuruh orang. Semua perubahan bisa dibatalkan.</p>
			<div class="contoh">{#each CONTOH as c (c)}<button type="button" disabled={sibuk} onclick={() => kirim(c)}>{c}</button>{/each}</div>
		{/if}
		{#each ed.obrolan as o, i (i)}
			<p class="aku">{o.perintah}</p>
			{#if o.status === 'tunggu'}<p class="tunggu">Sedang mengubah halaman…</p>
			{:else if o.status === 'gagal'}<p class="gagal" role="alert">{o.pesan}</p>
			{:else}
				<div class="jawab"><p>{o.ringkas}</p>
					{#if o.ubahan.length}<ul>{#each o.ubahan.slice(0, 8) as u, j (j)}<li>{#if u.id && ed.cari(u.id)}<button type="button" onclick={() => ed.pilihId(u.id)}>{u.teks}</button>{:else}{u.teks}{/if}</li>{/each}{#if o.ubahan.length > 8}<li>dan {o.ubahan.length - 8} lainnya</li>{/if}</ul>{/if}
					{#each o.catatan as c (c)}<p class="catat">{c}</p>{/each}
					{#if o.tanya}<p class="tanya">{o.tanya}</p>{/if}
					{#if o.ubahan.length && o.langkah === ed.langkah}<button type="button" class="batal" onclick={() => { ed.batal(); o.dibatalkan = true; }}><Undo size={14} />Batalkan perubahan ini</button>{:else if o.dibatalkan}<small>Dibatalkan</small>{/if}
				</div>
			{/if}
		{/each}
	</div>
	<form onsubmit={(e) => { e.preventDefault(); kirim(tulis); }}>
		{#if dipilih}<span class="pilih">Dipilih: {dipilih}</span>{/if}
		<textarea rows="3" maxlength="1200" aria-label="Perintah untuk asisten" placeholder="mis. ganti warnanya jadi krem dan judulnya lebih besar" bind:value={tulis} onkeydown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); kirim(tulis); } }}></textarea>
		<div class="bawah"><Bicara nilai={tulis} ubah={(v) => (tulis = v)} mati={sibuk} /><button class="kirim" aria-label="Kirim perintah" disabled={sibuk || tulis.trim().length < 3}><Kirim size={18} /></button></div>
	</form>
	<p class="kaki">Isi halaman dan daftar produkmu dikirim ke layanan AI untuk diproses. Nomor telepon tidak ikut.</p>
</div>

<style>
	.asisten { display: flex; flex-direction: column; height: 100%; min-height: 300px; } .obrol { flex: 1; overflow: auto; display: flex; flex-direction: column; gap: 10px; padding-bottom: 14px; font-size: 13px; line-height: 1.5; }
	h3 { font-size: 15px; font-weight: 700; } .bantu { color: #59615c; font-size: 12.5px; } button:focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; } button:disabled { opacity: .4; }
	.kabar { background: #edf3ef; border-radius: 11px; padding: 12px 14px; margin-bottom: 8px; } .kabar p { margin-top: 4px; font-size: 12.5px; }
	.contoh { display: grid; gap: 6px; margin-top: 4px; } .contoh button { text-align: left; border: 1px solid #dfe2dd; border-radius: 9px; padding: 9px 12px; font-size: 13px; } .contoh button:hover:not(:disabled) { border-color: #2f6fed; color: #1d4fb8; }
	.aku { align-self: flex-end; max-width: 90%; background: #1b1f1d; color: #fff; border-radius: 13px 13px 3px 13px; padding: 9px 13px; overflow-wrap: anywhere; } .tunggu { color: #59615c; animation: kedip 1.4s ease-in-out infinite; } @keyframes kedip { 50% { opacity: .45; } } @media (prefers-reduced-motion: reduce) { .tunggu { animation: none; } }
	.gagal { color: #96281b; font-weight: 600; } .jawab { display: grid; gap: 7px; } .jawab ul { margin: 0; padding: 0 0 0 17px; list-style: disc; font-size: 12.5px; color: #4d5551; display: grid; gap: 3px; } .jawab li button { text-align: left; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: #b9c1bb; } .jawab li button:hover { color: #1d4fb8; }
	.catat { background: #fdf0e4; color: #6d3d11; border-radius: 9px; padding: 8px 11px; font-size: 12.5px; } .tanya { font-weight: 600; } .batal { justify-self: start; display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; border: 1px solid #d9dcd7; border-radius: 8px; padding: 6px 11px; } .batal:hover { background: #f3f5f1; } small { color: #59615c; }
	form { border: 1px solid #cfd4ce; border-radius: 13px; padding: 10px; background: #fff; } form:focus-within { border-color: #2f6fed; } textarea { width: 100%; border: 0; outline: 0; resize: none; font-size: 13.5px; line-height: 1.45; padding: 0; background: none; box-shadow: none; } .pilih { display: inline-block; font-size: 11.5px; font-weight: 600; background: #e5edfd; color: #1d4fb8; padding: 3px 8px; border-radius: 6px; margin-bottom: 7px; }
	.bawah { display: flex; align-items: center; gap: 8px; } .kirim { margin-left: auto; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 9px; background: #1d4d40; color: #fff; } .kirim:hover:not(:disabled) { background: #163c32; } .kaki { font-size: 11.5px; color: #6c746f; line-height: 1.45; margin-top: 9px; }
	@media (max-width: 900px) { textarea { font-size: 16px; } .kaki { display: none; } }
</style>
