const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const { spawn } = require('child_process');
const { ExtractorPlugin, Song, Playlist, DisTubeError } = require('distube');

function resolveYtDlpBinary() {
  if (process.platform === 'linux') {
    if (fs.existsSync('/usr/local/bin/yt-dlp')) return '/usr/local/bin/yt-dlp';
    if (fs.existsSync('/usr/bin/yt-dlp')) return '/usr/bin/yt-dlp';
  }
  const isWindows = process.platform === 'win32';
  const binName = isWindows ? 'yt-dlp.exe' : 'yt-dlp';
  const localBin = path.join(__dirname, '../../node_modules/@distube/yt-dlp/bin', binName);
  if (fs.existsSync(localBin)) return localBin;

  const winBin = path.join(__dirname, '../../node_modules/@distube/yt-dlp/bin/yt-dlp.exe');
  if (fs.existsSync(winBin)) return winBin;

  return 'yt-dlp';
}

const YTDLP_PATH = resolveYtDlpBinary();
const COOKIES_PATH = path.join(__dirname, '../../cookies.txt');

let isTorChecked = false;
let isTorActive = false;
let lastTorCheckTime = 0;

/**
 * Memeriksa ketersediaan proxy SOCKS5 Tor (port 9050)
 * untuk bypass pembatasan IP datacenter YouTube secara otomatis
 */
function checkTorAvailable() {
  const now = Date.now();
  if (isTorChecked && now - lastTorCheckTime < 60000) {
    return Promise.resolve(isTorActive);
  }
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port: 9050, timeout: 1000 }, () => {
      socket.destroy();
      isTorActive = true;
      isTorChecked = true;
      lastTorCheckTime = now;
      resolve(true);
    });
    socket.on('error', () => {
      isTorActive = false;
      isTorChecked = true;
      lastTorCheckTime = now;
      resolve(false);
    });
    socket.on('timeout', () => {
      socket.destroy();
      isTorActive = false;
      isTorChecked = true;
      lastTorCheckTime = now;
      resolve(false);
    });
  });
}

function execYtDlp(args, timeoutMs = 35000) {
  return new Promise((resolve, reject) => {
    let proc;
    try {
      proc = spawn(YTDLP_PATH, args);
    } catch (e) {
      return reject(e);
    }

    let stdout = '';
    let stderr = '';
    let finished = false;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        try {
          proc.kill('SIGKILL');
        } catch (_) {}
        reject(new Error(`yt-dlp process timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    proc.stdout.on('data', (d) => {
      stdout += d;
    });
    proc.stderr.on('data', (d) => {
      stderr += d;
    });

    proc.on('close', (code) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
      }
    });

    proc.on('error', (err) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

let streamServer = null;
let streamServerPort = 0;

/**
 * In-process streaming server lokal untuk menyalurkan audio via localhost HTTP ke FFmpeg DisTube.
 * Menghindari error 403 Forbidden dan diskoneksi prematur saat memutar lagu dari YouTube di VPS.
 */
function ensureStreamServer() {
  if (streamServer && streamServerPort > 0) {
    return Promise.resolve(streamServerPort);
  }
  return new Promise((resolve, reject) => {
    streamServer = http.createServer(handleStreamRequest);
    streamServer.listen(0, '127.0.0.1', () => {
      streamServerPort = streamServer.address().port;
      console.log(`[CustomYtDlpPlugin] 🚀 Stream server lokal aktif di 127.0.0.1:${streamServerPort}`);
      resolve(streamServerPort);
    });
    streamServer.on('error', (err) => {
      console.error('[CustomYtDlpPlugin] Stream server error:', err);
      reject(err);
    });
  });
}

async function handleStreamRequest(req, res) {
  const reqUrl = new URL(req.url, `http://127.0.0.1:${streamServerPort}`);
  if (req.method === 'HEAD') {
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Accept-Ranges': 'none',
    });
    return res.end();
  }

  const targetUrl = reqUrl.searchParams.get('url');
  const songTitle = reqUrl.searchParams.get('title');
  if (!targetUrl) {
    res.writeHead(400);
    return res.end('Missing target audio URL');
  }

  const isYouTube = targetUrl.includes('youtube.com') || targetUrl.includes('youtu.be');
  const hasTor = await checkTorAvailable();

  const args = [
    '-f', 'ba[ext=webm]/ba[ext=m4a]/bestaudio/ba/b',
    '-o', '-',
    '--no-warnings',
    '--no-playlist',
  ];

  if (hasTor) {
    args.push('--proxy', 'socks5://127.0.0.1:9050');
  }

  if (fs.existsSync(COOKIES_PATH)) {
    args.push('--cookies', COOKIES_PATH);
  }

  if (isYouTube) {
    args.push('--extractor-args', 'youtube:player_client=android,web,mweb,ios');
  }

  args.push(targetUrl);

  let proc;
  try {
    proc = spawn(YTDLP_PATH, args);
  } catch (err) {
    console.error('[CustomYtDlpPlugin] Gagal spawn yt-dlp untuk stream:', err.message);
    if (!res.headersSent) {
      res.writeHead(500);
      res.end('Failed to spawn audio process');
    }
    return;
  }

  let killed = false;
  let headerSent = false;

  const cleanup = () => {
    if (killed) return;
    killed = true;
    try {
      proc.stdout.unpipe(res);
      proc.kill('SIGKILL');
    } catch (_) {}
  };

  req.on('close', cleanup);
  res.on('close', cleanup);

  // Kirim HTTP 200 hanya saat chunk audio pertama sudah siap
  // Gunakan application/octet-stream agar FFmpeg mendeteksi container (MP4, WebM, AAC, Opus) secara dinamis
  proc.stdout.once('data', (firstChunk) => {
    headerSent = true;
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Transfer-Encoding': 'chunked',
      'Accept-Ranges': 'none',
    });
    res.write(firstChunk);
    proc.stdout.pipe(res);
  });

  proc.stderr.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg && !msg.startsWith('[download]') && !msg.includes('Deprecated Feature')) {
      console.warn(`[CustomYtDlpPlugin Stderr]: ${msg}`);
    }
  });

  proc.on('close', (code) => {
    killed = true;
    if (!headerSent) {
      console.warn(`[CustomYtDlpPlugin] Stream langsung selesai sebelum kirim data (exit code: ${code}) untuk: ${targetUrl}`);
      if (songTitle) {
        console.log(`[CustomYtDlpPlugin] 🔄 Mencoba auto-fallback multi-search untuk: "${songTitle}"...`);
        // Gunakan --max-downloads 1 scsearch5: agar jika hasil pertama DRM/403, otomatis lewati dan ambil hasil berikutnya yang playable!
        const scFallbackArgs = [
          '--max-downloads', '1',
          '-f', 'ba/b',
          '-o', '-',
          '--no-warnings',
          `scsearch5:${songTitle}`,
        ];

        let fbProc;
        try {
          fbProc = spawn(YTDLP_PATH, scFallbackArgs);
        } catch (e) {
          console.error('[CustomYtDlpPlugin] Gagal spawn fallback:', e.message);
          if (!res.headersSent) {
            res.writeHead(502);
            res.end('Upstream stream empty');
          }
          return;
        }

        req.on('close', () => { try { fbProc.kill('SIGKILL'); } catch (_) {} });
        res.on('close', () => { try { fbProc.kill('SIGKILL'); } catch (_) {} });

        fbProc.stdout.once('data', (chunk) => {
          headerSent = true;
          res.writeHead(200, {
            'Content-Type': 'application/octet-stream',
            'Transfer-Encoding': 'chunked',
            'Accept-Ranges': 'none',
          });
          res.write(chunk);
          fbProc.stdout.pipe(res);
        });

        fbProc.stderr.on('data', (d) => {
          const fbMsg = d.toString().trim();
          if (fbMsg && !fbMsg.startsWith('[download]') && !fbMsg.includes('Deprecated Feature')) {
            console.warn(`[Fallback Stderr]: ${fbMsg}`);
          }
        });

        fbProc.on('close', (fbCode) => {
          if (!headerSent) {
            console.warn(`[CustomYtDlpPlugin] Fallback SoundCloud gagal (code: ${fbCode}), mencoba YouTube...`);
            // Jika SoundCloud juga gagal semua, fallback terakhir ke YouTube multi-client
            const ytFallbackArgs = [
              '--max-downloads', '1',
              '-f', 'ba/b',
              '-o', '-',
              '--no-warnings',
              '--extractor-args', 'youtube:player_client=android,web,mweb,ios',
              `ytsearch1:${songTitle}`,
            ];
            let ytProc;
            try {
              ytProc = spawn(YTDLP_PATH, ytFallbackArgs);
            } catch (_) {
              if (!res.headersSent) { res.writeHead(502); res.end('Upstream stream empty'); }
              return;
            }

            req.on('close', () => { try { ytProc.kill('SIGKILL'); } catch (_) {} });
            res.on('close', () => { try { ytProc.kill('SIGKILL'); } catch (_) {} });

            ytProc.stdout.once('data', (ytChunk) => {
              headerSent = true;
              res.writeHead(200, {
                'Content-Type': 'application/octet-stream',
                'Transfer-Encoding': 'chunked',
                'Accept-Ranges': 'none',
              });
              res.write(ytChunk);
              ytProc.stdout.pipe(res);
            });

            ytProc.on('close', () => {
              if (!headerSent && !res.headersSent) {
                res.writeHead(502);
                res.end('Upstream stream empty');
              } else if (!res.writableEnded) {
                try { res.end(); } catch (_) {}
              }
            });
            return;
          }

          if (!res.writableEnded) {
            try { res.end(); } catch (_) {}
          }
        });
        return;
      }

      if (!res.headersSent) {
        res.writeHead(502);
        res.end('Upstream stream empty');
      }
      return;
    }
    if (!res.writableEnded) {
      try { res.end(); } catch (_) {}
    }
  });

  proc.on('error', (err) => {
    console.error('[CustomYtDlpPlugin] Error stream yt-dlp:', err.message);
    cleanup();
  });
}

class CustomYtDlpSong extends Song {
  constructor(plugin, info, options = {}) {
    const videoUrl = info.webpage_url || info.url || (info.id ? `https://www.youtube.com/watch?v=${info.id}` : null);
    const thumbUrl = Array.isArray(info.thumbnails)
      ? info.thumbnails[info.thumbnails.length - 1]?.url
      : (info.thumbnail || (info.id ? `https://i.ytimg.com/vi/${info.id}/hqdefault.jpg` : null));

    super(
      {
        plugin,
        source: info.extractor || (info.ie_key === 'Youtube' ? 'youtube' : 'youtube'),
        playFromSource: true,
        id: String(info.id || Date.now()),
        name: info.title || info.name || 'Tidak diketahui',
        isLive: Boolean(info.is_live),
        duration: info.is_live ? 0 : Number(info.duration) || 0,
        url: videoUrl,
        thumbnail: thumbUrl,
        uploader: {
          name: info.uploader || info.channel || 'Tidak diketahui',
          url: info.uploader_url || info.channel_url,
        },
      },
      options
    );
  }
}

class CustomYtDlpPlugin extends ExtractorPlugin {
  constructor() {
    super();
  }

  validate(url) {
    return typeof url === 'string' && (
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      url.includes('soundcloud.com')
    );
  }

  async resolve(url, options = {}) {
    const isUrl = typeof url === 'string' && url.startsWith('http');
    if (!isUrl) {
      return this.searchSong(url, options);
    }

    const hasTor = await checkTorAvailable();
    const isYouTube = url.includes('youtube.com') || url.includes('youtu.be');

    const ytArgs = [
      url,
      '--dump-single-json',
      '--skip-download',
      '--no-warnings',
    ];

    if (hasTor) {
      ytArgs.push('--proxy', 'socks5://127.0.0.1:9050');
    }

    if (fs.existsSync(COOKIES_PATH)) {
      ytArgs.push('--cookies', COOKIES_PATH);
    }

    if (isYouTube) {
      ytArgs.push('--extractor-args', 'youtube:player_client=android,web,mweb,ios');
    }

    const rawJson = await execYtDlp(ytArgs);
    const info = JSON.parse(rawJson);

    if (info._type === 'playlist' || Array.isArray(info.entries)) {
      const entries = (info.entries || []).filter(Boolean);
      return new Playlist(
        {
          source: info.extractor || (url.includes('soundcloud') ? 'soundcloud' : 'youtube'),
          songs: entries.map((e) => new CustomYtDlpSong(this, e, options)),
          name: info.title || 'Playlist',
          url: info.webpage_url || url,
          thumbnail: entries[0]?.thumbnails?.[0]?.url,
        },
        options
      );
    }

    return new CustomYtDlpSong(this, info, options);
  }

  async searchSong(query, options = {}) {
    if (!query || typeof query !== 'string') return null;

    const hasTor = await checkTorAvailable();
    let entries = [];
    let isFallbackToSoundCloud = false;

    // Prioritas 1: Cari di SoundCloud terlebih dahulu (Cepat, bebas blokir bot YouTube & bebas IP datacenter ban)
    try {
      const scArgs = [
        `scsearch5:${query}`,
        '--dump-single-json',
        '--flat-playlist',
        '--no-warnings',
      ];
      const scJson = await execYtDlp(scArgs);
      const scInfo = JSON.parse(scJson);
      entries = (scInfo.entries || []).filter(Boolean);
      if (entries.length > 0) isFallbackToSoundCloud = true;
    } catch (scErr) {
      console.warn(`[Music Search] ⚠️ SoundCloud search gagal untuk "${query}": ${scErr.message}. Beralih ke YouTube...`);
    }

    // Prioritas 2: Jika SoundCloud tidak ada hasil, fallback ke YouTube
    if (entries.length === 0) {
      try {
        const ytArgs = [
          `ytsearch5:${query}`,
          '--dump-single-json',
          '--flat-playlist',
          '--no-warnings',
        ];
        if (hasTor) {
          ytArgs.push('--proxy', 'socks5://127.0.0.1:9050');
        }
        if (fs.existsSync(COOKIES_PATH)) {
          ytArgs.push('--cookies', COOKIES_PATH);
        }
        ytArgs.push('--extractor-args', 'youtube:player_client=android,web,mweb');

        const rawJson = await execYtDlp(ytArgs);
        const info = JSON.parse(rawJson);
        entries = (info.entries || []).filter(Boolean);
      } catch (ytErr) {
        console.error(`[Music Search] ❌ YouTube search juga gagal untuk "${query}":`, ytErr.message);
      }
    }

    if (entries.length === 0) {
      return null;
    }

    const queryLower = query.toLowerCase();
    const wantsCover = queryLower.includes('cover');
    const wantsRemix = queryLower.includes('remix');
    const wantsKaraoke = queryLower.includes('karaoke');

    let candidates = entries.filter((e) => {
      const title = (e.title || '').toLowerCase();
      if (!wantsCover && /\b(cover|guitar cover|drum cover|vocal cover)\b/i.test(title)) return false;
      if (!wantsKaraoke && /\b(karaoke|instrumental)\b/i.test(title)) return false;
      if (!wantsRemix && /\b(remix|bootleg|slowed|reverb)\b/i.test(title) && !queryLower.includes('remix')) return false;
      if (/\b(reaction|react to)\b/i.test(title)) return false;
      if (/\b(snippet|preview|sample)\b/i.test(title)) return false;
      return true;
    });

    if (candidates.length === 0) {
      candidates = entries;
    }

    // Berikan prioritas pada rilis resmi (Topic channel, Official Audio, Official Video, VEVO)
    candidates.sort((a, b) => getOfficialScore(b) - getOfficialScore(a));

    const bestEntry = candidates[0];
    if (isFallbackToSoundCloud) {
      bestEntry.extractor = 'soundcloud';
    } else {
      bestEntry.extractor = 'youtube';
    }

    return new CustomYtDlpSong(this, bestEntry, options);
  }

  async getStreamURL(song) {
    if (!song || !song.url) {
      throw new DisTubeError('YTDLP_INVALID_SONG', 'Tidak dapat mengambil stream URL dari lagu tidak valid.');
    }

    const port = await ensureStreamServer();
    const songTitle = song.name ? `${song.name} ${song.uploader?.name || ''}`.trim() : '';
    return `http://127.0.0.1:${port}/stream?url=${encodeURIComponent(song.url)}&title=${encodeURIComponent(songTitle)}`;
  }

  getRelatedSongs() {
    return [];
  }
}

// Menghitung skor keaslian lagu untuk memprioritaskan rekaman studio resmi dibanding cover amatir
function getOfficialScore(entry) {
  let score = 0;
  const title = (entry.title || '').toLowerCase();
  const uploader = (entry.uploader || entry.channel || '').toLowerCase();

  // Channel resmi Topic (YouTube Music official distributor)
  if (uploader.endsWith(' - topic') || uploader.includes('topic')) score += 100;
  // Akun VEVO
  if (uploader.includes('vevo')) score += 40;
  // Judul mengandung penanda rilisan resmi
  if (title.includes('official audio')) score += 50;
  if (title.includes('official music video') || title.includes('official video')) score += 45;
  if (title.includes('official lyric video') || title.includes('lyrics')) score += 30;

  return score;
}

module.exports = { CustomYtDlpPlugin };
