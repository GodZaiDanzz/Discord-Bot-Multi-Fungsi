const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const {
  isOwner,
  getStatus,
  addPremium,
  removePremium,
  getPremiumList,
  OWNER_ID,
} = require('../../utils/premiumManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('premium')
    .setDescription('Informasi dan manajemen status Premium Bot')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('status')
        .setDescription('Cek status lisensi Premium kamu dan server saat ini')
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('add')
        .setDescription('Menambahkan status Premium ke user atau server (Khusus Owner Bot)')
        .addUserOption((option) =>
          option
            .setName('target')
            .setDescription('Pengguna yang ingin diberikan status Premium')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('tipe')
            .setDescription('Tipe lisensi yang diberikan')
            .setRequired(false)
            .addChoices(
              { name: 'Pengguna (User)', value: 'user' },
              { name: 'Server Saat Ini (Guild)', value: 'guild' }
            )
        )
        .addIntegerOption((option) =>
          option
            .setName('durasi_hari')
            .setDescription('Jumlah hari aktif (kosongkan untuk Permanen / Seumur Hidup)')
            .setRequired(false)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('remove')
        .setDescription('Menghapus status Premium dari user atau server (Khusus Owner Bot)')
        .addUserOption((option) =>
          option
            .setName('target')
            .setDescription('Pengguna yang ingin dicabut status Premium-nya')
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('tipe')
            .setDescription('Tipe lisensi yang dicabut')
            .setRequired(false)
            .addChoices(
              { name: 'Pengguna (User)', value: 'user' },
              { name: 'Server Saat Ini (Guild)', value: 'guild' }
            )
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('list')
        .setDescription('Melihat seluruh daftar member dan server Premium (Khusus Owner Bot)')
    ),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const userIsOwner = isOwner(userId);

    // Subcommand: status (Bisa dicek oleh siapapun)
    if (subcommand === 'status') {
      const status = getStatus(userId, guildId);

      const embed = new EmbedBuilder()
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setTimestamp();

      if (status.isOwner) {
        embed
          .setColor(0xFEE75C) // Emas
          .setTitle('👑 Status Akun: Bot Owner (Full Access)')
          .setDescription(
            `Halo <@${userId}>! Anda terdaftar sebagai **Pemilik Utama Bot** (\`${OWNER_ID}\`).\n\n` +
            `Anda memiliki **Full Access Seumur Hidup** untuk seluruh fitur tanpa batasan apapun.`
          )
          .addFields(
            { name: '🛡️ Tingkat Izin', value: '`OWNER / SUPERADMIN`', inline: true },
            { name: '📻 Standby Voice 24/7', value: '`Aktif (Bisa di semua server)`', inline: true },
            { name: '⏳ Masa Berlaku', value: '`Permanen / Seumur Hidup`', inline: true },
            {
              name: '⚙️ Perintah Khusus Owner',
              value: '• `/premium add <target> [durasi]` - Berikan akses Premium ke teman atau server.\n• `/premium remove <target>` - Cabut akses Premium.\n• `/premium list` - Pantau seluruh pengguna Premium.',
              inline: false,
            }
          );
      } else if (status.userPremium || status.guildPremium) {
        const expStr = status.userData?.expiresAt
          ? `<t:${Math.floor(new Date(status.userData.expiresAt).getTime() / 1000)}:R>`
          : '`Permanen / Seumur Hidup`';

        embed
          .setColor(0x00FF88) // Hijau Neon
          .setTitle('⭐ Status Akun: Premium Member')
          .setDescription(`Selamat <@${userId}>! Akun Anda atau server ini memiliki lisensi **Premium aktif**.`)
          .addFields(
            { name: '🎖️ Status Pengguna', value: status.userPremium ? '`Aktif ⭐`' : '`Free`', inline: true },
            { name: '🏰 Status Server', value: status.guildPremium ? '`Premium 🏰`' : '`Standard`', inline: true },
            { name: '⏳ Masa Berlaku', value: expStr, inline: true },
            {
              name: '✨ Keuntungan Premium yang Aktif:',
              value: '• 📻 **Standby Voice 24/7** (`/247`) - Bot tidak akan pernah keluar dari voice channel walau kosong!\n• ⚡ **Bypass Cooldown & Limit** antrean musik.',
              inline: false,
            }
          );
      } else {
        embed
          .setColor(0x5865F2) // Blurple
          .setTitle('🆓 Status Akun: Pengguna Standar (Free)')
          .setDescription(`Halo <@${userId}>, saat ini kamu terdaftar sebagai pengguna gratis.`)
          .addFields(
            { name: '🎖️ Status Akun', value: '`Free Tier`', inline: true },
            { name: '📻 Akses Standby 24/7', value: '`Terkunci (Khusus Premium)`', inline: true },
            {
              name: '💎 Keuntungan Menjadi Premium:',
              value: '• **Standby Voice 24/7:** Bot tetap nongkrong di voice channel servermu tanpa batas waktu.\n• Suara jernih prioritas tanpa auto-disconnect.',
              inline: false,
            },
            {
              name: '👑 Hubungi Pemilik Bot:',
              value: `Untuk aktivasi lisensi Premium, kamu bisa menghubungi Owner Bot: <@${OWNER_ID}> (ID: \`${OWNER_ID}\`).`,
              inline: false,
            }
          );
      }

      return interaction.reply({ embeds: [embed] });
    }

    // Perintah Manajemen Khusus Owner: add, remove, list
    if (!userIsOwner) {
      return interaction.reply({
        content: `⛔ **Akses Ditolak!** Hanya Pemilik Bot (<@${OWNER_ID}>) yang dapat mengelola lisensi Premium.`,
        ephemeral: true,
      });
    }

    if (subcommand === 'add') {
      const targetUser = interaction.options.getUser('target');
      const tipe = interaction.options.getString('tipe') || 'user';
      const durasiHari = interaction.options.getInteger('durasi_hari');

      const targetId = tipe === 'guild' ? guildId : targetUser.id;
      const targetName = tipe === 'guild' ? interaction.guild.name : targetUser.tag;

      const record = addPremium(targetId, tipe, durasiHari, userId);

      const expText = record.expiresAt
        ? `<t:${Math.floor(new Date(record.expiresAt).getTime() / 1000)}:F> (<t:${Math.floor(new Date(record.expiresAt).getTime() / 1000)}:R>)`
        : '`Permanen / Seumur Hidup`';

      const embed = new EmbedBuilder()
        .setColor(0x00FF88)
        .setTitle('✅ Lisensi Premium Berhasil Ditambahkan!')
        .setDescription(`Berhasil memberikan hak akses Premium kepada **${targetName}**.`)
        .addFields(
          { name: '🎯 Target', value: tipe === 'guild' ? `Server \`${targetName}\`` : `<@${targetUser.id}> (\`${targetUser.id}\`)`, inline: true },
          { name: '📂 Tipe', value: tipe === 'guild' ? '`Server (Guild)`' : '`Pengguna (User)`', inline: true },
          { name: '⏳ Masa Berlaku', value: expText, inline: false }
        )
        .setFooter({ text: `Diberikan oleh Bot Owner: ${interaction.user.tag}` })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    if (subcommand === 'remove') {
      const targetUser = interaction.options.getUser('target');
      const tipe = interaction.options.getString('tipe') || 'user';
      const targetId = tipe === 'guild' ? guildId : targetUser.id;
      const targetName = tipe === 'guild' ? interaction.guild.name : targetUser.tag;

      if (targetId === OWNER_ID) {
        return interaction.reply({
          content: '⚠️ Tidak dapat menghapus lisensi Bot Owner!',
          ephemeral: true,
        });
      }

      const success = removePremium(targetId, tipe);

      if (success) {
        return interaction.reply({
          content: `✅ Status Premium untuk **${targetName}** (${tipe}) telah berhasil dihapus.`,
        });
      } else {
        return interaction.reply({
          content: `⚠️ Target **${targetName}** tidak ditemukan dalam daftar Premium aktif.`,
          ephemeral: true,
        });
      }
    }

    if (subcommand === 'list') {
      const list = getPremiumList();
      const userEntries = Object.entries(list.users);
      const guildEntries = Object.entries(list.guilds);

      const userListStr = userEntries.length
        ? userEntries
            .map(([id, data]) => {
              const badge = data.isOwner ? '👑 [OWNER]' : '⭐';
              const exp = data.expiresAt
                ? `(Sampai: <t:${Math.floor(new Date(data.expiresAt).getTime() / 1000)}:d>)`
                : '(Permanen)';
              return `• ${badge} <@${id}> - \`${id}\` ${exp}`;
            })
            .join('\n')
        : 'Tidak ada user premium.';

      const guildListStr = guildEntries.length
        ? guildEntries
            .map(([id, data]) => {
              const exp = data.expiresAt
                ? `(Sampai: <t:${Math.floor(new Date(data.expiresAt).getTime() / 1000)}:d>)`
                : '(Permanen)';
              return `• 🏰 Server ID: \`${id}\` ${exp}`;
            })
            .join('\n')
        : 'Tidak ada server premium.';

      const embed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setTitle('📋 Daftar Lisensi Premium Aktif')
        .addFields(
          { name: `👤 Pengguna Premium (${userEntries.length})`, value: userListStr, inline: false },
          { name: `🏰 Server Premium (${guildEntries.length})`, value: guildListStr, inline: false }
        )
        .setFooter({ text: 'Gunakan /premium add atau /premium remove untuk mengelola' })
        .setTimestamp();

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
