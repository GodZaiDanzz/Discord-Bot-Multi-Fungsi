const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('resume')
    .setDescription('Melanjutkan lagu yang sedang dijeda'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue) {
      return interaction.reply({ content: '❌ Tidak ada lagu yang sedang diputar saat ini!', ephemeral: true });
    }

    if (!queue.paused) {
      return interaction.reply({ content: '⚠️ Lagu sedang diputar, tidak dalam keadaan dijeda!', ephemeral: true });
    }

    queue.resume();
    await interaction.reply('▶️ Musik berhasil dilanjutkan.');
  },
};
