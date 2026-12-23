import { redirect } from '@sveltejs/kit';

/** Notifikasi "Kontak baru" yang sudah tersimpan masih memakai alamat lama /marketing/<slug>/leads. */
export const GET = ({ params }) => {
	throw redirect(308, `/ecommerce/${params.slug}/marketing/leads`);
};
