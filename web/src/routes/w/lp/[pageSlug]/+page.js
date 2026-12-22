// Halaman iklan harus secepat mungkin: HTML jadi dari server, tanpa bundel JavaScript aplikasi.
export const csr = false;
/** @type {import('./$types').PageLoad} */
export const load = ({ data }) => data;
