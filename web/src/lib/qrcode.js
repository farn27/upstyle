/**
 * Pembuat QR (server). Pembaca barcode/QR dari kamera ada di $lib/pemindai.js.
 */

// ─── SERVER SIDE: Generate QR ─────────────────────────────────────────────────

/**
 * Generate QR code sebagai data URL (base64 PNG)
 * Dipanggil dari server route atau API endpoint.
 *
 * @param {string} text - Konten QR (URL, ID, JSON string)
 * @param {{ size?: number, margin?: number, dark?: string, light?: string }} opts
 * @returns {Promise<string>} data URL base64
 */
export async function generateQRDataURL(text, opts = {}) {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toDataURL(text, {
    width: opts.size || 300,
    margin: opts.margin ?? 2,
    color: {
      dark: opts.dark || '#0f172a',
      light: opts.light || '#ffffff',
    },
    errorCorrectionLevel: 'H',
  });
}

/**
 * Generate QR code sebagai Buffer PNG
 * Untuk embed ke PDF / kirim via API
 *
 * @param {string} text
 * @returns {Promise<Buffer>}
 */
export async function generateQRBuffer(text, opts = {}) {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toBuffer(text, {
    width: opts.size || 300,
    margin: opts.margin ?? 2,
    errorCorrectionLevel: 'H',
  });
}

/**
 * Generate QR code sebagai SVG string
 * Untuk embed langsung di HTML/email
 *
 * @param {string} text
 */
export async function generateQRSVG(text) {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toString(text, { type: 'svg', errorCorrectionLevel: 'H' });
}

// ─── QR Payload Helpers ───────────────────────────────────────────────────────

/**
 * QR untuk produk POS — encode productId + unitId
 */
export function posProductQRPayload(productId, unitId) {
  return JSON.stringify({ type: 'PRODUCT', productId, unitId });
}

/**
 * QR untuk login staff portal — encode employeeId + unitSlug
 */
export function staffPortalQRPayload(employeeId, unitSlug) {
  return JSON.stringify({ type: 'STAFF_LOGIN', employeeId, unitSlug });
}

/**
 * QR untuk invoice — URL ke halaman invoice
 */
export function invoiceQRPayload(orderId, origin = '') {
  return `${origin}/api/invoice/${orderId}`;
}
