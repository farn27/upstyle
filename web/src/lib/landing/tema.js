/** Pilihan tema siap pakai. @type {{ nama: string, tema: any }[]} */
export const TEMA = [
	{ nama: 'Hutan', tema: { utama: '#1d4d40', aksen: '#c8743c', teks: '#1b1f1d', latar: '#ffffff', lembut: '#f3f5f1', font: 'Manrope', fontJudul: 'Manrope', sudut: 10 } },
	{ nama: 'Krem', tema: { utama: '#7a4a2e', aksen: '#2f5d50', teks: '#2a211b', latar: '#fffdf9', lembut: '#f5ede1', font: 'DM Sans', fontJudul: 'Playfair Display', sudut: 4 } },
	{ nama: 'Laut', tema: { utama: '#1b4b7a', aksen: '#d9822b', teks: '#14202b', latar: '#ffffff', lembut: '#eef3f7', font: 'Plus Jakarta Sans', fontJudul: 'Plus Jakarta Sans', sudut: 12 } },
	{ nama: 'Hitam', tema: { utama: '#111111', aksen: '#b08d4c', teks: '#151515', latar: '#ffffff', lembut: '#f4f3f1', font: 'Inter', fontJudul: 'Cormorant Garamond', sudut: 0 } },
	{ nama: 'Cabai', tema: { utama: '#b3261e', aksen: '#e0a526', teks: '#231815', latar: '#ffffff', lembut: '#fbf3ee', font: 'Poppins', fontJudul: 'Poppins', sudut: 14 } },
	{ nama: 'Mawar', tema: { utama: '#9d3b5c', aksen: '#44624f', teks: '#2b1c22', latar: '#fffdfd', lembut: '#f9eff1', font: 'Nunito', fontJudul: 'Lora', sudut: 18 } },
	{ nama: 'Bata', tema: { utama: '#c2512e', aksen: '#26413c', teks: '#201a17', latar: '#ffffff', lembut: '#f7f1ec', font: 'Manrope', fontJudul: 'Space Grotesk', sudut: 8 } },
	{ nama: 'Malam', tema: { utama: '#e3b778', aksen: '#7fb5a5', teks: '#f1ede6', latar: '#15191d', lembut: '#1f252b', font: 'DM Sans', fontJudul: 'DM Sans', sudut: 10 } },
	{ nama: 'Bersih', tema: { utama: '#0f6e6a', aksen: '#f0a43a', teks: '#12302f', latar: '#ffffff', lembut: '#eaf4f3', font: 'Figtree', fontJudul: 'Figtree', sudut: 16 } },
	{ nama: 'Kebun', tema: { utama: '#35523f', aksen: '#c9733f', teks: '#1d2a22', latar: '#ffffff', lembut: '#edf2ea', font: 'DM Sans', fontJudul: 'Marcellus', sudut: 6 } },
	{ nama: 'Dapur', tema: { utama: '#a83a1c', aksen: '#1f4d3a', teks: '#241a14', latar: '#ffffff', lembut: '#f6efe6', font: 'Figtree', fontJudul: 'Bricolage Grotesque', sudut: 14 } },
	{ nama: 'Langit', tema: { utama: '#0b4f8a', aksen: '#ef7d32', teks: '#0f2233', latar: '#ffffff', lembut: '#e9f2f9', font: 'Plus Jakarta Sans', fontJudul: 'Outfit', sudut: 18 } },
	{ nama: 'Gula', tema: { utama: '#b5446b', aksen: '#3d6b5c', teks: '#32202a', latar: '#ffffff', lembut: '#fdeef2', font: 'Figtree', fontJudul: 'Fraunces', sudut: 22 } },
	{ nama: 'Baja', tema: { utama: '#d43d1a', aksen: '#f2c230', teks: '#16181b', latar: '#ffffff', lembut: '#eff0f1', font: 'Archivo', fontJudul: 'Archivo', sudut: 2 } },
	{ nama: 'Lampu', tema: { utama: '#111111', aksen: '#ffc400', teks: '#111111', latar: '#ffffff', lembut: '#f6f4ec', font: 'Archivo', fontJudul: 'Archivo', sudut: 12 } },
	{ nama: 'Arang', tema: { utama: '#c8f04a', aksen: '#ff7a45', teks: '#f2f4ee', latar: '#101211', lembut: '#1a1d1b', font: 'Archivo', fontJudul: 'Anton', sudut: 4 } },
	{ nama: 'Studio', tema: { utama: '#1a1a1a', aksen: '#a37b45', teks: '#1a1a1a', latar: '#ffffff', lembut: '#f2f1ee', font: 'Inter', fontJudul: 'Oswald', sudut: 0 } },
	{ nama: 'Janji', tema: { utama: '#5d6b52', aksen: '#a5735a', teks: '#2b2c27', latar: '#ffffff', lembut: '#f3f2ed', font: 'Figtree', fontJudul: 'Cormorant Garamond', sudut: 4 } },
	{ nama: 'Samudra', tema: { utama: '#07626e', aksen: '#f2a65a', teks: '#0c2a30', latar: '#ffffff', lembut: '#e8f3f4', font: 'Outfit', fontJudul: 'Outfit', sudut: 20 } },
	{ nama: 'Panggung', tema: { utama: '#8f7cf6', aksen: '#ffb454', teks: '#eeedf6', latar: '#12111b', lembut: '#1c1a29', font: 'Sora', fontJudul: 'Sora', sudut: 14 } }
];
export const temaBernama = (/** @type {string} */ n) => TEMA.find((t) => t.nama === n)?.tema || TEMA[0].tema;
