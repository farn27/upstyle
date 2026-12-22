<script>
	/** Panel Animasi: gaya gerak sekali klik, gerak section, dan garis waktu yang batangnya bisa ditarik. */
	import Bidang from './Bidang.svelte';
	import Play from 'lucide-svelte/icons/play';
	import { ELEMEN } from '../model.js';
	import { teksPolos } from '../alat.js';
	import { ANIMASI_TEKS, GAYA_GERAK, berkotak, terapkanGerak, warisan } from '../gerak.js';
	import { GERAK_BAGIAN } from './skema.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, putar: () => void }} */
	let { ed, putar } = $props();
	const b = $derived(ed.terpilih?.b);
	let terakhir = $state('');
	const adaGerak = $derived(ed.dok.bagian.some((/** @type {any} */ x) => x.gaya.animasi || x.gaya.gerakLatar || x.kolom.some((/** @type {any} */ k) => k.gaya.animasi || k.gaya.ulang || k.gaya.gulir || k.isi.some((/** @type {any} */ e) => e.gaya.animasi || e.gaya.ulang || e.gaya.gulir))));

	function pakai(/** @type {string} */ nama) {
		ed.ubah(() => terapkanGerak(ed.dok, nama));
		terakhir = nama;
		if (nama) putar();
	}
	const nama = (/** @type {any} */ e) => teksPolos(e.data.html || e.data.teks || e.data.judul || e.data.nama || e.data.alt || '').slice(0, 22) || ELEMEN[e.jenis].label;

	/** Isi section yang bergerak saat muncul. waris = ikut pengaturan section. */
	const baris = $derived.by(() => {
		if (!b) return [];
		const w = warisan(b);
		/** @type {{ id: string, nama: string, simpul: any, awal: number, lama: number, waris: any }[]} */
		const d = [];
		let i = 0;
		const masuk = (/** @type {any} */ simpul, /** @type {string} */ n, /** @type {any} */ e, /** @type {any} */ waris) => {
			const g = simpul.gaya;
			if (!g.animasi && !waris) return;
			if (e && ['pemisah', 'jarak'].includes(e.jenis) && !g.animasi) return;
			const teks = e && ANIMASI_TEKS.includes(g.animasi) ? teksPolos(e.data.html || '') : '';
			const n2 = !teks ? 0 : ['huruf', 'ketik'].includes(g.animasi) ? teks.length : teks.split(/\s+/).length;
			d.push({ id: simpul.id, nama: n, simpul, waris: g.animasi ? null : waris, awal: g.animasi ? g.tunda || 0 : Math.min(900, i++ * (w?.jeda ?? 90)), lama: (g.animasi ? g.lama || 750 : w?.lama || 750) + n2 * (g.jeda ?? { huruf: 26, ketik: 48 }[/** @type {'huruf'} */ (g.animasi)] ?? 65) });
		};
		b.kolom.forEach((/** @type {any} */ k, /** @type {number} */ j) => {
			const utuh = berkotak(k);
			masuk(k, `Kolom ${j + 1}`, null, utuh ? w : null);
			k.isi.forEach((/** @type {any} */ e) => masuk(e, nama(e), e, utuh ? null : w));
		});
		return d;
	});
	const panjang = $derived(Math.max(2000, Math.ceil(Math.max(0, ...baris.map((x) => x.awal + x.lama)) / 500) * 500));

	/** Menarik batang = mengatur tunda; menarik ujung kanannya = mengatur lama. @type {any} */
	let tarik = null;
	let geserId = $state('');
	let kepala = $state(0);
	const mainkan = () => { if (b) { ed.coba?.(b.id); kepala++; } };
	function mulai(/** @type {PointerEvent} */ ev, /** @type {any} */ x, /** @type {'tunda' | 'lama'} */ apa) {
		if (ev.button !== 0) return;
		ev.preventDefault(); ev.stopPropagation();
		const rel = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (ev.currentTarget).closest('.jalur'));
		tarik = { x: ev.clientX, apa, simpul: x.simpul, waris: x.waris, awal: x.awal, lama: x.simpul.gaya.lama || x.waris?.lama || 750, per: panjang / rel.clientWidth, kunci: `tarik.${Date.now()}` };
		geserId = x.id;
	}
	function gerak(/** @type {PointerEvent} */ ev) {
		if (!tarik) return;
		const t = tarik, d = (ev.clientX - t.x) * t.per, g = t.simpul.gaya, bulat = (/** @type {number} */ n) => Math.round(n / 50) * 50;
		if (Math.abs(ev.clientX - t.x) < 3 && !t.jalan) return;
		t.jalan = true;
		ed.ubah(() => {
			// Isi yang tadinya ikut section sekarang diatur sendiri, dengan gerak yang sama
			if (!g.animasi && t.waris) { g.animasi = t.waris.animasi; g.lama = t.lama; if (t.waris.kurva) g.kurva = t.waris.kurva; g.tunda = t.awal; }
			if (t.apa === 'tunda') g.tunda = Math.min(5000, Math.max(0, bulat(t.awal + d))); else g.lama = Math.min(4000, Math.max(100, bulat(t.lama + d)));
		}, t.kunci);
	}
	function lepas() { if (tarik?.jalan) mainkan(); tarik = null; geserId = ''; }
	const tekan = (/** @type {KeyboardEvent} */ ev, /** @type {any} */ x) => {
		const d = ev.key === 'ArrowRight' ? 50 : ev.key === 'ArrowLeft' ? -50 : 0;
		if (!d) return;
		ev.preventDefault(); ev.stopPropagation();
		const g = x.simpul.gaya;
		ed.ubah(() => { if (!g.animasi) Object.assign(g, { animasi: x.waris.animasi, lama: x.lama, tunda: x.awal }); if (ev.shiftKey) g.lama = Math.min(4000, Math.max(100, (g.lama || 750) + d)); else g.tunda = Math.min(5000, Math.max(0, (g.tunda || 0) + d)); }, `${x.id}.waktu`);
	};
	const detik = (/** @type {number} */ n) => (n / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 });
</script>

<svelte:window onpointermove={gerak} onpointerup={lepas} onpointercancel={lepas} />

<button type="button" class="putar" disabled={!adaGerak} onclick={putar}><Play size={15} />Putar halaman</button>

<h3>Gaya gerak halaman</h3>
<div class="gaya">{#each GAYA_GERAK as g (g.kunci)}<button type="button" class:aktif={g.kunci ? adaGerak && terakhir === g.kunci : !adaGerak} disabled={!ed.dok.bagian.length} onclick={() => pakai(g.kunci)}><b>{g.nama}</b><small>{g.jelas}</small></button>{/each}</div>
<p class="bantu">Mengganti semua animasi di halaman ini. Bisa dibatalkan dengan Ctrl+Z.</p>

{#if !b}
	<h3>Atur per section</h3>
	<p class="bantu">Klik satu section di halaman untuk mengatur geraknya dan melihat garis waktunya.</p>
{:else}
	<h3>{b.nama || 'Section terpilih'}</h3>
	<div class="isi">{#each GERAK_BAGIAN as f (f.k)}{#if !f.bila || f.bila(b.gaya)}<Bidang {f} nilai={b.gaya[f.k]} ubah={(v) => { ed.aturGaya(b, f.k, v); ed.coba?.(b.id); }} />{/if}{/each}</div>

	<div class="judul-waktu"><h3>Garis waktu</h3><button type="button" disabled={!baris.length} onclick={mainkan}><Play size={13} />Putar section</button></div>
	{#if baris.length}
		<div class="waktu" style="--n:{panjang / 500}">
			<div class="ukur"><span>0</span><span>{detik(panjang / 2)}</span><span>{detik(panjang)} dtk</span></div>
			{#each baris as x (x.id)}
				<div class="brs"><button type="button" class="nm" class:aktif={ed.pilih?.id === x.id} title={x.nama} onclick={() => ed.pilihId(x.id)}>{x.nama}</button>
					<div class="jalur"><button type="button" class="batang" class:waris={x.waris} class:geser={geserId === x.id} style="left:{(x.awal / panjang) * 100}%;width:{(x.lama / panjang) * 100}%" aria-label="{x.nama}: mulai {detik(x.awal)} detik, lama {detik(x.lama)} detik" title="Mulai {detik(x.awal)} dtk, lama {detik(x.lama)} dtk" onpointerdown={(ev) => mulai(ev, x, 'tunda')} onkeydown={(ev) => tekan(ev, x)}><span class="ujung" role="presentation" onpointerdown={(ev) => mulai(ev, x, 'lama')}></span></button></div></div>
			{/each}
			{#key kepala}{#if kepala}<i class="kepala"><i style="animation-duration:{panjang}ms"></i></i>{/if}{/key}
		</div>
		<p class="bantu">Tarik batang untuk mengatur kapan mulai, tarik ujung kanannya untuk mengatur lamanya. Waktu dihitung sejak bagian itu terlihat di layar. Batang bergaris mengikuti pengaturan section.</p>
	{:else}<p class="bantu">Belum ada yang bergerak di section ini. Pilih cara muncul di atas, atau klik satu elemen lalu buka tab Gerak di kanan.</p>{/if}
{/if}

<h3>Tambahan</h3>
<Bidang f={{ jenis: 'saklar', label: 'Garis kemajuan baca di atas halaman' }} nilai={ed.dok.gerak?.progres} ubah={(v) => ed.ubah(() => { if (v) ed.dok.gerak = { progres: true }; else delete ed.dok.gerak; })} />
<p class="bantu akhir">Pengunjung yang mematikan animasi di perangkatnya melihat halaman diam. Isi tetap lengkap.</p>

<style>
	h3 { font-size: 13px; font-weight: 700; margin: 22px 0 10px; } .bantu { font-size: 12.5px; color: #59615c; line-height: 1.5; margin-top: 8px; } .akhir { margin-top: 14px; }
	button:disabled { opacity: .4; } button:focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	.putar { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; height: 42px; border-radius: 10px; background: #1b1f1d; color: #fff; font-weight: 600; font-size: 13.5px; } .putar:hover:not(:disabled) { background: #343a37; }
	.gaya { display: grid; gap: 6px; } .gaya button { display: grid; gap: 3px; text-align: left; padding: 11px 13px; border: 1px solid #dfe2dd; border-radius: 10px; font-size: 13.5px; } .gaya small { font-size: 12px; color: #59615c; line-height: 1.4; } .gaya button:hover:not(:disabled) { border-color: #2f6fed; } .gaya .aktif { border-color: #1b1f1d; box-shadow: inset 0 0 0 1px #1b1f1d; }
	.isi { display: grid; gap: 16px; }
	.judul-waktu { display: flex; align-items: end; justify-content: space-between; } .judul-waktu button { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; margin-bottom: 8px; padding: 5px 10px; border-radius: 8px; background: #eff1ed; }
	.waktu { position: relative; border: 1px solid #e0e3de; border-radius: 10px; padding: 8px 10px 10px; } .ukur { display: flex; justify-content: space-between; margin-left: 88px; font-size: 11px; color: #59615c; font-variant-numeric: tabular-nums; margin-bottom: 4px; }
	.brs { display: flex; align-items: center; height: 30px; } .nm { width: 80px; margin-right: 8px; flex: none; font-size: 12px; font-weight: 500; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 5px 0; } .nm.aktif { font-weight: 700; color: #1d4fb8; }
	.jalur { position: relative; flex: 1; height: 100%; background: linear-gradient(90deg, #e9ece7 1px, transparent 1px) 0 0 / calc(100% / var(--n)) 100%; }
	.batang { position: absolute; top: 5px; bottom: 5px; min-width: 12px; border-radius: 6px; background: #2f6fed; cursor: grab; touch-action: none; } .batang.waris { background: repeating-linear-gradient(135deg, #9fb0a8 0 5px, #b4c2bb 5px 10px); } .batang.geser { cursor: grabbing; box-shadow: 0 0 0 3px rgb(47 111 237/.25); }
	.ujung { position: absolute; right: 0; top: 0; bottom: 0; width: 11px; cursor: ew-resize; touch-action: none; } .ujung::after { content: ''; position: absolute; right: 4px; top: 6px; bottom: 6px; width: 2px; border-radius: 2px; background: rgb(255 255 255/.85); }
	.kepala { position: absolute; left: 98px; right: 10px; top: 26px; bottom: 8px; pointer-events: none; } .kepala i { display: block; height: 100%; border-left: 2px solid #c8743c; animation: maju linear both; } @keyframes maju { from { transform: none; opacity: 1; } 99% { opacity: 1; } to { transform: translateX(100%); opacity: 0; } }
</style>
