#!/bin/sh
# Muat ulang Nginx begitu sertifikat berubah (terbit pertama kali, atau diperpanjang)
(
	lama="$(cksum /etc/nginx/ssl/fullchain.pem)"
	while sleep "${JEDA_PANTAU:-60}"; do
		baru="$(cksum /etc/nginx/ssl/fullchain.pem)"
		[ "$baru" = "$lama" ] && continue
		nginx -t -q && nginx -s reload && lama="$baru" && echo "Sertifikat baru dipakai"
	done
) &
