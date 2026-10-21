const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Menampilkan detail lagu yang sedang diputar saat ini'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue || !queue.songs || queue.songs.length === 0) {
      return interaction.reply({ content: '❌ Tidak ada lagu yang sedang diputar saat ini!', ephemeral: true });
    }

    await interaction.deferReply();

    const song = queue.songs[0];

    // Buat visual progress bar
    const total = song.duration;
    const current = queue.currentTime;
    const size = 15;
    const progress = Math.round((size * current) / (total || 1));
    const emptyProgress = size - progress;
    const progressText = '▬'.repeat(Math.max(0, progress - 1)) + '🔘' + '▬'.repeat(Math.max(0, emptyProgress));

    const embed = new EmbedBuilder()
      .setTitle('🎵 Sedang Diputar Saat Ini')
      .setDescription(`[**${song.name}**](${song.url})\n\n\`${queue.formattedCurrentTime}\` ${progressText} \`${song.formattedDuration}\``)
      .setThumbnail(song.thumbnail || null)
      .setColor(0x5865F2)
      .addFields(
        { name: '👤 Diminta oleh', value: `${song.user}`, inline: true },
        { name: '📡 Artis / Platform', value: song.uploader?.name || song.source || 'Tidak diketahui', inline: true },
        { name: '🔊 Volume', value: `${queue.volume}%`, inline: true }
      )
      .setFooter({ text: `Status: ${queue.paused ? 'Dijeda ⏸️' : 'Memutar ▶️'}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};
