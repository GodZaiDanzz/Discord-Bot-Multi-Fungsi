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
    const voiceChannel = interaction.member.voice.channel;
    if (!voiceChannel) {
      return interaction.reply({
        content: '⚠️ Kamu harus bergabung ke dalam voice channel terlebih dahulu!',
        ephemeral: true,
      });
    }

    const botVoiceChannel = interaction.guild.members.me?.voice.channel;
    if (botVoiceChannel && botVoiceChannel.id !== voiceChannel.id) {
      return interaction.reply({
        content: `⚠️ Bot sedang memutar musik di channel **${botVoiceChannel.name}**!`,
        ephemeral: true,
      });
    }

    const query = interaction.options.getString('query');
    await interaction.deferReply();

    try {
      await interaction.client.distube.play(voiceChannel, query, {
        textChannel: interaction.channel,
        member: interaction.member,
      });

      await interaction.editReply(`🔍 Mencari dan memproses: **${query}**`);
    } catch (error) {
      console.error('Error saat menjalankan /play:', error);
      await interaction.editReply(`❌ Gagal memutar lagu: \`${error.message}\``);
    }
  },
};
