const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  EmbedBuilder,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Menghapus 1 sampai 100 pesan sekaligus dari channel ini (Khusus Admin / Mod)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((option) =>
      option
        .setName('jumlah')
        .setDescription('Jumlah pesan yang ingin dihapus (1 - 100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption((option) =>
      option
        .setName('target')
        .setDescription('Hanya hapus pesan yang dikirim oleh pengguna tertentu (opsional)')
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Periksa izin member
    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.editReply({
        content: '⚠️ Kamu tidak memiliki izin `Manage Messages` untuk menggunakan perintah ini!',
      });
    }

    // Periksa izin bot
    const botMember = interaction.guild.members.me;
    if (!botMember.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.editReply({
        content: '⚠️ Bot tidak memiliki izin `Manage Messages` di server ini!',
      });
    }

    const amount = interaction.options.getInteger('jumlah');
    const targetUser = interaction.options.getUser('target');

    try {
      let messagesToDelete;

      if (targetUser) {
        // Ambil 100 pesan terakhir dan filter hanya dari target
        const fetchedMessages = await interaction.channel.messages.fetch({ limit: 100 });
        const userMessages = fetchedMessages
          .filter((msg) => msg.author.id === targetUser.id)
          .first(amount);

        if (userMessages.length === 0) {
          return interaction.editReply({
            content: `⚠️ Tidak ditemukan pesan terbaru dari **${targetUser.tag}** dalam 100 pesan terakhir!`,
          });
        }

        messagesToDelete = userMessages;
      } else {
        messagesToDelete = amount;
      }

      // Hapus pesan (filterOld: true mencegah error pesan lebih dari 14 hari)
      const deleted = await interaction.channel.bulkDelete(messagesToDelete, true);

      const embed = new EmbedBuilder()
        .setColor(0x00FF88)
        .setTitle('🧹 Pembersihan Pesan Berhasil')
        .setDescription(
          `Berhasil menghapus **${deleted.size}** pesan dari channel ini!` +
          (targetUser ? `\n👤 Pesan yang dihapus milik: **${targetUser.tag}**` : '')
        )
        .setFooter({ text: `Dibersihkan oleh ${interaction.user.tag}` })
        .setTimestamp();

      if (deleted.size < amount && !targetUser) {
        embed.addFields({
          name: 'ℹ️ Catatan Discord',
          value: 'Pesan yang berusia lebih dari 14 hari tidak dapat dihapus secara massal oleh sistem Discord.',
        });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('Error saat menjalankan /clear:', error);
      await interaction.editReply({
        content: `❌ Gagal menghapus pesan: \`${error.message}\``,
      });
    }
  },
};
