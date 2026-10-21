const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('server')
    .setDescription('Menampilkan informasi server saat ini'),
  async execute(interaction) {
    const { guild } = interaction;
    if (!guild) {
      return interaction.reply({ content: 'Perintah ini hanya bisa digunakan di dalam server!', ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setTitle(`🏰 Informasi Server: ${guild.name}`)
      .setThumbnail(guild.iconURL({ dynamic: true }) || null)
      .setColor(0x5865F2)
      .addFields(
        { name: '🆔 Server ID', value: guild.id, inline: true },
        { name: '👑 Pemilik Server', value: `<@${guild.ownerId}>`, inline: true },
        { name: '👥 Total Member', value: `${guild.memberCount}`, inline: true },
        { name: '📅 Dibuat Pada', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: false }
      )
      .setFooter({ text: `Diminta oleh ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
