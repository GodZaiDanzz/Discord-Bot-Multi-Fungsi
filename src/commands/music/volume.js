const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Mengatur tingkat volume suara bot (1 - 100)')
    .addIntegerOption((option) =>
      option
        .setName('persen')
        .setDescription('Tingkat volume antara 1 sampai 100')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    ),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue) {
      return interaction.reply({ content: '❌ Bot sedang tidak memutar musik!', ephemeral: true });
    }

    const volume = interaction.options.getInteger('persen');
    queue.setVolume(volume);

    await interaction.reply(`🔊 Volume berhasil diubah ke **${volume}%**.`);
  },
};
