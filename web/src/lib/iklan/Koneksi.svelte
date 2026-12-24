<script>
	import { enhance } from '$app/forms';
	import Unggah from 'lucide-svelte/icons/upload';
	import { PLATFORM } from './hitung.js';
	/** @type {{ data: any }} */
	let { data } = $props();
	let sibuk = $state(''), yakin = $state('');
	/** @type {(apa: string) => import('@sveltejs/kit').SubmitFunction} */
	const kirim = (apa) => () => { sibuk = apa; return async ({ update }) => { await update(); sibuk = ''; yakin = ''; window.scrollTo({ top: 0, behavior: 'smooth' }); }; };
	const lalu = (/** @type {number | null} */ t) => { if (!t) return 'belum pernah'; const m = Math.round((data.sekarang - t) / 60000); return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : m < 1440 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`; };
	const STATUS = /** @type {Record<string, string>} */ ({ AKTIF: 'Terhubung', PILIH: 'Pilih akun iklan', PUTUS: 'Terputus', LEPAS: 'Diputus, riwayat tersimpan', CSV: 'Dari berkas CSV' });
	const sisaHari = (/** @type {number} */ t) => Math.floor((t - data.sekarang) / 86400000);
</script>

{#if data.pilih}<section class="kartu"><h2>Pilih akun iklan {/** @type {any} */ (PLATFORM)[data.pilih.platform].nama}</h2>
	{#if data.pilih.galat}<p class="turun catat">{data.pilih.galat}</p>{:else if !data.pilih.akun.length}<p class="catat">Akun ini belum punya akun iklan. Buat dulu di pengelola iklannya, lalu hubungkan ulang.</p>
	{:else}<ul class="daftar">{#each data.pilih.akun as a (a.id)}<li class="akun"><div><b>{a.nama}</b><small>Nomor {a.id}{a.kenapa ? `. ${a.kenapa}` : ''}</small></div><form method="POST" action="?/akun&tab=koneksi" use:enhance={kirim(a.id)}><input type="hidden" name="platform" value={data.pilih.platform} /><input type="hidden" name="akun" value={a.id} /><button class="utama kecil" disabled={!a.bisa || !!sibuk}>{sibuk === a.id ? 'Menarik data…' : 'Pakai akun ini'}</button></form></li>{/each}</ul>{/if}
</section>{/if}

<div class="tiga">{#each data.koneksi as k (k.platform)}{@const p = /** @type {any} */ (PLATFORM)[k.platform]}<section class="kartu platform">
	<div><h2>{p.nama}</h2><p class="catat">{p.rinci}</p></div>
	<p class="nada" class:baik={k.status === 'AKTIF'} class:awas={k.status === 'PUTUS'} class:netral={!['AKTIF', 'PUTUS'].includes(k.status)}>{STATUS[k.status] || 'Belum terhubung'}</p>
	{#if k.akunNama}<p class="isi">{k.akunNama}<small>Data ditarik {lalu(k.sinkron)}</small></p>{/if}
	{#if k.galat}<p class="turun catat">{k.galat}</p>{/if}
	{#if k.status === 'AKTIF' && k.habis && sisaHari(k.habis) < 10}<p class="turun catat">Izinnya habis {sisaHari(k.habis) < 1 ? 'hari ini' : `${sisaHari(k.habis)} hari lagi`}. Hubungkan ulang supaya tidak terputus.</p>{/if}
	<div class="baris bawah">
		{#if !k.siap}<p class="catat">Belum diaktifkan di server. Pengelola aplikasi perlu mengisi kunci {p.nama} dan mendaftarkan alamat balik:<code>{data.balik[k.platform]}</code></p>
		{:else}
			{#if k.status === 'AKTIF'}<form method="POST" action="?/segarkan&tab=koneksi" use:enhance={kirim('s' + k.platform)}><input type="hidden" name="platform" value={k.platform} /><button class="biasa kecil" disabled={!!sibuk}>{sibuk === 's' + k.platform ? 'Menarik…' : 'Tarik data'}</button></form>{/if}
			<a class="{k.status === 'AKTIF' ? 'biasa' : 'utama'} kecil" href="/api/iklan/hubung/{k.platform}?unit={encodeURIComponent(data.unit.slug)}" data-sveltekit-reload>{k.status && k.status !== 'CSV' && k.status !== 'BARU' ? 'Hubungkan ulang' : 'Hubungkan'}</a>
		{/if}
		{#if ['AKTIF', 'PILIH', 'PUTUS'].includes(k.status)}{#if yakin === k.platform}<form method="POST" action="?/putus&tab=koneksi" use:enhance={kirim('p')} class="baris"><input type="hidden" name="platform" value={k.platform} /><button type="button" class="biasa kecil" onclick={() => (yakin = '')}>Batal</button><button class="bahaya kecil" disabled={!!sibuk}>Ya, putuskan</button></form>{:else}<button type="button" class="bahaya kecil" onclick={() => (yakin = k.platform)}>Putuskan</button>{/if}{/if}
	</div>
	{#if yakin === k.platform}<p class="catat">Izinnya dihapus dari server. Iklanmu tetap berjalan di {p.nama}, tetapi tidak lagi dijaga dari sini.</p>{/if}
</section>{/each}</div>

<section class="kartu"><h2>Belum bisa menghubungkan? Unggah laporannya</h2><p class="catat">Dari pengelola iklan, unduh laporan tingkat Kampanye dengan rincian per hari dalam format CSV. Mengunggah ulang tanggal yang sama akan mengganti, bukan menjumlahkan.</p>
	<form method="POST" action="?/csv&tab=koneksi" enctype="multipart/form-data" use:enhance={kirim('csv')} class="baris unggah"><select name="platform" aria-label="Platform">{#each Object.entries(PLATFORM) as [k, p] (k)}<option value={k}>{p.nama}</option>{/each}</select><input type="file" name="berkas" accept=".csv,text/csv,.tsv,.txt" required aria-label="Berkas CSV" /><button class="utama" disabled={!!sibuk}><Unggah size={15} />{sibuk === 'csv' ? 'Membaca…' : 'Unggah'}</button></form>
</section>
<section class="kartu"><h2>Yang kami simpan</h2><p class="catat">Izin ke akun iklan disimpan terenkripsi di server dan tidak pernah dikirim ke peramban. Kata sandi akun iklanmu tidak pernah kami lihat, karena kamu login langsung di Meta, TikTok, atau Google. Izinnya bisa dicabut kapan saja, dari sini maupun dari platformnya.</p></section>

<style>
	.tiga { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; } .platform { display: flex; flex-direction: column; gap: 10px; } .bawah { margin-top: auto; padding-top: 4px; } .isi { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; } small { display: block; font-size: 12.5px; font-weight: 400; color: var(--pudar); } code { display: block; margin-top: 6px; font-size: 12px; background: var(--redam); border: 1px solid var(--tepi); border-radius: 7px; padding: 6px 8px; overflow-wrap: anywhere; user-select: all; } .akun { display: flex; justify-content: space-between; gap: 14px; align-items: center; flex-wrap: wrap; } .akun b { font-size: 14px; } .unggah { margin-top: 13px; }
	@media (max-width: 1000px) { .tiga { grid-template-columns: minmax(0, 1fr); } }
</style>
