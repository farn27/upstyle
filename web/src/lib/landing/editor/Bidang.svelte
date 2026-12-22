<script>
	/** Satu isian panel. `ubah(nilai)` dipanggil setiap kali berubah. */
	import Bidang from './Bidang.svelte';
	import ChevronDown from 'lucide-svelte/icons/chevron-down';
	import Trash from 'lucide-svelte/icons/trash-2';
	import Up from 'lucide-svelte/icons/arrow-up';
	import Plus from 'lucide-svelte/icons/plus';
	import X from 'lucide-svelte/icons/x';
	import { getContext } from 'svelte';
	import { IKON } from '../ikon.js';
	import { FONT, WARNA_TEMA, cssFont, rupiah, teksPolos, urlFont } from '../alat.js';
	import { PILIHAN_MASUK, PILIHAN_TEKS, gerak } from '../gerak.js';

	/** @type {{ f: any, nilai: any, ubah: (v: any) => void, asal?: any, hp?: boolean }} asal = nilai komputer yang berlaku bila nilai HP kosong */
	let { f, nilai, ubah, asal = undefined, hp = false } = $props();
	const ed = /** @type {any} */ (getContext('lp-editor'));
	const uid = $props.id();
	let bukaIkon = $state(false);
	let bukaHuruf = $state(false);
	let buka = $state(-1);
	let cariProduk = $state('');

	const NAMA_WARNA = /** @type {Record<string, string>} */ ({ utama: 'Utama', aksen: 'Aksen', teks: 'Teks', latar: 'Latar', lembut: 'Lembut' });
	const heks = $derived(/^#/.test(nilai || '') ? String(nilai).slice(0, 7) : ed.ed.dok.tema[nilai] || '#ffffff');
	const AKSI = [['wa', 'Chat WhatsApp'], ['jangkar', 'Pindah ke section'], ['url', 'Buka tautan'], ['toko', 'Buka toko online'], ['telepon', 'Telepon'], ['email', 'Kirim email']];
	const aksi = $derived(nilai && typeof nilai === 'object' ? nilai : { jenis: 'url', nilai: '', pesan: '' });
	const jangkar = $derived(f.jenis === 'aksi' ? ed.ed.dok.bagian.filter((/** @type {any} */ b) => b.jangkar) : []);
	const larik = $derived(Array.isArray(nilai) ? nilai : []);
	const gantiButir = (/** @type {number} */ i, /** @type {string} */ k, /** @type {any} */ v) => ubah(larik.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
	const ringkas = (/** @type {any} */ b) => teksPolos(String(b.teks || b.tanya || b.judul || b.nama || b.label || b.alt || b.jenis || '')).slice(0, 34) || f.nama;
	const produk = $derived(f.jenis === 'produk' ? ed.ed.produk.filter((/** @type {any} */ p) => p.nama.toLowerCase().includes(cariProduk.toLowerCase())) : []);
</script>

{#snippet label()}<span class="l">{f.label}{#if hp}<i class="hp">HP</i>{/if}</span>{/snippet}
<svelte:head>{#if f.jenis === 'huruf' && bukaHuruf}<link rel="stylesheet" href={urlFont(Object.keys(FONT))} />{/if}</svelte:head>

{#if f.jenis === 'saklar'}
	<label class="b saklar"><span>{f.label}</span><input type="checkbox" checked={!!nilai} onchange={(e) => ubah(e.currentTarget.checked)} /></label>
{:else}
	<div class="b" role={['teks', 'panjang', 'waktu', 'pilih', 'geser'].includes(f.jenis) ? undefined : 'group'} aria-label={['teks', 'panjang', 'waktu', 'pilih', 'geser'].includes(f.jenis) ? undefined : f.label}>
		{#if f.jenis === 'teks'}
			<label>{@render label()}<input value={nilai ?? ''} placeholder={f.contoh} oninput={(e) => ubah(e.currentTarget.value)} /></label>
		{:else if f.jenis === 'panjang'}
			<label>{@render label()}<textarea rows="3" value={nilai ?? ''} oninput={(e) => ubah(e.currentTarget.value)}></textarea></label>
		{:else if f.jenis === 'waktu'}
			<label>{@render label()}<input type="datetime-local" value={nilai ?? ''} oninput={(e) => ubah(e.currentTarget.value)} /></label>
		{:else if f.jenis === 'pilih'}
			<label>{@render label()}<select value={nilai ?? ''} onchange={(e) => ubah(e.currentTarget.value)}>{#each f.pilihan as [v, n] (v)}<option value={v}>{n}</option>{/each}</select></label>
		{:else if f.jenis === 'efek'}
			{@render label()}
			<div class="efek">{#each [...PILIHAN_MASUK, ...(f.teks ? PILIHAN_TEKS : [])] as [v, n] (v)}{@const c = gerak({ animasi: PILIHAN_TEKS.some(([t]) => t === v) ? 'naik' : v || undefined, lama: 700 })}
				<button type="button" class:aktif={(nilai || '') === v} aria-pressed={(nilai || '') === v} onclick={() => ubah(v)} onpointerenter={(e) => { const i = e.currentTarget.querySelector('i'); if (i && v) { i.classList.remove('lp-tampak'); void i.offsetWidth; i.classList.add('lp-tampak'); } }}><span>{#if !v}<X size={15} />{:else}<i class={c.kelas} class:huruf={PILIHAN_TEKS.some(([t]) => t === v)} style={c.gaya}>{PILIHAN_TEKS.some(([t]) => t === v) ? 'Aa' : ''}</i>{/if}</span>{n}</button>{/each}</div>
		{:else if f.jenis === 'segmen'}
			{@render label()}
			<div class="segmen">{#each f.pilihan as [v, n] (v)}{@const aktif = (nilai ?? asal ?? '') === v}<button type="button" class:aktif aria-pressed={aktif} onclick={() => ubah(aktif && f.lepas ? undefined : v)}>{n}</button>{/each}</div>
		{:else if f.jenis === 'geser'}
			<div class="baris"><label for="{uid}g" class="l">{f.label}{#if hp}<i class="hp">HP</i>{/if}</label>{#if f.kosong && nilai != null && nilai !== ''}<button type="button" class="kecil" title="Kembalikan" aria-label="Kembalikan {f.label}" onclick={() => ubah(undefined)}><X size={13} /></button>{/if}</div>
			<div class="geser"><input id="{uid}g" type="range" min={f.min} max={f.maks} step={f.langkah || 1} value={nilai ?? asal ?? f.awal ?? (f.min < 0 ? 0 : f.k === 'spasi' ? 1.4 : f.k === 'transparan' || ['cerah', 'kontras', 'jenuh'].includes(f.k) ? 100 : f.k?.startsWith('fokus') ? 50 : f.min)} oninput={(e) => ubah(Number(e.currentTarget.value))} /><input type="number" aria-label={f.label} min={f.min} max={f.maks} step={f.langkah || 1} value={nilai ?? ''} placeholder={asal != null ? String(asal) : '–'} oninput={(e) => ubah(e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value))} /></div>
		{:else if f.jenis === 'warna'}
			{@render label()}
			<div class="warna">
				{#if !f.heks}
					<button type="button" class="kotak kosong" class:aktif={!nilai} title="Tanpa warna" aria-label="Tanpa warna" onclick={() => ubah(undefined)}></button>
					{#each WARNA_TEMA as w (w)}<button type="button" class="kotak" class:aktif={nilai === w} title={NAMA_WARNA[w]} aria-label="Warna {NAMA_WARNA[w]}" style="background:{ed.ed.dok.tema[w]}" onclick={() => ubah(w)}></button>{/each}
				{/if}
				<input type="color" class:aktif={/^#/.test(nilai || '')} value={heks} title="Warna lain" aria-label="Pilih {f.label}" oninput={(e) => ubah(e.currentTarget.value)} />
				{#if f.heks}<input class="heks" aria-label="Kode {f.label}" value={nilai} maxlength="7" onchange={(e) => /^#[0-9a-f]{6}$/i.test(e.currentTarget.value) ? ubah(e.currentTarget.value) : (e.currentTarget.value = nilai)} />{/if}
			</div>
		{:else if f.jenis === 'huruf'}
			{@render label()}
			<div class="baris"><button type="button" class="tipis huruf" aria-expanded={bukaHuruf} onclick={() => (bukaHuruf = !bukaHuruf)}>{nilai || 'Ikut tema'}<ChevronDown size={14} /></button>{#if nilai}<button type="button" class="kecil" aria-label="Kembali ke huruf tema" onclick={() => ubah(undefined)}><X size={13} /></button>{/if}</div>
			{#if bukaHuruf}<div class="kisi-huruf">{#each Object.keys(FONT) as n (n)}<button type="button" class:aktif={nilai === n} style="font-family:{cssFont(n)}" onclick={() => { ubah(n); bukaHuruf = false; }}>{n}</button>{/each}</div>{/if}
		{:else if f.jenis === 'gambar'}
			{@render label()}
			<div class="gambar">
				<button type="button" class="pilih" onclick={() => ed.pilihGambar(ubah)}>{#if nilai}<img src={nilai} alt="" />{:else}<span>Pilih gambar</span>{/if}</button>
				{#if nilai}<div class="baris"><button type="button" class="tipis" onclick={() => ed.pilihGambar(ubah)}>Ganti</button><button type="button" class="tipis" onclick={() => ubah('')}>Hapus</button></div>{/if}
			</div>
		{:else if f.jenis === 'ikon'}
			{@render label()}
			<div class="baris"><button type="button" class="tipis" onclick={() => (bukaIkon = !bukaIkon)}>{#if nilai && IKON[nilai]}<svg class="i" viewBox="0 0 24 24">{@html IKON[nilai]}</svg>{nilai}{:else}Tanpa ikon{/if}</button>{#if nilai}<button type="button" class="kecil" aria-label="Hapus ikon" onclick={() => ubah('')}><X size={13} /></button>{/if}</div>
			{#if bukaIkon}<div class="kisi-ikon">{#each Object.entries(IKON) as [n, isi] (n)}<button type="button" title={n} aria-label={n} class:aktif={nilai === n} onclick={() => { ubah(n); bukaIkon = false; }}><svg class="i" viewBox="0 0 24 24">{@html isi}</svg></button>{/each}</div>{/if}
		{:else if f.jenis === 'aksi'}
			<label>{@render label()}<select value={aksi.jenis} onchange={(e) => ubah({ jenis: e.currentTarget.value, nilai: '', pesan: '' })}>{#each AKSI as [v, n] (v)}<option value={v}>{n}</option>{/each}</select></label>
			{#if aksi.jenis === 'jangkar'}
				<select aria-label="Section tujuan" value={String(aksi.nilai).replace(/^#/, '')} onchange={(e) => ubah({ ...aksi, nilai: e.currentTarget.value })}><option value="">Pilih section…</option>{#each jangkar as b (b.id)}<option value={b.jangkar}>#{b.jangkar}</option>{/each}</select>
				<small>Beri nama section lewat isian "Nama tautan" di pengaturan section.</small>
			{:else if aksi.jenis === 'wa'}
				<input aria-label="Nomor WhatsApp" value={aksi.nilai} placeholder={ed.ed.dok.wa.nomor ? `Nomor halaman: ${ed.ed.dok.wa.nomor}` : 'Nomor, mis. 0812…'} oninput={(e) => ubah({ ...aksi, nilai: e.currentTarget.value })} />
				<textarea aria-label="Pesan awal" rows="2" value={aksi.pesan} placeholder="Pesan awal yang sudah terisi" oninput={(e) => ubah({ ...aksi, pesan: e.currentTarget.value })}></textarea>
			{:else if aksi.jenis === 'toko'}<small>{ed.ed.toko ? `Membuka /store/${ed.ed.toko}` : 'Toko online unit ini belum aktif. Aktifkan di menu E-Commerce.'}</small>
			{:else}<input aria-label="Tujuan" value={aksi.nilai} placeholder={aksi.jenis === 'url' ? 'https://…' : aksi.jenis === 'telepon' ? '0812…' : 'nama@contoh.com'} oninput={(e) => ubah({ ...aksi, nilai: e.currentTarget.value })} />{/if}
		{:else if f.jenis === 'produk'}
			{@render label()}
			<input placeholder="Cari produk" aria-label="Cari produk" bind:value={cariProduk} />
			<div class="produk">{#each produk as p (p.id)}{@const ada = larik.map(String).includes(String(p.id))}<label><input type="checkbox" checked={ada} onchange={() => ubah(ada ? larik.filter((x) => String(x) !== String(p.id)) : [...larik, String(p.id)])} /><span>{p.nama}</span><small>{rupiah(p.hargaJual)}</small></label>{:else}<small>Tidak ada produk aktif.</small>{/each}</div>
		{:else if f.jenis === 'larik'}
			{@render label()}
			<div class="larik">
				{#if f.banyak}<button type="button" class="tambah" onclick={() => ed.pilihGambar((/** @type {any} */ v) => ubah([...larik, ...(Array.isArray(v) ? v : [v]).map((src) => ({ ...f.baru, src }))]), true)}><Plus size={14} />Pilih beberapa foto</button>{/if}
				{#each larik as b, i (i)}
					<div class="butir">
						<div class="kepala"><button type="button" class="judul" aria-expanded={buka === i} onclick={() => (buka = buka === i ? -1 : i)}><ChevronDown size={14} style="transform:rotate({buka === i ? 0 : -90}deg)" />{#if b.src}<img src={b.src} alt="" />{/if}{ringkas(b)}</button>
							{#if i > 0}<button type="button" class="kecil" aria-label="Naikkan" onclick={() => { const x = [...larik]; [x[i - 1], x[i]] = [x[i], x[i - 1]]; ubah(x); buka = -1; }}><Up size={13} /></button>{/if}
							<button type="button" class="kecil" aria-label="Hapus {f.nama}" onclick={() => { ubah(larik.filter((_, j) => j !== i)); buka = -1; }}><Trash size={13} /></button></div>
						{#if buka === i}<div class="isi">{#each f.isi as x (x.k)}{#if !x.bila || x.bila(b)}<Bidang f={x} nilai={b[x.k]} ubah={(v) => gantiButir(i, x.k, v)} />{/if}{/each}</div>{/if}
					</div>
				{/each}
				<button type="button" class="tambah" onclick={() => { ubah([...larik, { ...f.baru }]); buka = larik.length; }}><Plus size={14} />Tambah {f.nama.toLowerCase()}</button>
			</div>
		{/if}
		{#if f.bantu}<small>{f.bantu}</small>{/if}
	</div>
{/if}

<style>
	.b { display: grid; gap: 6px; font-size: 13px; }
	.b label:not(.l) { display: grid; gap: 6px; }
	.l { font-weight: 600; color: #4d5551; font-size: 12.5px; }
	.hp { font-style: normal; font-size: 10px; font-weight: 700; background: #e5edfd; color: #1d4fb8; border-radius: 4px; padding: 2px 5px; margin-left: 6px; } .huruf { flex: 1; justify-content: space-between !important; display: flex; } .kisi-huruf { display: grid; max-height: 260px; overflow: auto; border: 1px solid #e3e5e1; border-radius: 9px; } .kisi-huruf button { text-align: left; padding: 9px 12px; font-size: 16px; } .kisi-huruf button:hover, .kisi-huruf .aktif { background: #eef3fe; } .judul img { width: 26px; height: 26px; border-radius: 5px; object-fit: cover; }
	small { color: #6c746f; font-size: 12px; line-height: 1.45; }
	input:not([type]), input[type='number'], input[type='datetime-local'], select, textarea { width: 100%; border: 1px solid #d9dcd7; border-radius: 8px; padding: 8px 10px; font-size: 13px; background: #fff; color: #1b1f1d; min-height: 36px; }
	textarea { resize: vertical; line-height: 1.45; }
	:is(input, select, textarea, button):focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	.b.saklar { display: flex; justify-content: space-between; align-items: center; min-height: 32px; font-weight: 600; color: #4d5551; font-size: 12.5px; }
	.saklar input { appearance: none; width: 34px; height: 20px; border-radius: 99px; background: #cfd3cd; position: relative; flex: none; transition: background .15s; } .saklar input::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; } .saklar input:checked { background: #1d4d40; } .saklar input:checked::after { transform: translateX(14px); }
	.baris { display: flex; align-items: center; gap: 6px; justify-content: space-between; min-height: 20px; }
	.segmen { display: flex; background: #eff1ed; border-radius: 9px; padding: 3px; gap: 2px; } .segmen button { flex: 1; padding: 6px 4px; border-radius: 7px; font-size: 12px; font-weight: 600; color: #59615c; white-space: nowrap; } .segmen button.aktif { background: #fff; color: #1b1f1d; box-shadow: 0 1px 2px rgb(0 0 0/.12); }
	.geser { display: flex; gap: 10px; align-items: center; } .geser input[type='range'] { flex: 1; min-width: 0; accent-color: #1d4d40; } .geser input[type='number'] { width: 66px; padding: 6px 8px; }
	.kecil { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 6px; color: #6c746f; flex: none; } .kecil:hover { background: #eff1ed; color: #1b1f1d; }
	.warna { display: flex; gap: 7px; align-items: center; flex-wrap: wrap; } .kotak, .warna input[type='color'] { width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgb(0 0 0/.16); padding: 0; } .warna .aktif { outline: 2px solid #1b1f1d; outline-offset: 2px; }
	.kosong { background: linear-gradient(to top right, #fff 46%, #c2412f 47%, #c2412f 53%, #fff 54%); } .warna input[type='color'] { background: conic-gradient(#d9534f, #e8b339, #4f9d69, #3f7fbf, #8a5fb0, #d9534f); cursor: pointer; } .warna input[type='color']::-webkit-color-swatch-wrapper { padding: 5px; } .warna input[type='color']::-webkit-color-swatch { border: 1px solid #fff; border-radius: 4px; } .warna .heks { width: 92px; font-variant-numeric: tabular-nums; }
	.gambar { display: grid; gap: 6px; } .pilih { height: 104px; border-radius: 10px; border: 1px dashed #c3c8c1; background: #f6f7f4; overflow: hidden; display: grid; place-items: center; color: #59615c; font-weight: 600; } .pilih img { width: 100%; height: 102px; object-fit: contain; }
	.tipis { display: inline-flex; align-items: center; gap: 8px; border: 1px solid #d9dcd7; border-radius: 8px; padding: 6px 12px; font-size: 12.5px; font-weight: 600; background: #fff; } .tipis:hover { background: #f6f7f4; }
	.i { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
	.kisi-ikon { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; max-height: 190px; overflow: auto; border: 1px solid #e3e5e1; border-radius: 10px; padding: 6px; } .kisi-ikon button { display: grid; place-items: center; height: 34px; border-radius: 7px; color: #3b423e; } .kisi-ikon button:hover, .kisi-ikon .aktif { background: #e7ece8; }
	.larik { display: grid; gap: 6px; } .butir { border: 1px solid #e3e5e1; border-radius: 10px; background: #fff; } .kepala { display: flex; align-items: center; padding: 4px; } .judul { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; text-align: left; padding: 6px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .isi { display: grid; gap: 12px; padding: 6px 12px 14px; }
	.tambah { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 9px; border: 1px dashed #c3c8c1; border-radius: 10px; font-weight: 600; color: #3b423e; } .tambah:hover { background: #f6f7f4; }
	.produk { display: grid; max-height: 240px; overflow: auto; border: 1px solid #e3e5e1; border-radius: 10px; } .produk label { display: flex !important; align-items: center; gap: 8px; padding: 8px 10px; } .produk label span { flex: 1; min-width: 0; } .produk label + label { border-top: 1px solid #eff1ed; } .produk > small { padding: 10px; }
	.efek { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .efek button { display: grid; gap: 5px; align-content: start; justify-items: center; font-size: 11.5px; font-weight: 500; line-height: 1.25; text-align: center; padding: 5px 2px 7px; border: 1px solid #e3e5e1; border-radius: 9px; } .efek button:hover { border-color: #2f6fed; } .efek .aktif { border-color: #1b1f1d; box-shadow: inset 0 0 0 1px #1b1f1d; font-weight: 600; }
	.efek span { width: calc(100% - 6px); height: 38px; display: grid; place-items: center; border-radius: 6px; background: #f1f3ef; overflow: clip; color: #59615c; } .efek i { width: 26px; height: 18px; border-radius: 4px; background: #1d4d40; } .efek i.huruf { width: auto; background: none; color: #1d4d40; font: 700 15px/18px 'Manrope', sans-serif; }
</style>
