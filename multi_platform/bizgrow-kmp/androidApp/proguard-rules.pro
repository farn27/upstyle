# Nama kelas tidak diacak supaya laporan galat dari pengguna tetap terbaca
-dontobfuscate

# Ktor & penanda debug yang tidak ada di Android
-dontwarn java.lang.management.**
-dontwarn org.slf4j.**

# Google Sign-In lewat Credential Manager dimuat lewat refleksi
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
