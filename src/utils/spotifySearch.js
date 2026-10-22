/**
 * Helper pencarian lagu Spotify untuk memprioritaskan metadata resmi dari Spotify
 */

let cachedToken = null;
let tokenExpiresAt = 0;
let isSpotifyApiRestricted = false;
let restrictionLogged = false;

/**
 * Mengambil Access Token dari Spotify Web API menggunakan Client Credentials
 */
async function getSpotifyAccessToken() {
  if (isSpotifyApiRestricted) return null;

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) return null;
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;

  try {
    const authString = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${authString}`,
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    cachedToken = data.access_token;
    tokenExpiresAt = Date.now() + data.expires_in * 1000 - 10000;
    return cachedToken;
  } catch (err) {
    console.error('[Spotify API] Gagal mengambil access token:', err.message);
    return null;
  }
}

/**
 * Mencari track resmi di Spotify berdasarkan kata kunci (Prioritas 1)
 * @param {string} query Judul / artis lagu
 * @returns {Promise<string|null>} URL Spotify track atau null jika tidak ditemukan / tidak ada kredensial
 */
async function searchSpotifyTrack(query) {
  if (!query || query.startsWith('http') || isSpotifyApiRestricted) return null;

  try {
    const token = await getSpotifyAccessToken();
    if (!token) return null;

    const res = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=1`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) {
      if (res.status === 403) {
        isSpotifyApiRestricted = true;
        if (!restrictionLogged) {
          restrictionLogged = true;
          console.warn('[Spotify API] ℹ️ Akun Spotify Developer belum memiliki langganan Spotify Premium (kebijakan baru Spotify API). Pencarian teks otomatis dialihkan ke YouTube & SoundCloud.');
        }
      }
      return null;
    }
    const data = await res.json();
    const track = data.tracks?.items?.[0];

    if (track && track.external_urls?.spotify) {
      console.log(`[Spotify Priority] 🎵 Menemukan lagu di Spotify: "${track.name}" by ${track.artists.map(a => a.name).join(', ')}`);
      return track.external_urls.spotify;
    }

    return null;
  } catch (err) {
    console.error('[Spotify Search] Gagal mencari di Spotify:', err.message);
    return null;
  }
}

module.exports = {
  getSpotifyAccessToken,
  searchSpotifyTrack,
};
