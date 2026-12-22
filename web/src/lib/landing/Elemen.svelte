<script>
	/** Satu elemen halaman. Sama di halaman publik dan editor; `k.edit` hanya menambah teks yang bisa diketik langsung. */
	import { IKON } from './ikon.js';
	import { angka, bersihkanHtml, cssGaya, hrefAksi, lolosHtml, rupiah, urlAman, urlWa, video, warnaKontras } from './alat.js';

	/** @type {{ e: any, k: any, awal?: boolean }} */
	let { e, k, awal = false } = $props();

	const d = $derived(e.data);
	// Gambar kecil template berada di dalam tautan/tombol, jadi tidak boleh berisi tautan atau formulir lagi
	const A = $derived(k.contoh ? 'span' : 'a');
	const g = $derived(e.gaya || {});
	// Pada elemen ini, warna/latar/sudut berlaku pada bendanya (tombol, foto), bukan pada kotak pembungkusnya
	const inti = $derived(['tombol', 'gambar', 'lencana', 'video'].includes(e.jenis));
	const LUAR = ['rata', 'rataHp', 'marAtas', 'marBawah'];
	const pilah = (/** @type {boolean} */ luar) => Object.fromEntries(Object.entries(g).filter(([n]) => LUAR.includes(n) === luar));
	const gayaLuar = $derived(cssGaya(inti ? pilah(true) : g));
	/** @type {Record<string, string>} */
	const KONTRAS = { utama: 'var(--lp-di-utama)', aksen: 'var(--lp-di-aksen)', teks: 'var(--lp-latar)' };
	// Latar tombol diganti tanpa mengatur warna tulisan → pilih warna yang tetap terbaca
	const kontras = $derived(e.jenis !== 'tombol' || !g.latar || g.warna ? '' : `color:${/^#/.test(g.latar) ? warnaKontras(g.latar) : KONTRAS[g.latar] || 'var(--lp-teks)'};`);
	const gayaDalam = $derived(inti ? kontras + cssGaya(pilah(false)) + (g.ukuran ? ';font-size:var(--u)' : '') : '');

	const href = $derived(d.aksi && typeof d.aksi === 'object' ? hrefAksi(d.aksi, k) : '');
	const luar = (/** @type {string} */ h) => /^https?:/i.test(h);
	const lacak = (/** @type {string} */ h) => (h.startsWith('https://wa.me/') || h.startsWith('tel:') ? 'Contact' : h.startsWith('/store/') ? 'InitiateCheckout' : undefined);

	const produk = $derived.by(() => {
		if (e.jenis !== 'produk') return [];
		const semua = k.produk || [];
		if (d.sumber === 'pilih') return d.ids.map((/** @type {any} */ id) => semua.find((/** @type {any} */ p) => String(p.id) === String(id))).filter(Boolean);
		return semua.slice(0, angka(d.jumlah, 1, 24, 6));
	});
	const beli = (/** @type {any} */ p) => (d.aksi === 'toko' && k.toko ? `/store/${encodeURIComponent(k.toko)}?beli=${encodeURIComponent(p.id)}` : urlWa(k.wa?.nomor, `Halo, saya mau pesan ${p.nama}`));

	// Waktu di editor diisi tanpa zona; usaha pengguna memakai WIB
	const sampai = $derived(d.sampai ? new Date(/[Z+]/.test(d.sampai) ? d.sampai : `${d.sampai}+07:00`).getTime() : 0);
	const sisa = $derived(k.contoh && !d.sampai ? 216930 : Math.max(0, Math.floor((sampai - Date.now()) / 1000)));
	const pecah = $derived([['hari', Math.floor(sisa / 86400)], ['jam', Math.floor(sisa / 3600) % 24], ['menit', Math.floor(sisa / 60) % 60], ['detik', sisa % 60]]);

	const terkirim = $derived(e.jenis === 'formulir' && k.terkirim === e.id);
	const lanjut = $derived(d.lanjut === 'wa' ? urlWa(d.nilai || k.wa?.nomor, k.wa?.pesan) : d.lanjut === 'url' ? urlAman(d.nilai) : '');
	const vid = $derived(e.jenis === 'video' ? video(d.url) : null);
	/** @type {Record<string, any>} */
	const TIPE = { nama: 'text', telepon: 'tel', email: 'email', angka: 'number', tanggal: 'date' };
	/** @type {Record<string, any>} */
	const ISI_OTOMATIS = { nama: 'name', telepon: 'tel', email: 'email' };

	/**
	 * Teks yang bisa diketik langsung di kanvas. Isinya dipasang sendiri (bukan oleh Svelte) karena browser
	 * mengubah simpul di dalamnya saat pengguna mengetik.
	 */
	function ketik(/** @type {HTMLElement} */ simpul, /** @type {{ nilai: string, html: boolean, kunci: string }} */ p) {
		const pasang = (/** @type {typeof p} */ x) => {
			const isi = x.html ? bersihkanHtml(x.nilai) : lolosHtml(String(x.nilai ?? ''));
			if (!simpul.isContentEditable && simpul.innerHTML !== isi) simpul.innerHTML = isi;
		};
		simpul.dataset.teks = p.kunci;
		if (p.html) simpul.dataset.html = '1';
		pasang(p);
		return { update: pasang };
	}
</script>

{#snippet ikon(/** @type {string} */ nama)}{#if IKON[nama]}<svg class="lp-i" viewBox="0 0 24 24" aria-hidden="true">{@html IKON[nama]}</svg>{/if}{/snippet}

{#snippet tulis(/** @type {string} */ tag, /** @type {string} */ kunci, /** @type {any} */ nilai, /** @type {boolean} */ html = false, /** @type {string} */ kelas = '')}
	{#if k.edit}<svelte:element this={tag} class={kelas || undefined} use:ketik={{ nilai, html, kunci }}></svelte:element>
	{:else if html}<svelte:element this={tag} class={kelas || undefined}>{@html bersihkanHtml(nilai)}</svelte:element>
	{:else}<svelte:element this={tag} class={kelas || undefined}>{nilai}</svelte:element>{/if}
{/snippet}

{#snippet kosong(/** @type {string} */ teks)}{#if k.edit}<div class="lp-kosong">{teks}</div>{/if}{/snippet}

<div
	id="e-{e.id}" data-lp={k.edit ? 'e' : undefined} data-id={k.edit ? e.id : undefined} style={gayaLuar || undefined}
	class={['lp-e', `lp-${e.jenis}`, g.rata && `lp-r-${g.rata}`, g.sembunyi && `lp-x-${g.sembunyi}`, g.animasi && `lp-an lp-an-${g.animasi}`]}
>
	{#if e.jenis === 'judul'}
		{@render tulis(['h1', 'h2', 'h3', 'h4', 'p'].includes(d.tag) ? d.tag : 'h2', 'html', d.html, true)}
	{:else if e.jenis === 'teks'}
		{@render tulis('div', 'html', d.html, true)}
	{:else if e.jenis === 'tombol'}
		<svelte:element this={A} class="lp-t lp-t-{d.ukuran} lp-v-{d.varian}" class:lp-lebarpenuh={d.penuh} href={href || undefined} style={gayaDalam || undefined} target={d.tabBaru && luar(href) ? '_blank' : undefined} rel={luar(href) ? 'noopener' : undefined} data-lacak={lacak(href)}>
			{@render ikon(d.ikon)}{@render tulis('span', 'teks', d.teks)}
		</svelte:element>
	{:else if e.jenis === 'gambar'}
		{#snippet foto()}<img class="lp-img" src={d.src} alt={d.alt} loading={awal ? 'eager' : 'lazy'} fetchpriority={awal ? 'high' : undefined} decoding="async" style="{gayaDalam}{/^\d+\/\d+$/.test(d.rasio) ? `;aspect-ratio:${d.rasio};object-fit:${d.pas === 'contain' ? 'contain' : 'cover'}` : ''}" />{/snippet}
		{#if d.src}{#if d.tautan}<svelte:element this={A} href={d.tautan} rel="noopener">{@render foto()}</svelte:element>{:else}{@render foto()}{/if}{:else}{@render kosong('Klik lalu pilih gambar')}{/if}
	{:else if e.jenis === 'video'}
		{#if vid?.jenis === 'berkas'}
			<div class="lp-vid" style={gayaDalam || undefined}><video src={vid.src} poster={d.sampul || undefined} controls={!k.edit} preload="none" playsinline><track kind="captions" /></video></div>
		{:else if vid}
			<svelte:element this={A} class="lp-vid" style={gayaDalam || undefined} href={d.url} data-video={vid.src} target="_blank" rel="noopener" aria-label="Putar video">
				{#if d.sampul || vid.sampul}<img src={d.sampul || vid.sampul} alt="" loading="lazy" />{/if}<span class="lp-main">{@render ikon('main')}</span>
			</svelte:element>
		{:else}{@render kosong('Tempel tautan YouTube, Vimeo, atau MP4')}{/if}
	{:else if e.jenis === 'daftar'}
		<ul class="lp-poin">{#each d.butir as b, i (i)}<li>{@render ikon(d.ikon)}{@render tulis('span', `butir.${i}.teks`, b.teks)}</li>{/each}</ul>
	{:else if e.jenis === 'lencana'}
		<span class="lp-label" style={gayaDalam || undefined}>{@render ikon(d.ikon)}{@render tulis('span', 'teks', d.teks)}</span>
	{:else if e.jenis === 'pemisah'}
		<hr style="--t:{angka(d.tebal, 1, 20, 1)}px" />
	{:else if e.jenis === 'jarak'}
		<div style="height:{angka(d.tinggi, 0, 400, 40)}px"></div>
	{:else if e.jenis === 'kotak'}
		<div class="lp-ko" class:lp-ko-kiri={d.letak === 'kiri'}>
			{#if d.ikon}<span class="lp-ko-i">{@render ikon(d.ikon)}</span>{/if}
			<div>{@render tulis('b', 'judul', d.judul)}{@render tulis('div', 'teks', d.teks, false, 'lp-pudar')}</div>
		</div>
	{:else if e.jenis === 'statistik'}
		<div class="lp-angka">{@render tulis('b', 'angka', d.angka)}{@render tulis('span', 'label', d.label, false, 'lp-pudar')}</div>
	{:else if e.jenis === 'testimoni'}
		{#if d.bintang > 0}<div class="lp-bin" role="img" aria-label="{d.bintang} dari 5 bintang">{#each { length: angka(d.bintang, 0, 5, 5) } as _, i (i)}{@render ikon('bintang')}{/each}</div>{/if}
		{@render tulis('div', 'teks', d.teks)}
		<div class="lp-orang">{#if d.foto}<img src={d.foto} alt="" loading="lazy" />{/if}<div>{@render tulis('b', 'nama', d.nama)}{#if d.peran || k.edit}<br />{@render tulis('small', 'peran', d.peran, false, 'lp-pudar')}{/if}</div></div>
	{:else if e.jenis === 'faq'}
		{#each d.butir as b, i (i)}<details open={k.edit || undefined}><summary>{@render tulis('span', `butir.${i}.tanya`, b.tanya)}{@render ikon('bawah')}</summary>{@render tulis('div', `butir.${i}.jawab`, b.jawab)}</details>{/each}
	{:else if e.jenis === 'galeri'}
		{@const isi = d.gambar.filter((/** @type {any} */ x) => x.src)}
		{#if isi.length}<div class="lp-kisi" style="--n:{angka(d.kolom, 1, 6, 3)}">{#each isi as f, i (i)}<img src={f.src} alt={f.alt} loading="lazy" decoding="async" style="aspect-ratio:{/^\d+\/\d+$/.test(d.rasio) ? d.rasio : 'auto'}" />{/each}</div>{:else}{@render kosong('Klik lalu tambahkan foto galeri')}{/if}
	{:else if e.jenis === 'harga'}
		<div class="lp-paket" class:lp-unggul={d.unggulan}>
			{#if d.label}<div>{@render tulis('span', 'label', d.label, false, 'lp-label')}</div>{/if}
			<div>{@render tulis('b', 'nama', d.nama)}{#if d.coret}<br /><s>{d.coret}</s>{/if}<div>{@render tulis('span', 'harga', d.harga, false, 'lp-paket-h')} {#if d.satuan}<span class="lp-pudar">{d.satuan}</span>{/if}</div></div>
			<ul class="lp-poin">{#each d.butir as b, i (i)}<li>{@render ikon('centang')}{@render tulis('span', `butir.${i}.teks`, b.teks)}</li>{/each}</ul>
			{#if d.tombol}<svelte:element this={A} class="lp-t {d.unggulan ? 'lp-v-isi' : 'lp-v-garis'}" href={href || undefined} data-lacak={lacak(href)}>{@render tulis('span', 'tombol', d.tombol)}</svelte:element>{/if}
		</div>
	{:else if e.jenis === 'produk'}
		{#if produk.length}
			<div class="lp-kisi" style="--n:{angka(d.kolom, 1, 5, 3)}">
				{#each produk as p (p.id)}
					{@const habis = Number(p.stok) <= 0}
					{@const h = beli(p)}
					<div class="lp-prod">
						{#if p.foto}<img class="lp-prod-f" src={p.foto} alt={p.nama} loading="lazy" decoding="async" />{:else}<div class="lp-prod-f">{@render ikon('kotak')}</div>{/if}
						<div class="lp-prod-t"><b>{p.nama}</b><strong>{rupiah(p.hargaJual)}</strong>{#if d.tampilStok}<small>{habis ? 'Stok habis' : `Stok ${Number(p.stok)}`}</small>{/if}
							{#if d.tombol && (h || k.edit)}<svelte:element this={A} class="lp-t lp-t-s lp-v-isi" href={habis || !h ? undefined : h} aria-disabled={habis || undefined} data-lacak={lacak(h)}>{habis ? 'Habis' : d.tombol}</svelte:element>{/if}</div>
					</div>
				{/each}
			</div>
		{:else}{@render kosong(k.contoh ? 'Produk dari tokomu tampil di sini' : 'Belum ada produk aktif. Tambahkan produk di menu Produk.')}{/if}
	{:else if e.jenis === 'hitung'}
		{#if sisa > 0}<div class="lp-hm" data-sampai={sampai} data-selesai={d.selesai}>{#each pecah as [nama, n] (nama)}<span><b>{String(n).padStart(2, '0')}</b>{nama}</span>{/each}</div>
		{:else if sampai}<p>{d.selesai}</p>{:else}{@render kosong('Atur tanggal berakhir promo di panel kanan')}{/if}
	{:else if e.jenis === 'formulir'}
		{#if terkirim}
			<div class="lp-pesan" role="status" data-lead={lanjut}>{d.sukses}{#if lanjut} <a href={lanjut}>Lanjutkan</a>{/if}</div>
		{:else}
			<svelte:element this={k.contoh ? 'div' : 'form'} class="lp-form" method="POST" action="?/kirim#e-{e.id}">
				{#if k.galat?.id === e.id}<div class="lp-pesan lp-galat" role="alert">{k.galat.pesan}</div>{/if}
				{#if !k.contoh}<input type="hidden" name="elemen" value={e.id} /><input type="hidden" name="asal" />
				<label class="lp-jebak" aria-hidden="true">Kosongkan<input name="situs" tabindex="-1" autocomplete="off" /></label>{/if}
				{#each d.kolom as f, i (i)}
					{@const nilai = k.galat?.id === e.id ? k.galat.isian?.[`f${i}`] : undefined}
					{#if f.jenis === 'setuju'}
						<label class="lp-cek"><input type="checkbox" name="f{i}" disabled={k.contoh} value="Ya" required={f.wajib} /><span>{f.label}</span></label>
					{:else}
						<label><span>{f.label}{f.wajib ? ' *' : ''}</span>
							{#if f.jenis === 'panjang'}<textarea name="f{i}" disabled={k.contoh} required={f.wajib} placeholder={f.isian} maxlength="2000">{nilai ?? ''}</textarea>
							{:else if f.jenis === 'pilihan'}<select name="f{i}" disabled={k.contoh} required={f.wajib} value={nilai ?? ''}><option value="">Pilih…</option>{#each String(f.pilihan).split(/[\n,]/).map((x) => x.trim()).filter(Boolean) as o, j (j)}<option value={o}>{o}</option>{/each}</select>
							{:else}<input name="f{i}" disabled={k.contoh} type={TIPE[f.jenis] || 'text'} autocomplete={ISI_OTOMATIS[f.jenis]} required={f.wajib} placeholder={f.isian} value={nilai ?? ''} maxlength="200" />{/if}
						</label>
					{/if}
				{/each}
				<svelte:element this={k.contoh ? 'span' : 'button'} class="lp-t lp-v-isi lp-lebarpenuh" type="submit">{@render tulis('span', 'tombol', d.tombol)}</svelte:element>
				{#if d.catatan}<small class="lp-pudar">{d.catatan}</small>{/if}
			</svelte:element>
		{/if}
	{:else if e.jenis === 'sosial'}
		{@const isi = d.butir.map((/** @type {any} */ b) => ({ ...b, h: b.jenis === 'whatsapp' && !b.url ? urlWa(k.wa?.nomor, k.wa?.pesan) : b.url })).filter((/** @type {any} */ b) => b.h || k.edit)}
		<div class="lp-sos">{#each isi as b, i (i)}<svelte:element this={A} href={b.h || undefined} target="_blank" rel="noopener" aria-label={b.jenis}>{@render ikon(b.jenis)}</svelte:element>{/each}</div>
	{:else if e.jenis === 'menu'}
		<nav class="lp-menu">{#each d.butir as b, i (i)}<svelte:element this={A} href={b.tautan || undefined}>{@render tulis('span', `butir.${i}.teks`, b.teks)}</svelte:element>{/each}</nav>
	{:else if e.jenis === 'peta'}
		{#if d.alamat && !k.contoh}<iframe title="Peta lokasi" height={angka(d.tinggi, 160, 700, 320)} loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q={encodeURIComponent(d.alamat)}&output=embed" style={k.edit ? 'pointer-events:none' : undefined}></iframe>{:else}{@render kosong('Isi alamat untuk menampilkan peta')}{/if}
	{/if}
</div>
