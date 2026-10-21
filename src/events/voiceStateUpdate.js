const { Events } = require('discord.js');
const { is247Enabled } = require('../utils/premiumManager');

// Menyimpan timer disconnect untuk server non-24/7 yang kosong
const emptyChannelTimeouts = new Map();

module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const guild = newState.guild || oldState.guild;
    if (!guild) return;

    const botMember = guild.members.me;
    const botVoiceChannel = botMember?.voice?.channel;

    // Jika bot tidak sedang berada di voice channel mana pun di server ini
    if (!botVoiceChannel) {
      if (emptyChannelTimeouts.has(guild.id)) {
        clearTimeout(emptyChannelTimeouts.get(guild.id));
        emptyChannelTimeouts.delete(guild.id);
      }
      return;
    }

    // Hitung jumlah member manusia (bukan bot) di channel bot
    const humanCount = botVoiceChannel.members.filter((m) => !m.user.bot).size;

    // Jika ada orang di channel, batalkan rencana disconnect (jika ada)
    if (humanCount > 0) {
      if (emptyChannelTimeouts.has(guild.id)) {
        clearTimeout(emptyChannelTimeouts.get(guild.id));
        emptyChannelTimeouts.delete(guild.id);
        console.log(`[Voice] Pembatalan keluar channel di "${guild.name}" karena ada member bergabung.`);
      }
      return;
    }

    // Jika channel KOSONG (0 member manusia):
    // Cek apakah server mengaktifkan mode Standby 24/7
    if (is247Enabled(guild.id)) {
      console.log(
        `[24/7] 🟢 Voice channel "${botVoiceChannel.name}" di server "${guild.name}" kosong, bot tetap standby 24/7.`
      );
      return; // JANGAN KELUAR!
    }

    // Jika BUKAN mode 24/7 dan channel kosong, beri jeda waktu 60 detik sebelum keluar
    if (!emptyChannelTimeouts.has(guild.id)) {
      console.log(
        `[Voice] Channel kosong terdeteksi di "${guild.name}". Bot akan keluar dalam 60 detik jika tidak ada yang bergabung.`
      );

      const timeout = setTimeout(async () => {
        emptyChannelTimeouts.delete(guild.id);

        // Periksa ulang kondisi channel saat timer selesai
        const currentBotChannel = guild.members.me?.voice?.channel;
        if (!currentBotChannel) return;

        // Cek lagi apakah 24/7 diaktifkan selama masa tunggu
        if (is247Enabled(guild.id)) return;

        const currentHumans = currentBotChannel.members.filter((m) => !m.user.bot).size;
        if (currentHumans === 0) {
          try {
            const queue = guild.client.distube.getQueue(guild.id);
            if (queue) {
              await queue.stop();
            }
            guild.client.distube.voices.leave(guild.id);
            console.log(`[Voice] 👋 Keluar dari voice channel di "${guild.name}" karena tidak ada aktivitas.`);
          } catch (err) {
            console.error('[Voice] Gagal keluar dari voice channel:', err);
          }
        }
      }, 60_000); // 60 detik

      emptyChannelTimeouts.set(guild.id, timeout);
    }
  },
};
