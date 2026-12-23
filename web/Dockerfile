# ─── Tahap 1: semua paket, termasuk alat pengembangan (dipakai juga oleh make dev)
FROM node:24-alpine AS dev
WORKDIR /app

# .npmrc wajib ikut: tanpa legacy-peer-deps di dalamnya, npm ci berhenti karena versi vitest bentrok
COPY package*.json .npmrc ./
RUN npm ci

# ─── Tahap 2: build ───────────────────────────────────────────────────────────
FROM dev AS builder
COPY . .

# ADAPTER=node → hasil build berupa server Node di folder build/
ENV ADAPTER=node
RUN npm run build

# ─── Tahap 3: paket yang dipakai saat jalan saja ──────────────────────────────
FROM node:24-alpine AS paket
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci --omit=dev

# ─── Tahap 4: image akhir ─────────────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app

COPY --from=paket /app/node_modules ./node_modules
COPY --from=builder /app/build ./build
COPY package.json ./
COPY scripts/cek-server.mjs ./scripts/

# Aplikasi hanya boleh menulis ke folder unggahan (dipakai kalau R2/Supabase tidak diatur)
RUN mkdir -p static/uploads && chown -R node:node static
USER node

ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
EXPOSE 3000
CMD ["node", "build"]
