const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { PlayableExtractorPlugin, Song, Playlist, DisTubeError } = require('distube');

function resolveYtDlpBinary() {
  const isWindows = process.platform === 'win32';
  const binName = isWindows ? 'yt-dlp.exe' : 'yt-dlp';
  const localBin = path.join(__dirname, '../../node_modules/@distube/yt-dlp/bin', binName);
  if (fs.existsSync(localBin)) return localBin;

  const winBin = path.join(__dirname, '../../node_modules/@distube/yt-dlp/bin/yt-dlp.exe');
  if (fs.existsSync(winBin)) return winBin;

  return 'yt-dlp';
}

const YTDLP_PATH = resolveYtDlpBinary();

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

class CustomYtDlpPlugin extends PlayableExtractorPlugin {
  constructor() {
    super();
  }

  validate(url) {
    // Tangani link YouTube, YouTube Music, SoundCloud, dan query pencarian umum
    return typeof url === 'string' && (
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      url.includes('soundcloud.com') ||
      !url.startsWith('http')
    );
  }

  async resolve(url, options = {}) {
    const isUrl = url.startsWith('http');
    // Jika berupa pencarian kata kunci, cari di YouTube terlebih dahulu (Prioritas 2)
    const target = isUrl ? url : `ytsearch5:${url}`;
    let rawJson;
    let isFallbackToSoundCloud = false;

    const ytArgs = [
      target,
      '--dump-single-json',
      '--no-warnings',
    ];

    if (!isUrl) {
      ytArgs.push('--flat-playlist');
    } else {
      ytArgs.push('--skip-download');
    }

    // Gunakan player_client=android untuk bypass 'Sign in to confirm you are not a bot' di VPS
    if (!isUrl || target.includes('youtube.com') || target.includes('youtu.be')) {
      ytArgs.push('--extractor-args', 'youtube:player_client=android');
    }

    try {
      rawJson = await execYtDlp(ytArgs);
    } catch (ytErr) {
      // Jika pencarian teks di YouTube gagal atau error, beralih otomatis ke SoundCloud (Prioritas 3)
      if (!isUrl) {
        console.log(`[Music Fallback] 🔄 YouTube gagal untuk "${url}". Beralih ke SoundCloud...`);
        try {
          rawJson = await execYtDlp([
            `scsearch5:${url}`,
            '--dump-single-json',
            '--flat-playlist',
            '--no-warnings',
          ]);
          isFallbackToSoundCloud = true;
        } catch (scErr) {
          throw ytErr;
        }
      } else {
        throw ytErr;
      }
    }

    const info = JSON.parse(rawJson);

    if (info._type === 'playlist' || Array.isArray(info.entries)) {
      let entries = (info.entries || []).filter(Boolean);

      // Jika hasil pencarian YouTube kosong, beralih ke SoundCloud
      if (entries.length === 0 && !isUrl && !isFallbackToSoundCloud) {
        try {
          const scJson = await execYtDlp([
            `scsearch5:${url}`,
            '--dump-single-json',
            '--skip-download',
            '--no-warnings',
          ]);
          const scInfo = JSON.parse(scJson);
          entries = (scInfo.entries || []).filter(Boolean);
          isFallbackToSoundCloud = true;
        } catch (e) {}
      }

      // Jika ini hasil pencarian query teks (bukan playlist URL asli)
      if (!isUrl || options.search) {
        if (entries.length === 0) {
          throw new DisTubeError('NO_RESULT', `Tidak ditemukan lagu untuk pencarian "${url}"`);
        }

        const queryLower = url.toLowerCase();
        const wantsCover = queryLower.includes('cover');
        const wantsRemix = queryLower.includes('remix');
        const wantsKaraoke = queryLower.includes('karaoke');

        // Saring video cover / karaoke / reaksi jika pengguna tidak memintanya
        let candidates = entries.filter((e) => {
          const title = (e.title || '').toLowerCase();
          if (!wantsCover && /\b(cover|guitar cover|drum cover|vocal cover)\b/i.test(title)) return false;
          if (!wantsKaraoke && /\b(karaoke|instrumental)\b/i.test(title)) return false;
          if (!wantsRemix && /\b(remix|bootleg|slowed|reverb)\b/i.test(title) && !queryLower.includes('remix')) return false;
          if (/\b(reaction|react to)\b/i.test(title)) return false;
          return true;
        });

        if (candidates.length === 0) {
          candidates = entries;
        }

        // Berikan prioritas pada rilis resmi (Topic channel, Official Audio, Official Video, VEVO)
        candidates.sort((a, b) => {
          const aScore = getOfficialScore(a);
          const bScore = getOfficialScore(b);
          return bScore - aScore;
        });

        return new CustomYtDlpSong(this, candidates[0], options);
      }

      // Playlist asli (YouTube atau SoundCloud)
      return new Playlist(
        {
          source: info.extractor || (isFallbackToSoundCloud ? 'soundcloud' : 'youtube'),
          songs: entries.map((e) => new CustomYtDlpSong(this, e, options)),
          name: info.title || (isFallbackToSoundCloud ? 'SoundCloud Playlist' : 'YouTube Playlist'),
          url: info.webpage_url || url,
          thumbnail: entries[0]?.thumbnails?.[0]?.url,
        },
        options
      );
    }

    return new CustomYtDlpSong(this, info, options);
  }

  async getStreamURL(song) {
    if (!song.url) {
      throw new DisTubeError('YTDLP_INVALID_SONG', 'Tidak dapat mengambil stream URL dari lagu tidak valid.');
    }

    const isYouTube = song.url.includes('youtube.com') || song.url.includes('youtu.be');
    const args = [
      song.url,
      '-g',
      '-f',
      'bestaudio/ba/b',
      '--no-warnings',
    ];

    if (isYouTube) {
      args.push('--extractor-args', 'youtube:player_client=android');
    }

    let streamUrl;
    try {
      streamUrl = await execYtDlp(args);
    } catch (err) {
      if (isYouTube) {
        streamUrl = await execYtDlp([
          song.url,
          '-g',
          '-f',
          'ba',
          '--extractor-args',
          'youtube:player_client=android',
          '--no-warnings',
        ]);
      } else {
        throw err;
      }
    }

    const firstLine = streamUrl ? streamUrl.split('\n')[0].trim() : '';
    if (!firstLine || !firstLine.startsWith('http')) {
      throw new DisTubeError('YTDLP_STREAM_ERROR', 'Stream audio URL tidak valid atau tidak dapat diakses.');
    }

    return firstLine;
  }

  getRelatedSongs() {
    return [];
  }
}

// Menghitung skor keaslian lagu untuk memprioritaskan rekaman studio resmi dibanding cover amatir
function getOfficialScore(entry) {
  let score = 0;
  const title = (entry.title || '').toLowerCase();
  const uploader = (entry.uploader || '').toLowerCase();

  // Channel resmi Topic (YouTube Music official distributor)
  if (uploader.endsWith(' - topic') || uploader.includes('topic')) score += 100;
  // Label rekaman atau akun VEVO
  if (uploader.includes('vevo') || uploader.includes('records') || uploader.includes('music')) score += 40;
  // Judul mengandung penanda rilisan resmi
  if (title.includes('official audio')) score += 50;
  if (title.includes('official music video') || title.includes('official video')) score += 45;
  if (title.includes('official lyric video') || title.includes('lyrics')) score += 30;

  return score;
}

module.exports = { CustomYtDlpPlugin };
