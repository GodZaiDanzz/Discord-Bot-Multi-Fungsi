const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('../../utils/premiumManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Menghentikan musik, mengosongkan antrean, dan keluar dari voice channel'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);
    const has247 = is247Enabled(interaction.guildId);

    if (!queue) {
      // Jika tidak ada queue tapi bot ada di voice dan 24/7 tidak aktif, keluar dari voice
      if (!has247 && interaction.guild.members.me?.voice?.channel) {
        interaction.client.distube.voices.leave(interaction.guildId);
        const exitEmbed = new EmbedBuilder()
          .setColor(0xED4245)
          .setDescription(`⏹️ Bot keluar dari voice channel.`);
        return interaction.reply({ embeds: [exitEmbed] });
      }
      return interaction.reply({ content: '❌ Bot sedang tidak memutar musik!', ephemeral: true });
    }

    await queue.stop();

    const stopEmbed = new EmbedBuilder()
      .setColor(0xED4245)
      .setDescription(
        `⏹️ Pemutaran musik dihentikan oleh <@${interaction.user.id}>.` +
        (has247
          ? '\n> *(Bot tetap standby di voice channel karena mode 24/7 aktif)*'
          : '\n> *(Antrean dibersihkan dan bot keluar dari voice channel)*')
      );

    if (!has247) {
      interaction.client.distube.voices.leave(interaction.guildId);
    }

    await interaction.reply({ embeds: [stopEmbed] });
  },
};
