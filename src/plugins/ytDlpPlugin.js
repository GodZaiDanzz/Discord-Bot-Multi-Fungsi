const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const { PassThrough } = require('stream');
const { spawn } = require('child_process');
const { ExtractorPlugin, Song, Playlist, DisTubeError } = require('distube');

// Buffer stream di RAM hingga 24 MB agar yt-dlp bisa selesai download 1 lagu dalam ~1-2 detik
// tanpa tertahan backpressure FFmpeg (mencegah CDN YouTube/SoundCloud memutus koneksi di tengah lagu).
const STREAM_BUFFER_HIGH_WATER_MARK = 24 * 1024 * 1024;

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
 * Menghindari error 403 Forbidden dan diskoneksi prematur saat memutar lagu di VPS.
 */
function ensureStreamServer() {
  if (streamServer && streamServerPort > 0) {
    return Promise.resolve(streamServerPort);
  }
  return new Promise((resolve, reject) => {
    streamServer = http.createServer(handleStreamRequest);
    // Nonaktifkan timeout default Node.js (5 menit) agar lagu/mix berdurasi panjang tidak terputus
    streamServer.requestTimeout = 0;
    streamServer.headersTimeout = 0;
    streamServer.timeout = 0;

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

function buildStreamArgs(targetUrl, { isYouTube, hasTor }) {
  const args = [
    '-f', 'ba[ext=webm]/ba[ext=m4a]/bestaudio/ba/b',
    '-o', '-',
    '--no-warnings',
    '--no-playlist',
    '--retries', '10',
    '--fragment-retries', '10',
    '--retry-sleep', '1',
    '--socket-timeout', '20',
  ];

  // Hanya gunakan proxy Tor untuk YouTube (jangan memperlambat / memutus stream SoundCloud)
  if (hasTor && isYouTube) {
    args.push('--proxy', 'socks5://127.0.0.1:9050');
  }

  if (isYouTube && fs.existsSync(COOKIES_PATH)) {
    args.push('--cookies', COOKIES_PATH);
  }

  if (isYouTube) {
    args.push('--js-runtimes', 'node');
  }

  args.push(targetUrl);
  return args;
}

async function handleStreamRequest(req, res) {
  req.setTimeout(0);
  res.setTimeout(0);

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
  const hasTor = isYouTube ? await checkTorAvailable() : false;

  const bufferStream = new PassThrough({ highWaterMark: STREAM_BUFFER_HIGH_WATER_MARK });
  let headerSent = false;
  let clientClosed = false;
  let activeProc = null;

  const killActiveProc = () => {
    if (activeProc && !activeProc.killed) {
      try {
        activeProc.kill('SIGKILL');
      } catch (_) {}
    }
  };

  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
    killActiveProc();
    if (!bufferStream.destroyed) {
      bufferStream.destroy();
    }
  });

  bufferStream.on('error', () => {
    killActiveProc();
  });

  const attachProcess = (args, label, onEmptyBeforeHeader) => {
    if (clientClosed) return;

    let childProc;
    try {
      childProc = spawn(YTDLP_PATH, args);
    } catch (err) {
      console.error(`[CustomYtDlpPlugin] Gagal spawn yt-dlp (${label}):`, err.message);
      if (!headerSent && !res.headersSent) {
        res.writeHead(500);
        res.end('Failed to spawn audio process');
      }
      return;
    }

    activeProc = childProc;
    let localHasData = false;

    childProc.stdout.on('data', (chunk) => {
      if (clientClosed) {
        killActiveProc();
        return;
      }
      localHasData = true;

      if (!headerSent) {
        headerSent = true;
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Transfer-Encoding': 'chunked',
          'Accept-Ranges': 'none',
        });
        bufferStream.pipe(res);
      }

      if (!bufferStream.destroyed) {
        const canContinue = bufferStream.write(chunk);
        if (!canContinue) {
          childProc.stdout.pause();
          bufferStream.once('drain', () => {
            if (!clientClosed && !childProc.killed) {
              childProc.stdout.resume();
            }
          });
        }
      }
    });

    childProc.stderr.on('data', (d) => {
      const msg = d.toString().trim();
      if (msg && !msg.startsWith('[download]') && !msg.includes('Deprecated Feature')) {
        console.warn(`[${label} Stderr]: ${msg}`);
      }
    });

    childProc.on('close', (code) => {
      if (clientClosed) return;

      // Exit code 101 adalah kode sukses yt-dlp saat --max-downloads 1 terpenuhi
      const isCleanExit = code === 0 || code === 101;

      if (!localHasData) {
        if (onEmptyBeforeHeader) {
          onEmptyBeforeHeader(code);
        } else if (!headerSent && !res.headersSent) {
          res.writeHead(502);
          res.end('Upstream stream empty');
        }
        return;
      }

      if (isCleanExit) {
        if (!bufferStream.writableEnded && !bufferStream.destroyed) {
          bufferStream.end();
        }
      } else {
        console.error(
          `[CustomYtDlpPlugin] ⚠️ Stream (${label}) terputus di tengah lagu (exit code: ${code}) untuk: ${targetUrl}`
        );
        if (!bufferStream.destroyed) {
          bufferStream.destroy();
        }
        if (!res.writableEnded && !res.destroyed) {
          res.destroy();
        }
      }
    });

    childProc.on('error', (err) => {
      console.error(`[CustomYtDlpPlugin] Error proses yt-dlp (${label}):`, err.message);
      if (!localHasData && onEmptyBeforeHeader) {
        onEmptyBeforeHeader(-1);
      } else if (!res.writableEnded && !res.destroyed) {
        res.destroy(err);
      }
    });
  };

  const primaryArgs = buildStreamArgs(targetUrl, { isYouTube, hasTor });

  attachProcess(primaryArgs, 'CustomYtDlpPlugin', async (code) => {
    console.warn(`[CustomYtDlpPlugin] Stream langsung selesai sebelum kirim data (exit code: ${code}) untuk: ${targetUrl}`);
    if (!songTitle) {
      if (!res.headersSent) {
        res.writeHead(502);
        res.end('Upstream stream empty');
      }
      return;
    }

    console.log(`[CustomYtDlpPlugin] 🔄 Mencoba auto-fallback SoundCloud full-track untuk: "${songTitle}"...`);
    const scFallbackArgs = [
      '--max-downloads', '1',
      '--match-filter', 'duration > 35',
      '-f', 'ba/b',
      '-o', '-',
      '--no-warnings',
      '--retries', '10',
      '--fragment-retries', '10',
      '--socket-timeout', '20',
      `scsearch8:${songTitle}`,
    ];

    attachProcess(scFallbackArgs, 'Fallback SoundCloud', async (fbCode) => {
      console.warn(`[CustomYtDlpPlugin] Fallback SoundCloud gagal (code: ${fbCode}), mencoba YouTube...`);
      const torForYt = await checkTorAvailable();
      const ytFallbackArgs = [
        '--max-downloads', '1',
        '-f', 'ba[ext=webm]/ba[ext=m4a]/bestaudio/ba/b',
        '-o', '-',
        '--no-warnings',
        '--retries', '10',
        '--fragment-retries', '10',
        '--socket-timeout', '20',
        '--js-runtimes', 'node',
      ];
      if (torForYt) {
        ytFallbackArgs.push('--proxy', 'socks5://127.0.0.1:9050');
      }
      if (fs.existsSync(COOKIES_PATH)) {
        ytFallbackArgs.push('--cookies', COOKIES_PATH);
      }
      ytFallbackArgs.push(`ytsearch1:${songTitle}`);

      attachProcess(ytFallbackArgs, 'Fallback YouTube', null);
    });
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

/**
 * SoundCloud Go+ preview tracks selalu berdurasi ~30 detik.
 */
function isSoundCloudPreview(entry) {
  const dur = Number(entry?.duration);
  return Number.isFinite(dur) && dur > 0 && dur <= 35;
}

/**
 * Memastikan hasil pencarian SoundCloud relevan dengan judul/artis yang dicari
 */
function hasQueryMatch(entry, query) {
  const haystack = `${entry?.title || ''} ${entry?.uploader || ''} ${entry?.channel || ''}`.toLowerCase();
  const tokens = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !['the', 'and', 'feat', 'ft', 'official', 'audio', 'video', 'lyrics'].includes(t));

  if (tokens.length === 0) return true;
  const matched = tokens.filter((t) => haystack.includes(t)).length;
  return matched >= Math.max(1, Math.ceil(tokens.length * 0.4));
}

function filterCandidates(entries, query, isSoundCloud) {
  const queryLower = query.toLowerCase();
  const wantsCover = queryLower.includes('cover');
  const wantsRemix = /\b(remix|bootleg|dj|breakbeat|jedag|jedug|koplo)\b/i.test(queryLower);
  const wantsKaraoke = /\b(karaoke|instrumental)\b/i.test(queryLower);
  const wantsSlowed = /\b(slowed|reverb|sped up|nightcore|8d)\b/i.test(queryLower);
  const wantsAcoustic = /\b(acoustic|piano|violin|orchestral|lullaby)\b/i.test(queryLower);
  const wantsLive = /\b(live|concert|tour)\b/i.test(queryLower);
  const wantsMashup = /\b(mashup|medley)\b/i.test(queryLower);

  return entries.filter((e) => {
    if (isSoundCloud && isSoundCloudPreview(e)) return false;

    const title = (e.title || '').toLowerCase();
    if (!wantsCover && /\b(cover|guitar cover|drum cover|vocal cover|piano cover)\b/i.test(title)) return false;
    if (!wantsKaraoke && /\b(karaoke|instrumental)\b/i.test(title)) return false;
    if (!wantsRemix && /\b(remix|bootleg|breakbeat|dj\s|jedag|koplo)\b/i.test(title)) return false;
    if (!wantsSlowed && /\b(slowed|reverb|sped up|nightcore|8d)\b/i.test(title)) return false;
    if (!wantsAcoustic && /\b(acoustic|piano version|orchestral|lullaby)\b/i.test(title)) return false;
    if (!wantsLive && /\b(live version|live from|live at|world tour)\b/i.test(title)) return false;
    if (!wantsMashup && /\b(mashup|medley)\b/i.test(title)) return false;
    if (/\b(reaction|react to)\b/i.test(title)) return false;
    if (/\b(snippet|preview|sample)\b/i.test(title)) return false;

    if (isSoundCloud && !hasQueryMatch(e, query)) return false;
    return true;
  });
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

    const isYouTube = url.includes('youtube.com') || url.includes('youtu.be');
    const hasTor = isYouTube ? await checkTorAvailable() : false;

    const ytArgs = [
      url,
      '--dump-single-json',
      '--skip-download',
      '--no-warnings',
    ];

    if (hasTor && isYouTube) {
      ytArgs.push('--proxy', 'socks5://127.0.0.1:9050');
    }

    if (isYouTube && fs.existsSync(COOKIES_PATH)) {
      ytArgs.push('--cookies', COOKIES_PATH);
    }

    if (isYouTube) {
      ytArgs.push('--js-runtimes', 'node');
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

    let candidates = [];
    let selectedSource = 'youtube';

    // Prioritas 1: Cari versi FULL (bukan preview Go+ 30 detik) di SoundCloud
    try {
      const scArgs = [
        `scsearch8:${query}`,
        '--dump-single-json',
        '--flat-playlist',
        '--no-warnings',
      ];
      const scJson = await execYtDlp(scArgs);
      const scInfo = JSON.parse(scJson);
      const scEntries = (scInfo.entries || []).filter(Boolean);
      const validSc = filterCandidates(scEntries, query, true);

      if (validSc.length > 0) {
        candidates = validSc;
        selectedSource = 'soundcloud';
      } else if (scEntries.length > 0) {
        console.log(`[Music Search] ⏭️ Hasil SoundCloud untuk "${query}" hanya preview 30s/remix, beralih ke YouTube...`);
      }
    } catch (scErr) {
      console.warn(`[Music Search] ⚠️ SoundCloud search gagal untuk "${query}": ${scErr.message}. Beralih ke YouTube...`);
    }

    // Prioritas 2: Fallback ke YouTube jika SoundCloud hanya punya preview 30s / remix / gagal
    if (candidates.length === 0) {
      try {
        const hasTor = await checkTorAvailable();
        const ytArgs = [
          `ytsearch5:${query}`,
          '--dump-single-json',
          '--flat-playlist',
          '--no-warnings',
          '--js-runtimes', 'node',
        ];
        if (hasTor) {
          ytArgs.push('--proxy', 'socks5://127.0.0.1:9050');
        }
        if (fs.existsSync(COOKIES_PATH)) {
          ytArgs.push('--cookies', COOKIES_PATH);
        }

        const rawJson = await execYtDlp(ytArgs);
        const info = JSON.parse(rawJson);
        const ytEntries = (info.entries || []).filter(Boolean);
        const validYt = filterCandidates(ytEntries, query, false);
        candidates = validYt.length > 0 ? validYt : ytEntries;
        selectedSource = 'youtube';
      } catch (ytErr) {
        console.error(`[Music Search] ❌ YouTube search juga gagal untuk "${query}":`, ytErr.message);
      }
    }

    if (candidates.length === 0) {
      return null;
    }

    // Berikan prioritas pada rilis resmi (Topic channel, Official Audio, Official Video, VEVO)
    candidates.sort((a, b) => getOfficialScore(b) - getOfficialScore(a));

    const bestEntry = candidates[0];
    bestEntry.extractor = selectedSource;

    const durSec = Math.round(Number(bestEntry.duration) || 0);
    console.log(`[Music Search] ✅ Terpilih (${selectedSource}, ${durSec}s): "${bestEntry.title}"`);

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
