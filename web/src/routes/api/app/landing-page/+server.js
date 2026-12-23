import { json } from '@sveltejs/kit';
import { slugDasar } from '$lib/server/unitBaru';
import { nowSqlWIB } from '$lib/server/dateUtils';
import { db } from '$lib/server/drizzle';
import { landingPages, users, riwayatAksi } from '$lib/server/schema';
import { eq, and, desc } from 'drizzle-orm';
import { getCurrentUserId } from '$lib/server/getUser';
import { apiSuccess, apiError, apiUnauthorized } from '$lib/server/apiResponse';
import { log } from '$lib/server/logger';
import { z } from 'zod';
import { TEMPLATE, cariTemplate, dokumenTemplate } from '$lib/landing/template.js';
import { keV2, rapikan } from '$lib/landing/model.js';
import { infoIsi } from '$lib/server/landingPage';

// Template yang sama dengan editor web (dulu daftar terpisah yang hasilnya halaman kosong)
const LANDING_TEMPLATES = TEMPLATE.map((t) => ({ id: t.kunci, name: t.nama, description: t.jelas, fields: [t.untuk] }));

async function getUnitIdFromUser(userId) {
	const [row] = await db.select({ companyId: users.companyId })
		.from(users)
		.where(eq(users.id, userId));
	return row?.companyId ?? null;
}

// GET /api/app/landing-page
export async function GET({ url, cookies, request }) {
	const userId = await getCurrentUserId(cookies, request);
	if (!userId) return apiUnauthorized();

	const mode = url.searchParams.get('mode') || 'list';

	try {
		if (mode === 'templates') {
			return apiSuccess(LANDING_TEMPLATES, 'Templates loaded');
		}

		const unitId = url.searchParams.get('unitId');
		if (!unitId) return apiError('unitId wajib', 400);

		if (mode === 'detail' || url.searchParams.get('id')) {
			const id = Number(url.searchParams.get('id')) || 0;
			const page = await db.query.landingPages.findFirst({
				where: and(eq(landingPages.unitId, Number(unitId)), eq(landingPages.id, id))
			});

			if (!page) return apiError('Landing page tidak ditemukan', 404);

			return apiSuccess({
				id: page.id,
				unitId: page.unitId,
				pageSlug: page.pageSlug,
				title: page.title,
				contentJson: page.contentJson ?? null,
				templateId: page.templateId ?? null,
				isActive: Boolean(page.isActive),
				createdAt: page.createdAt || ''
			}, 'OK');
		}

		const pages = await db.query.landingPages.findMany({
			where: eq(landingPages.unitId, Number(unitId)),
			orderBy: [desc(landingPages.id)]
		});

		const data = pages.map(p => ({
			id: p.id,
			unitId: p.unitId,
			pageSlug: p.pageSlug,
			title: p.title,
			templateId: p.templateId ?? null,
			isActive: Boolean(p.isActive),
			createdAt: p.createdAt || ''
		}));

		return apiSuccess(data, 'OK');
	} catch (err) {
		log.api.error({ err }, 'GET /api/app/landing-page');
		return apiError('Gagal memuat landing page', 500);
	}
}

// POST /api/app/landing-page
export async function POST({ request, cookies }) {
	const userId = await getCurrentUserId(cookies, request);
	if (!userId) return apiUnauthorized();

	try {
		const body = await request.json();
		const unitId = Number(body?.unitId);
		if (!unitId) return apiError('unitId wajib', 422);

		const schema = z.object({
			unitId: z.coerce.number().int().positive(),
			pageSlug: z.string().min(1).max(100),
			title: z.string().min(1).max(200),
			contentJson: z.any().optional(),
			templateId: z.string().optional()
		});

		const parsed = schema.safeParse(body);
		if (!parsed.success) {
			const msg = parsed.error?.issues?.[0]?.message || parsed.error?.errors?.[0]?.message || 'Input landing page tidak valid';
			return apiError(msg, 422);
		}

		const { title, contentJson, templateId } = parsed.data;
		// Alamat publik /w/lp/<slug> unik se-server: rapikan, lalu beri akhiran bila sudah dipakai (dulu duplikat → gagal 500)
		const dasar = slugDasar(parsed.data.pageSlug).slice(0, 80) || 'halaman';
		let pageSlug = dasar;
		for (let i = 0; i < 6; i++) {
			const ada = await db.query.landingPages.findFirst({ where: eq(landingPages.pageSlug, pageSlug), columns: { id: true } });
			if (!ada) break;
			pageSlug = `${dasar}-${Math.random().toString(36).slice(2, 6)}`;
		}

		const [result] = await db.insert(landingPages).values({
			unitId,
			pageSlug,
			title,
			// Aplikasi HP mengirim nama template tanpa isi yang bisa ditampilkan → pakai isi templatenya
			contentJson: keV2(contentJson).bagian.length || !cariTemplate(templateId) ? contentJson ?? null : rapikan(dokumenTemplate(String(templateId))),
			templateId: templateId ?? null,
			// Aplikasi membuat halaman sebagai draf supaya contoh isi template tidak langsung tayang
			isActive: body.isActive === undefined ? true : Boolean(body.isActive),
			createdAt: nowSqlWIB()
		});

		await db.insert(riwayatAksi).values({
			userId,
			unitId,
			pesan: `Landing page dibuat: ${title}`,
			kategori: 'MARKETING',
			tipe: 'success'
		});

		return apiSuccess({ id: result.insertId, pageSlug, title }, 'Landing page berhasil dibuat');
	} catch (err) {
		// dua permintaan bersamaan dengan alamat yang sama
		if (/** @type {any} */ (err)?.cause?.code === 'ER_DUP_ENTRY') return apiError('Alamat halaman sudah dipakai, coba lagi', 409);
		log.api.error({ err }, 'POST /api/app/landing-page');
		return apiError('Gagal membuat landing page', 500);
	}
}

// PUT /api/app/landing-page
export async function PUT({ request, cookies }) {
	const userId = await getCurrentUserId(cookies, request);
	if (!userId) return apiUnauthorized();

	try {
		const body = await request.json();
		const id = Number(body?.id) || 0;
		const unitId = Number(body?.unitId);

		if (!id || !unitId) return apiError('id dan unitId wajib', 422);

		const existing = await db.query.landingPages.findFirst({
			where: and(eq(landingPages.id, id), eq(landingPages.unitId, unitId))
		});
		if (!existing) return apiError('Landing page tidak ditemukan', 404);

		const updatePayload = {};
		if (body.pageSlug !== undefined) {
			const slugBaru = slugDasar(body.pageSlug).slice(0, 100);
			if (slugBaru !== existing.pageSlug) {
				const dipakai = await db.query.landingPages.findFirst({ where: eq(landingPages.pageSlug, slugBaru), columns: { id: true } });
				if (dipakai) return apiError('Alamat halaman sudah dipakai, pilih yang lain', 409);
			}
			updatePayload.pageSlug = slugBaru;
		}
		if (body.title !== undefined) updatePayload.title = String(body.title);
		// Aplikasi HP lama selalu ikut mengirim isi kosong saat judul diubah; itu menghapus desain dari editor web.
		// Isi hanya diganti bila kirimannya benar-benar berisi bagian halaman.
		const isiBaru = body.contentJson === undefined ? null : keV2(body.contentJson);
		if (isiBaru?.bagian.length) {
			updatePayload.contentJson = { ...rapikan(isiBaru), draf: null, rev: infoIsi(existing).rev + 1 };
			if (body.templateId !== undefined) updatePayload.templateId = body.templateId ? String(body.templateId) : null;
		}
		if (body.isActive !== undefined) updatePayload.isActive = Boolean(body.isActive);

		if (Object.keys(updatePayload).length === 0) return apiSuccess({ message: 'Tidak ada perubahan' }, 'OK');
		await db.update(landingPages)
			.set(updatePayload)
			.where(and(eq(landingPages.id, id), eq(landingPages.unitId, unitId)));

		await db.insert(riwayatAksi).values({
			userId,
			unitId,
			pesan: `Landing page diperbarui: ${existing.title}`,
			kategori: 'MARKETING',
			tipe: 'info'
		});

		return apiSuccess({ message: 'Landing page berhasil diperbarui' }, 'OK');
	} catch (err) {
		log.api.error({ err }, 'PUT /api/app/landing-page');
		return apiError('Gagal memperbarui landing page', 500);
	}
}

// DELETE /api/app/landing-page?id=X&unitId=X
export async function DELETE({ url, cookies, request }) {
	const userId = await getCurrentUserId(cookies, request);
	if (!userId) return apiUnauthorized();

	try {
		const id = Number(url.searchParams.get('id')) || 0;
		const unitId = Number(url.searchParams.get('unitId'));

		if (!id || !unitId) return apiError('id dan unitId wajib', 400);

		const existing = await db.query.landingPages.findFirst({
			where: and(eq(landingPages.id, id), eq(landingPages.unitId, unitId))
		});
		if (!existing) return apiError('Landing page tidak ditemukan', 404);

		await db.delete(landingPages).where(and(eq(landingPages.id, id), eq(landingPages.unitId, unitId)));

		await db.insert(riwayatAksi).values({
			userId,
			unitId,
			pesan: `Landing page dihapus: ${existing.title}`,
			kategori: 'MARKETING',
			tipe: 'info'
		});

		return apiSuccess({ message: 'Landing page berhasil dihapus' }, 'OK');
	} catch (err) {
		log.api.error({ err }, 'DELETE /api/app/landing-page');
		return apiError('Gagal menghapus landing page', 500);
	}
}
