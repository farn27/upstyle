<script>
  import "../app.css";
  import { isTauri } from '$lib/tauri.js';
  import { jagaAntrean } from '$lib/desktopKasir.js';
  import { kabari } from '$lib/notifStore';
  import { onMount } from 'svelte';

  let { children } = $props();

  let isDesktop = $state(false);
  /** Tidak dimuat di landing page publik (/w/…): halaman itu harus secepat mungkin dan tidak memakainya. @type {any} */
  let Pesan = $state(null);

  onMount(() => {
    isDesktop = isTauri();
    if (!location.pathname.startsWith('/w/')) import('$lib/components/ui/Pesan.svelte').then((m) => (Pesan = m.default));
    // Antrean penjualan offline hanya milik aplikasi kasir, bukan landing page atau toko online
    if (/^\/(w|store)\//.test(location.pathname)) return;
    return jagaAntrean((pesan) => kabari(pesan, 'success'));
  });
</script>

{@render children()}

{#if Pesan}<Pesan />{/if}
