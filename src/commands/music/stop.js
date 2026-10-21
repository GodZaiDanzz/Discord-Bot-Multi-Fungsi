const { SlashCommandBuilder } = require('discord.js');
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
        return interaction.reply('⏹️ Bot keluar dari voice channel.');
      }
      return interaction.reply({ content: '❌ Bot sedang tidak memutar musik!', ephemeral: true });
    }

    await queue.stop();

    if (has247) {
      await interaction.reply('⏹️ Pemutaran musik dihentikan dan antrean dibersihkan. *(Bot tetap standby di voice channel karena mode 24/7 aktif)*');
    } else {
      interaction.client.distube.voices.leave(interaction.guildId);
      await interaction.reply('⏹️ Pemutaran musik dihentikan, antrean dibersihkan, dan bot keluar dari voice channel.');
    }
  },
};
