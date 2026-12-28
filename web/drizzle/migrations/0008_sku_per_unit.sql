-- SKU cukup unik per unit usaha, tidak lagi unik untuk semua akun.
-- Aman untuk data lama: SKU yang sudah unik di seluruh tabel pasti unik juga per unit. Tidak ada baris yang diubah.
ALTER TABLE `products` ADD UNIQUE KEY `products_unit_sku` (`unit_id`, `sku`), DROP INDEX `sku`;
