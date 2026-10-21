const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Melihat daftar antrean lagu saat ini'),
  async execute(interaction) {
    const queue = interaction.client.distube.getQueue(interaction.guildId);

    if (!queue || !queue.songs || queue.songs.length === 0) {
      return interaction.reply({ content: '❌ Antrean lagu saat ini sedang kosong!', ephemeral: true });
    }

    const currentSong = queue.songs[0];
    const upcomingSongs = queue.songs.slice(1, 11);

    let description = `▶️ **Sedang Diputar:**\n[${currentSong.name}](${currentSong.url}) - \`${currentSong.formattedDuration}\` (Diminta oleh: ${currentSong.user})\n\n`;

    if (upcomingSongs.length > 0) {
      description += '📑 **Antrean Berikutnya:**\n';
      description += upcomingSongs
        .map((song, index) => `**${index + 1}.** [${song.name}](${song.url}) - \`${song.formattedDuration}\` | ${song.user}`)
        .join('\n');

      if (queue.songs.length > 11) {
        description += `\n*...dan ${queue.songs.length - 11} lagu lainnya.*`;
      }
    } else {
      description += '📑 *Tidak ada lagu berikutnya dalam antrean.*';
    }

    const embed = new EmbedBuilder()
      .setTitle(`🎵 Antrean Musik: ${interaction.guild.name}`)
      .setColor(0x5865F2)
      .setDescription(description)
      .addFields(
        { name: '📊 Total Lagu', value: `${queue.songs.length}`, inline: true },
        { name: '⏱️ Total Durasi', value: `\`${queue.formattedDuration}\``, inline: true },
        { name: '🔊 Volume', value: `${queue.volume}%`, inline: true }
      )
      .setFooter({ text: `Diminta oleh ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
