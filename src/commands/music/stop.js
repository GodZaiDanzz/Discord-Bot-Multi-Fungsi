const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Menghentikan musik, mengosongkan antrean, dan keluar dari voice channel'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue) {
      return interaction.reply({ content: '❌ Bot sedang tidak memutar musik!', ephemeral: true });
    }

    await queue.stop();
    await interaction.reply('⏹️ Pemutaran musik dihentikan dan antrean dibersihkan.');
  },
};
