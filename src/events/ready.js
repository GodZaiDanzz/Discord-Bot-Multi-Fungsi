const { Events, ActivityType } = require('discord.js');

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    console.log(`✅ Bot berhasil online sebagai: ${client.user.tag}!`);
    console.log(`🌐 Melayani ${client.guilds.cache.size} server.`);

    // Mengatur status/aktivitas bot
    client.user.setPresence({
      activities: [{ name: '/help | Bot Multi-Fungsi 🌟', type: ActivityType.Playing }],
      status: 'online',
    });
  },
};
