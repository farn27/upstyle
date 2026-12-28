import adapterAuto from '@sveltejs/adapter-auto';
import adapterNode from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// Vercel → adapter-auto.
// Docker (ADAPTER=node) & desktop Tauri (vite --config vite.config.desktop.js) → adapter-node (folder build/)
const useNodeAdapter =
  process.env.ADAPTER === 'node' ||
  process.argv.some((arg) => arg.includes('vite.config.desktop'));

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),

  kit: {
    adapter: useNodeAdapter ? adapterNode({ out: 'build', precompress: true }) : adapterAuto(),
    // Didaftarkan sendiri oleh halaman kasir (src/lib/kasirLuring.js), bukan di semua halaman
    serviceWorker: { register: false },
    // CSRF: pemeriksaan bawaan dimatikan di sini karena dikerjakan src/hooks.server.js dengan aturan yang sama
    // (lib/server/cekAsal.js), supaya unggah foto dari aplikasi Android tidak ikut ditolak. Jangan hapus salah satunya.
    csrf: { trustedOrigins: ['*'] }
  },

  // Tambahkan blok onwarn ini
  onwarn: (warning, handler) => {
    // Abaikan semua warning accessibility (a11y)
    if (warning.code.startsWith('a11y_')) return;
    
    // Abaikan warning variabel export yang tidak terpakai
    if (warning.code === 'export_let_unused') return;

    // Tetap loloskan warning lain yang krusial
    handler(warning);
  }
};

export default config;
