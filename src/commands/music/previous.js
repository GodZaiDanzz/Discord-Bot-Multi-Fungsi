const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('previous')
    .setDescription('Memutar kembali lagu sebelumnya dari riwayat antrean'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue) {
      return interaction.reply({
        content: '❌ Tidak ada antrean musik yang sedang diputar!',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (!queue.previousSongs?.length && queue.repeatMode !== 2) {
      return interaction.reply({
        content: '⚠️ Tidak ada lagu sebelumnya dalam antrean riwayat pemutaran!',
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      const song = await queue.previous();
      await interaction.reply({
        content: `⏮️ Memutar kembali lagu sebelumnya: **${song.name}**`,
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      console.error('Error saat menjalankan /previous:', error);
      await interaction.reply({
        content: `❌ Gagal memutar lagu sebelumnya: \`${error.message}\``,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
