/** Foto bawaan (Unsplash, bebas dipakai untuk usaha). Berkas: static/lp-foto/<nama>.webp dan <nama>-k.webp (kecil). */
/** @type {Record<string, string[]>} kelompok → nama berkas */
export const FOTO = {
	Kuliner: ['hidangan', 'nasi', 'mi-kuah', 'dimsum', 'sate', 'burger', 'kopi', 'kopi-bersama', 'biji-kopi', 'roti', 'kue-cokelat', 'kue-ulang-tahun', 'sayur', 'meja-makan', 'restoran', 'kafe'],
	'Busana dan produk': ['kaos-putih', 'kemeja', 'gaun', 'toko-baju', 'headphone', 'jam-tangan', 'kamera', 'produk-botol', 'rias', 'tanaman'],
	'Kecantikan dan kesehatan': ['perawatan-wajah', 'minyak-esensial', 'salon', 'tata-rambut', 'cukur', 'klinik', 'dokter', 'yoga', 'latihan', 'gym', 'angkat-beban'],
	'Kantor dan jasa': ['bekerja', 'rapat', 'laptop', 'kantor', 'lorong-kantor', 'presentasi', 'kasir', 'bersih-jendela', 'sarung-tangan', 'mesin', 'mobil', 'berkebun'],
	'Acara dan belajar': ['panggung', 'mikrofon', 'kelas', 'mentor', 'ruang-belajar', 'perpustakaan', 'meja-pesta', 'pengantin', 'cincin'],
	'Properti dan wisata': ['rumah', 'rumah-kayu', 'ruang-tamu', 'ruang-keluarga', 'ruang-santai', 'pantai', 'bali', 'danau', 'peta-perjalanan', 'anjing', 'anjing-lari']
};
export const urlFoto = (/** @type {string} */ nama, kecil = false) => `/lp-foto/${nama}${kecil ? '-k' : ''}.webp`;

/** Perpustakaan foto berjudul bahasa Inggris; kata umum usaha diterjemahkan sebelum mencari. @type {Record<string, string>} */
const KAMUS = {
	makanan: 'food', minuman: 'drink', kopi: 'coffee', teh: 'tea', kue: 'cake', roti: 'bread', nasi: 'rice', mie: 'noodles', mi: 'noodles', ayam: 'chicken', ikan: 'fish', daging: 'meat', sayur: 'vegetables', buah: 'fruit', restoran: 'restaurant', warung: 'food stall', kafe: 'cafe', dapur: 'kitchen',
	baju: 'clothes', pakaian: 'clothing', kaos: 't-shirt', kemeja: 'shirt', celana: 'pants', sepatu: 'shoes', tas: 'bag', jilbab: 'hijab', kerudung: 'hijab', batik: 'batik', perhiasan: 'jewelry', cincin: 'ring', jam: 'watch', kacamata: 'glasses',
	kecantikan: 'beauty', kosmetik: 'cosmetics', sabun: 'soap', parfum: 'perfume', rambut: 'hair', salon: 'salon', kesehatan: 'health', dokter: 'doctor', obat: 'medicine', olahraga: 'sport', senam: 'aerobics',
	rumah: 'house', kamar: 'bedroom', taman: 'garden', bunga: 'flower', tanaman: 'plant', kantor: 'office', bisnis: 'business', uang: 'money', belanja: 'shopping', toko: 'store', pasar: 'market', orang: 'people', keluarga: 'family', anak: 'child', wanita: 'woman', perempuan: 'woman', pria: 'man', 'laki-laki': 'man',
	sekolah: 'school', belajar: 'study', buku: 'book', guru: 'teacher', pernikahan: 'wedding', pesta: 'party', musik: 'music', mobil: 'car', motor: 'motorcycle', bengkel: 'workshop', pantai: 'beach', gunung: 'mountain', sawah: 'rice field', kota: 'city', laut: 'sea', hujan: 'rain', kucing: 'cat', anjing: 'dog', sapi: 'cow', petani: 'farmer', kayu: 'wood', latar: 'background', tekstur: 'texture', emas: 'gold'
};
export const keInggris = (/** @type {string} */ q) => q.toLowerCase().trim().split(/\s+/).map((k) => KAMUS[k] || k).join(' ');
