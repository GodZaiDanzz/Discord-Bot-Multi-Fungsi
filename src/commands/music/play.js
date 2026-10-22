const { SlashCommandBuilder } = require('discord.js');
const { searchDeezerTrack } = require('../../utils/deezerSearch');
const { searchSpotifyTrack } = require('../../utils/spotifySearch');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Memutar musik dengan prioritas Deezer -> Spotify -> SoundCloud')
    .addStringOption((option) =>
      option
        .setName('query')
        .setDescription('Judul lagu atau link musik (Deezer, Spotify, SoundCloud, YouTube, dll.)')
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
      // Prioritas 1: Jika pencarian teks, cek referensi resmi dari Deezer (kaya Jockie Music)
      let queryToPlay = query;
      if (!query.startsWith('http')) {
        const deezerUrl = await searchDeezerTrack(query);
        if (deezerUrl) {
          queryToPlay = deezerUrl;
        } else {
          // Prioritas 2: Fallback ke Spotify jika Deezer tidak menemukan
          const spotifyUrl = await searchSpotifyTrack(query);
          if (spotifyUrl) {
            queryToPlay = spotifyUrl;
          }
        }
      }

      await interaction.client.distube.play(voiceChannel, queryToPlay, {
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
