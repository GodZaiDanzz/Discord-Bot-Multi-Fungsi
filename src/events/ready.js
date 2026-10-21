const { Events, ActivityType } = require('discord.js');
const { getAll247 } = require('../utils/premiumManager');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    console.log(`✅ Bot berhasil online sebagai: ${client.user.tag}!`);
    console.log(`🌐 Melayani ${client.guilds.cache.size} server.`);

    // Mengatur status/aktivitas bot
    client.user.setPresence({
      activities: [{ name: '/help | Bot Multi-Fungsi 🌟', type: ActivityType.Playing }],
      status: 'online',
    });

    // Otomatis reconnect ke channel Standby 24/7 yang aktif
    const active247 = getAll247();
    const entries = Object.entries(active247);

    if (entries.length > 0) {
      console.log(`[24/7] 🔄 Menghubungkan ulang ke ${entries.length} voice channel 24/7...`);
      for (const [guildId, config] of entries) {
        if (!config.enabled || !config.channelId) continue;
        try {
          const guild = client.guilds.cache.get(guildId);
          if (!guild) continue;

          const channel = guild.channels.cache.get(config.channelId);
          if (channel && channel.isVoiceBased()) {
            await client.distube.voices.join(channel);
            console.log(`[24/7] 🟢 Berhasil standby di "${channel.name}" (Server: ${guild.name})`);
          }
        } catch (err) {
          console.error(`[24/7] ⚠️ Gagal reconnect ke voice channel di server ${guildId}:`, err.message);
        }
      }
    }
  },
};
