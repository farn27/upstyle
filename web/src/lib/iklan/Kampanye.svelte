<script>
	import { enhance } from '$app/forms';
	import Jeda from 'lucide-svelte/icons/pause';
	import Jalan from 'lucide-svelte/icons/play';
	import Tambah from 'lucide-svelte/icons/plus';
	import { angka, rupiah } from '$lib/landing/analisis/hitung.js';
	import { rapiKunci } from '$lib/landing/asal.js';
	import { PLATFORM } from './hitung.js';
	import Putusan from './Putusan.svelte';

	/** @type {{ data: any }} */
	let { data } = $props();
	const dasar = $derived(`/ecommerce/${data.unit.slug}/iklan`), semua = $derived(data.laba.baris.filter((/** @type {any} */ b) => b.id && b.status !== 'HILANG'));
	let cari = $state(''), status = $state('');
	const tampil = $derived(semua.filter((/** @type {any} */ b) => (!status || b.status === status) && b.nama.toLowerCase().includes(cari.trim().toLowerCase())));
	const batas = $derived(data.setelan.batasHarian), pakai = $derived(data.aktif.total), meta = $derived(data.koneksi.some((/** @type {any} */ k) => k.platform === 'meta' && k.status === 'AKTIF'));
	/** @type {HTMLDialogElement} */ let dialog;
	let buka = $state(/** @type {{ b: any, apa: 'jeda' | 'aktif' | 'anggaran' | 'kaitkan' } | null} */ (null));
	let nilai = $state(0), yakin = $state(false), sibuk = $state(false), utm = $state(''), produk = $state('');
	const tanya = (/** @type {any} */ b, /** @type {any} */ apa) => { buka = { b, apa }; nilai = b.anggaran || 0; yakin = false; utm = b.utm || ''; produk = b.produkId || ''; dialog.showModal(); };
	const naik = $derived(buka?.apa === 'anggaran' && buka.b.anggaran ? (nilai / buka.b.anggaran - 1) * 100 : 0), besar = $derived(naik > data.setelan.batasNaik + 0.01);
	const jadi = $derived(!buka ? 0 : buka.apa === 'aktif' ? pakai + (buka.b.anggaran || 0) : buka.apa === 'anggaran' && buka.b.status === 'AKTIF' ? pakai - (buka.b.anggaran || 0) + (Number(nilai) || 0) : pakai);
	/** @type {import('@sveltejs/kit').SubmitFunction} */
	const kirim = () => { sibuk = true; return async ({ update }) => { await update({ reset: false }); sibuk = false; dialog.close(); window.scrollTo({ top: 0, behavior: 'smooth' }); }; };
	const KET = /** @type {Record<string, string>} */ ({ total: 'anggaran total', banyak: 'diatur per set iklan' });
</script>

<section class="kartu batas">
	<div><h2>Anggaran harian yang sedang aktif</h2><p class="besar">{rupiah(pakai)}{#if batas != null}<span>&nbsp;dari batas {rupiah(batas)}</span>{/if}</p>{#if data.aktif.takDiketahui}<p class="catat">{data.aktif.takDiketahui} iklan aktif tidak ikut terhitung karena anggarannya diatur di platform.</p>{/if}</div>
	{#if batas != null}<div class="jalur" role="meter" aria-label="Pemakaian batas harian" aria-valuemin="0" aria-valuemax={batas} aria-valuenow={Math.min(pakai, batas)}><i style="width:{Math.min(100, (pakai / batas) * 100)}%" class:lewat={pakai > batas}></i></div>{:else}<p class="kabar"><span>Batas harian belum ditetapkan, jadi mengaktifkan iklan dan menaikkan anggaran masih dikunci. <a href="{dasar}?tab=autopilot">Tetapkan batas</a></span></p>{/if}
</section>

<div class="baris"><input type="search" placeholder="Cari nama iklan" aria-label="Cari nama iklan" bind:value={cari} /><select aria-label="Status" bind:value={status}><option value="">Semua status</option><option value="AKTIF">Aktif</option><option value="JEDA">Dijeda</option><option value="CSV">Dari CSV</option></select>
	{#if meta}<a class="utama kanan" href="{dasar}/buat"><Tambah size={16} />Buat iklan Meta</a>{/if}</div>

{#if !semua.length}
	<section class="kartu hampa"><h2>Belum ada iklan</h2><p>Hubungkan akun iklan supaya semua iklanmu muncul dan bisa dikendalikan dari sini.</p><a class="utama" href="{dasar}?tab=koneksi">Buka Koneksi</a></section>
{:else}
	<section class="kartu"><p class="catat">Hasil {data.rentang.hari} hari terakhir. Setiap perubahan dicatat di Riwayat.</p>
		<ul class="daftar">{#each tampil as b (b.id)}<li class="iklan">
			<div class="ket"><b>{b.nama}</b><small>{/** @type {any} */ (PLATFORM)[b.platform]?.nama}, kode promo {b.utm || '–'}{b.produkId ? `, ${data.produk.find((/** @type {any} */ p) => p.id === b.produkId)?.nama || 'produk terkait'}` : ''}</small></div>
			<div class="st"><span class="nada" class:baik={b.status === 'AKTIF'} class:netral={b.status !== 'AKTIF'}>{#if b.status === 'AKTIF'}<Jalan size={13} />Aktif{:else if b.status === 'JEDA'}<Jeda size={13} />Dijeda{:else}Dari CSV{/if}</span>{#if b.dijedaOleh === 'autopilot'}<small>oleh Autopilot</small>{/if}</div>
			<div class="ang"><b>{b.anggaran ? rupiah(b.anggaran) : '–'}</b><small>{b.anggaran && b.bisaAnggaran ? 'per hari' : KET[b.anggaranDi] || 'per hari'}</small></div>
			<div class="hsl"><b class:naik={b.modalLengkap && b.laba > 0} class:turun={b.modalLengkap && b.laba < 0}>{b.modalLengkap ? rupiah(b.laba) : '–'}</b><Putusan p={b.putusan} /></div>
			<div class="aksi">{#if b.bisaKendali}{#if b.status === 'AKTIF'}<button type="button" class="biasa kecil" onclick={() => tanya(b, 'jeda')}>Jeda</button>{:else}<button type="button" class="biasa kecil" disabled={batas == null || !b.anggaran} onclick={() => tanya(b, 'aktif')}>Aktifkan</button>{/if}{#if b.bisaAnggaran}<button type="button" class="biasa kecil" onclick={() => tanya(b, 'anggaran')}>Anggaran</button>{/if}{/if}<button type="button" class="biasa kecil" onclick={() => tanya(b, 'kaitkan')}>Kaitkan</button></div>
		</li>{:else}<li class="catat">Tidak ada yang cocok.</li>{/each}</ul>
	</section>
{/if}

<dialog bind:this={dialog} aria-labelledby="jd" onclose={() => (buka = null)}>
	{#if buka}<form method="POST" action="?/{buka.apa === 'kaitkan' ? 'kaitkan' : 'ubah'}&tab=kampanye" use:enhance={kirim}>
		<input type="hidden" name="id" value={buka.b.id} /><input type="hidden" name="aksi" value={buka.apa} />
		{#if buka.apa === 'jeda'}<h2 id="jd">Jeda {buka.b.nama}?</h2><p>Iklannya berhenti tayang dan tidak lagi memakai uang. Kamu bisa mengaktifkannya lagi kapan saja.</p>
		{:else if buka.apa === 'aktif'}<h2 id="jd">Aktifkan {buka.b.nama}?</h2><p>Iklan mulai memakai sampai <b>{rupiah(buka.b.anggaran)} per hari</b>, sekitar {rupiah(buka.b.anggaran * 30)} sebulan, dari saldo akun iklanmu.</p>
		{:else if buka.apa === 'anggaran'}<h2 id="jd">Ubah anggaran {buka.b.nama}</h2><input type="hidden" name="lama" value={buka.b.anggaran} />
			<label class="kolom">Anggaran per hari<input type="number" name="nilai" inputmode="numeric" min="10000" step="1000" required bind:value={nilai} /><small>Sekarang {rupiah(buka.b.anggaran)}. {naik ? `${naik > 0 ? 'Naik' : 'Turun'} ${angka(Math.abs(naik), 0)}%, sekitar ${rupiah((Number(nilai) || 0) * 30)} sebulan.` : ''}</small></label>
			{#if besar}<label class="centang"><input type="checkbox" name="yakin" value="1" bind:checked={yakin} /><span>Saya mengerti kenaikan lebih dari {data.setelan.batasNaik}% sekaligus bisa membuat hasil iklan tidak stabil.</span></label>{/if}
		{:else}<h2 id="jd">Kaitkan {buka.b.nama}</h2>
			<label class="kolom">Kode promo<input name="utm" maxlength="80" bind:value={utm} onblur={() => (utm = rapiKunci(utm))} /><small>Harus sama dengan kode promo (utm_campaign) di tautan iklannya. Dari kode ini pesanan dikenali.</small></label>
			<label class="kolom">Produk yang diiklankan<select name="produk" bind:value={produk}><option value="">Tidak dikaitkan</option>{#each data.produk as p (p.id)}<option value={p.id}>{p.nama}</option>{/each}</select><small>Dipakai Autopilot untuk menjeda iklan saat stoknya hampir habis.</small></label>{/if}
		{#if (buka.apa === 'aktif' || (buka.apa === 'anggaran' && naik > 0)) && batas != null}<p class="catat" class:turun={jadi > batas}>Total anggaran aktif menjadi {rupiah(jadi)} dari batas {rupiah(batas)}.{jadi > batas ? ' Melewati batas, jadi akan ditolak.' : ''}</p>{/if}
		<div class="ujung"><button type="button" class="biasa" onclick={() => dialog.close()}>Batal</button><button class="utama" disabled={sibuk || (besar && !yakin) || (buka.apa === 'anggaran' && !naik)}>{sibuk ? 'Memproses…' : { jeda: 'Jeda iklan', aktif: 'Aktifkan iklan', anggaran: 'Simpan anggaran', kaitkan: 'Simpan' }[buka.apa]}</button></div>
	</form>{/if}
</dialog>

<style>
	.batas { display: grid; gap: 12px; } .besar { font-size: 22px; font-weight: 700; line-height: 1.4; } .besar span { font-size: 14px; font-weight: 500; color: var(--pudar); } .jalur { height: 10px; background: var(--jalur); border-radius: 5px; overflow: hidden; } .jalur i { display: block; height: 100%; background: var(--data); } .jalur i.lewat { background: var(--buruk); } .kabar a { font-weight: 600; text-decoration: underline; text-underline-offset: 3px; } input[type=search] { flex: 0 1 260px; }
	.iklan { display: grid; grid-template-columns: minmax(180px, 1fr) 118px 130px 150px 268px; gap: 14px; align-items: center; } .iklan b { font-size: 14px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; } .iklan small { display: block; font-size: 12.5px; color: var(--pudar); overflow-wrap: anywhere; } .hsl { display: grid; justify-items: start; } .aksi { display: flex; gap: 7px; justify-content: flex-end; flex-wrap: wrap; } dialog p { font-size: 14px; line-height: 1.6; }
	@media (max-width: 1080px) { .iklan { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 14px; } .ket, .aksi { grid-column: 1 / -1; } .aksi { justify-content: flex-start; } }
	@media (max-width: 480px) { .iklan { grid-template-columns: repeat(2, minmax(0, 1fr)); } input[type=search] { flex: 1 1 100%; } }
</style>
