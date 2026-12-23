# Bizgrow di VPS. Panduan lengkap: DEPLOYMENT.md

.DEFAULT_GOAL := help
.PHONY: help dev build cek prod update mundur stop logs shell health db-backup

DEV = docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile mysql

help:
	@echo ""
	@echo "  make cek        Periksa .env, database, dan Redis (tidak mengubah apa pun)"
	@echo "  make prod       Bangun, periksa, lalu nyalakan"
	@echo "  make update     Ambil versi terbaru dari GitHub, lalu make prod"
	@echo "  make mundur     Kembali ke versi sebelum 'make prod' terakhir"
	@echo "  make health     Status semua container"
	@echo "  make logs       Catatan semua container (satu saja: make logs-app, logs-socket, logs-nginx, logs-sertifikat)"
	@echo "  make stop       Matikan (data tidak hilang)"
	@echo "  make db-backup  Backup database sekarang"
	@echo "  make shell      Masuk ke container app"
	@echo "  make dev        Mode pengembangan di komputer sendiri"
	@echo ""

.env:
	@echo "Berkas .env belum ada. Buat dulu: cp docker/env.contoh .env && chmod 600 .env && nano .env"; exit 1

build: .env
	docker compose build

cek: .env
	@docker compose run --rm --no-deps -T app node scripts/cek-server.mjs

# Versi yang sedang jalan ditandai :sebelumnya dulu, supaya bisa 'make mundur'
prod: .env
	@for i in app socket; do \
		id=$$(docker inspect -f '{{.Image}}' bizgrow_$$i 2>/dev/null) && docker tag $$id bizgrow-$$i:sebelumnya || true; \
	done
	docker compose build
	@$(MAKE) --no-print-directory cek
	docker compose up -d --wait --wait-timeout 180
	@$(MAKE) --no-print-directory health

update:
	git pull --ff-only
	@$(MAKE) --no-print-directory prod

mundur:
	docker tag bizgrow-app:sebelumnya bizgrow-app:latest
	docker tag bizgrow-socket:sebelumnya bizgrow-socket:latest
	docker compose up -d --no-build --wait --wait-timeout 180
	@$(MAKE) --no-print-directory health

stop:
	docker compose down

logs:
	docker compose logs -f --tail=100

logs-%:
	docker compose logs -f --tail=100 $*

shell:
	docker compose exec app sh

health:
	@docker compose ps --format 'table {{.Service}}\t{{.Status}}'
	@docker compose exec -T app wget -qO- http://127.0.0.1:3000/health || echo "❌ app tidak menjawab"
	@echo ""

db-backup:
	sudo bizgrow-backup jalankan

dev: .env
	$(DEV) up --build
