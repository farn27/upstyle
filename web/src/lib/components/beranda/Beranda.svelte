<script>
	import { onMount } from 'svelte';
	import { ChartNoAxesColumn, ChevronRight, HeartHandshake, History, LifeBuoy, Lightbulb, Megaphone, Package, PanelsTopLeft, PencilLine, ShoppingCart, Store, Users } from 'lucide-svelte';

	/** @type {{ nama: string, beranda: any, riwayat?: any[] }} */
	let { nama, beranda, riwayat = [] } = $props();

	const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
	const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
	const rp = (/** @type {number} */ n) => `${n < 0 ? '-' : ''}Rp${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
	const tgl = (/** @type {string} */ d) => `${Number(d.slice(8, 10))} ${BULAN[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;
	const hariKe = (/** @type {string} */ d) => HARI[new Date(d + 'T00:00:00Z').getUTCDay()];
	const sapa = (/** @type {number} */ jam) => (jam >= 4 && jam < 11 ? 'pagi' : jam >= 11 && jam < 15 ? 'siang' : jam >= 15 && jam < 18 ? 'sore' : 'malam');

	// Server memakai WIB; setelah tampil, sapaan mengikuti jam di perangkat (WITA/WIT)
	let waktu = $state(sapa(new Date(Date.now() + 7 * 3600_000).getUTCHours()));
	let pilihan = $state(0);
	let sorot = $state(-1);

	const units = $derived(beranda?.units ?? []);
	const omzet = $derived(beranda?.omzet);
	const unit = $derived(units.find((/** @type {any} */ u) => u.id === pilihan) ?? units[0]);
	const puncak = $derived(Math.max(0, ...(omzet?.harian ?? []).map((/** @type {any} */ h) => h.masuk)));
	const titik = $derived(sorot >= 0 ? omzet?.harian[sorot] : null);
	const angka = $derived(omzet ? rp(omzet.hariIni) : '');
	const beda = $derived(omzet?.bulanLalu > 0 ? Math.round(((omzet.bulanIni - omzet.bulanLalu) / omzet.bulanLalu) * 100) : null);
	const rentang = $derived(omzet ? `${Number(omzet.banding.dari.slice(8))}–${tgl(omzet.banding.sampai)}` : '');

	const menu = $derived(
		unit
			? [
					['Kasir', ShoppingCart, `/finance/${unit.slug}/pos`],
					['Catat transaksi', PencilLine, `/finance/${unit.slug}/entry`],
					['Produk', Package, `/finance/${unit.slug}/produk`],
					['Laporan', ChartNoAxesColumn, `/finance/${unit.slug}/laporan`],
					['Riwayat', History, `/finance/${unit.slug}/history`],
					['Karyawan', Users, `/finance/${unit.slug}/hr`],
					['Pelanggan', HeartHandshake, `/finance/${unit.slug}/crm`],
					['Toko online', Store, `/ecommerce/${unit.slug}`],
					['Iklan', Megaphone, `/ecommerce/${unit.slug}/iklan`],
					['Landing page', PanelsTopLeft, `/ecommerce/${unit.slug}/landing-page`],
					['Layanan', LifeBuoy, `/ecommerce/${unit.slug}/layanan`],
					['Rencana usaha', Lightbulb, '/finance/planning']
				]
			: []
	);

	/** @param {any} p */
	function kalimat(p) {
		const diUnit = p.unit > 1 ? ` di ${p.unit} unit` : '';
		if (p.jenis === 'pesanan') return { judul: `${p.n} pesanan online belum diproses`, ket: `Total ${rp(p.total)}${diUnit}` };
		if (p.jenis === 'hutang') return { judul: p.lewat ? `${p.lewat} hutang lewat jatuh tempo` : `${p.n} hutang jatuh tempo minggu ini`, ket: `${p.lewat && p.n > p.lewat ? `${p.n - p.lewat} lagi menyusul minggu ini. ` : ''}Total ${rp(p.total)}${diUnit}` };
		if (p.jenis === 'piutang') return { judul: `${p.n} piutang sudah waktunya ditagih`, ket: `Total ${rp(p.total)}${diUnit}` };
		const contoh = p.contoh.map((/** @type {any} */ c) => `${c.nama} (${c.stok})`).join(', ');
		return { judul: `${p.n} produk stoknya menipis`, ket: contoh + (p.n > p.contoh.length ? `, dan ${p.n - p.contoh.length} lagi` : '') };
	}

	/** @param {any} w */
	function kapan(w) {
		const s = String(w ?? '').replace('T', ' ');
		if (!/^\d{4}-\d\d-\d\d/.test(s)) return '';
		return s.slice(0, 10) === beranda?.hariIni ? s.slice(11, 16).replace(':', '.') : tgl(s);
	}

	/** @param {PointerEvent & { currentTarget: HTMLElement }} e */
	function geser(e) {
		const k = e.currentTarget.getBoundingClientRect();
		sorot = Math.min(omzet.harian.length - 1, Math.max(0, Math.floor(((e.clientX - k.left) / k.width) * omzet.harian.length)));
	}

	function pilihUnit() {
		try { localStorage.setItem('beranda_unit', String(pilihan)); } catch { /* penyimpanan diblokir */ }
	}

	onMount(() => {
		waktu = sapa(new Date().getHours());
		try { pilihan = Number(localStorage.getItem('beranda_unit')) || 0; } catch { /* penyimpanan diblokir */ }
	});
</script>

<svelte:head><title>Beranda | Bizgrow</title></svelte:head>

<div class="bd">
	<header>
		{#if beranda}<p>{hariKe(beranda.hariIni)}, {Number(beranda.hariIni.slice(8))} {BULAN[Number(beranda.hariIni.slice(5, 7)) - 1]}</p>{/if}
		<h1>Selamat {waktu}, {nama}</h1>
	</header>

	{#if !beranda}
		<section class="panel kosong">
			<h2>Data usahamu belum bisa dimuat</h2>
			<p>Sambungan ke database sedang terganggu. Data yang sudah tersimpan tetap aman.</p>
			<div class="baris"><button class="tombol" onclick={() => location.reload()}>Coba lagi</button><a class="tombol garis" href="/finance">Buka daftar unit</a></div>
		</section>
	{:else if !units.length}
		<section class="panel kosong">
			<h2>Mulai dari unit usaha pertamamu</h2>
			<p>Satu unit untuk satu toko atau cabang. Setelah dibuat, kasir, stok, dan laporannya langsung bisa dipakai.</p>
			<div class="baris"><a class="tombol" href="/finance/create">Buat unit usaha</a><a class="tombol garis" href="/finance/planning">Susun rencana dulu</a></div>
		</section>
	{:else}
		<section class="panel" aria-label="Omzet">
			<div class="utama">
				<h2 class="label">Omzet hari ini</h2>
				<p class="angka" style="--n:{angka.length}">{angka}</p>
				<p class="redup">Kemarin {rp(omzet.kemarin)}{units.length > 1 ? `, dari ${units.length} unit` : ''}</p>
			</div>

			<div class="grafik">
				<p class="baca"><span>{titik ? `${hariKe(titik.hari)}, ${tgl(titik.hari)}` : '14 hari terakhir'}</span>{#if titik}<b>{rp(titik.masuk)}</b>{/if}</p>
				{#if puncak > 0}
					<div class="batang" aria-hidden="true" onpointermove={geser} onpointerdown={geser} onpointerleave={(e) => { if (e.pointerType === 'mouse') sorot = -1; }}>
						{#each omzet.harian as h, i (h.hari)}
							<span class:kini={i === omzet.harian.length - 1} class:sorot={i === sorot}><i style="height:{h.masuk > 0 ? Math.max(3, (h.masuk / puncak) * 100) : 0}%"></i></span>
						{/each}
					</div>
					<p class="sumbu" aria-hidden="true"><span>{tgl(omzet.harian[0].hari)}</span><span>Hari ini</span></p>
					<table class="sr-only">
						<caption>Omzet 14 hari terakhir</caption>
						<tbody>{#each omzet.harian as h (h.hari)}<tr><th scope="row">{tgl(h.hari)}</th><td>{rp(h.masuk)}</td></tr>{/each}</tbody>
					</table>
				{:else}
					<p class="redup">Belum ada penjualan yang tercatat.</p>
				{/if}
			</div>

			<dl>
				<div><dt>Omzet bulan ini</dt><dd>{rp(omzet.bulanIni)}</dd><dd class="redup">{beda === null ? '' : beda === 0 ? `Sama dengan ${rentang}` : `${beda > 0 ? 'Naik' : 'Turun'} ${Math.abs(beda).toLocaleString('id-ID')}% dari ${rentang}`}</dd></div>
				<div><dt>Pengeluaran bulan ini</dt><dd>{rp(omzet.keluarBulanIni)}</dd><dd class="redup">Hari ini {rp(omzet.keluarHariIni)}</dd></div>
			</dl>
		</section>

		<section class="menu">
			<div class="kepala">
				<h2>Buka menu</h2>
				{#if units.length > 1}
					<select aria-label="Unit usaha" value={unit.id} onchange={(e) => { pilihan = Number(e.currentTarget.value); pilihUnit(); }}>
						{#each units as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}
					</select>
				{/if}
			</div>
			<nav aria-label="Menu {unit.nama}">
				{#each menu as [label, Ikon, href] (label)}
					<a {href}><span><Ikon size={22} strokeWidth={1.6} /></span>{label}</a>
				{/each}
			</nav>
		</section>

		<div class="dua">
			<section>
				<div class="kepala"><h2>Perlu dicek</h2></div>
				{#if beranda.perlu.length}
					<ul class="daftar">
						{#each beranda.perlu as p (p.jenis)}
							{@const k = kalimat(p)}
							<li><a href={p.href}><span><b>{k.judul}</b><small>{k.ket}</small></span><ChevronRight size={18} strokeWidth={1.6} /></a></li>
						{/each}
					</ul>
				{:else}
					<p class="tenang">Tidak ada yang mendesak. Stok, hutang, piutang, dan pesanan online aman.</p>
				{/if}
			</section>

			<section>
				<div class="kepala"><h2>Unit usaha</h2><a href="/finance/create">Tambah unit</a></div>
				<ul class="daftar">
					{#each units.slice(0, 5) as u (u.id)}
						<li><a href="/finance/{u.slug}"><span><b>{u.nama}</b><small>Bulan ini {rp(u.bulanIni)}</small></span><em>{rp(u.hariIni)}<small>hari ini</small></em></a></li>
					{/each}
				</ul>
				{#if units.length > 5}<a class="semua" href="/finance">Lihat semua {units.length} unit</a>{/if}
			</section>
		</div>

		{#if riwayat.length}
			<section>
				<div class="kepala"><h2>Aktivitas terakhir</h2><a href="/notification">Lihat semua</a></div>
				<ul class="daftar catatan">
					{#each riwayat.slice(0, 5) as r (r.id)}
						<li><svelte:element this={r.link ? 'a' : 'div'} href={r.link || undefined}><span>{r.pesan}</span><time>{kapan(r.waktu)}</time></svelte:element></li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>

<style>
	/* Warna dan huruf mengikuti landing page: kabut, kertas, tinta. */
	.bd { --kabut: #e6e3ea; --kertas: #f5f4f7; --kartu: #fff; --tinta: #262033; --redup: #655e74; --batang: #a59db5; --garis: rgb(38 32 51 / 0.12); max-width: 1120px; margin: 0 auto; padding: 8px 0 96px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 40px; font-size: 16px; line-height: 1.5; color: var(--tinta); }
	:global(html.dark) .bd { --kabut: #262033; --kertas: #1d1928; --kartu: #1d1928; --tinta: #f3f1f6; --redup: #aca5ba; --batang: #6f6785; --garis: rgb(255 255 255 / 0.14); }
	:global(html:not(.dark) body:has(.bd) .bg-slate-50.min-h-screen) { background: #f5f4f7; }

	h1, h2 { font-weight: 500; line-height: 1.12; text-wrap: balance; }
	h1 { font-size: clamp(30px, 4.4vw, 46px); letter-spacing: -0.045em; overflow-wrap: anywhere; }
	h2 { font-size: 22px; letter-spacing: -0.03em; }
	header p { margin-bottom: 6px; color: var(--redup); }
	.redup { color: var(--redup); font-size: 15px; }
	small { display: block; font-size: 14px; color: var(--redup); }
	.bd :is(a, button, select):focus-visible { outline: 2px solid var(--tinta); outline-offset: 3px; border-radius: 10px; }

	.panel { container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; padding: 24px; border-radius: 28px; background: var(--kabut); }
	.label { font-size: 16px; letter-spacing: 0; font-weight: 500; }
	.angka { margin: 2px 0 6px; font-size: min(72px, calc(170cqi / var(--n))); font-weight: 500; letter-spacing: -0.055em; line-height: 1.1; white-space: nowrap; }
	.baca { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; color: var(--redup); }
	.baca b { font-weight: 600; color: var(--tinta); font-variant-numeric: tabular-nums; }
	.batang { display: flex; height: 112px; margin-top: 10px; touch-action: pan-y; border-bottom: 1px solid var(--garis); }
	.batang span { flex: 1; display: flex; align-items: flex-end; padding-inline: 2px; }
	.batang i { width: 100%; max-width: 26px; margin-inline: auto; border-radius: 4px 4px 0 0; background: var(--batang); transition: background-color 0.2s; }
	.batang :is(.kini, .sorot) i { background: var(--tinta); }
	.sumbu { display: flex; justify-content: space-between; margin-top: 6px; font-size: 13px; color: var(--redup); }
	dl { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding-top: 20px; border-top: 1px solid var(--garis); }
	dt { font-size: 14px; color: var(--redup); }
	dd:not(.redup) { font-size: clamp(17px, 5.2cqi, 24px); font-weight: 500; letter-spacing: -0.03em; }
	dd.redup { font-size: 14px; }

	.kosong { padding: clamp(28px, 6vw, 56px); gap: 12px; }
	.kosong h2 { font-size: clamp(26px, 4vw, 40px); letter-spacing: -0.045em; }
	.kosong p { max-width: 34em; color: var(--redup); }
	.baris { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; }
	.tombol { display: inline-flex; align-items: center; min-height: 48px; padding: 0 22px; border-radius: 24px; background: var(--tinta); color: var(--kertas); font-weight: 600; }
	.garis { background: transparent; color: inherit; box-shadow: inset 0 0 0 1px currentColor; }

	.kepala { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 32px; }
	.kepala a, .semua { font-size: 15px; font-weight: 500; text-decoration: underline; text-decoration-color: var(--garis); text-underline-offset: 4px; }
	.kepala a:hover, .semua:hover { text-decoration-color: currentColor; }
	.semua { display: inline-block; margin-top: 14px; }
	select { max-width: min(56%, 320px); min-height: 40px; padding: 0 34px 0 14px; border: 1px solid var(--garis); border-radius: 20px; background-color: var(--kartu); color: inherit; font-size: 15px; font-weight: 500; text-overflow: ellipsis; }

	nav { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px 6px; margin-top: 18px; }
	nav a { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; line-height: 1.25; text-align: center; }
	nav span { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 18px; background: var(--kartu); box-shadow: inset 0 0 0 1px var(--garis); transition: background-color 0.25s, color 0.25s; }
	nav a:hover span { background: var(--tinta); color: var(--kertas); }

	.dua { display: grid; grid-template-columns: minmax(0, 1fr); gap: 40px; }
	.dua > section { min-width: 0; }
	.daftar { margin-top: 12px; border-top: 1px solid var(--garis); }
	.daftar li { border-bottom: 1px solid var(--garis); }
	.daftar li > :global(*) { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 64px; padding: 12px 0; }
	.daftar span { min-width: 0; overflow-wrap: anywhere; }
	.daftar b { font-weight: 600; }
	.daftar a:hover b { text-decoration: underline; text-underline-offset: 3px; }
	.daftar em { flex: none; font-style: normal; font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
	.daftar em small { font-weight: 400; }
	.daftar :global(svg) { flex: none; color: var(--redup); }
	.catatan li > :global(*) { min-height: 52px; font-size: 15px; }
	time { flex: none; font-size: 14px; color: var(--redup); font-variant-numeric: tabular-nums; }
	.tenang { margin-top: 12px; padding-top: 16px; border-top: 1px solid var(--garis); color: var(--redup); }

	@media (min-width: 860px) {
		.bd { gap: 52px; padding-top: 24px; }
		.panel { grid-template-columns: 1fr 1.1fr; gap: 32px 56px; padding: 36px 40px; }
		.kosong { grid-template-columns: 1fr; padding: 56px; gap: 12px; }
		.angka { font-size: min(72px, calc(76cqi / var(--n))); }
		.batang { height: 150px; }
		dl { grid-column: 1 / -1; grid-template-columns: 1fr 1.1fr; gap: 56px; }
		dd:not(.redup) { font-size: 26px; }
		nav { grid-template-columns: repeat(6, 1fr); gap: 28px 12px; }
		nav a { font-size: 14px; }
		nav span { width: 64px; height: 64px; border-radius: 20px; }
		.dua { grid-template-columns: 1fr 1fr; gap: 64px; }
	}
	@media (prefers-reduced-motion: reduce) { .bd :global(*) { transition: none !important; } }
</style>
