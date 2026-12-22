<script>
	import { goto, invalidate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import PageLayout from '$lib/components/PageLayout.svelte';
	import GrafikHarian from '$lib/landing/analisis/GrafikHarian.svelte';
	import Kolom from '$lib/landing/analisis/Kolom.svelte';
	import Batang from '$lib/landing/analisis/Batang.svelte';
	import PerIklan from '$lib/landing/analisis/PerIklan.svelte';
	import Alat from '$lib/landing/analisis/Alat.svelte';
	import { HARI, angka, bagi, hariKe, kesimpulan, lama, perubahan, persen, ringkasAngka, rupiah, tanggal } from '$lib/landing/analisis/hitung.js';
	import Unduh from 'lucide-svelte/icons/download';
	import Segar from 'lucide-svelte/icons/refresh-cw';

	let { data, form } = $props();
	const unit = $derived(data.unit), l = $derived(data.laporan), r = $derived(data.rentang);
	const TAB = [['laporan', 'Laporan'], ['tautan', 'Tautan iklan'], ['biaya', 'Biaya iklan'], ['whatsapp', 'Penjualan WhatsApp']];
	const PRESET = [['1', 'Hari ini'], ['7', '7 hari'], ['30', '30 hari'], ['90', '90 hari']];
	let sendiri = $state(false), dari = $state(''), sampai = $state('');
	$effect(() => { dari = r.dari; sampai = r.sampai; sendiri = r.pilihan === 'sendiri'; });

	/** Alamat halaman ini dengan sebagian pilihan diganti. @param {Record<string, string | null>} ubah */
	const alamat = (ubah, dasar = `/ecommerce/${unit.slug}/analisis`) => { const q = new URLSearchParams(page.url.searchParams); for (const [k, v] of Object.entries(ubah)) v ? q.set(k, v) : q.delete(k); return `${dasar}${q.size ? `?${q}` : ''}`; };
	const pindah = (/** @type {Record<string, string | null>} */ u) => goto(alamat(u), { noScroll: true, keepFocus: true });
	const muat = $derived(!!navigating.to);

	const periode = $derived(r.pilihan === '1' ? 'hari ini' : r.pilihan === 'sendiri' ? `${tanggal(r.dari)} sampai ${tanggal(r.sampai, true)}` : `${r.hari} hari terakhir`);
	const pembanding = $derived(r.pilihan === '1' ? 'kemarin di jam yang sama' : r.hari === 1 ? 'hari sebelumnya' : `${r.hari} hari sebelumnya`);
	// Periode sebelumnya hanya jadi pembanding bila pencatatannya memang sudah berjalan waktu itu
	const bisaBanding = $derived(!!l?.sejak && Date.parse(l.sejak) <= Date.parse(r.dari) - r.hari * 86400000);
	const kotak = $derived.by(() => /** @type {any[]} */ (susunKotak()));
	function susunKotak() {
		if (!l) return [];
		const a = l.ringkas, b = l.sebelumnya, k = (/** @type {string} */ nama, /** @type {string} */ n, /** @type {string} */ ket, rp = false) => ({ nama, nilai: ringkasAngka(a[n] || 0, rp), penuh: rp ? rupiah(a[n] || 0) : angka(a[n] || 0), ket, beda: bisaBanding ? perubahan(a[n] || 0, b[n] || 0) : null });
		const dariKunjungan = (/** @type {number} */ n) => (a.kunjungan ? `${persen(n / a.kunjungan)} dari kunjungan` : 'Belum ada kunjungan');
		const d = [k('Kunjungan', 'kunjungan', `${angka(a.baru)} pengunjung baru`), k('Menekan tombol', 'klik', dariKunjungan(a.klik)), k('Kontak masuk', 'kontak', 'Lewat formulir halaman'), k('Pesanan', 'pesanan', dariKunjungan(a.pesanan)), k('Dibayar', 'dibayar', `${angka(a.pesanan - a.dibayar)} belum lunas`), k('Omzet', 'omzet', a.dibayar ? `Rata-rata ${rupiah(a.omzet / a.dibayar)}` : 'Hanya pesanan lunas', true)];
		if (!l.adaBiaya) return d;
		const bm = bagi(a.omzetIklan, a.biaya);
		return [...d, a.biaya ? { ...k('Biaya iklan', 'biaya', a.dibayarIklan ? `${rupiah(a.biaya / a.dibayarIklan)} per penjualan` : 'Belum ada penjualan dari iklan', true), netral: true } : { nama: 'Biaya iklan', nilai: 'Belum diisi', isi: true }, { nama: 'Hasil iklan', nilai: bm == null ? '–' : `${angka(bm, 1)}x`, ket: bm == null ? 'Omzet iklan dibagi biayanya' : `Omzet iklan ${rupiah(a.omzetIklan)}` }];
	}
	const corong = $derived(l ? [['Datang ke halaman', l.ringkas.kunjungan], ['Menekan tombol atau isi formulir', l.ringkas.tertarik], ['Memesan', l.ringkas.pesanan], ['Membayar', l.ringkas.dibayar]].map(([nama, n], i) => ({ nama: String(nama), n: Number(n), teks: angka(Number(n)), rinci: i && l.ringkas.kunjungan ? `${persen(bagi(Number(n), l.ringkas.kunjungan))} dari semua kunjungan` : undefined, warna: `var(--c${i + 1})` })) : []);
	const ALAT = /** @type {Record<string, string>} */ ({ hp: 'HP', komputer: 'Komputer', tablet: 'Tablet' });
	const hari = $derived([1, 2, 3, 4, 5, 6, 0].map((i) => ({ nama: HARI[i], label: HARI[i].slice(0, 3), n: l ? l.harian.reduce((/** @type {number} */ n, /** @type {any} */ h) => n + (hariKe(h.tanggal) === i ? h.kunjungan : 0), 0) : 0 })));
	const pukul = (/** @type {number} */ i) => `${String(i).padStart(2, '0')}.00`;
	const simpulan = $derived(l ? kesimpulan(l, periode) : []);
</script>

<svelte:head><title>Analisis Landing Page</title></svelte:head>

<PageLayout title="Analisis" subtitle="Pengunjung, iklan, dan penjualan dari landing page" badge="Ecommerce" slug={unit.slug} unit={/** @type {any} */ (unit)}>
	<div class="an">
		<nav class="tab" aria-label="Bagian analisis">{#each TAB as [k, n] (k)}<a href={alamat({ tab: k === 'laporan' ? null : k })} aria-current={data.tab === k ? 'page' : undefined} data-sveltekit-noscroll>{n}</a>{/each}</nav>

		{#if data.tab === 'laporan' && l}
			<div class="saring">
				<div class="ganti" role="group" aria-label="Periode">{#each PRESET as [k, n] (k)}<button type="button" aria-pressed={r.pilihan === k && !sendiri} onclick={() => pindah({ hari: k, dari: null, sampai: null })}>{n}</button>{/each}<button type="button" aria-pressed={sendiri} aria-expanded={sendiri} onclick={() => (sendiri = !sendiri)}>Pilih tanggal</button></div>
				{#if sendiri}<form class="tgl" onsubmit={(e) => { e.preventDefault(); pindah({ hari: null, dari, sampai }); }}><input type="date" aria-label="Dari tanggal" bind:value={dari} max={data.hariIni} required /><span>sampai</span><input type="date" aria-label="Sampai tanggal" bind:value={sampai} max={data.hariIni} required /><button class="biasa">Terapkan</button></form>{/if}
				{#if data.halaman.length > 1}<select aria-label="Halaman" value={data.pilih ? String(data.pilih) : ''} onchange={(e) => pindah({ halaman: e.currentTarget.value || null })}><option value="">Semua halaman</option>{#each data.halaman as h (h.id)}<option value={String(h.id)}>{h.title}</option>{/each}</select>{/if}
				<span class="kanan"><button type="button" class="biasa ik" aria-label="Muat ulang data" title="Muat ulang data" onclick={() => invalidate('analisis:data')}><Segar size={15} /></button><a class="biasa" href={alamat({ isi: 'iklan', tab: null }, `/ecommerce/${unit.slug}/analisis/unduh`)} download><Unduh size={15} />Unduh per iklan</a><a class="biasa" href={alamat({ isi: 'harian', tab: null }, `/ecommerce/${unit.slug}/analisis/unduh`)} download><Unduh size={15} />Unduh harian</a></span>
			</div>

			{#if !l.sejak && !l.ringkas.pesanan && !l.ringkas.biaya}
				<section class="kartu hampa"><h2>Belum ada kunjungan yang tercatat</h2><p>{data.halaman.some((h) => h.isActive) ? 'Bagikan tautan halamanmu, atau buat tautan khusus untuk tiap iklan supaya asalnya terbaca.' : 'Terbitkan landing page dulu, lalu bagikan tautannya.'} Kunjunganmu sendiri saat sedang login tidak dihitung. Untuk mencoba, buka halamannya di jendela penyamaran.</p>
					{#if data.halaman.some((h) => h.isActive)}<a class="utama" href={alamat({ tab: 'tautan' })}>Buat tautan iklan</a>{:else}<a class="utama" href="/ecommerce/{unit.slug}/landing-page">Buka daftar landing page</a>{/if}</section>
			{:else}
				<div class="isi" class:muat>
					<dl class="kotak" style="--k:{kotak.length > 6 ? 4 : 3}">{#each kotak as k (k.nama)}<div><dt>{k.nama}</dt>{#if k.isi}<dd class="belum">{k.nilai}</dd><dd class="ket"><a href={alamat({ tab: 'biaya' })}>Isi biaya iklan</a></dd>{:else}<dd title={k.penuh}>{k.nilai}</dd><dd class="ket">{k.ket}</dd>{#if k.beda != null}<dd class="beda" class:naik={k.beda > 0 && !k.netral} class:turun={k.beda < 0 && !k.netral}>{k.beda > 0 ? 'Naik' : k.beda < 0 ? 'Turun' : 'Sama'}{k.beda ? ` ${angka(Math.abs(k.beda))}%` : ''} dari {pembanding}</dd>{/if}{/if}</div>{/each}</dl>
					{#if !bisaBanding && l.sejak}<p class="catat">Pencatatan dimulai {tanggal(l.sejak, true)}, jadi belum ada pembanding dengan {pembanding}.</p>{/if}

					{#if simpulan.length}<section class="kartu"><h2>Yang perlu diperhatikan</h2><ul class="simpul">{#each simpulan as s, i (i)}<li class={s.jenis}><b>{{ baik: 'Bagus', awas: 'Perlu dicek', info: 'Info' }[s.jenis]}</b><span>{s.teks}</span></li>{/each}</ul></section>{/if}

					{#if r.hari > 1}<section class="kartu"><GrafikHarian data={l.harian} hariIni={data.hariIni} /></section>{/if}
					<div class="dua">
						<section class="kartu"><h2>Dari datang sampai bayar</h2><Batang baris={corong} maks={Math.max(1, ...corong.map((c) => c.n))} /></section>
						<section class="kartu"><h2>Seberapa jauh halaman dibaca</h2><Batang maks={1} baris={[['Seperempat halaman', 'g25'], ['Setengah halaman', 'g50'], ['Tiga perempat', 'g75'], ['Sampai bawah', 'g100']].map(([nama, k]) => { const n = bagi(l.ringkas[k] || 0, l.ringkas.kunjungan) || 0; return { nama, n, teks: persen(n, 0) }; })} /><p class="catat">Rata-rata dibuka selama {lama(l.ringkas.detik)}.</p></section>
					</div>
					<section class="kartu"><h2>Hasil per iklan dan asal pengunjung</h2><p class="ketatas">Tekan nama yang punya promo untuk melihat rinciannya. {l.adaBiaya ? 'Balik modal = omzet dibagi biaya iklan, belum dikurangi modal barang.' : 'Biaya iklan tidak ditampilkan saat disaring per halaman, karena satu iklan bisa mengarah ke beberapa halaman.'}</p><PerIklan asal={l.asal} adaBiaya={l.adaBiaya} /></section>
					<div class="dua">
						<section class="kartu"><Kolom judul="Jam ramai (WIB)" data={l.jam.map((/** @type {number} */ n, /** @type {number} */ i) => ({ nama: `pukul ${pukul(i)} sampai ${pukul((i + 1) % 24)}`, label: i % 6 === 0 ? pukul(i) : '', n }))} /></section>
						<section class="kartu">{#if r.hari >= 7}<Kolom judul="Hari ramai" data={hari} />{:else}<h3>Hari ramai</h3><p class="catat">Pilih periode minimal 7 hari untuk membandingkan antar hari.</p>{/if}</section>
						<section class="kartu"><h2>Perangkat</h2>{#if l.perangkat.length}<Batang maks={1} baris={[...l.perangkat].sort((a, b) => b.kunjungan - a.kunjungan).map((p) => ({ nama: ALAT[p.perangkat] || p.perangkat, n: p.kunjungan / l.ringkas.kunjungan, teks: persen(p.kunjungan / l.ringkas.kunjungan, 0), rinci: `${angka(p.kunjungan)} kunjungan, ${persen(p.klik / p.kunjungan)} menekan tombol` }))} />{:else}<p class="catat">Belum ada data.</p>{/if}</section>
						<section class="kartu"><h2>Tombol paling sering ditekan</h2>{#if l.tombol.length}<Batang baris={l.tombol.slice(0, 8).map((/** @type {any} */ t) => ({ nama: t.teks, n: t.n, teks: angka(t.n), rinci: data.pilih ? undefined : t.halaman }))} />{:else}<p class="catat">Belum ada tombol yang ditekan pada periode ini.</p>{/if}</section>
					</div>
					{#if !data.pilih && l.perHalaman.length}<section class="kartu"><h2>Hasil per halaman</h2><div class="gulung"><table><thead><tr><th>Halaman</th><th>Kunjungan</th><th>Klik</th><th>Kontak</th><th>Pesanan</th><th>Omzet</th><th>Jadi pesanan</th></tr></thead><tbody>{#each l.perHalaman as h (h.id)}<tr><td>{#if h.ada}<a href={alamat({ halaman: String(h.id) })}>{h.judul}</a>{:else}{h.judul}{/if}</td><td>{angka(h.kunjungan)}</td><td>{angka(h.klik)}</td><td>{angka(h.kontak)}</td><td>{angka(h.pesanan)}</td><td>{rupiah(h.omzet)}</td><td>{persen(bagi(h.pesanan, h.kunjungan))}</td></tr>{/each}</tbody></table></div></section>{/if}
					<details class="kartu cara"><summary>Bagaimana angka ini dihitung</summary><ul>
						<li>Satu kunjungan = satu orang membuka halaman di satu tab. Robot dan kunjunganmu sendiri saat login tidak dihitung.</li>
						<li>Pesanan toko online dihitung milik iklan terakhir yang membawa pembeli, paling lama 30 hari sebelum memesan. Omzet diambil langsung dari status pesanan, jadi pesanan yang batal otomatis tidak dihitung.</li>
						<li>Penjualan lewat WhatsApp baru dihitung setelah kodenya dimasukkan di tab Penjualan WhatsApp.</li>
						<li>Pesanan pada hari yang sama bisa berasal dari kunjungan hari sebelumnya, jadi pesanan kadang lebih banyak dari klik.</li>
						<li>Yang disimpan hanya asal, jenis perangkat, dan apa yang ditekan. Nama dan alamat IP pengunjung tidak disimpan. Data kunjungan dihapus setelah 13 bulan.</li>
						<li>Hari ini belum selesai, jadi periode sebelumnya dibandingkan sampai jam yang sama.</li>
						<li>Pengunjung yang memblokir JavaScript tidak ikut terhitung.</li>
					</ul></details>
				</div>
			{/if}
		{:else}
			{#key data.tab}<Alat {data} {form} />{/key}
		{/if}
	</div>
</PageLayout>

<style>
	.an { --muka: #fff; --teks: #1b1f1d; --pudar: #626a65; --tepi: #e0e3de; --kisi: #ecefea; --redam: #f7f8f6; --jalur: #eef2f6; --data: #257de0; --c1: #84b9f3; --c2: #519ced; --c3: #2370cd; --c4: #0f4a96; --baik: #14713f; --buruk: #a3301f; --utama: #1d4d40; color: var(--teks); display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding-bottom: 30px; }
	:global(.dark) .an { --muka: #161c22; --teks: #eef1f3; --pudar: #a3adb5; --tepi: #2a323a; --kisi: #232b32; --redam: #1b2229; --jalur: #222b34; --data: #338ced; --c1: #9dc8f7; --c2: #519ced; --c3: #257de0; --c4: #1757ac; --baik: #5fce94; --buruk: #f0907f; --utama: #2c6d5b; }
	.isi { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; transition: opacity .15s; } .isi.muat { opacity: .55; } .an :global(.kartu) { background: var(--muka); border: 1px solid var(--tepi); border-radius: 14px; padding: 18px 20px 20px; min-width: 0; } .an :global(:is(h2, h3)) { font-size: 15px; font-weight: 700; color: var(--teks); line-height: 1.4; }
	.tab { display: flex; gap: 22px; border-bottom: 1px solid var(--tepi); overflow-x: auto; } .tab a { padding: 10px 1px 11px; font-size: 14px; font-weight: 600; color: var(--pudar); white-space: nowrap; border-bottom: 2px solid transparent; } .tab a:hover { color: var(--teks); } .tab a[aria-current] { color: var(--teks); border-color: var(--utama); }
	.saring { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; } .kanan { margin-left: auto; display: flex; gap: 8px; } .tgl { display: flex; gap: 8px; align-items: center; font-size: 13px; color: var(--pudar); flex-wrap: wrap; }
	.an :global(.ganti) { display: inline-flex; border: 1px solid var(--tepi); border-radius: 9px; background: var(--muka); overflow: hidden; } .an :global(.ganti button) { padding: 0 13px; min-height: 38px; font-size: 13px; font-weight: 600; color: var(--pudar); white-space: nowrap; } .an :global(.ganti button + button) { border-left: 1px solid var(--tepi); } .an :global(.ganti button:hover) { color: var(--teks); } .an :global(.ganti button[aria-pressed=true]) { background: var(--redam); color: var(--teks); box-shadow: inset 0 -2px var(--utama); }
	.an :global(:is(input:not([type=checkbox]), select, textarea)) { min-height: 38px; border: 1px solid var(--tepi); border-radius: 9px; background: var(--muka); color: var(--teks); font-size: 13.5px; padding: 0 11px; max-width: 100%; } :global(.dark) .an { color-scheme: dark; } .saring select { max-width: 240px; }
	.an :global(:is(.biasa, .utama)) { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 38px; padding: 0 14px; border-radius: 9px; font-size: 13px; font-weight: 600; white-space: nowrap; } .an :global(.biasa) { border: 1px solid var(--tepi); background: var(--muka); color: var(--teks); } .an :global(.biasa:hover) { background: var(--redam); } .an :global(.utama) { background: var(--utama); color: #fff; } .an :global(.utama:hover) { filter: brightness(.88); } .an :global(button:disabled) { opacity: .5; } .an :global(.ik) { padding: 0; width: 38px; }
	.an :global(:is(button, a, input, select, summary):focus-visible) { outline: 2px solid var(--data); outline-offset: 1px; }
	.kotak { display: grid; grid-template-columns: repeat(var(--k), minmax(0, 1fr)); margin: 0; background: var(--tepi); gap: 1px; border: 1px solid var(--tepi); border-radius: 14px; overflow: hidden; } .kotak > div { background: var(--muka); padding: 15px 18px 16px; min-width: 0; } dt { font-size: 13px; color: var(--pudar); font-weight: 600; } dd { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -.01em; line-height: 1.35; } dd.ket, dd.beda { font-size: 12px; font-weight: 500; letter-spacing: 0; color: var(--pudar); line-height: 1.5; } dd.belum { font-size: 17px; line-height: 32px; color: var(--pudar); } .ket a { color: var(--teks); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; } dd.naik { color: var(--baik); } dd.turun { color: var(--buruk); }
	.dua { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; } .an :global(.catat), .ketatas { font-size: 12.5px; color: var(--pudar); line-height: 1.6; } .dua .catat { margin-top: 14px; } .ketatas { margin-top: 3px; max-width: 110ch; }
	.simpul { list-style: none; margin: 10px 0 0; padding: 0; } .simpul li { display: grid; grid-template-columns: 96px 1fr; gap: 12px; font-size: 13.5px; line-height: 1.6; padding: 10px 0; border-top: 1px solid var(--kisi); } .simpul li:first-child { border: 0; } .simpul b { font-size: 12.5px; line-height: 1.75; color: var(--pudar); } .simpul .baik b { color: var(--baik); } .simpul .awas b { color: var(--buruk); }
	.an :global(.kepala) { display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; } .an :global(.gulung) { overflow: auto; margin-top: 10px; } .an :global(details.tabel .gulung) { max-height: 420px; } .an :global(.gulung table) { width: 100%; border-collapse: collapse; font-size: 13px; } .an :global(.gulung :is(th, td)) { text-align: right; padding: 9px 10px; border-bottom: 1px solid var(--kisi); white-space: nowrap; font-variant-numeric: tabular-nums; } .an :global(.gulung th) { font-size: 12px; color: var(--pudar); font-weight: 600; position: sticky; top: 0; background: var(--muka); } .an :global(.gulung :is(th, td):first-child) { text-align: left; padding-left: 0; } .an :global(.gulung td:first-child) { white-space: normal; min-width: 150px; font-weight: 600; } .an :global(.gulung td a) { text-decoration: underline; text-underline-offset: 3px; }
	.an :global(details.tabel summary), .cara summary { cursor: pointer; font-size: 13px; font-weight: 600; color: var(--pudar); } .an :global(details.tabel) { margin-top: 10px; } .cara ul { margin: 12px 0 0; padding-left: 18px; list-style: disc; font-size: 13px; color: var(--pudar); line-height: 1.65; display: grid; gap: 6px; max-width: 90ch; }
	.hampa { text-align: center; padding: 60px 20px !important; display: grid; justify-items: center; gap: 8px; } .hampa p { color: var(--pudar); font-size: 13.5px; line-height: 1.65; max-width: 56ch; margin-bottom: 10px; }
	@media (max-width: 760px) { .kotak { grid-template-columns: repeat(2, minmax(0, 1fr)); } .dua { grid-template-columns: minmax(0, 1fr); } .kanan { margin-left: 0; } .saring .ganti { overflow-x: auto; max-width: 100%; } .an :global(.kartu) { padding: 16px; } .kotak > div { padding: 13px 14px; } dd { font-size: 20px; } .simpul li { grid-template-columns: 1fr; gap: 0; } }
</style>
