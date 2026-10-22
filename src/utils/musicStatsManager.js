const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATS_FILE = path.join(DATA_DIR, 'musicStats.json');

// Memastikan file penyimpanan data statistik musik tersedia
let statsCache = null;
let saveTimeout = null;

// Memastikan file penyimpanan data statistik musik tersedia
function ensureStatsFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STATS_FILE)) {
    const initialStats = { users: {} };
    fs.writeFileSync(STATS_FILE, JSON.stringify(initialStats, null, 2), 'utf-8');
    statsCache = initialStats;
  }
}

// Normalisasi data teman di memory agar selalu memakai username Discord asli
function normalizeFriendsUsernames(data) {
  let changed = false;
  if (!data?.users) return changed;
  for (const u of Object.values(data.users)) {
    if (u.friends) {
      for (const [friendId, f] of Object.entries(u.friends)) {
        const friendUser = data.users[friendId];
        if (friendUser?.username && f.name !== friendUser.username) {
          f.name = friendUser.username;
          f.username = friendUser.username;
          changed = true;
        }
      }
    }
  }
  return changed;
}

function readStats() {
  if (statsCache) {
    return statsCache;
  }

  ensureStatsFile();
  try {
    const raw = fs.readFileSync(STATS_FILE, 'utf-8');
    statsCache = JSON.parse(raw);
    if (!statsCache.users) statsCache.users = {};
    const normalized = normalizeFriendsUsernames(statsCache);
    if (normalized) {
      writeStats(statsCache);
    }
    return statsCache;
  } catch (err) {
    console.error('Error saat membaca musicStats.json:', err);
    statsCache = { users: {} };
    return statsCache;
  }
}

function writeStats(data) {
  statsCache = data;
  // Debounce penyimpanan asinkron agar efisien dan tidak membebani I/O disk saat streaming
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      ensureStatsFile();
      await fs.promises.writeFile(STATS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saat menyimpan musicStats.json:', err);
    }
  }, 1000);
}

/**
 * Format detik ke format ramah pembaca seperti di Jockie Music:
 * Contoh: 1w 2d, 6d 19h, 13h 17m, 45m, 30s
 */
function formatDuration(seconds) {
  const sec = Math.max(0, Math.floor(seconds || 0));
  const minute = 60;
  const hour = 3600;
  const day = 86400;
  const week = 604800;

  if (sec >= week) {
    const w = Math.floor(sec / week);
    const d = Math.floor((sec % week) / day);
    return d > 0 ? `${w}w ${d}d` : `${w}w`;
  }
  if (sec >= day) {
    const d = Math.floor(sec / day);
    const h = Math.floor((sec % day) / hour);
    return h > 0 ? `${d}d ${h}h` : `${d}d`;
  }
  if (sec >= hour) {
    const h = Math.floor(sec / hour);
    const m = Math.floor((sec % hour) / minute);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  if (sec >= minute) {
    const m = Math.floor(sec / minute);
    return `${m}m`;
  }
  return `${sec}s`;
}

/**
 * Mengambil statistik user
 */
async function getUserStats(userId, userObj = null, client = null) {
  const data = readStats();
  let userStats = data.users[String(userId)];

  // Jika belum ada statistik sama sekali, inisialisasi struktur data kosong
  if (!userStats) {
    userStats = {
      userId: String(userId),
      username: userObj?.username || 'User',
      displayName: userObj?.displayName || userObj?.globalName || userObj?.username || 'User',
      avatarUrl: userObj?.displayAvatarURL ? userObj.displayAvatarURL({ extension: 'png', size: 256 }) : null,
      totalListenTime: 0,
      servers: {},
      tracks: {},
      friends: {},
    };
  }

  // Format Top Servers (Maksimal 5)
  const topServers = Object.entries(userStats.servers || {})
    .map(([id, s]) => ({ id, name: s.name, listenTime: s.listenTime || 0 }))
    .sort((a, b) => b.listenTime - a.listenTime)
    .slice(0, 5)
    .map((s) => ({
      name: s.name,
      formattedTime: formatDuration(s.listenTime),
    }));

  // Format Top Friends (Maksimal 5) - Menggunakan username Discord asli akun, bukan server nickname
  const sortedFriends = Object.entries(userStats.friends || {})
    .sort((a, b) => (b[1].listenTime || 0) - (a[1].listenTime || 0))
    .slice(0, 5);

  let statsUpdated = false;
  const topFriends = await Promise.all(
    sortedFriends.map(async ([friendId, f]) => {
      let originalUsername = null;

      // 1. Coba ambil dari Discord client (cache atau fetch) untuk mendapatkan username akun asli terbaru
      if (client?.users) {
        const cached = client.users.cache.get(friendId);
        if (cached?.username) {
          originalUsername = cached.username;
        } else {
          try {
            const fetched = await client.users.fetch(friendId).catch(() => null);
            if (fetched?.username) {
              originalUsername = fetched.username;
            }
          } catch (e) {}
        }
      }

      // 2. Jika tidak berhasil fetch dari client, cek dari database users
      if (!originalUsername && data.users[friendId]?.username) {
        originalUsername = data.users[friendId].username;
      }

      // 3. Cek properti username di entry teman
      if (!originalUsername && f.username) {
        originalUsername = f.username;
      }

      // 4. Fallback ke f.name atau 'Friend'
      if (!originalUsername) {
        originalUsername = f.name || 'Friend';
      }

      if (f.name !== originalUsername || f.username !== originalUsername) {
        f.name = originalUsername;
        f.username = originalUsername;
        statsUpdated = true;
      }

      return {
        id: friendId,
        name: originalUsername,
        formattedTime: formatDuration(f.listenTime),
      };
    })
  );

  if (statsUpdated) {
    writeStats(data);
  }

  // Format Top Tracks (Maksimal 10)
  const topTracks = Object.entries(userStats.tracks || {})
    .map(([id, t]) => ({
      id,
      title: t.title || 'Unknown Title',
      listenTime: t.listenTime || 0,
      playCount: t.playCount || 0,
    }))
    .sort((a, b) => b.listenTime - a.listenTime)
    .slice(0, 10)
    .map((t) => ({
      title: t.title,
      formattedTime: formatDuration(t.listenTime),
    }));

  return {
    raw: userStats,
    username: userObj?.displayName || userObj?.globalName || userStats.displayName || userStats.username || 'User',
    tag: userObj?.username || userStats.username || 'user',
    avatarUrl: userObj?.displayAvatarURL ? userObj.displayAvatarURL({ extension: 'png', size: 256 }) : userStats.avatarUrl,
    topServers,
    topFriends,
    topTracks,
  };
}

/**
 * Merekam pemutaran lagu saat selesai diputar
 */
function recordPlayback(song, queue, durationSec) {
  if (!song || !queue || !durationSec || durationSec <= 0) return;

  const requester = song.user;
  if (!requester || requester.bot) return;

  const data = readStats();
  const userId = String(requester.id);

  if (!data.users[userId]) {
    data.users[userId] = {
      userId,
      username: requester.username,
      displayName: requester.displayName || requester.globalName || requester.username,
      avatarUrl: requester.displayAvatarURL ? requester.displayAvatarURL({ extension: 'png', size: 256 }) : null,
      totalListenTime: 0,
      servers: {},
      tracks: {},
      friends: {},
    };
  }

  const u = data.users[userId];
  u.totalListenTime = (u.totalListenTime || 0) + durationSec;
  u.username = requester.username;
  u.displayName = requester.displayName || requester.globalName || requester.username;

  // 1. Rekam Server
  const guild = queue.textChannel?.guild || queue.voiceChannel?.guild;
  if (guild) {
    const guildId = String(guild.id);
    if (!u.servers[guildId]) {
      u.servers[guildId] = { name: guild.name, listenTime: 0 };
    }
    u.servers[guildId].name = guild.name;
    u.servers[guildId].listenTime = (u.servers[guildId].listenTime || 0) + durationSec;
  }

  // 2. Rekam Track
  const trackKey = (song.name || 'Unknown Track').slice(0, 100);
  if (!u.tracks[trackKey]) {
    u.tracks[trackKey] = { title: song.name, listenTime: 0, playCount: 0 };
  }
  u.tracks[trackKey].listenTime = (u.tracks[trackKey].listenTime || 0) + durationSec;
  u.tracks[trackKey].playCount = (u.tracks[trackKey].playCount || 0) + 1;

  // 3. Rekam Friends (Anggota lain yang ada di voice channel saat lagu diputar bersama)
  const voiceMembers = queue.voiceChannel?.members;
  if (voiceMembers) {
    voiceMembers.forEach((member) => {
      if (member.id === requester.id || member.user.bot) return;

      const friendId = String(member.id);
      // PENTING: Gunakan username Discord asli akun (member.user.username), bukan nama nickname di server!
      const friendUsername = member.user.username;
      const requesterUsername = requester.username;

      // Catat di requester
      if (!u.friends[friendId]) {
        u.friends[friendId] = { name: friendUsername, username: friendUsername, listenTime: 0 };
      }
      u.friends[friendId].name = friendUsername;
      u.friends[friendId].username = friendUsername;
      u.friends[friendId].listenTime = (u.friends[friendId].listenTime || 0) + durationSec;

      // Catat juga di teman yang ikut mendengarkan
      if (!data.users[friendId]) {
        data.users[friendId] = {
          userId: friendId,
          username: friendUsername,
          displayName: member.displayName || member.user.globalName || friendUsername,
          avatarUrl: member.user.displayAvatarURL ? member.user.displayAvatarURL({ extension: 'png', size: 256 }) : null,
          totalListenTime: 0,
          servers: {},
          tracks: {},
          friends: {},
        };
      }
      const fu = data.users[friendId];
      fu.totalListenTime = (fu.totalListenTime || 0) + durationSec;
      fu.username = friendUsername;
      if (guild) {
        const guildId = String(guild.id);
        if (!fu.servers[guildId]) fu.servers[guildId] = { name: guild.name, listenTime: 0 };
        fu.servers[guildId].listenTime = (fu.servers[guildId].listenTime || 0) + durationSec;
      }
      if (!fu.tracks[trackKey]) {
        fu.tracks[trackKey] = { title: song.name, listenTime: 0, playCount: 0 };
      }
      fu.tracks[trackKey].listenTime = (fu.tracks[trackKey].listenTime || 0) + durationSec;
      fu.tracks[trackKey].playCount = (fu.tracks[trackKey].playCount || 0) + 1;

      if (!fu.friends[userId]) {
        fu.friends[userId] = { name: requesterUsername, username: requesterUsername, listenTime: 0 };
      }
      fu.friends[userId].name = requesterUsername;
      fu.friends[userId].username = requesterUsername;
      fu.friends[userId].listenTime = (fu.friends[userId].listenTime || 0) + durationSec;
    });
  }

  writeStats(data);
}

module.exports = {
  getUserStats,
  recordPlayback,
  formatDuration,
};
