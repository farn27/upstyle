#!/bin/sh
# Mengurus sertifikat HTTPS: sementara dulu supaya Nginx bisa menyala, lalu Let's Encrypt, lalu diperpanjang terus.
asli="/etc/letsencrypt/live/$DOMAIN"

pasang() { # $1 = folder asal. privkey dulu, karena Nginx memantau fullchain
	cmp -s "$1/fullchain.pem" /ssl/fullchain.pem && return 0
	cp -L "$1/privkey.pem" /ssl/privkey.baru && chmod 600 /ssl/privkey.baru && mv /ssl/privkey.baru /ssl/privkey.pem
	cp -L "$1/fullchain.pem" /ssl/fullchain.baru && mv /ssl/fullchain.baru /ssl/fullchain.pem
	echo "Sertifikat terpasang dari $1"
}

if [ -s "$asli/fullchain.pem" ]; then
	pasang "$asli"
elif [ ! -s /ssl/fullchain.pem ]; then
	mkdir -p /tmp/sementara
	openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=$DOMAIN" \
		-keyout /tmp/sementara/privkey.pem -out /tmp/sementara/fullchain.pem 2>/dev/null
	pasang /tmp/sementara
fi

[ -n "$EMAIL_SERTIFIKAT" ] || echo "EMAIL_SERTIFIKAT di .env kosong, jadi masih memakai sertifikat sementara (browser akan memperingatkan)."

jeda=20 # tunggu Nginx menyala dulu
while true; do
	sleep "$jeda" & wait $!
	jeda=43200
	[ -n "$EMAIL_SERTIFIKAT" ] || continue
	# --keep-until-expiring: hanya meminta sertifikat baru kalau yang lama hampir habis
	if certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" --cert-name "$DOMAIN" --server "$ACME_SERVER" \
		-m "$EMAIL_SERTIFIKAT" --agree-tos --no-eff-email --non-interactive --keep-until-expiring; then
		pasang "$asli"
	else
		echo "Sertifikat belum berhasil. Pastikan $DOMAIN mengarah ke VPS ini dan port 80 terbuka. Dicoba lagi 1 jam lagi."
		jeda=3600
	fi
done
