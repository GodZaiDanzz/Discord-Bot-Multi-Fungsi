const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('secretmsg')
    .setDescription('Kirim pesan rahasia anonim ke seseorang tanpa mereka tahu siapa pengirim aslinya')
    .addUserOption((option) =>
      option
        .setName('target')
        .setDescription('Pilih orang yang ingin kamu kirimi pesan rahasia')
        .setRequired(true)
    ),
  data: new SlashCommandBuilder()
    .setName('secretmsg')
    .setDescription('Kirim pesan rahasia anonim ke seseorang tanpa mereka mengetahui pengirim aslinya')
    .addUserOption((option) =>
      option
        .setName('target')
        .setDescription('Pilih pengguna yang ingin dikirimi pesan rahasia')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('pesan')
        .setDescription('Isi pesan rahasia yang ingin disampaikan')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('mode')
        .setDescription('Pilih cara pengiriman pesan')
        .setRequired(false)
        .addChoices(
          { name: '📥 DM Pribadi (Direct Message ke target)', value: 'dm' },
          { name: '📢 Channel Server (Menfess di channel ini)', value: 'channel' }
        )
    ),
  async execute(interaction) {
    // Balas secara privat (ephemeral) agar tidak ada orang lain di server yang tahu
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const target = interaction.options.getUser('target');
    const messageContent = interaction.options.getString('pesan');
    const mode = interaction.options.getString('mode') || 'dm';

    if (target.bot) {
      return interaction.editReply({
        content: '⚠️ Kamu tidak bisa mengirimkan pesan rahasia kepada bot!',
      });
    }

    if (target.id === interaction.user.id) {
      return interaction.editReply({
        content: '⚠️ Kamu tidak bisa mengirimkan pesan rahasia kepada dirimu sendiri!',
      });
    }

    if (mode === 'channel') {
      const channelEmbed = new EmbedBuilder()
        .setColor(0xFF69B4)
        .setTitle('💌 Pesan Rahasia Anonim (Menfess)')
        .setDescription(`Untuk <@${target.id}>:\n\n> "${messageContent}"`)
        .addFields(
          { name: '🕵️ Pengirim', value: '*Identitas disembunyikan (Anonim)*', inline: true },
          { name: '📅 Waktu', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: 'Diteruskan secara otomatis oleh GodzTech' })
        .setTimestamp();

      await interaction.channel.send({
        content: `📢 Ada pesan rahasia masuk untuk <@${target.id}>!`,
        embeds: [channelEmbed],
      });

      return interaction.editReply({
        content: `✅ Pesan rahasiamu berhasil dikirimkan ke channel ini secara **anonim** untuk **${target.tag}**!`,
      });
    }

    // Default: Mode DM Pribadi
    const dmEmbed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('💌 Kamu Menerima Pesan Rahasia Anonim!')
      .setDescription(`Seseorang mengirimkan pesan rahasia untukmu:\n\n> "${messageContent}"`)
      .addFields(
        {
          name: '🏰 Dari Server',
          value: interaction.guild ? interaction.guild.name : 'Server Bersama',
          inline: true,
        },
        {
          name: '🕵️ Identitas Pengirim',
          value: '*Pengirim memilih untuk merahasiakan identitasnya (Anonim).*',
          inline: true,
        }
      )
      .setFooter({ text: 'Pesan rahasia ini diteruskan secara otomatis oleh GodzTech' })
      .setTimestamp();

    try {
      await target.send({ embeds: [dmEmbed] });

      await interaction.editReply({
        content: `✅ Pesan rahasiamu berhasil dikirim langsung ke **DM pribadi ${target.tag}**!\n🔒 Identitasmu 100% aman dan dirahasiakan oleh bot.`,
      });
    } catch (error) {
      console.error('Gagal mengirim DM rahasia:', error);

      if (error.code === 50007) {
        return interaction.editReply({
          content:
            `❌ Gagal mengirim ke DM **${target.tag}**.\n` +
            `Pengguna tersebut mematikan fitur Direct Message (DM) dari server ini atau memblokir DM non-teman.\n\n` +
            `💡 **Tips**: Kamu bisa mencoba mengirimkan pesan menggunakan opsi **mode: "Channel Server (Menfess)"**.`,
        });
      }

      await interaction.editReply({
        content: `❌ Terjadi kesalahan saat mengirim pesan: \`${error.message}\``,
      });
    }
  },
};
