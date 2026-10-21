const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const {
  hasPremiumAccess,
  isOwner,
  is247Enabled,
  set247,
  OWNER_ID,
} = require('../../utils/premiumManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('247')
    .setDescription('Aktifkan atau matikan mode standby 24/7 di voice channel (Fitur Premium & Owner)')
    .addBooleanOption((option) =>
      option
        .setName('status')
        .setDescription('Pilih Aktifkan (True) atau Matikan (False). Kosongkan untuk Toggle.')
        .setRequired(false)
    ),

  async execute(interaction) {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;

    // Cek hak akses Premium atau Owner
    const isUserOwner = isOwner(userId);
    const hasAccess = hasPremiumAccess(userId, guildId);

    if (!hasAccess) {
      const deniedEmbed = new EmbedBuilder()
        .setColor(0xFEE75C) // Emas
        .setTitle('⭐ Fitur Khusus Premium')
        .setDescription(
          'Fitur **Standby 24/7 Voice Channel** hanya tersedia untuk pengguna berstatus **Premium** atau **Bot Owner**.\n\n' +
          'Dengan mengaktifkan fitur ini, bot akan tetap berada di dalam voice channel **tanpa henti 24/7** walaupun tidak ada siapapun di dalamnya, antrean lagu selesai, atau saat bot restart.'
        )
        .addFields(
          {
            name: '👑 Pemilik Bot (Full Access)',
            value: `<@${OWNER_ID}> (ID: \`${OWNER_ID}\`)\n*Memiliki akses penuh seumur hidup tanpa batas.*`,
            inline: false,
          },
          {
            name: '💎 Cara Aktivasi Premium',
            value: 'Silakan hubungi Pemilik Bot untuk meminta akses atau aktivasi lisensi Premium.',
            inline: false,
          }
        )
        .setFooter({ text: 'Gunakan perintah /premium status untuk mengecek status akunmu' })
        .setTimestamp();

      return interaction.reply({ embeds: [deniedEmbed], ephemeral: true });
    }

    // Tentukan apakah aktif atau nonaktif
    const optionStatus = interaction.options.getBoolean('status');
    const currentlyActive = is247Enabled(guildId);
    const targetState = optionStatus !== null ? optionStatus : !currentlyActive;

    if (targetState) {
      // Mengaktifkan 24/7
      const voiceChannel =
        interaction.member.voice?.channel || interaction.guild.members.me?.voice?.channel;

      if (!voiceChannel) {
        return interaction.reply({
          content: '⚠️ Kamu harus bergabung ke dalam voice channel terlebih dahulu untuk mengaktifkan standby 24/7!',
          ephemeral: true,
        });
      }

      await interaction.deferReply();

      // Sambungkan bot ke voice channel jika belum bergabung
      try {
        await interaction.client.distube.voices.join(voiceChannel);
      } catch (err) {
        console.error('[24/7] Gagal bergabung ke voice channel:', err);
      }

      set247(guildId, voiceChannel.id, userId, true);

      const roleBadge = isUserOwner
        ? '👑 Diaktifkan oleh Bot Owner (Full Access)'
        : '⭐ Diaktifkan oleh Member Premium';

      const successEmbed = new EmbedBuilder()
        .setColor(0x00FF88) // Neon Green
        .setTitle('🟢 Mode Standby 24/7 Diaktifkan!')
        .setDescription(
          `Bot sekarang resmi standby di voice channel <#${voiceChannel.id}> secara **non-stop 24/7**!\n\n` +
          `• 🛡️ **Tetap di Voice:** Bot tidak akan keluar meskipun tidak ada siapapun di voice channel.\n` +
          `• 🎵 **Antrean Selesai:** Bot tidak akan disconnect saat musik berhenti atau antrean selesai.\n` +
          `• 🔄 **Auto-Reconnect:** Bot akan otomatis masuk kembali ke channel ini jika bot mengalami restart.`
        )
        .addFields(
          { name: '📍 Voice Channel', value: `<#${voiceChannel.id}> (\`${voiceChannel.name}\`)`, inline: true },
          { name: '👤 Diaktifkan Oleh', value: `<@${userId}>`, inline: true },
          { name: '🎖️ Tingkat Akses', value: isUserOwner ? '`Owner (Full Access)`' : '`Premium User`', inline: true }
        )
        .setFooter({ text: roleBadge })
        .setTimestamp();

      return interaction.editReply({ embeds: [successEmbed] });
    } else {
      // Mematikan 24/7
      set247(guildId, null, userId, false);

      const disableEmbed = new EmbedBuilder()
        .setColor(0xED4245) // Merah
        .setTitle('🔴 Mode Standby 24/7 Dinonaktifkan')
        .setDescription(
          'Mode standby 24/7 telah **dimatikan** di server ini.\n\n' +
          '• Bot sekarang akan otomatis keluar dari voice channel jika channel kosong atau antrean musik telah habis.'
        )
        .setFooter({ text: 'Ketik /247 kapan saja untuk mengaktifkan kembali' })
        .setTimestamp();

      return interaction.reply({ embeds: [disableEmbed] });
    }
  },
};
