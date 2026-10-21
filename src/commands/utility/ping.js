const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Memeriksa latensi dan respon bot'),
  async execute(interaction) {
    const sent = await interaction.reply({ content: '🏓 Menghitung ping...', fetchReply: true });
    const latency = sent.createdTimestamp - interaction.createdTimestamp;
    const apiLatency = Math.round(interaction.client.ws.ping);

    await interaction.editReply(
      `🏓 **Pong!**\n⏱️ Latensi Pesan: \`${latency}ms\`\n🌐 Latensi API Discord: \`${apiLatency}ms\``
    );
  },
};
