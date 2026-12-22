<script>
	/**
	 * Halaman tamu (landing page) di "/": maket porselen usaha kecil, dengan satu pita nota yang mengalir.
	 *
	 * Ringan karena: tanpa video, tanpa pustaka 3D, tanpa blur/filter. Semua benda dibuat lewat kode oleh mesin
	 * WebGL mini (./tiga-d, dimuat setelah halaman tampil) yang menurunkan mutunya sendiri di HP lemah.
	 * Teks dan tombol tetap HTML biasa, jadi halaman terbaca walaupun 3D belum atau tidak bisa jalan.
	 */
	import { onMount, tick } from 'svelte';
	import Panggung from './Panggung.svelte';

	const tahun = new Date().getFullYear();
	const menu = [['#cerita', 'Cara kerja'], ['#modul', 'Modul'], ['#ai', 'Bizgrow AI'], ['#aplikasi', 'Aplikasi'], ['#harga', 'Harga'], ['#faq', 'FAQ']];
	let menuTerbuka = $state(false);

	// ── Cara kerja: laptop mengikuti guliran ──────────────────────────────────
	const langkah = [
		{ judul: 'Jual dalam hitungan detik', isi: 'Ketuk produk, pilih varian, terima tunai, QRIS, atau transfer. Stok berkurang dan kas laci bertambah saat itu juga.' },
		{ judul: 'Setiap rupiah tercatat', isi: 'Penjualan, pembelian, dan gaji otomatis menjadi jurnal debit dan kredit. Tidak ada lagi buku kas yang tertinggal.' },
		{ judul: 'Pantau dari mana saja', isi: 'Saldo kas, pemasukan, pengeluaran, dan stok menipis ada di satu dasbor yang selalu terbaru, di web maupun HP.' },
		{ judul: 'Pahami arah bisnis', isi: 'Tren bulanan, laba rugi, neraca, dan metode bayar terpopuler. Keputusan berdasarkan angka, bukan perkiraan.' }
	];
	/** @type {HTMLElement} */ let elLangkah;
	/** @type {any} */ let pCerita = $state(null);
	let aktif = $state(0);

	// ── Rak modul ─────────────────────────────────────────────────────────────
	const modul = [
		{ n: 'Kasir', j: 'Kasir (POS)', t: 'Ketuk produk, pilih varian, terima tunai, QRIS, atau transfer, lalu tutup shift dengan hitungan kas yang jelas.', g: 'web-kasir' },
		{ n: 'Pembukuan', j: 'Pembukuan otomatis', t: 'Laba rugi, neraca, dan buku besar tersusun sendiri dari transaksi harian, tanpa menyentuh spreadsheet.', g: 'web-laporan' },
		{ n: 'Produk & stok', j: 'Produk & stok', t: 'Varian, kategori, harga modal, stok opname, dan peringatan stok menipis, lengkap dengan riwayat setiap perubahan.', g: 'web-produk' },
		{ n: 'Pengadaan', j: 'Pengadaan', t: 'Purchase order, penerimaan barang, retur, dan tagihan supplier.', g: '' },
		{ n: 'Absensi', j: 'HR & absensi', t: 'Absensi dengan PIN dan lokasi, cuti, dan lembur untuk seluruh tim.', g: 'web-hr' },
		{ n: 'Penggajian', j: 'Penggajian', t: 'Slip gaji dan payroll yang langsung masuk ke laporan keuangan.', g: '' },
		{ n: 'CRM', j: 'CRM & penjualan', t: 'Pipeline deal, penawaran, sales order, aktivitas, dan target tim penjualan.', g: 'web-crm' },
		{ n: 'Toko online', j: 'Toko online & website', t: 'Katalog publik dan halaman usaha Anda sendiri, tanpa koding.', g: '' },
		{ n: 'Cabang', j: 'Banyak unit & cabang', t: 'Satu akun untuk semua usaha, tiap cabang dengan datanya sendiri.', g: '' },
		{ n: 'Layanan', j: 'Layanan pelanggan', t: 'Tiket keluhan, inbox, dan knowledge base agar jawaban tim seragam.', g: '' },
		{ n: 'Marketing', j: 'Marketing', t: 'Kampanye, leads, jadwal media sosial, dan landing page promosi.', g: '' },
		{ n: 'Pajak', j: 'Pajak & tutup buku', t: 'Rekap PPN per bulan dan kunci periode yang sudah final.', g: '' }
	];
	const modulLain = ['Stok opname', 'Portal karyawan', 'Penawaran & sales order', 'Website usaha', 'Laporan WhatsApp', 'Piutang & hutang', 'Aset tetap', 'Anggaran'];
	let pilih = $state(0);
	/** @type {any} */ let pRak = $state(null);
	const pilihModul = (/** @type {number} */ k) => { pilih = k; pRak?.panggil('ambil', k); };
	const dariRak = (/** @type {number} */ k) => { pilih = k; pRak.setel({ pilih: k }); };

	// ── Asisten AI ────────────────────────────────────────────────────────────
	const tanya = [
		{ t: 'jual kopi susu 3 cup tunai', j: 'Tercatat. Penjualan Kopi Susu ×3, Rp54.000 masuk ke Kas Tunai. Jurnal debit dan kredit dibuat otomatis.' },
		{ t: 'omzet hari ini berapa?', j: 'Omzet hari ini Rp98.000 dari 3 transaksi. Produk terlaris: Roti Bakar Keju.' },
		{ t: 'produk apa yang hampir habis?', j: '2 produk menipis: Croissant Cokelat (habis) dan Es Teh Manis (sisa 3). Mau saya buatkan PO ke supplier?' }
	];
	let obrolan = $state([{ saya: true, t: tanya[0].t }, { saya: false, t: tanya[0].j }]);
	let mengetik = $state(false);
	/** @type {any} */ let pAsisten = $state(null);
	/** @type {HTMLElement} */ let kotakChat;
	const keBawah = async () => { await tick(); kotakChat.scrollTop = kotakChat.scrollHeight; };
	const kirim = (/** @type {typeof tanya[number]} */ q) => {
		if (mengetik) return;
		obrolan.push({ saya: true, t: q.t }); mengetik = true; keBawah();
		pAsisten?.panggil('sapa', 0.7);
		setTimeout(() => { mengetik = false; obrolan.push({ saya: false, t: q.j }); keBawah(); pAsisten?.panggil('sapa', 0.5); }, 900);
	};

	// ── Aplikasi Android ──────────────────────────────────────────────────────
	const layar = [['hp-beranda', 'Beranda & AI'], ['hp-dasbor', 'Arus kas'], ['hp-kasir', 'Kasir'], ['hp-varian', 'Pilih varian'], ['hp-bayar', 'Pembayaran'], ['hp-shift', 'Tutup shift'], ['hp-laporan', 'Laporan'], ['hp-gelap', 'Mode gelap']];
	let hp = $state(2);
	/** @type {any} */ let pHp = $state(null);
	const opsiHp = { layar: layar.map((l) => l[0]), awal: 2 };
	const geserHp = (/** @type {number} */ d) => { const i = Math.max(0, Math.min(layar.length - 1, hp + d)); if (pHp) pHp.panggil('keLayar', i); else hp = i; };

	const aman = [
		{ a: 'aman1', j: 'Terpisah per usaha', t: 'Setiap unit usaha terisolasi. Pengguna lain tidak bisa membaca atau mengubah data Anda, dan itu diperiksa di setiap permintaan.' },
		{ a: 'aman2', j: 'Akses sesuai peran', t: 'Pemilik, manajer, dan kasir punya hak berbeda. Kasir masuk dengan PIN, sedangkan diskon dan retur butuh persetujuan.' },
		{ a: 'aman3', j: 'Angka yang bisa dipercaya', t: 'Jurnal selalu seimbang, periode yang ditutup terkunci, dan setiap perubahan stok punya jejak.' }
	];
	const harga = [
		{ a: 'harga1', nama: 'Free Tier', harga: 'Rp0', per: 'selamanya', ket: 'Untuk mulai merapikan pembukuan.', fitur: ['Hingga 3 unit usaha', 'Pencatatan pemasukan & pengeluaran', 'Manajemen produk & stok', 'Laporan keuangan dasar', 'Penyimpanan 2 GB'], cta: 'Mulai gratis', unggul: false },
		{ a: 'harga2', nama: 'Pro Hub', harga: 'Rp149.000', per: 'per bulan', ket: 'Untuk usaha yang berjualan setiap hari.', fitur: ['Hingga 10 unit usaha', 'Kasir (POS) web & Android', 'HR, absensi & penggajian', 'Portal karyawan', 'Asisten AI & catat lewat chat', 'Penyimpanan 20 GB'], cta: 'Coba Pro Hub', unggul: true },
		{ a: 'harga3', nama: 'Enterprise', harga: 'Rp499.000', per: 'per bulan', ket: 'Untuk jaringan cabang dan tim besar.', fitur: ['Unit usaha tanpa batas', 'Semua fitur Pro Hub', 'CRM & pipeline penjualan lengkap', 'Portal staf & hak akses per peran', 'Audit log & keamanan', 'Penyimpanan 100 GB'], cta: 'Pilih Enterprise', unggul: false }
	];
	const faq = [
		{ t: 'Apakah Bizgrow bisa dipakai gratis?', j: 'Bisa. Paket Free Tier gratis selamanya untuk hingga 3 unit usaha: pencatatan transaksi, manajemen produk, dan laporan keuangan dasar. Upgrade kapan saja bila butuh kasir, HR, dan AI.' },
		{ t: 'Apakah bisa dipakai di HP?', j: 'Bisa. Tersedia aplikasi Android untuk pemilik dan kasir, dan seluruh halaman web juga menyesuaikan layar HP. Data web dan aplikasi selalu sama karena tersimpan di satu server.' },
		{ t: 'Bagaimana kalau internet putus?', j: 'Aplikasi Android menyimpan transaksi yang dicatat saat offline ke antrean, lalu mengirimkannya otomatis begitu koneksi kembali. Statusnya bisa dilihat di menu Sinkronisasi.' },
		{ t: 'Apakah data usaha saya aman?', j: 'Data setiap usaha dipisahkan secara ketat, sehingga pengguna lain tidak bisa melihat atau mengubahnya. Kasir masuk dengan PIN, hak akses mengikuti peran (pemilik, manajer, kasir), dan periode yang sudah ditutup buku terkunci dari perubahan.' },
		{ t: 'Saya punya beberapa cabang. Bisa?', j: 'Bisa. Kelola banyak unit usaha dan cabang dari satu akun, masing-masing dengan stok, kasir, karyawan, dan laporan sendiri, lalu lihat ringkasannya dari satu beranda.' },
		{ t: 'Apakah saya perlu paham akuntansi?', j: 'Tidak. Cukup catat penjualan dan pengeluaran seperti biasa, atau ketik ke AI. Bizgrow membuat jurnal, buku besar, laba rugi, dan neraca secara otomatis.' }
	];

	// posisi guliran → laptop & langkah aktif
	function ikutiGulir() {
		if (!elLangkah) return;
		const r = elLangkah.getBoundingClientRect(), vh = innerHeight;
		if (r.top > vh * 1.5 || r.bottom < -vh * 0.5) return;
		const hpKecil = innerWidth < 900, titik = hpKecil ? vh * 0.78 : vh * 0.55;
		const maju = Math.max(0, Math.min(1, (titik - r.top) / r.height));
		aktif = Math.min(3, Math.floor(maju * 3.999));
		pCerita?.setel({ maju, buka: (vh * 0.95 - r.top) / (vh * 0.75) });
	}
	$effect(() => { if (pCerita) ikutiGulir(); });
	onMount(() => {
		let antre = false;
		const f = () => { if (antre) return; antre = true; requestAnimationFrame(() => { antre = false; ikutiGulir(); }); };
		addEventListener('scroll', f, { passive: true });
		ikutiGulir();
		return () => removeEventListener('scroll', f);
	});
</script>

<svelte:head>
	<title>Bizgrow — Kasir, Keuangan & ERP untuk UMKM Indonesia</title>
	<meta name="description" content="Bizgrow menyatukan kasir, pembukuan otomatis, stok, karyawan, dan pelanggan dalam satu aplikasi web dan Android, dibantu asisten AI. Mulai gratis." />
	<meta property="og:title" content="Bizgrow — Seluruh bisnis. Satu genggaman." />
	<meta property="og:description" content="Kasir, pembukuan otomatis, stok, karyawan, dan pelanggan dalam satu aplikasi, dibantu AI. Web & Android." />
	<meta property="og:image" content="/landing/web-dasbor.webp" />
	<meta property="og:type" content="website" />
	<meta name="theme-color" content="#e6e3ea" />
</svelte:head>

<div class="lp">
	<header class="nav">
		<div class="w nav-isi">
			<a href="/" class="merek" aria-label="Bizgrow, beranda"><span class="logo">B</span>Bizgrow</a>
			<nav class="nav-tautan" aria-label="Utama">{#each menu as [h, l]}<a href={h}>{l}</a>{/each}</nav>
			<div class="nav-aksi">
				<a href="/auth/login" class="nav-masuk">Masuk</a>
				<a href="/auth/register" class="btn btn-kecil">Coba gratis</a>
				<button class="nav-tombol" aria-label="Menu" aria-expanded={menuTerbuka} onclick={() => (menuTerbuka = !menuTerbuka)}>
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d={menuTerbuka ? 'M6 6l12 12M18 6L6 18' : 'M4 8h16M4 16h16'} /></svg>
				</button>
			</div>
		</div>
		{#if menuTerbuka}
			<nav class="w nav-laci" aria-label="Menu">{#each [...menu, ['/auth/login', 'Masuk']] as [h, l]}<a href={h} onclick={() => (menuTerbuka = false)}>{l}</a>{/each}</nav>
		{/if}
	</header>

	<main>
		<section class="pembuka">
			<div class="w pembuka-teks">
				<h1>Seluruh bisnis. <br />Satu genggaman.</h1>
				<p class="antar">Kasir, pembukuan, stok, karyawan, dan pelanggan tercatat otomatis, dibantu AI, di web dan Android.</p>
				<div class="baris"><a href="/auth/register" class="btn">Mulai gratis</a><a href="#cerita" class="btn btn-garis">Lihat cara kerjanya</a></div>
			</div>
			<Panggung adegan="pembuka" poster="pembuka" segera kelas="pg-pembuka" />
		</section>

		<section class="cerita" id="cerita">
			<div class="w cerita-kisi">
				<div class="cerita-panggung"><Panggung adegan="cerita" poster="cerita" kelas="pg-penuh" bind:panggung={pCerita} /></div>
				<div class="cerita-langkah" bind:this={elLangkah}>
					{#each langkah as l, i}
						<div class="langkah" class:langkah-aktif={i === aktif}><h2>{l.judul}</h2><p class="antar">{l.isi}</p></div>
					{/each}
				</div>
			</div>
		</section>

		<section class="modul" id="modul">
			<div class="w">
				<h2>Semua kebutuhan usaha, tertata rapi</h2>
				<p class="antar">Dua belas modul yang saling terhubung. Pilih satu untuk melihat isinya.</p>
			</div>
			<div class="rak">
				<Panggung adegan="rak" kabar={{ pilih: dariRak }} poster="rak" kelas="pg-rak" bind:panggung={pRak} />
				<div class="rak-label" class:tanpa3d={!pRak} role="group" aria-label="Pilih modul">
					{#each modul as m, k}<button aria-pressed={pilih === k} onclick={() => pilihModul(k)}><span>{m.n}</span></button>{/each}
				</div>
			</div>
			<div class="w">
				<div class="rinci" aria-live="polite">
					{#each modul as m, k}
						<div class="rinci-isi" hidden={pilih !== k}>
							<div><h3>{m.j}</h3><p>{m.t}</p></div>
							{#if m.g}<img src="/landing/3d/{m.g}.webp" alt="Tampilan {m.j} di Bizgrow" width="1024" height="640" loading="lazy" decoding="async" />{/if}
						</div>
					{/each}
				</div>
				<p class="modul-lain"><b>Juga tersedia:</b> {modulLain.join(', ')}.</p>
			</div>
		</section>

		<section class="ai" id="ai">
			<div class="w ai-kisi">
				<div>
					<h2>Tanya bisnis Anda pakai bahasa sehari-hari</h2>
					<p class="antar">Ketik “jual kopi 3 cup” dan transaksinya langsung tercatat. Tanya omzet, stok menipis, atau piutang jatuh tempo. AI membaca data usaha Anda sendiri.</p>
					<Panggung adegan="asisten" poster="asisten" kelas="pg-ai" bind:panggung={pAsisten} />
				</div>
				<div class="chat">
					<p class="chat-judul"><b>Bizgrow AI</b>Contoh dengan data Kedai Kopi Sari</p>
					<div class="chat-isi" bind:this={kotakChat} aria-live="polite">
						{#each obrolan as m}<p class="gelembung" class:saya={m.saya}>{m.t}</p>{/each}
						{#if mengetik}<p class="gelembung ngetik" aria-label="AI sedang mengetik"><i></i><i></i><i></i></p>{/if}
					</div>
					<div class="chat-tanya">{#each tanya as q}<button onclick={() => kirim(q)} disabled={mengetik}>{q.t}</button>{/each}</div>
				</div>
			</div>
		</section>

		<section class="hp" id="aplikasi">
			<div class="w hp-kepala">
				<h2>Bisnis Anda, di dalam saku</h2>
				<p class="antar">Pantau omzet, jalankan kasir, tutup shift, dan catat pengeluaran dari aplikasi Android. Geser untuk melihat layarnya.</p>
			</div>
			<Panggung adegan="ponsel" opsi={opsiHp} kabar={{ ganti: (/** @type {number} */ i) => (hp = i) }} poster="ponsel" kelas="pg-hp" bind:panggung={pHp} />
			<div class="w">
				<div class="hp-kendali">
					<button aria-label="Layar sebelumnya" disabled={hp === 0} onclick={() => geserHp(-1)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7" /></svg></button>
					<b aria-live="polite">{layar[hp][1]}</b>
					<button aria-label="Layar berikutnya" disabled={hp === layar.length - 1} onclick={() => geserHp(1)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7" /></svg></button>
				</div>
				<div class="tiga">
					<div><h3>Tetap mencatat saat offline</h3><p>Transaksi masuk antrean dan terkirim otomatis begitu sinyal kembali.</p></div>
					<div><h3>Mode gelap</h3><p>Nyaman dipakai di malam hari dan lebih hemat baterai.</p></div>
					<div><h3>Scan barcode</h3><p>Kamera HP jadi pemindai produk di kasir dan stok opname.</p></div>
				</div>
			</div>
		</section>

		<section class="harga" id="harga">
			<div class="w">
				<h2>Mulai gratis, tumbuh kapan saja</h2>
				<p class="antar">Tanpa biaya pemasangan. Ganti paket kapan pun sesuai perkembangan usaha.</p>
				<div class="harga-kisi">
					{#each harga as p}
						<div class="paket" class:unggul={p.unggul}>
							<Panggung adegan={p.a} poster={p.a} kelas="pg-paket" />
							<h3>{p.nama}{#if p.unggul}<span class="tanda">Paling populer</span>{/if}</h3>
							<p class="paket-ket">{p.ket}</p>
							<p class="paket-harga"><b>{p.harga}</b> {p.per}</p>
							<ul>{#each p.fitur as f}<li><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{f}</li>{/each}</ul>
							<a href="/auth/register" class="btn {p.unggul ? '' : 'btn-garis'}">{p.cta}</a>
						</div>
					{/each}
				</div>
				<p class="kecil">Pembayaran langganan diproses dengan aman melalui Midtrans.</p>
			</div>
		</section>

		<section class="aman">
			<div class="w">
				<h2>Data usaha Anda tetap milik Anda</h2>
				<div class="tiga">
					{#each aman as k}<div><Panggung adegan={k.a} poster={k.a} kelas="pg-aman" /><h3>{k.j}</h3><p>{k.t}</p></div>{/each}
				</div>
			</div>
		</section>

		<section class="faq" id="faq">
			<div class="w faq-kisi">
				<h2>Pertanyaan umum</h2>
				<div>{#each faq as f}<details><summary>{f.t}</summary><p>{f.j}</p></details>{/each}</div>
			</div>
		</section>

		<section class="akhir">
			<div class="w">
				<h2>Mulai hari ini</h2>
				<p class="antar">Daftar dalam satu menit. Gratis selamanya, tanpa kartu kredit.</p>
				<div class="baris"><a href="/auth/register" class="btn">Buat akun gratis</a><a href="/auth/login" class="btn btn-garis">Masuk</a></div>
			</div>
			<Panggung adegan="penutup" poster="penutup" kelas="pg-akhir" />
		</section>
	</main>

	<footer>
		<div class="w">
			<div class="kaki">
				{#each [
					['Produk', [['#cerita', 'Cara kerja'], ['#modul', 'Modul'], ['#ai', 'Bizgrow AI'], ['#aplikasi', 'Aplikasi Android']]],
					['Mulai', [['/auth/register', 'Daftar gratis'], ['/auth/login', 'Masuk'], ['#harga', 'Harga']]],
					['Bantuan', [['#faq', 'FAQ'], ['/auth/forgot-password', 'Lupa password']]]
				] as [judul, tautan]}
					<div><h3>{judul}</h3><ul>{#each /** @type {string[][]} */ (tautan) as [h, l]}<li><a href={h}>{l}</a></li>{/each}</ul></div>
				{/each}
				<p>Hak cipta © {tahun} Bizgrow. Dibuat untuk UMKM Indonesia.</p>
			</div>
		</div>
	</footer>
</div>

<style>
	/* Satu keluarga warna: kabut, kertas, dan tinta. Tanpa blur dan filter, supaya HP lemah tidak bekerja keras. */
	.lp { --kabut: #e6e3ea; --kertas: #f5f4f7; --malam: #1d1928; --tinta: #262033; --redup: #655e74; --garis: rgb(38 32 51 / 0.14); font-family: Manrope, system-ui, sans-serif; font-size: 17px; line-height: 1.6; color: var(--tinta); background: var(--kertas); overflow-x: clip; }
	:global(html:has(.lp)) { scroll-padding-top: 72px; }
	.w { width: 100%; max-width: 1280px; margin: 0 auto; padding-inline: max(22px, 4vw); }
	.lp :is(h1, h2, h3) { font-weight: 500; letter-spacing: -0.035em; line-height: 1.08; text-wrap: balance; }
	h1 { font-size: clamp(32px, 11.2vw, 60px); letter-spacing: -0.052em; line-height: 1.02; }
	h2 { font-size: clamp(32px, 4.2vw, 60px); letter-spacing: -0.045em; max-width: 15em; }
	.lp h3 { font-size: 21px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.25; }
	.antar { font-size: clamp(17px, 1.4vw, 20px); max-width: 32em; margin-top: 20px; color: var(--redup); }
	section { padding-block: clamp(76px, 10vw, 160px); }
	.baris { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }
	.lp :is(a, button, summary):focus-visible { outline: 2px solid currentColor; outline-offset: 4px; border-radius: 10px; }

	.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 52px; padding: 0 26px; border-radius: 26px; background: var(--tinta); color: #fff; font-weight: 600; font-size: 16px; white-space: nowrap; transition: background-color 0.3s, color 0.3s; }
	.btn:hover { background: #443b5a; }
	.btn-kecil { min-height: 40px; padding: 0 18px; font-size: 15px; }
	.btn-garis { background: transparent; color: inherit; box-shadow: inset 0 0 0 1px currentColor; }
	.btn-garis:hover { background: var(--tinta); color: #fff; }
	@media (max-width: 420px) { .baris .btn { padding: 0 19px; } }

	.nav { position: sticky; top: 0; z-index: 50; background: var(--kabut); }
	.nav-isi { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 16px; }
	.merek { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 20px; letter-spacing: -0.03em; }
	.logo { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 9px; background: var(--tinta); color: #fff; font-size: 16px; }
	.nav-tautan { display: none; gap: 30px; font-size: 15px; font-weight: 500; }
	.nav-tautan a, .nav-masuk { transition: opacity 0.3s; }
	.nav-tautan a:hover, .nav-masuk:hover { opacity: 0.55; }
	.nav-aksi { display: flex; align-items: center; gap: 18px; }
	.nav-masuk { display: none; font-size: 15px; font-weight: 500; }
	.nav-tombol { display: grid; place-items: center; width: 44px; height: 44px; margin-right: -10px; }
	.nav-laci { display: flex; flex-direction: column; padding-bottom: 20px; font-size: 24px; font-weight: 500; letter-spacing: -0.03em; }
	.nav-laci a { padding: 11px 0; }

	.pembuka { position: relative; background: var(--kabut); padding: clamp(28px, 7vw, 56px) 0 0; overflow: hidden; }
	.lp :global(.pg-pembuka) { height: clamp(380px, 112vw, 620px); margin-top: 4px; cursor: grab; }
	.lp :global(:is(.pg-pembuka, .pg-hp, .pg-ai):active) { cursor: grabbing; }

	.cerita { padding-block: 0; }
	.cerita-panggung { position: sticky; top: 64px; height: 44svh; min-height: 260px; z-index: 1; background: var(--kertas); margin-inline: calc(-1 * max(22px, 4vw)); }
	.lp :global(.pg-penuh) { height: 100%; }
	.langkah { min-height: 52svh; padding-top: 24px; }
	.langkah:last-child { min-height: 40svh; }

	.modul { background: var(--kabut); }
	.rak { position: relative; margin-top: 40px; height: 712px; }
	.lp :global(.pg-rak) { position: absolute; inset: 0; cursor: pointer; }
	.rak-label { position: absolute; inset: 0; max-width: 1240px; margin-inline: auto; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 1fr; pointer-events: none; }
	.tanpa3d button { pointer-events: auto; }
	.rak-label button { display: flex; align-items: flex-end; justify-content: center; padding: 0 4px 14px; }
	.rak-label span { pointer-events: auto; padding: 8px 12px; border-radius: 18px; font-size: 14px; font-weight: 500; line-height: 1.2; white-space: nowrap; transition: background-color 0.4s, color 0.4s; }
	.rak-label button:hover span { background: rgb(255 255 255 / 0.7); }
	.rak-label button[aria-pressed='true'] span { background: var(--tinta); color: #fff; }
	.rinci { margin-top: 32px; }
	.rinci-isi { display: grid; gap: 28px; align-items: center; animation: muncul 0.6s ease-out; }
	.rinci-isi[hidden] { display: none; }
	@keyframes muncul { from { opacity: 0; } }
	.rinci h3 { font-size: clamp(26px, 2.8vw, 38px); font-weight: 500; letter-spacing: -0.04em; }
	.rinci p { margin-top: 12px; max-width: 30em; color: var(--redup); }
	.rinci img { width: 100%; height: auto; border-radius: 16px; }
	.modul-lain { margin-top: 36px; font-size: 16px; color: var(--redup); max-width: 46em; }
	.modul-lain b { font-weight: 600; color: var(--tinta); }

	.ai { background: var(--malam); color: #f3f1f6; }
	.ai .antar { color: #aca5ba; }
	.ai-kisi { display: grid; gap: 28px; }
	.lp :global(.pg-ai) { height: clamp(340px, 96vw, 520px); margin: 12px calc(-1 * max(22px, 4vw)) 0; cursor: grab; }
	.chat { display: flex; flex-direction: column; min-width: 0; }
	.chat-judul { font-size: 15px; color: #aca5ba; }
	.chat-judul b { display: block; font-size: 18px; font-weight: 600; color: #f3f1f6; }
	.chat-isi { display: flex; flex-direction: column; gap: 10px; height: 330px; overflow-y: auto; overscroll-behavior: contain; margin-block: 20px; scrollbar-width: thin; scrollbar-color: #494258 transparent; }
	.gelembung { max-width: 88%; padding: 13px 18px; border-radius: 22px 22px 22px 6px; background: #2e2840; font-size: 16px; line-height: 1.5; align-self: flex-start; animation: muncul 0.6s ease-out; }
	.gelembung.saya { align-self: flex-end; border-radius: 22px 22px 6px 22px; background: #f3f1f6; color: var(--tinta); }
	.ngetik { display: flex; gap: 6px; padding: 20px; }
	.ngetik i { width: 6px; height: 6px; border-radius: 50%; background: #aca5ba; animation: titik 1s infinite alternate ease-in-out; }
	.ngetik i:nth-child(2) { animation-delay: 0.25s; }
	.ngetik i:nth-child(3) { animation-delay: 0.5s; }
	@keyframes titik { from { opacity: 0.25; } }
	.chat-tanya { display: grid; }
	.chat-tanya button { min-height: 52px; padding: 10px 0; text-align: left; font-weight: 500; font-size: 16px; border-top: 1px solid rgb(255 255 255 / 0.16); transition: color 0.3s, padding 0.4s; }
	.chat-tanya button:hover { padding-left: 10px; }
	.chat-tanya button:disabled { color: #8b839b; }

	.lp :global(.pg-hp) { height: clamp(410px, 108vw, 580px); margin-top: 20px; cursor: grab; }
	.hp-kendali { display: flex; align-items: center; justify-content: center; gap: 14px; }
	.hp-kendali b { min-width: 9em; text-align: center; font-size: 18px; font-weight: 500; }
	.hp-kendali button { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--garis); transition: background-color 0.3s, color 0.3s; }
	.hp-kendali button:hover:not(:disabled) { background: var(--tinta); color: #fff; }
	.hp-kendali button:disabled { opacity: 0.35; }
	.tiga { display: grid; gap: 36px 48px; margin-top: 64px; }
	.tiga p { margin-top: 10px; color: var(--redup); max-width: 28em; }

	.harga { background: var(--kabut); }
	.harga-kisi { display: grid; gap: 16px; margin-top: 48px; }
	.paket { display: flex; flex-direction: column; border-radius: 28px; padding: 16px 26px 28px; }
	.unggul { background: var(--kertas); }
	.lp :global(.pg-paket) { height: 260px; margin-inline: -12px; cursor: pointer; }
	.lp .paket h3 { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 24px; margin-top: 12px; }
	.tanda { font-size: 14px; font-weight: 500; letter-spacing: 0; color: var(--redup); }
	.paket-ket { margin-top: 4px; font-size: 16px; color: var(--redup); }
	.paket-harga { margin-top: 24px; font-size: 16px; color: var(--redup); }
	.paket-harga b { font-size: 42px; font-weight: 500; letter-spacing: -0.05em; line-height: 1; color: var(--tinta); font-variant-numeric: tabular-nums; }
	.paket ul { display: grid; margin: 24px 0 30px; font-size: 16px; }
	.paket li { display: flex; gap: 12px; padding: 9px 0; border-top: 1px solid var(--garis); }
	.paket li svg { flex: none; margin-top: 4px; color: var(--redup); }
	.paket .btn { margin-top: auto; }
	.kecil { margin-top: 28px; font-size: 14px; color: var(--redup); }

	.lp :global(.pg-aman) { height: 270px; margin-bottom: 18px; cursor: pointer; }

	.faq-kisi { display: grid; gap: 32px 60px; }
	details { border-top: 1px solid var(--garis); }
	details:last-child { border-bottom: 1px solid var(--garis); }
	summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 21px 0; font-size: 19px; font-weight: 500; letter-spacing: -0.02em; line-height: 1.35; list-style: none; cursor: pointer; }
	summary::-webkit-details-marker { display: none; }
	summary::after { content: ''; flex: none; width: 9px; height: 9px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg) translate(-3px, -3px); transition: transform 0.4s; }
	details[open] summary::after { transform: rotate(-135deg) translate(-3px, -3px); }
	details p { padding: 0 32px 26px 0; max-width: 40em; color: var(--redup); }

	.akhir { background: var(--malam); color: #f3f1f6; padding-bottom: 0; }
	.akhir h2 { font-size: clamp(50px, 8.6vw, 128px); letter-spacing: -0.06em; line-height: 0.98; }
	.akhir .antar { color: #aca5ba; }
	.akhir .btn { background: #f3f1f6; color: var(--tinta); }
	.akhir .btn-garis { background: transparent; color: inherit; }
	.akhir .btn:hover { background: #cbc5d6; color: var(--tinta); }
	.lp :global(.pg-akhir) { height: clamp(340px, 88vw, 520px); margin-top: 24px; cursor: pointer; }

	footer { background: var(--malam); color: #aca5ba; padding-block: 56px; font-size: 16px; }
	.kaki { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; }
	.lp .kaki h3 { font-size: 16px; color: #f3f1f6; margin-bottom: 8px; }
	.kaki a { display: inline-block; padding: 5px 0; transition: color 0.3s; }
	.kaki a:hover { color: #fff; }
	.kaki > p { grid-column: 1 / -1; font-size: 14px; }

	@media (max-width: 350px) { .nav-aksi { gap: 6px; } .baris .btn { padding: 0 14px; font-size: 15px; } }
	@media (min-width: 720px) {
		.rak { height: 560px; }
		.rak-label { grid-template-columns: repeat(6, 1fr); }
		.rak-label button { padding-bottom: 28px; }
		.rak-label span { font-size: 16px; padding: 9px 16px; }
		.rinci-isi { grid-template-columns: 1fr 1.15fr; gap: 56px; min-height: 380px; }
		.tiga { grid-template-columns: repeat(3, 1fr); }
		.kaki { grid-template-columns: 1fr 1fr 1fr 1.4fr; }
		.kaki > p { grid-column: auto; }
	}
	@media (min-width: 900px) {
		h1 { font-size: clamp(52px, 5.7vw, 84px); white-space: nowrap; }
		.nav-tautan { display: flex; }
		.nav-masuk { display: block; }
		.nav-tombol, .nav-laci { display: none; }
		.pembuka { display: flex; align-items: center; min-height: min(calc(100svh - 64px), 860px); padding: 0; }
		.pembuka-teks { position: relative; z-index: 1; pointer-events: none; padding-bottom: 5vh; }
		.pembuka-teks a { pointer-events: auto; }
		.pembuka .antar { max-width: 24em; margin-top: 28px; }
		.lp :global(.pg-pembuka) { position: absolute; inset: 0; height: auto; margin: 0; }
		.cerita-kisi { display: grid; grid-template-columns: 1.35fr 1fr; gap: 64px; }
		.cerita-panggung { height: calc(100vh - 64px); margin-inline: calc(-1 * max(22px, 4vw)) 0; }
		.langkah, .langkah:last-child { min-height: 78vh; padding-top: 0; display: flex; flex-direction: column; justify-content: center; }
		.langkah :is(h2, p) { transition: opacity 0.7s; opacity: 0.25; }
		.langkah-aktif :is(h2, p) { opacity: 1; }
		.langkah h2 { font-size: clamp(34px, 3.6vw, 54px); }
		.ai-kisi { grid-template-columns: 1.2fr 0.8fr; gap: 72px; align-items: end; }
		.hp-kepala { display: grid; grid-template-columns: 1.3fr 1fr; gap: 48px; align-items: end; }
		.harga-kisi { grid-template-columns: repeat(3, 1fr); }
		.faq-kisi { grid-template-columns: 0.8fr 1.4fr; }
	}
	@media (prefers-reduced-motion: reduce) {
		.lp :global(*) { animation: none !important; transition: none !important; }
	}
</style>
