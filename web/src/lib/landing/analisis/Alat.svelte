<script>
	import { enhance } from '$app/forms';
	import { SUMBER_BIAYA, TEMPAT_IKLAN, namaSumber, rapiKunci, tautanIklan } from '../asal.js';
	import { namaAsal, rupiah, tanggal } from './hitung.js';
	import Salin from 'lucide-svelte/icons/copy';
	import Hapus from 'lucide-svelte/icons/trash-2';

	/** @type {{ data: any, form: any }} */
	let { data, form } = $props();
	let sibuk = $state(false);
	let disalin = $state('');
	let yakin = $state('');
	let pesan = $state('');
	let semuaKlik = $state(false);
	const isi = (/** @type {string} */ aksi, /** @type {string} */ k) => (form?.aksi === aksi && form.error ? form.isian?.[k] : '') || '';

	let tempat = $state('facebook|iklan'), promo = $state(''), konten = $state(''), halaman = $state('');
	let kode = $state(''), cara = $state('nominal');
	$effect(() => { if (!halaman && data.halaman.length) halaman = String((data.halaman.find((/** @type {any} */ h) => h.isActive) || data.halaman[0]).id); });
	const hal = $derived(data.halaman.find((/** @type {any} */ h) => String(h.id) === halaman));
	const buat = (/** @type {string} */ slug, /** @type {any} */ t) => tautanIklan(`${data.asal}/w/lp/${slug}`, t);
	const contoh = $derived(hal && rapiKunci(promo) ? buat(hal.pageSlug, { sumber: tempat.split('|')[0], media: tempat.split('|')[1], kampanye: rapiKunci(promo), konten: rapiKunci(konten) }) : '');

	async function salin(/** @type {string} */ teks, /** @type {string} */ k) { try { await navigator.clipboard.writeText(teks); disalin = k; setTimeout(() => (disalin = ''), 1800); } catch { pesan = 'Browser menolak menyalin. Blok tautannya lalu salin manual.'; } }
	/** @param {string} berhasil @param {() => void} [lalu] */
	const kirim = (berhasil, lalu) => () => {
		sibuk = true; pesan = '';
		return async (/** @type {any} */ { result, update }) => { await update({ reset: result.type === 'success' }); sibuk = false; yakin = ''; if (result.type === 'success') { pesan = berhasil; lalu?.(); } else if (result.type === 'error') pesan = 'Belum tersimpan. Periksa koneksi lalu coba lagi.'; };
	};
	const galat = $derived(form?.error ? form.error : '');
	const promoAda = $derived([...new Set((data.tautan || data.biaya || []).map((/** @type {any} */ x) => x.kampanye).filter(Boolean))]);
</script>

{#snippet hapus(/** @type {string} */ aksi, /** @type {any} */ b, /** @type {string} */ nama)}
	{#if yakin === `${aksi}${b.id}`}<form method="POST" action="?/{aksi}&tab={data.tab}" class="tanya" use:enhance={kirim('Terhapus.')}><input type="hidden" name="id" value={b.id} /><button class="biasa merah" disabled={sibuk}>Hapus</button><button type="button" class="biasa" onclick={() => (yakin = '')}>Batal</button></form>
	{:else}<button type="button" class="biasa ik" aria-label="Hapus {nama}" title="Hapus" onclick={() => (yakin = `${aksi}${b.id}`)}><Hapus size={15} /></button>{/if}
{/snippet}

{#if galat}<p class="kabar salah" role="alert">{galat}</p>{:else if pesan}<p class="kabar" role="status">{pesan}</p>{/if}

{#if data.tab === 'tautan'}
	<section class="kartu">
		<h2>Buat tautan untuk satu iklan</h2>
		<p class="ket">Pakai tautan berbeda untuk tiap iklan. Setiap pengunjung, pesanan, dan omzet dari tautan itu langsung tercatat asalnya.</p>
		{#if data.halaman.length}
			<form method="POST" action="?/tautan&tab=tautan" class="isian" use:enhance={kirim('Tautan tersimpan di daftar.', () => { promo = ''; konten = ''; })}>
				<label><span>Halaman tujuan</span><select name="halaman" bind:value={halaman}>{#each data.halaman as h (h.id)}<option value={String(h.id)}>{h.title}{h.isActive ? '' : ' (belum terbit)'}</option>{/each}</select></label>
				<label><span>Dipasang di mana</span><select name="tempat" bind:value={tempat}>{#each TEMPAT_IKLAN as [s, m, n] (s + m)}<option value="{s}|{m}">{n}</option>{/each}</select></label>
				<label><span>Nama promo</span><input name="kampanye" bind:value={promo} maxlength="80" placeholder="Promo Lebaran" required /></label>
				<label><span>Versi iklan (boleh kosong)</span><input name="konten" bind:value={konten} maxlength="80" placeholder="Video 1" /></label>
				<div class="hasil"><code>{contoh || 'Isi nama promo untuk melihat tautannya'}</code></div>
				<div class="tombol"><button class="utama" disabled={sibuk || !contoh}>Simpan tautan</button><button type="button" class="biasa" disabled={!contoh} onclick={() => salin(contoh, 'baru')}><Salin size={15} />{disalin === 'baru' ? 'Tersalin' : 'Salin'}</button></div>
			</form>
			{#if hal && !hal.isActive}<p class="kabar salah">Halaman ini belum terbit. Pengunjung belum bisa membukanya.</p>{/if}
		{:else}<p class="kosong">Belum ada landing page. <a href="/ecommerce/{data.unit.slug}/landing-page">Buat halaman dulu</a>.</p>{/if}
	</section>
	<section class="kartu"><h2>Tautan tersimpan</h2>
		{#if data.tautan.length}<ul class="daftar">{#each data.tautan as t (t.id)}<li><div><b>{namaAsal(t)}: {t.kampanye}{t.konten ? ` / ${t.konten}` : ''}</b><small>{t.judul}{Number(t.aktif) ? '' : ' (belum terbit)'}</small><code>{buat(t.alamat, t)}</code></div><span class="aksi"><button type="button" class="biasa" onclick={() => salin(buat(t.alamat, t), String(t.id))}><Salin size={15} />{disalin === String(t.id) ? 'Tersalin' : 'Salin'}</button>{@render hapus('hapusTautan', t, `tautan ${t.kampanye}`)}</span></li>{/each}</ul><p class="ket">Menghapus dari daftar ini tidak mematikan tautannya. Iklan yang sudah berjalan tetap tercatat.</p>
		{:else}<p class="kosong">Belum ada tautan tersimpan.</p>{/if}</section>
{:else if data.tab === 'biaya'}
	<section class="kartu">
		<h2>Catat biaya iklan</h2>
		<p class="ket">Salin jumlah yang terpakai dari aplikasi iklannya. Biaya dibagi rata ke setiap hari dalam rentangnya, lalu dibandingkan dengan omzet iklan yang sama. Catatan ini hanya untuk analisis dan tidak masuk ke pembukuan.</p>
		<form method="POST" action="?/biaya&tab=biaya" class="isian" use:enhance={kirim('Biaya tersimpan.')}>
			<label><span>Tempat iklan</span><select name="sumber" value={isi('biaya', 'sumber') || 'facebook'}>{#each SUMBER_BIAYA as s (s)}<option value={s}>{s === 'influencer' ? 'Influencer' : `Iklan ${namaSumber(s)}`}</option>{/each}</select></label>
			<label><span>Nama promo (sama dengan di tautan)</span><input name="kampanye" maxlength="80" list="promo-ada" placeholder="Kosongkan bila untuk semua" value={isi('biaya', 'kampanye')} /></label>
			<label><span>Mulai</span><input type="date" name="mulai" value={isi('biaya', 'mulai') || data.hariIni} required /></label>
			<label><span>Selesai</span><input type="date" name="sampai" value={isi('biaya', 'sampai') || data.hariIni} required /></label>
			<label><span>Biaya total (Rp)</span><input name="biaya" inputmode="numeric" placeholder="250.000" value={isi('biaya', 'biaya')} required /></label>
			<div class="tombol"><button class="utama" disabled={sibuk}>Simpan biaya</button></div>
			<datalist id="promo-ada">{#each promoAda as p (p)}<option value={p}></option>{/each}</datalist>
		</form>
	</section>
	<section class="kartu"><h2>Biaya tercatat</h2>
		{#if data.biaya.length}<ul class="daftar">{#each data.biaya as b (b.id)}<li><div><b>{rupiah(b.biaya)}</b><small>{namaAsal({ sumber: b.sumber, media: 'iklan' })}{b.kampanye ? `: ${b.kampanye}` : ', semua promo'}</small><small>{b.mulai === b.sampai ? tanggal(b.mulai, true) : `${tanggal(b.mulai, true)} sampai ${tanggal(b.sampai, true)}`}</small></div><span class="aksi">{@render hapus('hapusBiaya', b, `biaya ${rupiah(b.biaya)}`)}</span></li>{/each}</ul>
		{:else}<p class="kosong">Belum ada biaya yang dicatat.</p>{/if}</section>
{:else}
	<section class="kartu">
		<h2>Catat penjualan dari chat WhatsApp</h2>
		<p class="ket">Pesan yang dikirim pengunjung dari landing page diakhiri kode, misalnya "Kode: K7F3QX". Saat pelanggan itu membeli, masukkan kodenya di sini supaya iklan asalnya mendapat hitungan omzet. Catatan ini hanya untuk analisis: tidak menambah transaksi keuangan dan tidak mengurangi stok.</p>
		<form method="POST" action="?/penjualan&tab=whatsapp" class="isian" use:enhance={kirim('Penjualan tersimpan.', () => { kode = ''; })}>
			<label><span>Kode di chat</span><input name="kode" bind:value={kode} maxlength="40" placeholder="K7F3QX" autocomplete="off" autocapitalize="characters" required /></label>
			<fieldset><legend>Nilai penjualan</legend><label class="pilih"><input type="radio" bind:group={cara} value="nominal" />Ketik nominal</label><label class="pilih"><input type="radio" bind:group={cara} value="nomor" />Dari transaksi kasir</label></fieldset>
			{#if cara === 'nominal'}<label><span>Nominal (Rp)</span><input name="nominal" inputmode="numeric" placeholder="150.000" value={isi('penjualan', 'nominal')} required /></label>
			{:else}<label><span>Nomor transaksi kasir</span><input name="nomor" maxlength="100" placeholder="Nomor di struk" value={isi('penjualan', 'nomor')} required /></label>{/if}
			<label><span>Tanggal terjual</span><input type="date" name="tanggal" value={isi('penjualan', 'tanggal') || data.hariIni} max={data.hariIni} required /></label>
			<label><span>Catatan (boleh kosong)</span><input name="catatan" maxlength="120" placeholder="2 kotak nastar" value={isi('penjualan', 'catatan')} /></label>
			<div class="tombol"><button class="utama" disabled={sibuk}>Simpan penjualan</button></div>
		</form>
	</section>
	<div class="berdua">
		<section class="kartu"><h2>Klik WhatsApp 30 hari terakhir</h2><p class="ket">Yang belum dicatat jadi penjualan. Tekan kodenya untuk mengisi formulir di atas.</p>
			{#if data.wa.klik.length}<ul class="daftar">{#each semuaKlik ? data.wa.klik : data.wa.klik.slice(0, 8) as k (k.kode + k.waktu)}<li><div><button type="button" class="kode" onclick={() => { kode = k.kode; document.querySelector('input[name=kode]')?.scrollIntoView({ block: 'center' }); }}>{k.kode}</button><small>{tanggal(k.waktu)}, pukul {k.waktu.slice(11, 16).replace(':', '.')}. {namaAsal(k).replace(/ \(ketik.*/, '')}{k.kampanye ? `: ${k.kampanye}` : ''}</small><small>{k.judul || 'Halaman yang sudah dihapus'}</small></div></li>{/each}</ul>{#if data.wa.klik.length > 8}<button type="button" class="biasa" onclick={() => (semuaKlik = !semuaKlik)}>{semuaKlik ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${data.wa.klik.length})`}</button>{/if}
			{:else}<p class="kosong">Belum ada klik WhatsApp.</p>{/if}</section>
		<section class="kartu"><h2>Penjualan tercatat</h2>
			{#if data.wa.jual.length}<ul class="daftar">{#each data.wa.jual as j (j.id)}<li><div><b>{rupiah(j.nominal)}{j.lunas ? '' : ' (transaksi dibatalkan)'}</b><small>{tanggal(j.tanggal, true)}. {namaAsal(j).replace(/ \(ketik.*/, '')}{j.kampanye ? `: ${j.kampanye}` : ''}</small><small>{[j.kode && `Kode ${j.kode}`, j.nomor, j.catatan].filter(Boolean).join(', ')}</small></div><span class="aksi">{@render hapus('hapusPenjualan', j, `penjualan ${rupiah(j.nominal)}`)}</span></li>{/each}</ul>
			{:else}<p class="kosong">Belum ada penjualan WhatsApp yang dicatat.</p>{/if}</section>
	</div>
{/if}

<style>
	.ket { font-size: 13px; color: var(--pudar); line-height: 1.6; margin-top: 3px; max-width: 80ch; } .isian { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr)); gap: 14px; margin-top: 16px; align-items: end; } .isian > label { display: grid; gap: 6px; min-width: 0; } .isian label > span, legend { font-size: 13px; font-weight: 600; color: var(--teks); } .isian :is(input:not([type=radio]), select) { width: 100%; }
	fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; } legend { padding: 0; margin-bottom: 6px; } .pilih { display: inline-flex; align-items: center; gap: 7px; font-size: 13.5px; min-height: 38px; color: var(--teks); } .pilih input { min-height: 0; accent-color: var(--utama); width: 16px; height: 16px; }
	.hasil { grid-column: 1/-1; background: var(--redam); border: 1px solid var(--tepi); border-radius: 9px; padding: 11px 13px; } code { font-family: ui-monospace, monospace; font-size: 12.5px; overflow-wrap: anywhere; color: var(--pudar); display: block; line-height: 1.55; } .tombol { display: flex; gap: 8px; }
	.daftar { list-style: none; margin: 8px 0 0; padding: 0; } .daftar li { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--kisi); } .daftar li:first-child { border: 0; } .daftar li > div { min-width: 0; display: grid; gap: 2px; justify-items: start; } .daftar b { font-size: 14px; overflow-wrap: anywhere; } small { font-size: 12.5px; color: var(--pudar); overflow-wrap: anywhere; line-height: 1.5; } .aksi, .tanya { display: flex; gap: 8px; flex: none; } .merah { color: var(--buruk) !important; }
	.kode { font: 700 14px ui-monospace, monospace; letter-spacing: .06em; padding: 3px 9px; border: 1px solid var(--tepi); border-radius: 7px; background: var(--redam); color: var(--teks); margin-bottom: 3px; } .kode:hover { border-color: var(--pudar); }
	.kosong { font-size: 13px; color: var(--pudar); margin-top: 10px; } .kosong a { text-decoration: underline; color: var(--teks); } .kabar { font-size: 13.5px; font-weight: 600; color: var(--baik); } .kabar.salah { color: var(--buruk); } .kartu .kabar { margin-top: 12px; font-size: 13px; }
	.berdua { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; } @media (max-width: 760px) { .berdua { grid-template-columns: minmax(0, 1fr); } .daftar li { flex-wrap: wrap; } }
</style>
