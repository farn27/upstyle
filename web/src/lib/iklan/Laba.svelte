<script>
	import { goto, invalidate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { onMount } from 'svelte';
	import Unduh from 'lucide-svelte/icons/download';
	import Segar from 'lucide-svelte/icons/refresh-cw';
	import { angka, persen, ringkasAngka, rupiah, tanggal } from '$lib/landing/analisis/hitung.js';
	import { namaSumber } from '$lib/landing/asal.js';
	import { PLATFORM, PUTUSAN } from './hitung.js';
	import GrafikLaba from './GrafikLaba.svelte';
	import Putusan from './Putusan.svelte';
	import Simulasi from './Simulasi.svelte';

	/** @type {{ data: any }} */
	let { data } = $props();
	const l = $derived(data.laba), r = $derived(data.rentang), t = $derived(l.total), dasar = $derived(`/ecommerce/${data.unit.slug}/iklan`);
	const PRESET = [['7', '7 hari'], ['30', '30 hari'], ['90', '90 hari']];
	let sendiri = $state(false), dari = $state(''), sampai = $state(''), lengkap = $state(false), buka = $state('');
	$effect(() => { dari = r.dari; sampai = r.sampai; sendiri = r.pilihan === 'sendiri'; });
	onMount(() => { try { lengkap = localStorage.getItem('iklan-lengkap') === '1'; } catch { /* penyimpanan dimatikan */ } });
	const gantiLengkap = () => { lengkap = !lengkap; try { localStorage.setItem('iklan-lengkap', lengkap ? '1' : '0'); } catch { /* penyimpanan dimatikan */ } };
	const pindah = (/** @type {Record<string, string | null>} */ u) => { const q = new URLSearchParams(page.url.searchParams); for (const [k, v] of Object.entries(u)) v ? q.set(k, v) : q.delete(k); goto(`?${q}`, { noScroll: true, keepFocus: true }); };
	const namaP = (/** @type {string} */ p) => /** @type {any} */ (PLATFORM)[p]?.nama || namaSumber(p);
	const baris = $derived(l.baris.filter((/** @type {any} */ b) => b.biaya > 0 || b.pesanan > 0 || b.kunjungan > 0));
	const kosong = $derived(!baris.length), terhubung = $derived(data.koneksi.some((/** @type {any} */ k) => k.status && k.status !== 'BARU'));
	const rp = (/** @type {number | null} */ n) => (n == null ? '–' : rupiah(n));
	const labaAda = $derived(t.modalLengkap || t.omzet === 0);
	const kolom = $derived(lengkap ? 12 : 5);
	/** @type {Record<string, string>} */ const STATUS = { AKTIF: 'aktif', JEDA: 'dijeda', CSV: 'dari CSV', HILANG: 'sudah dihapus' };
</script>

<div class="baris">
	<div class="ganti" role="group" aria-label="Periode">{#each PRESET as [k, n] (k)}<button type="button" aria-pressed={r.pilihan === k && !sendiri} onclick={() => pindah({ hari: k, dari: null, sampai: null })}>{n}</button>{/each}<button type="button" aria-pressed={sendiri} aria-expanded={sendiri} onclick={() => (sendiri = !sendiri)}>Pilih tanggal</button></div>
	{#if sendiri}<form class="baris" onsubmit={(e) => { e.preventDefault(); pindah({ hari: null, dari, sampai }); }}><input type="date" aria-label="Dari tanggal" bind:value={dari} max={data.hariIni} required /><span class="catat">sampai</span><input type="date" aria-label="Sampai tanggal" bind:value={sampai} max={data.hariIni} required /><button class="biasa">Terapkan</button></form>{/if}
	<span class="baris kanan"><button type="button" class="biasa" aria-label="Muat ulang data" title="Muat ulang data" onclick={() => invalidate('iklan:data')}><Segar size={15} /></button><a class="biasa" href="{dasar}/unduh{page.url.search}" download><Unduh size={15} />Unduh CSV</a></span>
</div>

{#if kosong}
	<section class="kartu hampa">
		<h2>{terhubung ? 'Belum ada iklan yang berjalan pada periode ini' : 'Lihat iklan mana yang benar-benar untung'}</h2>
		<p>{terhubung ? 'Coba periode yang lebih panjang, atau buat iklan baru.' : 'Bizgrow menghitung laba tiap iklan setelah dikurangi modal barang dan biaya iklannya. Mulai dengan salah satu cara ini.'}</p>
		<span class="baris tengah">{#if !terhubung}<a class="utama" href="{dasar}?tab=koneksi">Hubungkan akun iklan atau unggah CSV</a>{/if}<a class="biasa" href="{dasar}/studio">Buat foto dan video iklan</a><a class="biasa" href="/ecommerce/{data.unit.slug}/analisis?tab=biaya">Catat biaya sendiri</a></span>
	</section>
{:else}
	<div class="halus rapi" class:muat={!!navigating.to}>
		<dl class="kotak">
			<div><dt>Laba setelah iklan</dt>{#if labaAda}<dd class:naik={t.biaya > 0 && t.laba > 0} class:turun={t.laba < 0} title={rupiah(t.laba)}>{ringkasAngka(t.laba, true)}</dd><dd class="ket">{t.biaya ? 'Laba barang dikurangi biaya iklan' : 'Belum dikurangi biaya iklan'}</dd>{:else}<dd>–</dd><dd class="ket">Isi harga beli produk dulu</dd>{/if}</div>
			<div><dt>Biaya iklan</dt><dd title={rupiah(t.biaya)}>{t.biaya || !t.pesanan ? ringkasAngka(t.biaya, true) : '–'}</dd><dd class="ket">{!t.biaya && t.pesanan ? 'Belum tercatat. Hubungkan akun atau unggah laporannya di Koneksi' : t.balik == null ? 'Semua platform' : `Kembali ${angka(t.balik, 1)}x menjadi omzet`}</dd></div>
			<div><dt>Omzet dari iklan</dt><dd title={rupiah(t.omzet)}>{ringkasAngka(t.omzet, true)}</dd><dd class="ket">{angka(t.pesanan)} pesanan lunas</dd></div>
			<div><dt>Biaya per pesanan</dt><dd>{!t.biayaPerPesanan ? '–' : ringkasAngka(t.biayaPerPesanan, true)}</dd><dd class="ket">{t.batasBiaya == null ? 'Belum ada batasnya' : `Impas di ${rupiah(t.batasBiaya)}`}</dd></div>
		</dl>
		{#if l.usaha.rasio == null && t.omzet > 0}<p class="kabar awas"><span>Modal barangnya belum diketahui karena harga beli produk masih kosong. <a href="/finance/{data.unit.slug}/produk">Isi harga beli</a> supaya laba bisa dihitung.</span></p>{/if}
		{#if data.saran?.some((/** @type {any} */ s) => s.status !== 'jalan')}{@const n = data.saran.filter((/** @type {any} */ s) => s.status !== 'jalan')}<p class="kabar"><span><b>{n.length} saran menunggu.</b> {n[0].nama}: {n[0].alasan} <a href="{dasar}?tab=autopilot">Lihat semua</a></span></p>{/if}
		{#if r.hari > 1}<section class="kartu"><GrafikLaba data={l.harian} hariIni={data.hariIni} /></section>{/if}

		<section class="kartu">
			<div class="baris"><h2>Hasil tiap iklan</h2><label class="centang kanan"><input type="checkbox" checked={lengkap} onchange={gantiLengkap} />Tampilkan semua angka</label></div>
			<div class="gulung"><table>
				<thead><tr><th>Iklan</th><th>Biaya</th><th>Pesanan</th>{#if lengkap}<th>Tayang</th><th>Klik</th><th>Rasio klik</th><th>Biaya per klik</th><th>Kunjungan</th><th>Omzet</th><th>Biaya per pesanan</th>{/if}<th>Laba setelah iklan</th><th>Kesimpulan</th></tr></thead>
				<tbody>{#each baris as b (b.kunci)}
					<tr>
						<td><button type="button" class="nama" aria-expanded={buka === b.kunci} onclick={() => (buka = buka === b.kunci ? '' : b.kunci)}>{b.nama}</button><small>{namaP(b.platform)}{b.status ? `, ${STATUS[b.status]}` : ''}</small></td>
						<td>{b.tanpaBiaya ? '–' : rp(b.biaya)}</td><td>{angka(b.pesanan)}</td>
						{#if lengkap}<td>{angka(b.tayang)}</td><td>{angka(b.klik)}</td><td>{persen(b.rasioKlik)}</td><td>{rp(b.biayaPerKlik)}</td><td>{angka(b.kunjungan)}</td><td>{rp(b.omzet)}</td><td>{rp(b.biayaPerPesanan)}</td>{/if}
						<td class:naik={b.modalLengkap && b.laba > 0} class:turun={b.modalLengkap && b.laba < 0}>{b.modalLengkap ? rp(b.laba) : '–'}{#if b.modalTaksir}<small>modal ditaksir</small>{/if}</td>
						<td><Putusan p={b.putusan} /></td>
					</tr>
					{#if buka === b.kunci}<tr class="rinci"><td colspan={kolom}>
						<p>{b.ganda ? 'Kode promo iklan ini dipakai lebih dari satu iklan, jadi pesanannya tidak bisa dibagi. Bedakan kodenya di tab Kampanye.' : PUTUSAN[b.putusan].ket}</p>
						<p class="catat">Omzet {rp(b.omzet)}, modal barang {b.modalLengkap ? rp(b.modal) : 'belum diketahui'}, {angka(b.klik)} klik, {angka(b.kunjungan)} kunjungan tercatat.{b.batasBiaya != null && b.batasBiaya > 0 ? ` Paling mahal ${rp(b.batasBiaya)} per pesanan supaya tidak rugi${b.biayaPerPesanan != null ? `, sekarang ${rp(b.biayaPerPesanan)}` : ''}.` : ''}{b.konversi > 0 ? ` ${namaP(b.platform)} mengaku menghasilkan ${angka(b.konversi)} konversi; angka itu tidak dipakai di sini.` : ''}</p>
						{#if b.versi?.length}<ul class="versi">{#each b.versi as v (v.nama)}<li><b>{v.nama}</b><span>{angka(v.kunjungan)} kunjungan, {angka(v.pesanan)} pesanan{v.kunjungan ? `, ${persen(v.pesanan / v.kunjungan)} jadi pesanan` : ''}</span></li>{/each}</ul>
							{#if b.banding}<p class="catat">{!b.banding.cukup ? 'Belum cukup data untuk memilih versi terbaik. Tunggu sampai tiap versi punya 100 kunjungan.' : b.banding.menang ? `${b.banding.menang} lebih baik, dan bedanya bukan kebetulan (keyakinan ${persen(b.banding.yakin, 0)}).` : 'Bedanya masih bisa kebetulan. Belum ada pemenang.'}</p>{/if}{/if}
					</td></tr>{/if}
				{/each}</tbody>
			</table></div>
			{#if l.manualAbai}<p class="catat jarak">{l.manualAbai} catatan biaya manual tidak dijumlahkan karena biayanya sudah masuk dari akun iklan.</p>{/if}
		</section>
	</div>
{/if}

<div class="dua">
	<section class="kartu"><h2>Produk yang layak diiklankan</h2>
		{#if data.layak?.length}<p class="catat">Yang stoknya cukup didahulukan, lalu diurutkan dari laba kotor 30 hari terakhir di kasir dan toko online.</p><ul class="daftar">{#each data.layak as p (p.id)}<li class="produk">{#if p.foto}<img src={p.foto} alt="" loading="lazy" width="44" height="44" />{:else}<span class="tanpa"></span>{/if}<div><b>{p.nama}</b><small>Untung {rupiah(p.untung)} per buah, terjual {angka(p.terjual)}</small><small class:turun={p.cukupHari < 14}>{p.cukupHari < 14 ? `Stok ${angka(p.stok)}, habis dalam ${angka(p.cukupHari)} hari. Tambah stok dulu.` : `Stok cukup ${p.cukupHari > 90 ? 'lebih dari 90' : angka(p.cukupHari)} hari`}</small></div><a class="biasa kecil" href="{dasar}/studio?produk={encodeURIComponent(p.id)}">Buat materi</a></li>{/each}</ul>
		{:else}<p class="catat">Belum ada penjualan 30 hari terakhir dari produk yang harga belinya sudah diisi.</p>{/if}
	</section>
	<section class="kartu"><Simulasi usaha={l.usaha} total={t} /></section>
</div>
<details class="kartu cara"><summary>Bagaimana laba iklan dihitung</summary><ul>
	<li>Laba setelah iklan = omzet pesanan lunas, dikurangi harga beli barangnya, dikurangi biaya iklan. Gaji, sewa, dan ongkos lain belum dikurangkan.</li>
	<li>Pesanan dihitung milik iklan terakhir yang diklik pembeli, paling lama 30 hari sebelum memesan, lewat landing page Bizgrow.</li>
	<li>Angka penjualan yang diklaim Meta, TikTok, atau Google tidak dipakai untuk menilai untung rugi.</li>
	<li>Untung atau rugi baru disebut bila peluang kebetulannya di bawah 10%. Selain itu ditulis Belum pasti.</li>
	<li>Barang yang harga belinya kosong ditaksir dari rata-rata barang lain, dan ditandai.</li>
	<li>Pembeli yang melihat iklan lalu datang langsung ke toko tidak terlacak, jadi hasil sebenarnya bisa lebih besar.</li>
	<li>Periode {tanggal(r.dari)} sampai {tanggal(r.sampai, true)}.</li>
</ul></details>

<style>
	.rapi { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; } .tengah { justify-content: center; margin-top: 6px; } .kabar a, .rinci a { font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
	.nama { text-align: left; font-weight: 600; overflow-wrap: anywhere; } .nama::after { content: ' ▾'; color: var(--pudar); font-size: 11px; } .nama[aria-expanded=true]::after { content: ' ▴'; } .rinci td { background: var(--redam); white-space: normal; text-align: left; padding: 13px 14px; line-height: 1.6; } .versi { max-width: 520px; margin: 8px 0 0; padding: 0; list-style: none; } .versi li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 16px; padding: 7px 0; border-top: 1px solid var(--kisi); } .versi span { color: var(--pudar); } .jarak { margin-top: 12px; }
	.produk { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 12px; align-items: center; } .produk :is(img, .tanpa) { width: 44px; height: 44px; border-radius: 9px; object-fit: cover; background: var(--jalur); } .produk b { font-size: 14px; } .produk small { display: block; font-size: 12.5px; color: var(--pudar); line-height: 1.5; }
	.cara summary { cursor: pointer; font-size: 13.5px; font-weight: 600; color: var(--pudar); } .cara ul { margin: 12px 0 0; padding-left: 18px; list-style: disc; font-size: 13.5px; color: var(--pudar); line-height: 1.65; display: grid; gap: 6px; max-width: 90ch; }
</style>
