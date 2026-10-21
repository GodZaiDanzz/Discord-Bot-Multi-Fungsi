const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('user')
    .setDescription('Menampilkan informasi pengguna Discord')
    .addUserOption((option) =>
      option
        .setName('target')
        .setDescription('Pilih user yang ingin dilihat informasinya (kosongkan untuk diri sendiri)')
        .setRequired(false)
    ),
  async execute(interaction) {
    const targetUser = interaction.options.getUser('target') || interaction.user;
    const member = interaction.guild ? await interaction.guild.members.fetch(targetUser.id).catch(() => null) : null;

    const embed = new EmbedBuilder()
      .setTitle(`👤 Info Pengguna: ${targetUser.username}`)
      .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
      .setColor(0x00FF88)
      .addFields(
        { name: '🆔 User ID', value: targetUser.id, inline: true },
        { name: '🤖 Bot?', value: targetUser.bot ? 'Ya' : 'Tidak', inline: true },
        { name: '📅 Akun Dibuat', value: `<t:${Math.floor(targetUser.createdTimestamp / 1000)}:R>`, inline: false }
      );

    if (member && member.joinedTimestamp) {
      embed.addFields({
        name: '📥 Masuk Server Pada',
        value: `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`,
        inline: false,
      });
    }

    embed.setFooter({ text: `Diminta oleh ${interaction.user.tag}` }).setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
