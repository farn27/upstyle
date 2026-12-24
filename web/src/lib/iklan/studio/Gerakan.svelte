<script>
	import Gerak from './Gerak.svelte';
	import { cahayaAsli } from './otomatis.js';
	import { kecilkan } from './kanvas.js';
	import { bahanProduk, benihDari } from './siapkan.js';
	import PilihFoto from './PilihFoto.svelte';
	/** Iklan bergerak dari satu foto, tulisannya diisi sendiri. */
	/** @type {{ data: any, g: import('./siapkan.js').Gerakan, kabar: (k: { pesan?: string, error?: string } | null) => void }} */
	let { data, g = $bindable(), kabar } = $props();
	let sibuk = $state(false), ke = 0;
	async function pakai(/** @type {HTMLImageElement} */ f, /** @type {any} */ i) {
		const ini = ++ke; sibuk = true; kabar(null);
		try { const b = await bahanProduk(cahayaAsli(kecilkan(f, 2200))); if (ini !== ke) return; g.produk = b.produk; g.foto = [b.dalam]; g.klip = null; g.warna = 0; if (i.produk) { g.naskah.nama = i.produk.nama; g.naskah.harga = i.produk.harga ? `Rp ${i.produk.harga.toLocaleString('id-ID')}` : ''; g.benih = benihDari(i.produk.nama); } } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); }
		if (ini === ke) sibuk = false;
	}
</script>

<div class="studio">
	<div class="kartu isi">
		{#if g.produk}{#key g.produk}<Gerak {data} bind:g {kabar} />{/key}{:else}<div class="awal"><h2>Iklan bergerak dari satu foto</h2><p>Pilih foto produkmu. Produknya dipisahkan dari latar, lalu bergerak bersama tulisan dan musik. Semuanya dikerjakan di perangkatmu.</p></div>{/if}
	</div>
	<div class="atur"><section class="kartu isi"><h2>Foto produk</h2><PilihFoto {data} onpilih={pakai} ket="Fotonya tetap di perangkatmu." />{#if sibuk}<p class="catat" aria-live="polite">Memisahkan produk dari latarnya. Pertama kali butuh beberapa detik lebih lama.</p>{/if}<p class="catat">Paling bagus: satu produk, terang, tidak terpotong, dan tidak buram.</p></section></div>
</div>

<style>.awal { display: grid; align-content: center; justify-items: center; text-align: center; gap: 8px; min-height: 320px; color: var(--pudar); } .awal h2 { font-size: 19px; color: var(--teks); } .awal p { max-width: 46ch; line-height: 1.6; font-size: 14.5px; }</style>
