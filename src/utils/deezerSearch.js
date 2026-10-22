/**
 * Helper pencarian lagu Deezer untuk mengambil metadata resmi layaknya Jockie Music.
 * Cepat, stabil, dan tanpa memerlukan API key / kredensial berbayar.
 */

/**
 * Mencari track resmi di Deezer berdasarkan kata kunci (Prioritas 1)
 * @param {string} query Judul / artis lagu
 * @returns {Promise<string|null>} URL Deezer track atau null jika tidak ditemukan
 */
async function searchDeezerTrack(query) {
  if (!query || typeof query !== 'string' || query.startsWith('http')) return null;

  try {
    const res = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=1`, {
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    if (data.data && Array.isArray(data.data) && data.data.length > 0) {
      const track = data.data[0];
      return track.link || `https://www.deezer.com/track/${track.id}`;
    }
    return null;
  } catch (err) {
    console.warn('[Deezer Search] Gagal fetch Deezer API:', err.message);
    return null;
  }
}

module.exports = { searchDeezerTrack };
