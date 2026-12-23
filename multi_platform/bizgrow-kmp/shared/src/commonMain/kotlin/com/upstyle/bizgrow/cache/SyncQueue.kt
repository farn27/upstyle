package com.upstyle.bizgrow.cache

import com.upstyle.bizgrow.data.SessionRepository
import com.upstyle.bizgrow.data.SyncQueueItem
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json

/**
 * Persistent sync queue backed by multiplatform Settings via SessionRepository.
 * Stores offline actions until network is available and SyncManager flushes them.
 */
class SyncQueue(private val session: SessionRepository) {

    private val json = Json { ignoreUnknownKeys = true }
    private val KEY = "sync_queue_items"

    fun enqueue(item: SyncQueueItem) {
        val current = semua().toMutableList()
        current.add(item.copy(userId = session.getUserId()))
        session.saveToCache(KEY, json.encodeToString(current))
    }

    private fun semua(): List<SyncQueueItem> {
        val raw = session.loadFromCache(KEY) ?: return emptyList()
        return try {
            json.decodeFromString(raw)
        } catch (e: Exception) {
            emptyList()
        }
    }
    private fun milikSaya(i: SyncQueueItem) = i.userId == 0 || i.userId == session.getUserId()

    /** Antrean milik akun yang sedang login. */
    fun getAll(): List<SyncQueueItem> = semua().filter(::milikSaya)

    fun remove(id: String) {
        val items = semua().filter { it.id != id }
        session.saveToCache(KEY, json.encodeToString(items))
    }

    // ─── Item yang ditolak server permanen (4xx) — disimpan supaya user tahu, tidak dicoba lagi ──
    private val KEY_GAGAL = "sync_queue_failed"

    fun simpanGagal(item: SyncQueueItem) {
        val sekarang = semuaGagal().toMutableList()
        sekarang.add(item)
        session.saveToCache(KEY_GAGAL, json.encodeToString(sekarang.takeLast(50)))
    }

    fun getGagal(): List<SyncQueueItem> = semuaGagal().filter(::milikSaya)

    /** Kembalikan item yang ditolak ke antrean (mis. setelah harga atau voucher dibetulkan). */
    fun cobaLagi(id: String) {
        val item = getGagal().firstOrNull { it.id == id } ?: return
        session.saveToCache(KEY_GAGAL, json.encodeToString(semuaGagal().filter { it.id != id }))
        session.saveToCache(KEY, json.encodeToString(semua() + item.copy(lastError = null)))
    }

    private fun semuaGagal(): List<SyncQueueItem> {
        val raw = session.loadFromCache(KEY_GAGAL) ?: return emptyList()
        return try { json.decodeFromString(raw) } catch (e: Exception) { emptyList() }
    }

    fun hapusGagal() = session.saveToCache(KEY_GAGAL, json.encodeToString(semuaGagal().filterNot(::milikSaya)))

    fun size(): Int = getAll().size

    fun isEmpty(): Boolean = size() == 0
}
