const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Menjeda lagu yang sedang diputar'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue) {
      return interaction.reply({ content: '❌ Tidak ada lagu yang sedang diputar saat ini!', ephemeral: true });
    }

    if (queue.paused) {
      return interaction.reply({ content: '⚠️ Lagu sudah dalam keadaan dijeda!', ephemeral: true });
    }

    queue.pause();
    await interaction.reply('⏸️ Musik berhasil dijeda. Gunakan `/resume` untuk melanjutkan.');
  },
};
