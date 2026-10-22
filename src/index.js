require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits } = require('discord.js');
const { DisTube } = require('distube');
const { SpotifyPlugin } = require('@distube/spotify');
const { SoundCloudPlugin } = require('@distube/soundcloud');
const { DeezerPlugin } = require('@distube/deezer');
const { DirectLinkPlugin } = require('@distube/direct-link');
const { CustomYtDlpPlugin } = require('./plugins/ytDlpPlugin');
const distubeEvents = require('./distubeEvents');

// Inisialisasi client Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

function getFfmpegPath() {
  if (process.platform === 'linux') {
    if (fs.existsSync('/usr/bin/ffmpeg')) return '/usr/bin/ffmpeg';
    if (fs.existsSync('/usr/local/bin/ffmpeg')) return '/usr/local/bin/ffmpeg';
  }
  try {
    return require('ffmpeg-static') || 'ffmpeg';
  } catch (_) {
    return 'ffmpeg';
  }
}

// Inisialisasi DisTube dengan susunan prioritas platform (Spotify -> YouTube -> SoundCloud)
client.distube = new DisTube(client, {
  ffmpeg: {
    path: getFfmpegPath(),
    args: {
      global: {
        loglevel: 'warning',
      },
      input: {
        analyzeduration: '1000000',
        probesize: '1000000',
      },
    },
  },
  plugins: [
    // Gunakan SpotifyPlugin tanpa kredensial API agar memanfaatkan scraper spotify-url-info
    // Ini menghindari error 403 (Spotify Web API mewajibkan akun developer berlangganan Spotify Premium)
    new SpotifyPlugin(),
    new CustomYtDlpPlugin(),
    new SoundCloudPlugin(),
    new DeezerPlugin(),
    new DirectLinkPlugin(),
  ],
  emitNewSongOnly: true,
  savePreviousSongs: true,
});

// Setup DisTube Event Listeners
distubeEvents(client.distube);

// Setup Commands Collection
client.commands = new Collection();
const foldersPath = path.join(__dirname, 'commands');
const commandFolders = fs.readdirSync(foldersPath);

for (const folder of commandFolders) {
  const commandsPath = path.join(foldersPath, folder);
  const commandFiles = fs.readdirSync(commandsPath).filter((file) => file.endsWith('.js'));
  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
      client.commands.set(command.data.name, command);
      console.log(`📌 Command terdaftar: /${command.data.name}`);
    } else {
      console.warn(`[PERINGATAN] File perintah di ${filePath} tidak valid.`);
    }
  }
}

// Setup Event Handlers
const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter((file) => file.endsWith('.js'));

for (const file of eventFiles) {
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);
  if (event.once) {
    client.once(event.name, (...args) => event.execute(...args));
  } else {
    client.on(event.name, (...args) => event.execute(...args));
  }
}

// Global Process Error Handlers untuk mencegah crash mendadak
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ [Anti-Crash] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err, origin) => {
  console.error('❌ [Anti-Crash] Uncaught Exception:', err, origin);
});

// Login ke Discord
client.login(process.env.DISCORD_TOKEN).catch((err) => {
  console.error('❌ Gagal login ke Discord. Pastikan token di file .env sudah benar:', err);
});
