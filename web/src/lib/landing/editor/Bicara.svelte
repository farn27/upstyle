<script>
	/** Tombol mikrofon: ucapan jadi tulisan lewat pengenal suara browser. Tidak tampil bila browsernya belum mendukung. */
	import Mic from 'lucide-svelte/icons/mic';
	import { onMount } from 'svelte';

	/** @type {{ nilai: string, ubah: (v: string) => void, mati?: boolean }} */
	let { nilai, ubah, mati = false } = $props();
	/** @type {any} */ let alat = null;
	let bisa = $state(false);
	let mendengar = $state(false);
	let pesan = $state('');
	onMount(() => {
		const S = /** @type {any} */ (window).SpeechRecognition || /** @type {any} */ (window).webkitSpeechRecognition;
		bisa = !!S;
		return () => alat?.abort();
	});
	function mulai() {
		if (mendengar) { alat?.stop(); return; }
		const S = /** @type {any} */ (window).SpeechRecognition || /** @type {any} */ (window).webkitSpeechRecognition;
		alat = new S();
		alat.lang = 'id-ID'; alat.interimResults = true; alat.continuous = true;
		const awal = nilai.trim();
		pesan = '';
		alat.onresult = (/** @type {any} */ e) => ubah([awal, [...e.results].map((r) => r[0].transcript.trim()).join(' ')].filter(Boolean).join(' '));
		alat.onerror = (/** @type {any} */ e) => { if (e.error !== 'aborted') pesan = e.error === 'not-allowed' ? 'Izinkan mikrofon di browser dulu.' : e.error === 'no-speech' ? 'Belum terdengar. Coba lagi.' : 'Suara tidak bisa dikenali sekarang. Ketik saja.'; };
		alat.onend = () => (mendengar = false);
		try { alat.start(); mendengar = true; } catch { pesan = 'Mikrofon belum bisa dipakai.'; }
	}
</script>

{#if bisa}<button type="button" class:mendengar disabled={mati} aria-pressed={mendengar} aria-label={mendengar ? 'Berhenti mendengarkan' : 'Bicara'} title={mendengar ? 'Berhenti mendengarkan' : 'Bicara'} onclick={mulai}><Mic size={17} /></button>
	{#if pesan || mendengar}<small role="status">{pesan || 'Mendengarkan…'}</small>{/if}{/if}

<style>
	button { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 9px; border: 1px solid #d9dcd7; background: #fff; color: #3b423e; flex: none; } button:hover:not(:disabled) { background: #f3f5f1; } button:disabled { opacity: .4; } button:focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	.mendengar { background: #b3261e !important; border-color: #b3261e; color: #fff; } small { font-size: 12px; color: #59615c; }
</style>
