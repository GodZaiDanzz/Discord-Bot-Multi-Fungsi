const fs = require('node:fs');
const path = require('node:path');

// ID Pemilik / Creator Bot dengan Full Access seumur hidup
const OWNER_ID = '720608292426088550';

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'premiumData.json');

let memoryCache = null;
let saveTimeout = null;

// Memastikan folder data dan file json tersedia
function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    const initialData = {
      premiumUsers: {
        [OWNER_ID]: {
          isOwner: true,
          type: 'owner',
          addedAt: new Date().toISOString(),
          expiresAt: null,
          note: 'Bot Creator & Owner Full Access',
        },
      },
      premiumGuilds: {},
      standby247: {},
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
    memoryCache = initialData;
  }
}

// Membaca data dengan in-memory cache untuk performa maksimal
function readData() {
  if (memoryCache) {
    return memoryCache;
  }

  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const data = JSON.parse(raw);
    if (!data.premiumUsers) data.premiumUsers = {};
    if (!data.premiumGuilds) data.premiumGuilds = {};
    if (!data.standby247) data.standby247 = {};

    data.premiumUsers[OWNER_ID] = {
      isOwner: true,
      type: 'owner',
      addedAt: data.premiumUsers[OWNER_ID]?.addedAt || new Date().toISOString(),
      expiresAt: null,
      note: 'Bot Creator & Owner Full Access',
    };

    memoryCache = data;
    return memoryCache;
  } catch (err) {
    console.error('[PremiumManager] Gagal membaca data:', err);
    memoryCache = {
      premiumUsers: {
        [OWNER_ID]: { isOwner: true, type: 'owner', expiresAt: null },
      },
      premiumGuilds: {},
      standby247: {},
    };
    return memoryCache;
  }
}

// Menyimpan data secara asinkron dan ter-debounce agar tidak membebani I/O disk
function saveData(data) {
  memoryCache = data;
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      ensureDataFile();
      await fs.promises.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[PremiumManager] Gagal menyimpan data:', err);
    }
  }, 300);
}

/**
 * Cek apakah user adalah owner bot (User ID 720608292426088550)
 */
function isOwner(userId) {
  return String(userId) === OWNER_ID;
}

/**
 * Cek apakah user memiliki status premium
 */
function isPremiumUser(userId) {
  if (isOwner(userId)) return true;

  const data = readData();
  const user = data.premiumUsers[String(userId)];
  if (!user) return false;

  // Cek masa kedaluwarsa
  if (user.expiresAt && new Date(user.expiresAt) < new Date()) {
    delete data.premiumUsers[String(userId)];
    saveData(data);
    return false;
  }

  return true;
}

/**
 * Cek apakah server memiliki status premium
 */
function isPremiumGuild(guildId) {
  if (!guildId) return false;
  const data = readData();
  const guild = data.premiumGuilds[String(guildId)];
  if (!guild) return false;

  if (guild.expiresAt && new Date(guild.expiresAt) < new Date()) {
    delete data.premiumGuilds[String(guildId)];
    saveData(data);
    return false;
  }

  return true;
}

/**
 * Cek apakah user atau guild memiliki hak akses premium
 */
function hasPremiumAccess(userId, guildId = null) {
  if (isOwner(userId)) return true;
  if (isPremiumUser(userId)) return true;
  if (guildId && isPremiumGuild(guildId)) return true;
  return false;
}

/**
 * Menambahkan user atau server ke daftar premium
 */
function addPremium(targetId, type = 'user', days = null, addedBy = 'Owner') {
  const data = readData();
  const idStr = String(targetId);

  let expiresAt = null;
  if (days && Number(days) > 0) {
    const d = new Date();
    d.setDate(d.getDate() + Number(days));
    expiresAt = d.toISOString();
  }

  const record = {
    targetId: idStr,
    type,
    addedAt: new Date().toISOString(),
    expiresAt,
    addedBy: String(addedBy),
  };

  if (type === 'guild' || type === 'server') {
    data.premiumGuilds[idStr] = record;
  } else {
    data.premiumUsers[idStr] = record;
  }

  saveData(data);
  return record;
}

/**
 * Menghapus status premium dari user atau server
 */
function removePremium(targetId, type = 'user') {
  if (isOwner(targetId)) return false; // Owner tidak bisa dihapus

  const data = readData();
  const idStr = String(targetId);
  let removed = false;

  if (type === 'guild' || type === 'server') {
    if (data.premiumGuilds[idStr]) {
      delete data.premiumGuilds[idStr];
      removed = true;
    }
  } else {
    if (data.premiumUsers[idStr]) {
      delete data.premiumUsers[idStr];
      removed = true;
    }
  }

  if (removed) saveData(data);
  return removed;
}

/**
 * Mengambil informasi status premium lengkap
 */
function getStatus(userId, guildId = null) {
  const isUserOwner = isOwner(userId);
  const userPrem = isUserOwner ? true : isPremiumUser(userId);
  const guildPrem = guildId ? isPremiumGuild(guildId) : false;

  const data = readData();
  const userData = data.premiumUsers[String(userId)];
  const guildData = guildId ? data.premiumGuilds[String(guildId)] : null;

  return {
    isOwner: isUserOwner,
    userPremium: userPrem,
    guildPremium: guildPrem,
    hasAccess: isUserOwner || userPrem || guildPrem,
    userData,
    guildData,
  };
}

/**
 * Cek apakah mode 24/7 aktif di suatu server
 */
function is247Enabled(guildId) {
  if (!guildId) return false;
  const data = readData();
  const config = data.standby247[String(guildId)];
  return Boolean(config && config.enabled);
}

/**
 * Ambil konfigurasi 24/7 suatu server
 */
function get247Config(guildId) {
  if (!guildId) return null;
  const data = readData();
  return data.standby247[String(guildId)] || null;
}

/**
 * Mengaktifkan atau menonaktifkan mode 24/7 di server
 */
function set247(guildId, channelId, userId, enabled = true) {
  const data = readData();
  const gId = String(guildId);

  if (enabled) {
    data.standby247[gId] = {
      enabled: true,
      channelId: String(channelId),
      activatedBy: String(userId),
      activatedAt: new Date().toISOString(),
    };
  } else {
    delete data.standby247[gId];
  }

  saveData(data);
  return enabled;
}

/**
 * Ambil semua guild yang mengaktifkan mode 24/7 (untuk auto-reconnect saat startup)
 */
function getAll247() {
  const data = readData();
  return data.standby247 || {};
}

/**
 * Ambil daftar semua user dan server premium
 */
function getPremiumList() {
  const data = readData();
  return {
    users: data.premiumUsers || {},
    guilds: data.premiumGuilds || {},
  };
}

module.exports = {
  OWNER_ID,
  isOwner,
  isPremiumUser,
  isPremiumGuild,
  hasPremiumAccess,
  addPremium,
  removePremium,
  getStatus,
  is247Enabled,
  get247Config,
  set247,
  getAll247,
  getPremiumList,
};
