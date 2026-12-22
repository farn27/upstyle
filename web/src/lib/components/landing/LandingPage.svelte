<script>
	/**
	 * Halaman tamu (landing page) di "/": dunia toko kecil 3D yang bisa disentuh.
	 *
	 * Ringan karena: tanpa video, tanpa pustaka 3D, tanpa blur/filter. Semua benda dibuat lewat kode oleh mesin
	 * WebGL mini (./tiga-d, dimuat setelah halaman tampil) yang menurunkan mutunya sendiri di HP lemah.
	 * Teks dan tombol tetap HTML biasa, jadi halaman terbaca walaupun 3D belum atau tidak bisa jalan.
	 */
	import { onMount, tick } from 'svelte';
	import Panggung from './Panggung.svelte';

	const tahun = new Date().getFullYear();
	const menu = [['#cerita', 'Cara kerja'], ['#modul', 'Modul'], ['#ai', 'Bizgrow AI'], ['#aplikasi', 'Aplikasi'], ['#harga', 'Harga'], ['#faq', 'FAQ']];
	const rupiah = (/** @type {number} */ n) => 'Rp' + n.toLocaleString('id-ID');
	let menuTerbuka = $state(false);

	// ── Pembuka: ketuk dagangan → penjualan tercatat ─────────────────────────
	/** @type {Record<string, { nama: string, harga: number }>} */
	const dagangan = { kopi: { nama: 'Kopi Susu', harga: 18000 }, donat: { nama: 'Donat', harga: 12000 }, esteh: { nama: 'Es Teh', harga: 8000 } };
	let kas = $state(0), jumlahJual = $state(0), terakhir = $state('');
	/** @type {any} */ let pPembuka = $state(null);
	const catat = (/** @type {string} */ k) => { kas += dagangan[k].harga; jumlahJual++; terakhir = k; };
		const jual = (/** @type {string} */ k) => { if (pPembuka) pPembuka.panggil('jual', k); else catat(k); };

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
	<meta name="theme-color" content="#4a35f0" />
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
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d={menuTerbuka ? 'M6 6l12 12M18 6L6 18' : 'M4 8h16M4 16h16'} /></svg>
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
				<div>
					<p class="antar">Kasir, pembukuan, stok, karyawan, dan pelanggan tercatat otomatis, dibantu AI, di web dan Android.</p>
					<div class="baris"><a href="/auth/register" class="btn">Mulai gratis</a><a href="#cerita" class="btn btn-garis">Lihat cara kerjanya</a></div>
				</div>
			</div>
			<Panggung adegan="pembuka" kabar={{ terjual: catat }} poster="pembuka" segera kelas="pg-pembuka" bind:panggung={pPembuka} />
			<div class="w">
				<div class="nota">
					<div class="nota-kas">
						<span>Kas simulasi</span>
						{#key kas}<b class="angka">{rupiah(kas)}</b>{/key}
					</div>
					<p class="nota-jurnal" aria-live="polite">
						{#if terakhir}<b>{dagangan[terakhir].nama} terjual, +{rupiah(dagangan[terakhir].harga)}</b>Debit Kas Tunai, kredit Pendapatan. {jumlahJual} transaksi tercatat.
						{:else}<b>Coba jual sesuatu</b>Ketuk dagangannya, atau pakai tombol ini.{/if}
					</p>
					<div class="nota-tombol">{#each Object.entries(dagangan) as [k, d]}<button onclick={() => jual(k)}>{d.nama}</button>{/each}</div>
				</div>
			</div>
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
				<h2>Semua kebutuhan usaha, tertata di satu rak</h2>
				<p class="antar">Ambil yang Anda butuhkan. Ketuk satu barang untuk melihat isinya.</p>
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
					<button aria-label="Layar sebelumnya" disabled={hp === 0} onclick={() => geserHp(-1)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7" /></svg></button>
					<b aria-live="polite">{layar[hp][1]}</b>
					<button aria-label="Layar berikutnya" disabled={hp === layar.length - 1} onclick={() => geserHp(1)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7" /></svg></button>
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
							<ul>{#each p.fitur as f}<li><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{f}</li>{/each}</ul>
							<a href="/auth/register" class="btn {p.unggul ? '' : 'btn-nila'}">{p.cta}</a>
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
	/* Hanya warna datar: tanpa blur, tanpa filter, tanpa bayangan besar, supaya HP lemah tidak bekerja keras. */
	.lp { --nila: #4a35f0; --malam: #1b1150; --mangga: #ffc62e; --tinta: #1f1650; --redup: #575079; font-family: Manrope, system-ui, sans-serif; font-size: 17px; line-height: 1.55; color: var(--tinta); background: #fff; overflow-x: clip; }
	:global(html:has(.lp)) { scroll-padding-top: 72px; }
	.w { width: 100%; max-width: 1240px; margin: 0 auto; padding-inline: max(20px, 4vw); }
	.lp :is(h1, h2, h3) { font-weight: 800; letter-spacing: -0.035em; line-height: 1.05; text-wrap: balance; }
	h1 { font-size: clamp(33px, 10.6vw, 84px); letter-spacing: -0.05em; line-height: 0.98; }
	h2 { font-size: clamp(32px, 4.4vw, 58px); max-width: 17em; }
	h3 { font-size: 22px; letter-spacing: -0.02em; line-height: 1.2; }
	.antar { font-size: clamp(17px, 1.5vw, 20px); max-width: 34em; margin-top: 16px; color: var(--redup); }
	section { padding-block: clamp(64px, 8vw, 120px); }
	.baris { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 24px; }
	.lp :is(a, button, summary):focus-visible { outline: 3px solid var(--mangga); outline-offset: 3px; border-radius: 10px; }

	.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 52px; padding: 0 24px; border-radius: 14px; background: var(--mangga); color: var(--tinta); font-weight: 800; font-size: 17px; white-space: nowrap; transition: transform 0.15s; }
	@media (max-width: 420px) { .baris .btn { padding: 0 17px; font-size: 16px; } }
	.btn:hover { transform: translateY(-2px); }
	.btn:active { transform: translateY(1px); }
	.btn-kecil { min-height: 40px; padding: 0 16px; font-size: 15px; border-radius: 11px; }
	.btn-garis { background: transparent; color: #fff; box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.5); }
	.btn-nila { background: var(--nila); color: #fff; }

	.nav { position: sticky; top: 0; z-index: 50; background: var(--nila); color: #fff; }
	.nav-isi { display: flex; align-items: center; justify-content: space-between; height: 60px; gap: 16px; }
	.merek { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 20px; letter-spacing: -0.03em; }
	.logo { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px; background: var(--mangga); color: var(--tinta); font-size: 19px; }
	.nav-tautan { display: none; gap: 26px; font-size: 15px; font-weight: 600; }
	.nav-tautan a:hover, .nav-masuk:hover { text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 2px; }
	.nav-aksi { display: flex; align-items: center; gap: 14px; }
	.nav-masuk { display: none; font-size: 15px; font-weight: 700; }
	.nav-tombol { display: grid; place-items: center; width: 44px; height: 44px; margin-right: -10px; }
	.nav-laci { display: flex; flex-direction: column; padding-bottom: 20px; font-size: 22px; font-weight: 800; }
	.nav-laci a { padding: 11px 0; }

	.pembuka { background: var(--nila); color: #fff; padding: clamp(28px, 4vw, 56px) 0 clamp(28px, 3vw, 44px); overflow: hidden; }
	.pembuka .antar { color: #e5e0ff; margin-top: 0; }
	.pembuka-teks { display: grid; gap: 20px; }
	.lp :global(.pg-pembuka) { height: clamp(300px, 88vw, 430px); cursor: grab; }
	.lp :global(.pg-pembuka:active), .lp :global(.pg-hp:active) { cursor: grabbing; }

	.nota { display: grid; gap: 14px 28px; align-items: center; background: #fff; color: var(--tinta); border-radius: 18px; padding: 18px 20px; }
	.nota-kas { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; font-size: 15px; color: var(--redup); }
	.angka { font-size: 30px; letter-spacing: -0.04em; line-height: 1; color: var(--tinta); font-variant-numeric: tabular-nums; animation: naik 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.3); }
	@keyframes naik { from { transform: translateY(9px) scale(0.94); } }
	.nota-jurnal { font-size: 15px; line-height: 1.4; color: var(--redup); min-height: 42px; }
	.nota-jurnal b { display: block; color: var(--tinta); }
	.nota-tombol { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
	.nota-tombol button { min-height: 46px; padding: 0 10px; border-radius: 12px; background: #ebe7ff; color: #3420c4; font-weight: 800; font-size: 15px; white-space: nowrap; transition: transform 0.12s; }
	.nota-tombol button:hover { background: #dcd5ff; }
	.nota-tombol button:active { transform: scale(0.94); }

	.cerita { padding-block: 0; }
	.cerita-panggung { position: sticky; top: 60px; height: 44svh; min-height: 260px; z-index: 1; background: #fff; margin-inline: calc(-1 * max(20px, 4vw)); }
	.lp :global(.pg-penuh) { height: 100%; }
	.langkah { min-height: 52svh; padding-top: 20px; }
	.langkah:last-child { min-height: 40svh; }

	.modul { background: var(--mangga); }
	.modul .antar { color: #4d3a14; }
	.rak { position: relative; margin-top: 32px; height: 712px; }
	.lp :global(.pg-rak) { position: absolute; inset: 0; cursor: pointer; }
	.rak-label { position: absolute; inset: 0; max-width: 1240px; margin-inline: auto; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 1fr; pointer-events: none; }
	.tanpa3d button { pointer-events: auto; }
	.rak-label button { display: flex; align-items: flex-end; justify-content: center; padding: 0 4px 15px; }
	.rak-label span { pointer-events: auto; padding: 8px 12px; border-radius: 9px; background: #fff; font-size: 14px; font-weight: 800; letter-spacing: -0.01em; line-height: 1.2; white-space: nowrap; transition: transform 0.15s; }
	.rak-label button:hover span { transform: translateY(-2px); }
	.rak-label button[aria-pressed='true'] span { background: var(--tinta); color: #fff; }
	.rinci { background: #fff; border-radius: 20px; padding: 24px; margin-top: 12px; }
	.rinci-isi { display: grid; gap: 20px; align-items: center; }
	.rinci-isi[hidden] { display: none; }
	.rinci h3 { font-size: clamp(24px, 2.6vw, 34px); letter-spacing: -0.03em; }
	.rinci p { margin-top: 10px; max-width: 32em; color: var(--redup); }
	.rinci img { width: 100%; height: auto; border-radius: 12px; border: 1px solid #e2ddf5; }
	.modul-lain { margin-top: 22px; font-size: 16px; color: #4d3a14; }

	.ai { background: var(--malam); color: #fff; }
	.ai .antar { color: #c9c1ef; }
	.ai-kisi { display: grid; gap: 28px; }
	.lp :global(.pg-ai) { height: clamp(290px, 78vw, 440px); margin-top: 12px; cursor: pointer; }
	.chat { display: flex; flex-direction: column; background: #fff; color: var(--tinta); border-radius: 22px; padding: 20px; min-width: 0; }
	.chat-judul { font-size: 14px; color: var(--redup); }
	.chat-judul b { display: block; font-size: 18px; color: var(--tinta); }
	.chat-isi { display: flex; flex-direction: column; gap: 10px; height: 330px; overflow-y: auto; overscroll-behavior: contain; margin-block: 16px; }
	.gelembung { max-width: 88%; padding: 11px 15px; border-radius: 16px 16px 16px 5px; background: #efecfb; font-size: 16px; line-height: 1.45; align-self: flex-start; animation: naik 0.3s ease-out; }
	.gelembung.saya { align-self: flex-end; border-radius: 16px 16px 5px 16px; background: var(--nila); color: #fff; }
	.ngetik { display: flex; gap: 5px; padding: 17px 16px; }
	.ngetik i { width: 8px; height: 8px; border-radius: 50%; background: #8c83b8; animation: titik 0.9s infinite alternate; }
	.ngetik i:nth-child(2) { animation-delay: 0.2s; }
	.ngetik i:nth-child(3) { animation-delay: 0.4s; }
	@keyframes titik { to { transform: translateY(-5px); } }
	.chat-tanya { display: grid; gap: 8px; }
	.chat-tanya button { min-height: 46px; padding: 8px 16px; border-radius: 12px; text-align: left; font-weight: 700; font-size: 15px; background: #ebe7ff; color: #3420c4; }
	.chat-tanya button:hover { background: #dcd5ff; }
	.chat-tanya button:disabled { opacity: 0.55; }

	.hp { background: #e3defe; }
	.lp :global(.pg-hp) { height: clamp(400px, 106vw, 540px); margin-top: 16px; cursor: grab; }
	.hp-kendali { display: flex; align-items: center; justify-content: center; gap: 14px; }
	.hp-kendali b { min-width: 9em; text-align: center; font-size: 19px; }
	.hp-kendali button { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: var(--nila); color: #fff; }
	.hp-kendali button:disabled { opacity: 0.3; }
	.tiga { display: grid; gap: 28px 40px; margin-top: 44px; }
	.tiga p { margin-top: 8px; color: var(--redup); max-width: 30em; }

	.harga-kisi { display: grid; gap: 20px; margin-top: 36px; }
	.paket { display: flex; flex-direction: column; border-radius: 22px; padding: 12px 24px 24px; border: 2px solid #e2ddf5; }
	.unggul { background: #f1eeff; border-color: var(--nila); }
	.lp :global(.pg-paket) { height: 230px; margin-inline: -12px; cursor: pointer; }
	.paket h3 { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 24px; }
	.tanda { font-size: 13px; font-weight: 800; letter-spacing: 0; padding: 5px 10px; border-radius: 8px; background: var(--nila); color: #fff; }
	.paket-ket { margin-top: 4px; font-size: 16px; color: var(--redup); }
	.paket-harga { margin-top: 18px; font-size: 16px; color: var(--redup); }
	.paket-harga b { font-size: 40px; letter-spacing: -0.045em; line-height: 1; color: var(--tinta); }
	.paket ul { display: grid; gap: 10px; margin: 20px 0 26px; font-size: 16px; }
	.paket li { display: flex; gap: 10px; }
	.paket li svg { flex: none; margin-top: 3px; color: var(--nila); }
	.paket .btn { margin-top: auto; }
	.kecil { margin-top: 20px; font-size: 14px; color: var(--redup); }

	.aman { background: #eeebff; }
	.lp :global(.pg-aman) { height: 230px; margin-bottom: 14px; cursor: pointer; }

	.faq-kisi { display: grid; gap: 24px 60px; }
	details { border-bottom: 2px solid #e8e4f7; }
	summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 19px 0; font-size: 19px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.3; list-style: none; cursor: pointer; }
	summary::-webkit-details-marker { display: none; }
	summary::after { content: ''; flex: none; width: 11px; height: 11px; border: solid var(--nila); border-width: 0 3px 3px 0; transform: rotate(45deg) translate(-3px, -3px); transition: transform 0.2s; }
	details[open] summary::after { transform: rotate(-135deg) translate(-3px, -3px); }
	details p { padding: 0 32px 22px 0; max-width: 40em; color: var(--redup); }

	.akhir { background: var(--nila); color: #fff; padding-bottom: 0; }
	.akhir h2 { font-size: clamp(48px, 8.5vw, 116px); letter-spacing: -0.055em; line-height: 0.95; }
	.akhir .antar { color: #e5e0ff; }
	.lp :global(.pg-akhir) { height: clamp(300px, 80vw, 440px); cursor: pointer; }

	footer { background: var(--malam); color: #c9c1ef; padding-block: 44px; font-size: 16px; }
	.kaki { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
	.kaki h3 { font-size: 16px; color: #fff; margin-bottom: 8px; }
	.kaki a { display: inline-block; padding: 5px 0; }
	.kaki a:hover { color: #fff; text-decoration: underline; text-underline-offset: 4px; }
	.kaki > p { grid-column: 1 / -1; font-size: 14px; }

	@media (min-width: 720px) {
		.nota { grid-template-columns: auto 1fr auto; padding: 16px 24px; }
		.nota-kas { flex-direction: column; gap: 4px; min-width: 9.5em; }
		.rak { height: 540px; }
		.rak-label { grid-template-columns: repeat(6, 1fr); }
		.rak-label button { padding-bottom: 26px; }
		.rak-label span { font-size: 16px; }
		.rinci { padding: 32px; }
		.rinci-isi { grid-template-columns: 1fr 1fr; min-height: 280px; }
		.tiga { grid-template-columns: repeat(3, 1fr); }
		.kaki { grid-template-columns: 1fr 1fr 1fr 1.4fr; }
		.kaki > p { grid-column: auto; }
	}
	@media (min-width: 900px) {
		h1 { font-size: clamp(56px, 5.9vw, 88px); white-space: nowrap; }
		.nav-tautan { display: flex; }
		.nav-masuk { display: block; }
		.nav-tombol, .nav-laci { display: none; }
		.pembuka-teks { grid-template-columns: auto minmax(0, 27em); justify-content: space-between; align-items: end; gap: 48px; }
		.cerita-kisi { display: grid; grid-template-columns: 1.35fr 1fr; gap: 56px; }
		.cerita-panggung { top: 60px; height: calc(100vh - 60px); margin-inline: calc(-1 * max(20px, 4vw)) 0; }
		.langkah, .langkah:last-child { min-height: 78vh; padding-top: 0; display: flex; flex-direction: column; justify-content: center; }
		.langkah :is(h2, p) { transition: opacity 0.3s; opacity: 0.35; }
		.langkah-aktif :is(h2, p) { opacity: 1; }
		.langkah h2 { font-size: clamp(34px, 3.8vw, 52px); }
		.ai-kisi { grid-template-columns: 1.1fr 0.9fr; gap: 64px; align-items: center; }
		.hp-kepala { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: end; }
		.harga-kisi { grid-template-columns: repeat(3, 1fr); }
		.faq-kisi { grid-template-columns: 0.8fr 1.4fr; }
	}
	@media (prefers-reduced-motion: reduce) {
		.lp :global(*) { animation: none !important; transition: none !important; }
	}
</style>
