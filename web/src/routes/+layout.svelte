<script>
  import "../app.css";
  import { isTauri } from '$lib/tauri.js';
  import { jagaAntrean } from '$lib/desktopKasir.js';
  import { onMount } from 'svelte';

  let { children } = $props();

  let isDesktop = $state(false);

  onMount(() => {
    isDesktop = isTauri();
    return jagaAntrean();
  });
</script>

{@render children()}
