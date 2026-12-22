/** Pilihan tema siap pakai. @type {{ nama: string, tema: any }[]} */
export const TEMA = [
	{ nama: 'Hutan', tema: { utama: '#1d4d40', aksen: '#c8743c', teks: '#1b1f1d', latar: '#ffffff', lembut: '#f3f5f1', font: 'Manrope', fontJudul: 'Manrope', sudut: 10 } },
	{ nama: 'Krem', tema: { utama: '#7a4a2e', aksen: '#2f5d50', teks: '#2a211b', latar: '#fffdf9', lembut: '#f5ede1', font: 'DM Sans', fontJudul: 'Playfair Display', sudut: 4 } },
	{ nama: 'Laut', tema: { utama: '#1b4b7a', aksen: '#d9822b', teks: '#14202b', latar: '#ffffff', lembut: '#eef3f7', font: 'Plus Jakarta Sans', fontJudul: 'Plus Jakarta Sans', sudut: 12 } },
	{ nama: 'Hitam', tema: { utama: '#111111', aksen: '#b08d4c', teks: '#151515', latar: '#ffffff', lembut: '#f4f3f1', font: 'Inter', fontJudul: 'Cormorant Garamond', sudut: 0 } },
	{ nama: 'Cabai', tema: { utama: '#b3261e', aksen: '#e0a526', teks: '#231815', latar: '#ffffff', lembut: '#fbf3ee', font: 'Poppins', fontJudul: 'Poppins', sudut: 14 } },
	{ nama: 'Mawar', tema: { utama: '#9d3b5c', aksen: '#44624f', teks: '#2b1c22', latar: '#fffdfd', lembut: '#f9eff1', font: 'Nunito', fontJudul: 'Lora', sudut: 18 } },
	{ nama: 'Bata', tema: { utama: '#c2512e', aksen: '#26413c', teks: '#201a17', latar: '#ffffff', lembut: '#f7f1ec', font: 'Manrope', fontJudul: 'Space Grotesk', sudut: 8 } },
	{ nama: 'Malam', tema: { utama: '#e3b778', aksen: '#7fb5a5', teks: '#f1ede6', latar: '#15191d', lembut: '#1f252b', font: 'DM Sans', fontJudul: 'DM Sans', sudut: 10 } }
];
export const temaBernama = (/** @type {string} */ n) => TEMA.find((t) => t.nama === n)?.tema || TEMA[0].tema;
