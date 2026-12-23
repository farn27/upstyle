#!/usr/bin/env bash
#
# Pasang backup otomatis di VPS tempat MySQL berjalan:  sudo bash pasang.sh
#
# Yang dilakukan: membuat akun MySQL khusus backup (hanya bisa membaca), kunci enkripsi, pengaturan di /etc,
# dan jadwal harian 02.30 WIB. Database dan aplikasi yang berjalan tidak diubah. Aman dijalankan ulang:
# kunci enkripsi dan pengaturan tambahan yang sudah ada dipertahankan.

set -Eeuo pipefail
umask 077

CONF=/etc/bizgrow-backup.conf
KUNCI=/etc/bizgrow-backup.kunci
PROGRAM=/usr/local/bin/bizgrow-backup
SINI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

berhenti() { echo "Berhenti: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || berhenti "jalankan dengan sudo"
[[ -f "$SINI/bizgrow-backup" ]] || berhenti "berkas bizgrow-backup harus satu folder dengan pasang.sh"
for p in gpg gzip curl flock openssl systemctl; do command -v "$p" >/dev/null || berhenti "program '$p' belum ada. Pasang dulu, misalnya: apt install gnupg curl"; done

# Pengaturan tambahan dari pemasangan sebelumnya
DIR=/var/backups/bizgrow TUJUAN_LUAR="" PING_URL="" DB_NAME="${DB_NAME:-}" DB_CONTAINER="${DB_CONTAINER:-}"
# shellcheck source=/dev/null
[[ -r "$CONF" ]] && source "$CONF"
DB_HOST="${DB_HOST:-127.0.0.1}" DB_PORT="${DB_PORT:-3306}"

# ── MySQL di Docker atau langsung di VPS?
if [[ -z "$DB_CONTAINER" ]] && command -v docker >/dev/null; then
	mapfile -t ada < <(docker ps --format '{{.Names}} {{.Image}}' | awk 'tolower($2) ~ /mysql|mariadb/ {print $1}')
	if (( ${#ada[@]} == 1 )); then
		read -rp "Ditemukan MySQL di container '${ada[0]}'. Pakai ini? [Y/t]: " j
		[[ "${j,,}" == t* ]] || DB_CONTAINER="${ada[0]}"
	elif (( ${#ada[@]} > 1 )); then
		echo "Container database: ${ada[*]}"
		read -rp "Nama container yang dipakai Bizgrow (kosongkan kalau MySQL langsung di VPS): " DB_CONTAINER
	fi
fi
[[ -n "$DB_CONTAINER" ]] || command -v mysqldump >/dev/null || berhenti "mysqldump belum ada. Pasang: apt install mysql-client"

admin() {
	local prog=(mysql -h"$DB_HOST" -P"$DB_PORT" -u"$ADMIN_USER" -N -B)
	if [[ -n "$DB_CONTAINER" ]]; then MYSQL_PWD="$ADMIN_PASS" docker exec -i -e MYSQL_PWD "$DB_CONTAINER" "${prog[@]}"
	else MYSQL_PWD="$ADMIN_PASS" "${prog[@]}"; fi
}

echo "Akun admin MySQL dipakai sekali untuk membuat akun backup. Password-nya tidak disimpan."
ADMIN_USER="${ADMIN_USER:-}"; ADMIN_PASS="${ADMIN_PASS:-}"
[[ -n "$ADMIN_USER" ]] || read -rp "User admin MySQL [root]: " ADMIN_USER
ADMIN_USER="${ADMIN_USER:-root}"
[[ -n "$ADMIN_PASS" ]] || { read -rsp "Password $ADMIN_USER: " ADMIN_PASS; echo; }
admin <<<"SELECT 1" >/dev/null || berhenti "tidak bisa masuk ke MySQL"

if [[ -z "$DB_NAME" ]]; then
	echo "Database yang ada:"
	admin <<<"SELECT CONCAT('  ', schema_name) FROM information_schema.schemata WHERE schema_name NOT IN ('mysql','sys','information_schema','performance_schema')"
	read -rp "Nama database Bizgrow: " DB_NAME
fi
[[ "$DB_NAME" =~ ^[A-Za-z0-9_]+$ ]] || berhenti "nama database hanya boleh huruf, angka, dan garis bawah"
[[ "$(admin <<<"SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$DB_NAME'")" == 1 ]] || berhenti "database '$DB_NAME' tidak ada"

# ── Akun khusus: membaca database Bizgrow, dan hanya boleh menulis ke database uji pulih
DB_USER=bizgrow_backup
DB_PASS="$(openssl rand -hex 24)"
UJI="${DB_NAME}_uji_pulih"
for h in localhost 127.0.0.1; do
	admin <<-SQL
		CREATE USER IF NOT EXISTS '$DB_USER'@'$h' IDENTIFIED BY '$DB_PASS';
		ALTER USER '$DB_USER'@'$h' IDENTIFIED BY '$DB_PASS';
		GRANT SELECT, SHOW VIEW, TRIGGER, EVENT, LOCK TABLES ON \`${DB_NAME//_/\\_}\`.* TO '$DB_USER'@'$h';
		GRANT ALL PRIVILEGES ON \`${UJI//_/\\_}\`.* TO '$DB_USER'@'$h';
	SQL
	# Hak membaca prosedur; hanya ada di MySQL 8.0.20 ke atas
	admin <<<"GRANT SHOW_ROUTINE ON *.* TO '$DB_USER'@'$h'" 2>/dev/null || true
done

# ── Kunci enkripsi: dibuat sekali, tidak pernah diganti otomatis (backup lama butuh kunci yang sama)
KUNCI_BARU=0
if [[ ! -s "$KUNCI" ]]; then openssl rand -base64 30 >"$KUNCI"; KUNCI_BARU=1; fi
chmod 600 "$KUNCI"

{
	echo "# Pengaturan bizgrow-backup. Hanya root yang boleh membaca berkas ini."
	for v in DB_NAME DB_USER DB_PASS DB_HOST DB_PORT DB_CONTAINER DIR KUNCI; do printf '%s=%q\n' "$v" "${!v}"; done
	echo "# Salinan di luar VPS (nama remote rclone), misalnya: gdrive:bizgrow-backup"
	printf 'TUJUAN_LUAR=%q\n' "$TUJUAN_LUAR"
	echo "# Alamat ping healthchecks.io, supaya kamu dapat email kalau backup gagal atau VPS mati"
	printf 'PING_URL=%q\n' "$PING_URL"
	echo "# Berapa banyak yang disimpan"
	printf 'SIMPAN_HARIAN=%q\nSIMPAN_MINGGUAN=%q\nSIMPAN_BULANAN=%q\n' "${SIMPAN_HARIAN:-7}" "${SIMPAN_MINGGUAN:-5}" "${SIMPAN_BULANAN:-6}"
} >"$CONF.baru"
mv -- "$CONF.baru" "$CONF"
install -d -m 700 "$DIR"
install -m 755 "$SINI/bizgrow-backup" "$PROGRAM"
install -m 644 "$SINI/bizgrow-backup.service" "$SINI/bizgrow-backup.timer" /etc/systemd/system/

echo; echo "Mencoba backup pertama beserta uji pulihnya…"
UJI_SETIAP_KALI=1 "$PROGRAM" jalankan || berhenti "backup pertama gagal, jadi jadwal belum diaktifkan. Baca pesan di atas."
systemctl daemon-reload
systemctl enable --now bizgrow-backup.timer

echo; echo "Terpasang. Backup berjalan setiap hari pukul 02.30 WIB."
if (( KUNCI_BARU )); then
	echo
	echo "PENTING: simpan kunci ini di pengelola password atau kertas, DI LUAR VPS."
	echo "Tanpa kunci ini, backup tidak bisa dibuka oleh siapa pun:"
	echo; echo "    $(<"$KUNCI")"; echo
fi
[[ -n "$TUJUAN_LUAR" ]] || echo "Belum selesai: atur salinan ke luar VPS (README.md, langkah 2)."
[[ -n "$PING_URL" ]] || echo "Belum selesai: atur peringatan kalau gagal (README.md, langkah 3)."
