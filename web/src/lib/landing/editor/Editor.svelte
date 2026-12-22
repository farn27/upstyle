<script>
	/** Editor landing page: panel kiri (tambah), kanvas, panel kanan (atur). Logika dokumen ada di keadaan.svelte.js. */
	import { onMount, setContext, tick } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import ArrowLeft from 'lucide-svelte/icons/arrow-left';
	import Undo from 'lucide-svelte/icons/undo-2';
	import Redo from 'lucide-svelte/icons/redo-2';
	import Monitor from 'lucide-svelte/icons/monitor';
	import Tablet from 'lucide-svelte/icons/tablet';
	import Hp from 'lucide-svelte/icons/smartphone';
	import Eye from 'lucide-svelte/icons/eye';
	import Plus from 'lucide-svelte/icons/plus';
	import Layers from 'lucide-svelte/icons/layers';
	import Palette from 'lucide-svelte/icons/palette';
	import Settings from 'lucide-svelte/icons/settings';
	import Rows from 'lucide-svelte/icons/rows-3';
	import Up from 'lucide-svelte/icons/arrow-up';
	import Down from 'lucide-svelte/icons/arrow-down';
	import Copy from 'lucide-svelte/icons/copy';
	import Trash from 'lucide-svelte/icons/trash-2';
	import Grip from 'lucide-svelte/icons/grip-vertical';
	import Link from 'lucide-svelte/icons/link';
	import X from 'lucide-svelte/icons/x';
	import Warn from 'lucide-svelte/icons/triangle-alert';
	import Halaman from '../Halaman.svelte';
	import PanelKiri from './PanelKiri.svelte';
	import PanelKanan from './PanelKanan.svelte';
	import PilihGambar from './PilihGambar.svelte';
	import { Editor } from './keadaan.svelte.js';
	import { ELEMEN } from '../model.js';
	import { bersihkanHtml, lolosHtml, urlAman, urlFont } from '../alat.js';

	/** @type {{ data: any }} */
	let { data } = $props();
	const dasar = `/ecommerce/${data.unit.slug}/landing-page`;
	const ed = new Editor(data, `${dasar}/${data.halaman.id}/simpan`);

	/** @type {((v: string) => void) | null} */
	let gambarUntuk = $state(null);
	setContext('lp-editor', { ed, pilihGambar: (/** @type {(v: string) => void} */ f) => (gambarUntuk = f) });

	// ── Ukuran kanvas ────────────────────────────────────────────────────
	const ALAT = { desktop: 1280, tablet: 820, hp: 390 };
	let alat = $state(/** @type {'desktop' | 'tablet' | 'hp'} */ ('desktop'));
	/** @type {['desktop' | 'tablet' | 'hp', any, string][]} */
	const LAYAR = [['desktop', Monitor, 'Komputer'], ['tablet', Tablet, 'Tablet'], ['hp', Hp, 'HP']];
	let lebarPapan = $state(1280);
	let tinggiIsi = $state(800);
	let sempit = $state(false);
	const skala = $derived(Math.min(1, (lebarPapan - (sempit ? 16 : 48)) / ALAT[alat]));
	/** @type {HTMLElement} */ let papan;
	/** @type {HTMLElement} */ let isi;

	let tab = $state('blok');
	let kiriBuka = $state(true);
	let kananBuka = $state(false);
	let sisipDi = $state(/** @type {number | null} */ (null));
	/** @type {[string, string, any][]} */
	const TAB = [['blok', 'Blok', Rows], ['elemen', 'Elemen', Plus], ['lapisan', 'Lapisan', Layers], ['tema', 'Tema', Palette], ['halaman', 'Halaman', Settings]];
	function bukaTab(/** @type {string} */ t) { if (kiriBuka && tab === t) kiriBuka = false; else { tab = t; kiriBuka = true; kananBuka = false; } if (t !== 'blok') sisipDi = null; }
	const tutupBilaSempit = () => { sisipDi = null; if (sempit) kiriBuka = false; };

	const fontUrl = $derived(urlFont([ed.dok.tema.font, ed.dok.tema.fontJudul]));

	// ── Kotak penanda pilihan ────────────────────────────────────────────
	let kotak = $state(/** @type {{ x: number, y: number, w: number, h: number } | null} */ (null));
	onMount(() => {
		const mq = matchMedia('(max-width: 900px)');
		const atur = () => { sempit = mq.matches; if (sempit) { alat = 'hp'; kiriBuka = false; } };
		atur(); mq.addEventListener('change', atur);
		let id = 0;
		const ikut = () => {
			const el = ed.pilih && isi?.querySelector(`[data-id="${CSS.escape(ed.pilih.id)}"]`);
			if (el) {
				const r = el.getBoundingClientRect(), p = papan.getBoundingClientRect();
				const k = { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height };
				if (!kotak || Math.abs(k.x - kotak.x) + Math.abs(k.y - kotak.y) + Math.abs(k.w - kotak.w) + Math.abs(k.h - kotak.h) > 0.5) kotak = k;
			} else if (kotak) kotak = null;
			id = requestAnimationFrame(ikut);
		};
		ikut();
		return () => { cancelAnimationFrame(id); mq.removeEventListener('change', atur); };
	});
	// Yang dipilih dari panel Lapisan digulirkan ke layar
	$effect(() => {
		const id = ed.pilih?.id;
		if (!id) return;
		tick().then(() => {
			const el = isi?.querySelector(`[data-id="${CSS.escape(id)}"]`);
			if (!el) return;
			const r = el.getBoundingClientRect(), p = papan.getBoundingClientRect();
			if (r.bottom < p.top + 60 || r.top > p.bottom - 60) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
		});
	});

	// ── Mengetik langsung ────────────────────────────────────────────────
	let ketik = $state(/** @type {{ simpul: HTMLElement, id: string, kunci: string, html: boolean } | null} */ (null));
	let isiTautan = $state(/** @type {string | null} */ (null));
	/** @type {Range | null} */ let rentang = null;

	function mulaiKetik(/** @type {HTMLElement} */ simpul, /** @type {number} */ x, /** @type {number} */ y) {
		const id = /** @type {HTMLElement} */ (simpul.closest('[data-lp="e"]'))?.dataset.id;
		if (!id || !simpul.dataset.teks || ketik?.simpul === simpul) return;
		selesaiKetik();
		const html = !!simpul.dataset.html;
		ed.pilihId(id);
		simpul.contentEditable = html ? 'true' : 'plaintext-only';
		ketik = { simpul, id, kunci: simpul.dataset.teks, html };
		simpul.focus({ preventScroll: true });
		const d = /** @type {any} */ (document);
		const r = d.caretRangeFromPoint?.(x, y);
		const s = getSelection();
		if (r && simpul.contains(r.startContainer)) { s?.removeAllRanges(); s?.addRange(r); } else { s?.selectAllChildren(simpul); s?.collapseToEnd(); }
	}
	function selesaiKetik() {
		const k = ketik;
		if (!k) return;
		ketik = null; isiTautan = null;
		const nilai = k.html ? bersihkanHtml(k.simpul.innerHTML) : k.simpul.innerText.replace(/\s+/g, ' ').trim();
		k.simpul.contentEditable = 'false';
		k.simpul.innerHTML = k.html ? nilai : lolosHtml(nilai);
		const e = ed.cari(k.id)?.e;
		if (!e) return;
		const jalur = k.kunci.split('.');
		const akhir = /** @type {string} */ (jalur.pop());
		const wadah = jalur.reduce((/** @type {any} */ o, x) => o?.[x], e.data);
		if (wadah && wadah[akhir] !== nilai) ed.ubah(() => { wadah[akhir] = nilai; });
	}
	const perintah = (/** @type {string} */ n) => { document.execCommand('styleWithCSS', false, 'false'); document.execCommand(n); };
	function bukaTautan() {
		const s = getSelection();
		if (!s?.rangeCount || (s.isCollapsed && !s.anchorNode?.parentElement?.closest('a'))) return;
		rentang = s.getRangeAt(0).cloneRange();
		isiTautan = s.anchorNode?.parentElement?.closest('a')?.getAttribute('href') || '';
	}
	function pasangTautan() {
		const u = urlAman(isiTautan || '');
		const s = getSelection();
		if (rentang && ketik) { ketik.simpul.focus(); s?.removeAllRanges(); s?.addRange(rentang); }
		if (u) document.execCommand('createLink', false, u); else document.execCommand('unlink');
		isiTautan = null;
	}

	// ── Klik dan seret di kanvas ─────────────────────────────────────────
	/** @type {any} */ let calon = null;
	let seret = $state(/** @type {any} */ (null));
	let titik = $state({ x: 0, y: 0 });
	let jatuh = $state(/** @type {any} */ (null));
	let baruSeret = false;

	const simpulDari = (/** @type {EventTarget | null} */ t) => /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (t)?.closest?.('[data-lp]'));

	function klikKanvas(/** @type {MouseEvent} */ ev) {
		const t = /** @type {HTMLElement} */ (ev.target);
		if (t.closest('[data-ui]')) return;
		ev.preventDefault();
		if (baruSeret) { baruSeret = false; return; }
		if (ketik?.simpul.contains(t)) return;
		selesaiKetik();
		const s = simpulDari(t);
		const teks = /** @type {HTMLElement | null} */ (t.closest('[data-teks]'));
		if (teks && ed.pilih?.id === s?.dataset.id) return mulaiKetik(teks, ev.clientX, ev.clientY);
		ed.pilihId(s?.dataset.id ?? null);
		sisipDi = null;
		if (sempit) kiriBuka = false;
	}
	function klikDua(/** @type {MouseEvent} */ ev) {
		const t = /** @type {HTMLElement} */ (ev.target);
		const teks = /** @type {HTMLElement | null} */ (t.closest('[data-teks]'));
		if (teks) return mulaiKetik(teks, ev.clientX, ev.clientY);
		const e = ed.terpilih?.e;
		if (e?.jenis === 'gambar') gambarUntuk = (v) => ed.ubah(() => { e.data.src = v; });
	}
	/** Mulai menyeret: dari panel (elemen/blok baru) atau dari kanvas (pindah). @param {PointerEvent} ev @param {any} apa */
	function mulaiSeret(ev, apa) {
		if (ev.button !== 0 || (ev.pointerType !== 'mouse' && !apa.pegangan)) return;
		calon = { ...apa, x: ev.clientX, y: ev.clientY };
		if (apa.pegangan) ev.preventDefault();
	}
	function tekanKanvas(/** @type {PointerEvent} */ ev) {
		baruSeret = false;
		const t = /** @type {HTMLElement} */ (ev.target);
		if (t.closest('[data-ui]') || ketik?.simpul.contains(t)) return;
		const s = simpulDari(t);
		if (s?.dataset.lp === 'e') { const e = ed.cari(String(s.dataset.id))?.e; mulaiSeret(ev, { id: s.dataset.id, nama: e && ELEMEN[e.jenis].label }); }
	}
	function gerak(/** @type {PointerEvent} */ ev) {
		if (!calon) return;
		if (!seret) {
			if (Math.hypot(ev.clientX - calon.x, ev.clientY - calon.y) < 6) return;
			selesaiKetik(); seret = calon;
		}
		ev.preventDefault();
		titik = { x: ev.clientX, y: ev.clientY };
		jatuh = cariJatuh(ev.clientX, ev.clientY);
		const p = papan.getBoundingClientRect();
		if (ev.clientX > p.left && ev.clientX < p.right) { if (ev.clientY < p.top + 50) papan.scrollBy(0, -14); else if (ev.clientY > p.bottom - 50) papan.scrollBy(0, 14); }
	}
	function cariJatuh(/** @type {number} */ x, /** @type {number} */ y) {
		const p = papan.getBoundingClientRect();
		if (x < p.left || x > p.right || y < p.top || y > p.bottom) return null;
		const garis = (/** @type {number} */ l, /** @type {number} */ t, /** @type {number} */ w, /** @type {number} */ h) => ({ x: l - p.left, y: t - p.top, w, h });
		const bag = /** @type {HTMLElement[]} */ ([...isi.querySelectorAll('[data-lp="b"]')]);
		if (seret.blok || !bag.length) {
			let i = bag.findIndex((b) => { const r = b.getBoundingClientRect(); return y < r.top + r.height / 2; });
			if (i < 0) i = bag.length;
			const kr = isi.getBoundingClientRect();
			const t = bag.length ? (i < bag.length ? bag[i].getBoundingClientRect().top : bag[bag.length - 1].getBoundingClientRect().bottom) : kr.top + 4;
			return { bagian: i, garis: garis(kr.left, t - 2, kr.width, 4) };
		}
		const bawah = document.elementsFromPoint(x, y);
		let k = /** @type {HTMLElement | undefined} */ (bawah.map((n) => /** @type {HTMLElement} */ (n).closest('[data-lp="k"]')).find(Boolean) || undefined);
		if (!k) {
			const jarak = (/** @type {Element} */ n) => { const r = n.getBoundingClientRect(); return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); };
			k = /** @type {HTMLElement[]} */ ([...isi.querySelectorAll('[data-lp="k"]')]).sort((a, b) => jarak(a) - jarak(b))[0];
		}
		if (!k) return null;
		const anak = /** @type {HTMLElement[]} */ ([...k.querySelectorAll(':scope > [data-lp="e"]')]);
		const baris = k.classList.contains('lp-baris');
		let i = anak.findIndex((n) => { const r = n.getBoundingClientRect(); return baris ? x < r.left + r.width / 2 : y < r.top + r.height / 2; });
		if (i < 0) i = anak.length;
		const kr = k.getBoundingClientRect(), acuan = (anak[i] || anak[i - 1])?.getBoundingClientRect();
		const g = !acuan ? garis(kr.left, kr.top + 4, kr.width, 3) : baris ? garis((anak[i] ? acuan.left - 7 : acuan.right + 5), acuan.top, 3, acuan.height) : garis(kr.left, anak[i] ? acuan.top - 8 * skala - 1 : acuan.bottom + 4, kr.width, 3);
		return { kolomId: k.dataset.id, i, garis: g };
	}
	function lepas() {
		const s = seret, j = jatuh;
		calon = null; seret = null; jatuh = null;
		if (!s) return;
		baruSeret = true;
		setTimeout(() => (baruSeret = false), 60);
		if (!j) return;
		if (s.blok) ed.tambahBlok(s.blok, j.bagian);
		else if (s.id) { if (j.kolomId) ed.pindahElemen(s.id, j); }
		else ed.tambahElemen(s.elemen, j.kolomId ? j : null);
	}

	// ── Papan ketik ──────────────────────────────────────────────────────
	function tombol(/** @type {KeyboardEvent} */ ev) {
		const t = /** @type {HTMLElement} */ (ev.target);
		const ctrl = ev.ctrlKey || ev.metaKey;
		if (ctrl && ev.key.toLowerCase() === 's') { ev.preventDefault(); selesaiKetik(); ed.simpan(); return; }
		if (seret && ev.key === 'Escape') { calon = null; seret = null; jatuh = null; return; }
		if (gambarUntuk || terbitBuka) return;
		if (ketik) {
			if (ev.key === 'Escape' || (ev.key === 'Enter' && !ketik.html)) { ev.preventDefault(); selesaiKetik(); }
			else if (ev.key === ' ' && ketik.simpul.closest('button, summary')) { ev.preventDefault(); document.execCommand('insertText', false, ' '); }
			return;
		}
		if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
		const k = ev.key.toLowerCase();
		if (ctrl && k === 'z') { ev.preventDefault(); if (ev.shiftKey) ed.ulang(); else ed.batal(); }
		else if (ctrl && k === 'y') { ev.preventDefault(); ed.ulang(); }
		else if (ctrl && k === 'v') { ev.preventDefault(); ed.tempel(); }
		else if (!ed.pilih) return;
		else if (ctrl && k === 'c' && !getSelection()?.toString()) ed.salin();
		else if (ctrl && k === 'x') { if (ed.salin()) ed.hapus(ed.pilih.id); }
		else if (ctrl && k === 'd') { ev.preventDefault(); ed.gandakan(ed.pilih.id); }
		else if (k === 'delete' || k === 'backspace') { ev.preventDefault(); ed.hapus(ed.pilih.id); }
		else if (k === 'escape') { const x = ed.terpilih; ed.pilihId(x?.jenis === 'e' ? x.k.id : x?.jenis === 'k' ? x.b.id : null); }
		else if (k === 'arrowup' || k === 'arrowdown') { ev.preventDefault(); ed.geser(ed.pilih.id, k === 'arrowup' ? -1 : 1); }
	}
	// Spasi yang dilepas di atas <summary>/<button> dianggap klik oleh browser
	const lepasTombol = (/** @type {KeyboardEvent} */ ev) => { if (ketik && ev.key === ' ') ev.preventDefault(); };

	// ── Simpan, pratinjau, terbit ────────────────────────────────────────
	let terbitBuka = $state(false);
	let hasilTerbit = $state(false);
	let sibuk = $state(false);
	let pesan = $state('');
	let sumber = $state('');
	const temuan = $derived(terbitBuka && !hasilTerbit ? ed.periksa() : []);
	const berat = $derived(temuan.filter((t) => t.berat).length);
	const tautanUmum = $derived(`${data.asal}/w/lp/${ed.alamat}${sumber ? `?utm_source=${sumber}&utm_medium=cpc&utm_campaign=${ed.alamat}` : ''}`);
	const STATUS = { tersimpan: 'Tersimpan', berubah: 'Belum tersimpan', menyimpan: 'Menyimpan…', gagal: 'Gagal menyimpan', bentrok: 'Berhenti menyimpan' };
	const label = $derived(ed.status !== 'tersimpan' ? STATUS[ed.status] : !ed.aktif ? 'Draf tersimpan' : ed.adaDraf ? 'Draf tersimpan, belum terbit' : 'Terbit');

	async function pratinjau() {
		selesaiKetik();
		const w = open('', '_blank');
		const h = ed.status === 'tersimpan' ? { success: true } : await ed.simpan();
		if (h.success && w) w.location.href = `/w/lp/${ed.alamat}?pratinjau=1`; else w?.close();
	}
	async function terbitkan() {
		sibuk = true; pesan = '';
		const h = await ed.simpan('terbit');
		sibuk = false;
		if (h.success) hasilTerbit = true; else pesan = h.pesan;
	}
	async function tarik() { sibuk = true; const h = await ed.simpan('tarik'); sibuk = false; if (h.success) terbitBuka = false; else pesan = h.pesan; }
	async function salinTautan() { try { await navigator.clipboard.writeText(tautanUmum); pesan = 'Tautan disalin.'; } catch { pesan = 'Tekan lama tautannya untuk menyalin.'; } }
	const belumAman = () => ketik || ed.status !== 'tersimpan';
	beforeNavigate((n) => {
		if (n.willUnload) return;
		selesaiKetik();
		if (ed.status === 'berubah') ed.simpan();
		else if ((ed.status === 'gagal' || ed.status === 'bentrok') && !confirm('Perubahan terakhir belum tersimpan. Tetap keluar?')) n.cancel();
	});
</script>

<svelte:window onkeydown={tombol} onkeyup={lepasTombol} onpointermove={gerak} onpointerup={lepas} onpointercancel={() => { calon = null; seret = null; jatuh = null; }} onbeforeunload={(e) => { if (belumAman()) e.preventDefault(); }} />
<svelte:head><title>{ed.judul} · Editor</title>{#if fontUrl}<link rel="stylesheet" href={fontUrl} />{/if}</svelte:head>

<div class="ed" class:menyeret={!!seret}>
	<header class="atas">
		<a class="ik" href={dasar} aria-label="Kembali ke daftar halaman"><ArrowLeft size={18} /></a>
		<input class="judul" aria-label="Nama halaman" maxlength="200" bind:value={ed.judul} oninput={() => ed.namaBerubah()} />
		<span class="status" class:merah={ed.status === 'gagal' || ed.status === 'bentrok'} role="status">{label}</span>
		<div class="tengah">
			<button type="button" class="ik" disabled={!ed.bisaMundur} aria-label="Batalkan" title="Batalkan (Ctrl+Z)" onclick={() => ed.batal()}><Undo size={17} /></button>
			<button type="button" class="ik" disabled={!ed.bisaMaju} aria-label="Ulangi" title="Ulangi (Ctrl+Y)" onclick={() => ed.ulang()}><Redo size={17} /></button>
			<span class="pilahan"></span>
			{#each LAYAR as [k, I, n] (k)}<button type="button" class="ik" class:aktif={alat === k} aria-pressed={alat === k} aria-label="Tampilan {n}" title={n} onclick={() => (alat = k)}><I size={17} /></button>{/each}
		</div>
		<button type="button" class="biasa" onclick={pratinjau}><Eye size={16} /><span>Pratinjau</span></button>
		<button type="button" class="utama" onclick={() => { selesaiKetik(); hasilTerbit = false; pesan = ''; terbitBuka = true; }}>Terbitkan</button>
	</header>
	{#if ed.status === 'bentrok' || ed.status === 'gagal'}<div class="peringatan" role="alert"><Warn size={16} />{ed.galat}{#if ed.status === 'bentrok'}<button type="button" onclick={() => { ed.status = 'tersimpan'; location.reload(); }}>Muat ulang</button>{:else}<button type="button" onclick={() => ed.simpan()}>Coba lagi</button>{/if}</div>{/if}

	<div class="badan">
		<nav class="rel" aria-label="Panel">{#each TAB as [k, n, I] (k)}<button type="button" class:aktif={kiriBuka && tab === k} onclick={() => bukaTab(k)}><I size={19} strokeWidth={1.8} />{n}</button>{/each}
			{#if sempit}<button type="button" class:aktif={kananBuka} disabled={!ed.pilih} onclick={() => { kananBuka = !kananBuka; kiriBuka = false; }}><Settings size={19} strokeWidth={1.8} />Atur</button>{/if}</nav>
		{#if kiriBuka}<aside class="kiri" aria-label="Tambah dan atur halaman">{#if sempit}<button type="button" class="tutup" aria-label="Tutup panel" onclick={() => (kiriBuka = false)}><X size={18} /></button>{/if}<PanelKiri {ed} {tab} asal={data.asal} {mulaiSeret} {sisipDi} sesudah={tutupBilaSempit} /></aside>{/if}

		<div class="wadah">
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<main class="papan" bind:this={papan} bind:clientWidth={lebarPapan} onclick={klikKanvas} ondblclick={klikDua} onpointerdown={tekanKanvas} ondragstart={(e) => e.preventDefault()} onsubmit={(e) => e.preventDefault()}>
				<div class="kertas" style="width:{ALAT[alat] * skala}px;height:{Math.max(tinggiIsi, 560) * skala}px">
					<div class="isi" bind:this={isi} bind:clientHeight={tinggiIsi} style="width:{ALAT[alat]}px;transform:scale({skala})">
						<Halaman dok={ed.dok} k={{ edit: true, produk: ed.produk, toko: ed.toko }}>
							{#snippet sisipan(_, i)}<div class="sela" data-ui><button type="button" class:tampak={sisipDi === i + 1} style="scale:{1 / skala}" onclick={() => { sisipDi = i + 1; tab = 'blok'; kiriBuka = true; kananBuka = false; }}><Plus size={14} />Tambah section</button></div>{/snippet}
						</Halaman>
						{#if !ed.dok.bagian.length}<div class="mulai"><b>Halaman ini masih kosong</b><p>Pilih blok di kiri, atau seret ke sini.</p><button type="button" data-ui class="utama" onclick={() => bukaTab('blok')}>Pilih blok</button></div>{/if}
					</div>
				</div>
			</main>
			{#if kotak && ed.terpilih && !seret}
				{@const t = ed.terpilih}
				<div class="tanda {t.jenis}" style="left:{kotak.x}px;top:{kotak.y}px;width:{kotak.w}px;height:{kotak.h}px"></div>
				<div class="bilah" data-ui style="left:{Math.max(6, Math.min(kotak.x, lebarPapan - (ketik ? 220 : 250)))}px;top:{kotak.y > 44 ? kotak.y - 40 : Math.max(6, Math.min(kotak.y + 6, kotak.y + kotak.h - 40))}px">
					{#if ketik?.html}
						{#if isiTautan !== null}<form onsubmit={(e) => { e.preventDefault(); pasangTautan(); }}><!-- svelte-ignore a11y_autofocus --><input autofocus aria-label="Alamat tautan" placeholder="https://… atau #nama-section" bind:value={isiTautan} /><button type="submit">Pasang</button></form>
						{:else}{#each [['bold', 'B', 'Tebal', 'font-weight:800'], ['italic', 'I', 'Miring', 'font-style:italic'], ['underline', 'U', 'Garis bawah', 'text-decoration:underline'], ['strikeThrough', 'S', 'Coret', 'text-decoration:line-through']] as [p, h, n, g] (p)}<button type="button" title={n} aria-label={n} style={g} onmousedown={(e) => { e.preventDefault(); perintah(p); }}>{h}</button>{/each}<button type="button" title="Tautan" aria-label="Tautan" onmousedown={(e) => { e.preventDefault(); bukaTautan(); }}><Link size={14} /></button>{/if}
						<button type="button" class="ok" onmousedown={(e) => { e.preventDefault(); selesaiKetik(); }}>Selesai</button>
					{:else if ketik}<button type="button" class="ok" onmousedown={(e) => { e.preventDefault(); selesaiKetik(); }}>Selesai</button>
					{:else}
						{#if t.jenis === 'e'}<button type="button" class="pegang" title="Seret untuk memindahkan" aria-label="Seret untuk memindahkan" onpointerdown={(ev) => mulaiSeret(ev, { id: t.e.id, nama: ELEMEN[t.e.jenis].label, pegangan: true })}><Grip size={15} /></button>{/if}
						<span>{t.jenis === 'e' ? ELEMEN[t.e.jenis].label : t.jenis === 'k' ? 'Kolom' : 'Section'}</span>
						<button type="button" title="Naikkan (↑)" aria-label="Naikkan" onclick={() => ed.geser(ed.pilih?.id || '', -1)}><Up size={15} /></button><button type="button" title="Turunkan (↓)" aria-label="Turunkan" onclick={() => ed.geser(ed.pilih?.id || '', 1)}><Down size={15} /></button>
						<button type="button" title="Gandakan (Ctrl+D)" aria-label="Gandakan" onclick={() => ed.gandakan(ed.pilih?.id || '')}><Copy size={14} /></button><button type="button" title="Hapus (Delete)" aria-label="Hapus" onclick={() => ed.hapus(ed.pilih?.id || '')}><Trash size={14} /></button>
					{/if}
				</div>
			{/if}
			{#if jatuh}<div class="garis" style="left:{jatuh.garis.x}px;top:{jatuh.garis.y}px;width:{jatuh.garis.w}px;height:{jatuh.garis.h}px"></div>{/if}
		</div>
		{#if !sempit || (kananBuka && ed.pilih)}<aside class="kanan" aria-label="Pengaturan">{#if sempit}<button type="button" class="tutup" aria-label="Tutup panel" onclick={() => (kananBuka = false)}><X size={18} /></button>{/if}<PanelKanan {ed} /></aside>{/if}
	</div>
	{#if seret}<div class="bawaan" style="left:{titik.x + 12}px;top:{titik.y + 10}px">{seret.nama}</div>{/if}
</div>

{#if gambarUntuk}<PilihGambar {ed} pilih={gambarUntuk} tutup={() => (gambarUntuk = null)} />{/if}

{#if terbitBuka}
	<div class="latar" role="presentation" onclick={(e) => e.target === e.currentTarget && (terbitBuka = false)}>
		<div class="jendela" role="dialog" aria-modal="true" aria-label="Terbitkan halaman">
			<header><h2>{hasilTerbit ? 'Halaman sudah terbit' : 'Terbitkan halaman'}</h2><button type="button" class="ik" aria-label="Tutup" onclick={() => (terbitBuka = false)}><X size={18} /></button></header>
			{#if hasilTerbit}
				<label class="bid">Tautan untuk<select bind:value={sumber}><option value="">Dibagikan biasa</option><option value="meta">Iklan Meta (Facebook, Instagram)</option><option value="tiktok">Iklan TikTok</option><option value="google">Iklan Google</option></select></label>
				<div class="salin"><input readonly aria-label="Tautan halaman" value={tautanUmum} onfocus={(e) => e.currentTarget.select()} /><button type="button" class="utama" onclick={salinTautan}>Salin</button></div>
				<p class="kecil">{sumber ? 'Asal iklan ikut tercatat di data kontak yang masuk.' : 'Pengunjung baru melihat perubahan paling lama satu menit setelah terbit.'}</p>
				<div class="kaki"><a class="biasa" href="/w/lp/{ed.alamat}?v={Date.now()}" target="_blank" rel="noopener">Buka halaman</a><button type="button" class="utama" onclick={() => (terbitBuka = false)}>Selesai</button></div>
			{:else}
				{#if temuan.length}
					<p>{berat ? `Ada ${berat} hal yang sebaiknya dibereskan dulu.` : 'Halaman siap terbit. Beberapa catatan:'}</p>
					<ul>{#each temuan as t, i (i)}<li class:berat={t.berat}><Warn size={15} /><span>{t.pesan}</span>{#if t.id}<button type="button" onclick={() => { terbitBuka = false; ed.pilihId(t.id || null); if (sempit) kananBuka = true; }}>Perbaiki</button>{/if}</li>{/each}</ul>
				{:else}<p>Semua sudah lengkap. Halaman bisa dibuka siapa saja setelah terbit.</p>{/if}
				<div class="kaki">{#if ed.aktif}<button type="button" class="biasa merah" disabled={sibuk} onclick={tarik}>Sembunyikan halaman</button>{/if}<button type="button" class={berat ? 'biasa' : 'utama'} disabled={sibuk || !ed.dok.bagian.length} onclick={terbitkan}>{sibuk ? 'Menerbitkan…' : berat ? 'Tetap terbitkan' : 'Terbitkan sekarang'}</button></div>
			{/if}
			{#if pesan}<p class="kecil" role="status">{pesan}</p>{/if}
		</div>
	</div>
{/if}

<style>
	.ed { position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column; background: #eceeea; color: #1b1f1d; font-size: 14px; } .ed.menyeret, .ed.menyeret * { cursor: grabbing !important; user-select: none; }
	.atas { display: flex; align-items: center; gap: 10px; height: 56px; padding: 0 12px; background: #fff; border-bottom: 1px solid #e0e3de; flex: none; } button:disabled { opacity: .35; cursor: default !important; } :is(button, a, select):focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	.ik { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 9px; color: #3b423e; flex: none; } .ik:hover:not(:disabled) { background: #eff1ed; } .ik.aktif { background: #e4e8e3; color: #1b1f1d; }
	.judul { width: 220px; min-width: 60px; font-weight: 700; padding: 7px 8px; border-radius: 8px; border: 1px solid transparent; background: transparent; text-overflow: ellipsis; } .judul:hover { border-color: #dfe2dd; } .judul:focus { border-color: #2f6fed; outline: none; background: #fff; }
	.status { font-size: 12.5px; color: #6c746f; white-space: nowrap; } .merah { color: #96281b !important; } .tengah { flex: 1; display: flex; justify-content: center; align-items: center; gap: 2px; } .pilahan { width: 1px; height: 20px; background: #dfe2dd; margin: 0 8px; }
	.biasa, .utama { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; padding: 0 15px; border-radius: 9px; font-weight: 600; font-size: 13.5px; white-space: nowrap; } .biasa { border: 1px solid #d9dcd7; background: #fff; } .biasa:hover { background: #f6f7f4; } .utama { background: #1d4d40; color: #fff; } .utama:hover:not(:disabled) { background: #163c32; }
	.peringatan { display: flex; align-items: center; gap: 9px; padding: 9px 16px; background: #fdf0e4; color: #6d3d11; font-size: 13px; font-weight: 600; } .peringatan button { text-decoration: underline; margin-left: 6px; }
	.badan { flex: 1; display: flex; min-height: 0; position: relative; } .rel { width: 72px; background: #fff; border-right: 1px solid #e0e3de; display: flex; flex-direction: column; gap: 4px; padding: 10px 6px; flex: none; } .rel button { display: grid; justify-items: center; gap: 4px; padding: 9px 2px; border-radius: 10px; font-size: 11px; font-weight: 600; color: #59615c; } .rel button:hover { background: #f3f5f1; } .rel .aktif { background: #e4e8e3; color: #1b1f1d; }
	aside { background: #fff; overflow: auto; flex: none; overscroll-behavior: contain; position: relative; } .kiri { width: 306px; padding: 16px; border-right: 1px solid #e0e3de; } .kanan { width: 306px; border-left: 1px solid #e0e3de; }
	.wadah { flex: 1; min-width: 0; position: relative; overflow: hidden; } .papan { position: absolute; inset: 0; overflow: auto; padding: 24px 0 80px; } .kertas { margin: 0 auto; position: relative; background: #fff; box-shadow: 0 1px 4px rgb(0 0 0/.1); } .isi { transform-origin: 0 0; position: absolute; top: 0; left: 0; }
	.isi :global([data-lp]) { cursor: default; user-select: none; } .isi :global([data-lp='e']:hover) { outline: 1.5px dashed #7ea4f3; outline-offset: 2px; } .isi :global([data-lp='b']:hover:not(:has([data-lp='e']:hover))) { box-shadow: inset 0 0 0 2px #a9c2f7; }
	.isi :global([contenteditable='true']), .isi :global([contenteditable='plaintext-only']) { user-select: text; cursor: text; outline: none; min-width: 1ch; } .isi :global([data-teks]:empty)::before { content: 'Tulis di sini'; opacity: .4; } .isi :global(.lp-wa) { position: absolute; }
	.isi :global(a), .isi :global(button:not([data-ui] *)) { cursor: default !important; }
	.sela { position: relative; height: 0; z-index: 25; } .sela button { position: absolute; left: 50%; top: 0; translate: -50% -50%; display: inline-flex; align-items: center; gap: 5px; background: #2f6fed; color: #fff; font: 600 12.5px/1 'Manrope', sans-serif; padding: 9px 13px; border-radius: 99px; opacity: 0; transition: opacity .12s; white-space: nowrap; } .sela button.tampak, .sela button:hover, .sela button:focus-visible, .isi :global([data-lp='b']:hover + .sela button) { opacity: 1; }
	.mulai { display: grid; justify-items: center; gap: 8px; padding: 150px 20px; text-align: center; color: #59615c; } .mulai b { font-size: 19px; color: #1b1f1d; } .mulai button { margin-top: 10px; }
	.tanda { position: absolute; pointer-events: none; border: 2px solid #2f6fed; border-radius: 2px; } .tanda.k { border-style: dashed; } .garis { position: absolute; background: #2f6fed; border-radius: 3px; pointer-events: none; }
	.bilah { position: absolute; display: flex; align-items: center; background: #1b1f1d; color: #fff; border-radius: 9px; padding: 3px; font-size: 12px; font-weight: 600; box-shadow: 0 6px 20px rgb(0 0 0/.22); z-index: 5; } .bilah span { padding: 0 8px; white-space: nowrap; } .bilah button { min-width: 28px; height: 28px; display: grid; place-items: center; border-radius: 6px; font-size: 13px; } .bilah button:hover { background: #3b423e; } .bilah .pegang { cursor: grab !important; touch-action: none; } .bilah .ok { padding: 0 10px; } .bilah form { display: flex; } .bilah input { width: 190px; background: #333a36; border-radius: 6px; padding: 4px 9px; color: #fff; } .bilah form button { padding: 0 8px; }
	.bawaan { position: fixed; z-index: 95; pointer-events: none; background: #2f6fed; color: #fff; padding: 7px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 600; box-shadow: 0 8px 20px rgb(0 0 0/.2); }
	.latar { position: fixed; inset: 0; z-index: 80; background: rgb(20 24 22/.5); display: grid; place-items: center; padding: 16px; } .jendela { width: min(480px, 100%); max-height: 90dvh; overflow: auto; background: #fff; color: #1b1f1d; border-radius: 16px; padding: 18px 22px 22px; display: grid; gap: 14px; font-size: 14px; } .jendela header { display: flex; justify-content: space-between; align-items: center; } h2 { font-size: 17px; font-weight: 700; }
	.jendela ul { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; max-height: 300px; overflow: auto; } .jendela li { display: flex; gap: 10px; align-items: center; padding: 9px 11px; border-radius: 9px; background: #f6f7f4; font-size: 13px; } .jendela li span { flex: 1; } .jendela li.berat { background: #fdf0e4; color: #6d3d11; } .jendela li button { font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
	.kaki { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; } .bid { display: grid; gap: 6px; font-weight: 600; font-size: 13px; } .bid select, .salin input { width: 100%; border: 1px solid #d9dcd7; border-radius: 9px; padding: 10px 12px; font-weight: 400; background: #fff; font-size: 13.5px; } .salin { display: flex; gap: 8px; } .kecil { font-size: 12.5px; color: #59615c; }
	.tutup { position: sticky; top: 0; float: right; z-index: 3; width: 34px; height: 34px; display: grid; place-items: center; background: #eff1ed; border-radius: 9px; }
	@media (max-width: 1180px) { .kiri, .kanan { width: 270px; } .status { display: none; } .judul { width: 140px; } }
	@media (max-width: 900px) {
		.atas { gap: 4px; padding: 0 8px; } .judul { flex: 1; width: auto; } .tengah { flex: none; } .pilahan, .tengah .ik:nth-of-type(n + 3) { display: none; } .biasa span { display: none; } .atas .biasa { padding: 0 11px; } .atas .utama { padding: 0 13px; }
		.badan { flex-direction: column-reverse; } .rel { flex-direction: row; width: 100%; justify-content: space-between; border: 0; border-top: 1px solid #e0e3de; padding: 5px 6px calc(5px + env(safe-area-inset-bottom)); } .rel button { flex: 1; padding: 6px 0; font-size: 10.5px; }
		aside.kiri, aside.kanan { position: absolute; left: 0; right: 0; bottom: 59px; width: auto; height: 56%; z-index: 30; border: 0; border-radius: 16px 16px 0 0; box-shadow: 0 -10px 30px rgb(0 0 0/.18); padding: 14px; } .papan { padding: 8px 0 60px; }
	}
</style>
