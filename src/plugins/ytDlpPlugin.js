const path = require('path');
const { spawn } = require('child_process');
const { PlayableExtractorPlugin, Song, Playlist, DisTubeError } = require('distube');

const YTDLP_PATH = path.join(__dirname, '../../node_modules/@distube/yt-dlp/bin/yt-dlp.exe');

function execYtDlp(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(YTDLP_PATH, args);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (d) => {
      stdout += d;
    });
    proc.stderr.on('data', (d) => {
      stderr += d;
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
      }
    });

    proc.on('error', reject);
  });
}

class CustomYtDlpSong extends Song {
  constructor(plugin, info, options = {}) {
    super(
      {
        plugin,
        source: info.extractor || 'youtube',
        playFromSource: true,
        id: String(info.id || Date.now()),
        name: info.title || info.name || 'Tidak diketahui',
        isLive: Boolean(info.is_live),
        duration: info.is_live ? 0 : Number(info.duration) || 0,
        url: info.webpage_url || info.url,
        thumbnail: Array.isArray(info.thumbnails) ? info.thumbnails[info.thumbnails.length - 1]?.url : info.thumbnail,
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
    // Tangani link YouTube, YouTube Music, dan query pencarian umum (termasuk resolusi lagu Spotify)
    return typeof url === 'string' && (
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      !url.startsWith('http')
    );
  }

  async resolve(url, options = {}) {
    const isUrl = url.startsWith('http');
    // Jika berupa pencarian (misal dari Spotify track atau kata kunci), cari 5 hasil untuk memilih yang asli
    const target = isUrl ? url : `ytsearch5:${url}`;
    const rawJson = await execYtDlp([
      target,
      '--dump-single-json',
      '--skip-download',
      '--no-warnings',
    ]);

    const info = JSON.parse(rawJson);

    if (info._type === 'playlist' || Array.isArray(info.entries)) {
      const entries = (info.entries || []).filter(Boolean);

      // Jika ini hasil pencarian query teks (bukan playlist URL asli)
      if (!isUrl || options.search) {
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

      // Playlist asli YouTube
      return new Playlist(
        {
          source: info.extractor || 'youtube',
          songs: entries.map((e) => new CustomYtDlpSong(this, e, options)),
          name: info.title || 'YouTube Playlist',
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

    // Ambil direct audio URL menggunakan format audio terbaik
    const streamUrl = await execYtDlp([
      song.url,
      '-g',
      '-f',
      'bestaudio/ba/b',
      '--no-warnings',
    ]);

    // Jika menghasilkan beberapa baris URL, ambil baris pertama
    return streamUrl.split('\n')[0].trim();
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
