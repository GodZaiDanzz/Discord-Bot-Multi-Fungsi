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
    // Tangani link YouTube, YouTube Music, dan query pencarian umum
    return typeof url === 'string' && (
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      !url.startsWith('http')
    );
  }

  async resolve(url, options = {}) {
    const target = url.startsWith('http') ? url : `ytsearch1:${url}`;
    const rawJson = await execYtDlp([
      target,
      '--dump-single-json',
      '--skip-download',
      '--no-warnings',
    ]);

    const info = JSON.parse(rawJson);

    if (info._type === 'playlist' || Array.isArray(info.entries)) {
      const entries = (info.entries || []).filter(Boolean);
      if (options.search || entries.length === 1) {
        return new CustomYtDlpSong(this, entries[0], options);
      }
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

module.exports = { CustomYtDlpPlugin };
