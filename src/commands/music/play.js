const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Memutar musik dari YouTube, Spotify, SoundCloud, Deezer, atau Link Langsung')
    .addStringOption((option) =>
      option
        .setName('query')
        .setDescription('Judul lagu atau link musik (YouTube, Spotify, SoundCloud, dll.)')
        .setRequired(true)
    ),
  async execute(interaction) {
    // Tanggapi interaksi segera agar tidak terkena batas waktu 3 detik Discord
    await interaction.deferReply();

    const voiceChannel = interaction.member.voice?.channel;
    if (!voiceChannel) {
      return interaction.editReply({
        content: '⚠️ Kamu harus bergabung ke dalam voice channel terlebih dahulu!',
      });
    }

    const botVoiceChannel = interaction.guild.members.me?.voice?.channel;
    if (botVoiceChannel && botVoiceChannel.id !== voiceChannel.id) {
      return interaction.editReply({
        content: `⚠️ Bot sedang memutar musik di channel **${botVoiceChannel.name}**!`,
      });
    }

    const query = interaction.options.getString('query');

    try {
      await interaction.client.distube.play(voiceChannel, query, {
        textChannel: interaction.channel,
        member: interaction.member,
      });

      await interaction.editReply(`🔍 Memproses lagu: **${query}**`);
      setTimeout(() => interaction.deleteReply().catch(() => null), 3500);
    } catch (error) {
      console.error('Error saat menjalankan /play:', error);
      await interaction.editReply(`❌ Gagal memutar lagu: \`${error.message}\``);
    }
  },
};
