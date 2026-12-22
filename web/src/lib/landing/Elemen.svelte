<script>
	/** Satu elemen halaman. Sama di halaman publik dan editor; `k.edit` hanya menambah teks yang bisa diketik langsung. */
	import { IKON } from './ikon.js';
	import { angka, bersihkanHtml, cssFoto, cssGaya, hrefAksi, lolosHtml, rupiah, urlAman, urlWa, video, warnaKontras } from './alat.js';
	import { gerak } from './gerak.js';

	/** @type {{ e: any, k: any, awal?: boolean, waris?: any }} waris = animasi dari section */
	let { e, k, awal = false, waris = null } = $props();

	const d = $derived(e.data);
	// Gambar kecil template berada di dalam tautan/tombol, jadi tidak boleh berisi tautan atau formulir lagi
	const A = $derived(k.contoh ? 'span' : 'a');
	const g = $derived(e.gaya || {});
	// Pada elemen ini, warna/latar/sudut berlaku pada bendanya (tombol, foto), bukan pada kotak pembungkusnya
	const inti = $derived(['tombol', 'gambar', 'lencana', 'video'].includes(e.jenis));
	const LUAR = ['rata', 'rataHp', 'marAtas', 'marBawah', 'marAtasHp', 'marBawahHp', 'geserX', 'geserY', 'geserXHp', 'geserYHp', 'putar', 'transparan', 'lapis'];
	const pilah = (/** @type {boolean} */ luar) => Object.fromEntries(Object.entries(g).filter(([n]) => LUAR.includes(n) === luar));
	const gr = $derived(k.contoh ? { kelas: '', gaya: '' } : gerak(g, { jenis: e.jenis, waris }));
	const gayaLuar = $derived([cssGaya(inti ? pilah(true) : g), gr.gaya].filter(Boolean).join(';'));
	/** @type {Record<string, string>} */
	const KONTRAS = { utama: 'var(--lp-di-utama)', aksen: 'var(--lp-di-aksen)', teks: 'var(--lp-latar)' };
	// Latar tombol diganti tanpa mengatur warna tulisan → pilih warna yang tetap terbaca
	const kontras = $derived(e.jenis !== 'tombol' || !g.latar || g.warna ? '' : `color:${/^#/.test(g.latar) ? warnaKontras(g.latar) : KONTRAS[g.latar] || 'var(--lp-teks)'};`);
	const gayaDalam = $derived(inti ? kontras + cssGaya(pilah(false)) + (g.ukuran ? ';font-size:var(--u)' : '') : '');
	const olah = $derived(cssFoto(g));
	// Foto bawaan template punya versi kecil untuk gambar mini di panel
	const src = (/** @type {string} */ u) => (k.contoh && u?.startsWith('/lp-foto/') ? u.replace('.webp', '-k.webp') : u);
	const bingkai = (/** @type {string} */ r) => (/^\d+\/\d+$/.test(r) ? `aspect-ratio:${r}` : '');
	const sel = (/** @type {string} */ t) => String(t).split('|').map((x) => x.trim());

	const href = $derived(d.aksi && typeof d.aksi === 'object' ? hrefAksi(d.aksi, k) : '');
	const luar = (/** @type {string} */ h) => /^https?:/i.test(h);
	const lacak = (/** @type {string} */ h) => (h.startsWith('https://wa.me/') || h.startsWith('tel:') ? 'Contact' : h.startsWith('/store/') ? 'InitiateCheckout' : undefined);

	const teksRingkas = (/** @type {string} */ t) => String(t || '').slice(0, 120);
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

{#snippet geseran(/** @type {any[]} */ isi, /** @type {number} */ tampil, /** @type {any} */ satuan)}
	<div class="lp-gs" data-geser={d.otomatis ? 'auto' : ''} style="--n:{angka(tampil, 1, 5, 1)}">
		<div class="lp-gs-r">{#each isi as x, i (i)}<div>{@render satuan(x, i)}</div>{/each}</div>
		{#if isi.length > 1 && !k.contoh}<div class="lp-gs-a"><button type="button" aria-label="Sebelumnya">{@render ikon('panah')}</button><button type="button" aria-label="Berikutnya">{@render ikon('panah')}</button></div>{/if}
	</div>
{/snippet}

{#snippet kosong(/** @type {string} */ teks)}{#if k.edit}<div class="lp-kosong">{teks}</div>{/if}{/snippet}

<div
	id="e-{e.id}" data-lp={k.edit ? 'e' : undefined} data-id={k.edit ? e.id : undefined} data-urut={gr.urut} data-ulangi={gr.ulangi} data-huruf={gr.huruf} style={gayaLuar || undefined}
	class={['lp-e', `lp-${e.jenis}`, g.rata && `lp-r-${g.rata}`, g.sembunyi && `lp-x-${g.sembunyi}`, gr.kelas, g.sorot && `lp-h-${g.sorot}`, g.warna && g.warna2 && 'lp-gradasi', (g.geserX || g.geserY || g.geserXHp || g.geserYHp || g.putar) && 'lp-ubah']}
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
		{#snippet foto()}<img class="lp-img" src={src(d.src)} alt={d.alt} loading={awal ? 'eager' : 'lazy'} fetchpriority={awal ? 'high' : undefined} decoding="async" data-besar={d.besar && !d.tautan ? '' : undefined} style="{gayaDalam}{bingkai(d.rasio) ? `;${bingkai(d.rasio)};object-fit:${d.pas === 'contain' ? 'contain' : 'cover'}` : ''}{olah ? `;${olah}` : ''}" />{/snippet}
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
		<div class="lp-angka" data-naik={d.naik && !k.edit ? '' : undefined}>{@render tulis('b', 'angka', d.angka)}{@render tulis('span', 'label', d.label, false, 'lp-pudar')}</div>
	{:else if e.jenis === 'testimoni'}
		{#if d.bintang > 0}<div class="lp-bin" role="img" aria-label="{d.bintang} dari 5 bintang">{#each { length: angka(d.bintang, 0, 5, 5) } as _, i (i)}{@render ikon('bintang')}{/each}</div>{/if}
		{@render tulis('div', 'teks', d.teks)}
		<div class="lp-orang">{#if d.foto}<img src={src(d.foto)} alt="" loading="lazy" />{/if}<div>{@render tulis('b', 'nama', d.nama)}{#if d.peran || k.edit}<br />{@render tulis('small', 'peran', d.peran, false, 'lp-pudar')}{/if}</div></div>
	{:else if e.jenis === 'faq'}
		{#each d.butir as b, i (i)}<details open={k.edit || undefined}><summary>{@render tulis('span', `butir.${i}.tanya`, b.tanya)}{@render ikon('bawah')}</summary>{@render tulis('div', `butir.${i}.jawab`, b.jawab)}</details>{/each}
	{:else if e.jenis === 'galeri'}
		{@const isi = d.gambar.filter((/** @type {any} */ x) => x.src)}
		{#if isi.length}<div class="lp-kisi lp-kisi-{d.tata}" style="--n:{angka(d.kolom, 1, 6, 3)}">{#each isi as f, i (i)}<img src={src(f.src)} alt={f.alt} loading="lazy" decoding="async" data-besar={d.besar ? '' : undefined} style="{d.tata === 'kisi' ? bingkai(d.rasio) : ''}{olah ? `;${olah}` : ''}" />{/each}</div>{:else}{@render kosong('Klik lalu tambahkan foto galeri')}{/if}
	{:else if e.jenis === 'harga'}
		<div class="lp-paket" class:lp-unggul={d.unggulan}>
			{#if d.label}<div>{@render tulis('span', 'label', d.label, false, 'lp-label')}</div>{/if}
			<div>{@render tulis('b', 'nama', d.nama)}{#if d.coret}<br /><s>{d.coret}</s>{/if}<div>{@render tulis('span', 'harga', d.harga, false, 'lp-paket-h')} {#if d.satuan}<span class="lp-pudar">{d.satuan}</span>{/if}</div></div>
			<ul class="lp-poin">{#each d.butir as b, i (i)}<li>{@render ikon('centang')}{@render tulis('span', `butir.${i}.teks`, b.teks)}</li>{/each}</ul>
			{#if d.tombol}<svelte:element this={A} class="lp-t {d.unggulan ? 'lp-v-isi' : 'lp-v-garis'}" href={href || undefined} data-lacak={lacak(href)}>{@render tulis('span', 'tombol', d.tombol)}</svelte:element>{/if}
		</div>
	{:else if e.jenis === 'produk'}
		{#if produk.length}
			<div class="lp-kisi lp-etalase lp-etalase-{d.tata}" style="--n:{d.tata === 'kisi' ? Math.min(angka(d.kolom, 1, 5, 3), Math.max(2, produk.length)) : angka(d.kolom, 1, 5, 3)}">
				{#each produk as p (p.id)}
					{@const habis = Number(p.stok) <= 0}
					{@const h = beli(p)}
					<div class="lp-prod">
						{#if p.foto}<img class="lp-prod-f" src={p.foto} alt={p.nama} loading="lazy" decoding="async" />{:else}<div class="lp-prod-f">{@render ikon('kotak')}</div>{/if}
						<div class="lp-prod-t"><b>{p.nama}</b><strong>{rupiah(p.hargaJual)}</strong>{#if d.tampilStok}<small>{habis ? 'Stok habis' : `Stok ${Number(p.stok)}`}</small>{/if}
							{#if d.tombol && (h || k.edit)}<svelte:element this={A} class="lp-t lp-t-s lp-v-isi" href={habis || !h ? undefined : h} aria-disabled={habis || undefined} data-produk={k.contoh ? undefined : p.id} data-lacak={lacak(h)}>{habis ? 'Habis' : d.tombol}</svelte:element>{/if}</div>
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
				{#if !k.contoh}<input type="hidden" name="elemen" value={e.id} /><input type="hidden" name="asal" /><input type="hidden" name="kunci" />
				<label class="lp-jebak" aria-hidden="true">Kosongkan<input name="situs" tabindex="-1" autocomplete="off" /></label>{/if}
				{#each d.kolom as f, i (i)}
					{@const nilai = k.galat?.id === e.id ? k.galat.isian?.[`f${i}`] : undefined}
					{#if f.jenis === 'radio' || f.jenis === 'banyak'}
						<fieldset class="lp-opsi"><legend>{f.label}{f.wajib ? ' *' : ''}</legend>{#each String(f.pilihan).split(/[\n,]/).map((x) => x.trim()).filter(Boolean) as o, j (j)}<label class="lp-cek"><input type={f.jenis === 'radio' ? 'radio' : 'checkbox'} name="f{i}" value={o} disabled={k.contoh} required={f.wajib && f.jenis === 'radio'} checked={nilai === o} /><span>{o}</span></label>{/each}</fieldset>
					{:else if f.jenis === 'setuju'}
						<label class="lp-cek"><input type="checkbox" name="f{i}" disabled={k.contoh} value="Ya" required={f.wajib} /><span>{f.label}</span></label>
					{:else}
						<label class:lp-separuh={f.separuh}><span>{f.label}{f.wajib ? ' *' : ''}</span>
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
		<!-- Di HP menu menjadi tombol; <details> jalan tanpa JavaScript -->
		<details class="lp-ham"><summary aria-label="Buka menu"><svg class="lp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></summary><div>{#each d.butir as b, i (i)}<svelte:element this={A} href={b.tautan || undefined}>{b.teks}</svelte:element>{/each}</div></details>
	{:else if e.jenis === 'kartu'}
		<svelte:element this={href && !d.tombol && !k.edit ? A : 'div'} href={href && !d.tombol && !k.edit ? href : undefined} class="lp-krt lp-krt-{d.letak}" data-lacak={!d.tombol ? lacak(href) : undefined}>
			{#if d.src}<div class="lp-krt-f" style={bingkai(d.rasio)}><img src={src(d.src)} alt={teksRingkas(d.judul)} loading="lazy" decoding="async" style={olah || undefined} /></div>{:else}{@render kosong('Pilih foto kartu')}{/if}
			<div class="lp-krt-t">{#if d.label}<small>{d.label}</small>{/if}{@render tulis('b', 'judul', d.judul)}{#if d.teks || k.edit}{@render tulis('div', 'teks', d.teks, false, 'lp-pudar')}{/if}
				{#if d.tombol}<svelte:element this={A} class="lp-krt-a" href={href || undefined} data-lacak={lacak(href)}>{@render tulis('span', 'tombol', d.tombol)}{@render ikon('panah')}</svelte:element>{/if}</div>
		</svelte:element>
	{:else if e.jenis === 'ikon'}
		<span class="lp-ik lp-ik-{d.bentuk}" style="--b:{angka(d.besar, 16, 240, 56)}px">{@render ikon(d.ikon)}</span>
	{:else if e.jenis === 'kutipan'}
		<blockquote class="lp-kutip">{@render tulis('p', 'teks', d.teks)}{#if d.sumber || k.edit}{@render tulis('cite', 'sumber', d.sumber)}{/if}</blockquote>
	{:else if e.jenis === 'slider'}
		{@const isi = d.gambar.filter((/** @type {any} */ x) => x.src)}
		{#if isi.length}{#snippet foto2(/** @type {any} */ f)}<img src={src(f.src)} alt={f.alt} loading="lazy" decoding="async" style="{bingkai(d.rasio)}{olah ? `;${olah}` : ''}" />{/snippet}{@render geseran(isi, d.tampil, foto2)}{:else}{@render kosong('Klik lalu tambahkan foto slider')}{/if}
	{:else if e.jenis === 'ulasan'}
		{#snippet satu(/** @type {any} */ b, /** @type {number} */ i)}<div class="lp-ulas">{#if b.bintang > 0}<div class="lp-bin" role="img" aria-label="{b.bintang} dari 5 bintang">{#each { length: angka(b.bintang, 0, 5, 5) } as _, j (j)}{@render ikon('bintang')}{/each}</div>{/if}{@render tulis('div', `butir.${i}.teks`, b.teks)}<div class="lp-orang">{#if b.foto}<img src={src(b.foto)} alt="" loading="lazy" />{/if}<div>{@render tulis('b', `butir.${i}.nama`, b.nama)}{#if b.peran}<br /><small class="lp-pudar">{b.peran}</small>{/if}</div></div></div>{/snippet}
		{@render geseran(d.butir, d.tampil, satu)}
	{:else if e.jenis === 'tab'}
		<div class="lp-tabel-tab" data-tab>
			<div class="lp-tab-k" role="tablist">{#each d.butir as b, i (i)}<svelte:element this={k.contoh ? 'span' : 'button'} type="button" role="tab" aria-selected={i === 0}>{b.judul}</svelte:element>{/each}</div>
			{#each d.butir as b, i (i)}<div class="lp-tab-i" role="tabpanel" class:lp-tab-ada={b.gambar} data-pertama={i === 0 ? '' : undefined}><div>{@render tulis('b', `butir.${i}.judul`, b.judul)}{@render tulis('p', `butir.${i}.teks`, b.teks)}</div>{#if b.gambar}<img src={src(b.gambar)} alt="" loading="lazy" />{/if}</div>{/each}
		</div>
	{:else if e.jenis === 'banding'}
		{#if d.sebelum && d.sesudah}
			<div class="lp-band" style="{bingkai(d.rasio) || 'aspect-ratio:4/3'}" data-banding><img src={src(d.sesudah)} alt={d.labelB} loading="lazy" /><img class="lp-band-a" src={src(d.sebelum)} alt={d.labelA} loading="lazy" /><span class="lp-band-l">{d.labelA}</span><span class="lp-band-l lp-band-r">{d.labelB}</span><i></i>{#if !k.contoh}<input type="range" min="0" max="100" value="50" aria-label="Geser untuk membandingkan" />{/if}</div>
		{:else}{@render kosong('Pilih foto sebelum dan sesudah')}{/if}
	{:else if e.jenis === 'berjalan'}
		<div class="lp-jalan" style="--d:{angka(d.detik, 6, 120, 24)}s">{#each [0, 1] as r (r)}<div aria-hidden={r ? 'true' : undefined}>{#each [...d.butir, ...d.butir] as b, i (i)}<span>{b.teks}</span>{@render ikon(d.pemisah)}{/each}</div>{/each}</div>
	{:else if e.jenis === 'logo'}
		{@const isi = d.gambar.filter((/** @type {any} */ x) => x.src)}
		{#if isi.length}<div class={['lp-lg', d.abu && 'lp-abu', d.jalan && 'lp-jalan']} style="--t:{angka(d.tinggi, 16, 160, 40)}px;--d:28s">{#each d.jalan ? [0, 1] : [0] as r (r)}<div aria-hidden={r ? 'true' : undefined}>{#each d.jalan ? [...isi, ...isi] : isi as f, i (i)}<img src={f.src} alt={r || i >= isi.length ? '' : f.alt} loading="lazy" />{/each}</div>{/each}</div>{:else}{@render kosong('Tambahkan logo mitra, media, atau metode bayar')}{/if}
	{:else if e.jenis === 'tabel'}
		{@const u = Number(d.unggul) - 1}
		<div class="lp-tabel-g"><table><thead><tr>{#each sel(d.kepala) as h, i (i)}<th scope="col" class:lp-kol={i === u}>{h}</th>{/each}</tr></thead>
			<tbody>{#each d.butir as b, i (i)}<tr>{#each sel(b.teks) as s, j (j)}<svelte:element this={j ? 'td' : 'th'} scope={j ? undefined : 'row'} class:lp-kol={j === u}>{#if /^(ya|v)$/i.test(s)}<span class="lp-ya" role="img" aria-label="Ya">{@render ikon('centang')}</span>{:else if /^(tidak|x)$/i.test(s)}<span class="lp-tdk" role="img" aria-label="Tidak">{@render ikon('silang')}</span>{:else}{s}{/if}</svelte:element>{/each}</tr>{/each}</tbody></table></div>
	{:else if e.jenis === 'linimasa'}
		<ol class="lp-lini">{#each d.butir as b, i (i)}<li>{@render tulis('span', `butir.${i}.waktu`, b.waktu, false, 'lp-lini-w')}<div>{@render tulis('b', `butir.${i}.judul`, b.judul)}{@render tulis('div', `butir.${i}.teks`, b.teks, false, 'lp-pudar')}</div></li>{/each}</ol>
	{:else if e.jenis === 'kemajuan'}
		<div class="lp-maju">{#each d.butir as b, i (i)}<div><div>{@render tulis('span', `butir.${i}.teks`, b.teks)}<b>{angka(b.persen, 0, 100, 0)}%</b></div><i><i style="width:{angka(b.persen, 0, 100, 0)}%"></i></i></div>{/each}</div>
	{:else if e.jenis === 'daftarHarga'}
		<ul class="lp-dh">{#each d.butir as b, i (i)}<li><div>{@render tulis('b', `butir.${i}.nama`, b.nama)}<i></i>{@render tulis('strong', `butir.${i}.harga`, b.harga)}</div>{#if b.ket}{@render tulis('small', `butir.${i}.ket`, b.ket, false, 'lp-pudar')}{/if}</li>{/each}</ul>
	{:else if e.jenis === 'kupon'}
		<div class="lp-kpn"><div>{@render tulis('b', 'kode', d.kode)}{@render tulis('span', 'teks', d.teks, false, 'lp-pudar')}</div>{#if d.tombol}<svelte:element this={k.contoh ? 'span' : 'button'} type="button" class="lp-t lp-t-s lp-v-isi" data-salin={d.kode}>{@render tulis('span', 'tombol', d.tombol)}</svelte:element>{/if}</div>
	{:else if e.jenis === 'peta'}
		{#if d.alamat && !k.contoh}<iframe title="Peta lokasi" height={angka(d.tinggi, 160, 700, 320)} loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q={encodeURIComponent(d.alamat)}&output=embed" style={k.edit ? 'pointer-events:none' : undefined}></iframe>{:else}{@render kosong('Isi alamat untuk menampilkan peta')}{/if}
	{/if}
</div>
