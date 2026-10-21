const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Melewati lagu saat ini ke lagu berikutnya dalam antrean'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue) {
      return interaction.reply({ content: '❌ Tidak ada antrean lagu yang sedang diputar!', ephemeral: true });
    }

    try {
      const song = await queue.skip();
      await interaction.reply(`⏭️ Berhasil melewati lagu! Sekarang memutar: **${song.name}**`);
    } catch (error) {
      // Jika tidak ada lagu lagi dalam antrean
      await queue.stop();
      await interaction.reply('⏭️ Lagu dilewati! Tidak ada lagu lagi dalam antrean, pemutaran selesai.');
    }
  },
};
