const {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');
const {
  THEMES,
  createSession,
  buildMessageEmbed,
  buildReplyButton,
} = require('../../utils/anonymousManager');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('secretmsg')
    .setDescription('Kirim pesan rahasia anonim dengan tema, foto, self-destruct, dan fitur balas rahasia')
    .addUserOption((option) =>
      option
        .setName('target')
        .setDescription('Pilih pengguna yang ingin kamu kirimi pesan rahasia')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('pesan')
        .setDescription('Isi pesan rahasia yang ingin kamu sampaikan')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('tema')
        .setDescription('Pilih tema desain kartu pesan rahasia')
        .setRequired(false)
        .addChoices(
          { name: '💌 Klasik (Default)', value: 'classic' },
          { name: '💖 Romantis / Crush (Pengakuan Rasa)', value: 'love' },
          { name: '🎂 Ulang Tahun (Ucapan Selamat)', value: 'birthday' },
          { name: '☕ Semangat Sahabat (Apresiasi & Motivasi)', value: 'friendship' },
          { name: '👻 Super Rahasia / Misterius (Dark Secret)', value: 'mystery' }
        )
    )
    .addIntegerOption((option) =>
      option
        .setName('hancur_dalam')
        .setDescription('Pesan akan otomatis hancur/terhapus setelah waktu ini')
        .setRequired(false)
        .addChoices(
          { name: '💥 1 Menit', value: 60 },
          { name: '💥 5 Menit', value: 300 },
          { name: '💥 10 Menit', value: 600 },
          { name: '💥 1 Jam', value: 3600 }
        )
    )
    .addStringOption((option) =>
      option
        .setName('gambar')
        .setDescription('URL gambar atau GIF rahasia yang ingin dilampirkan (http/https)')
        .setRequired(false)
    )
    .addIntegerOption((option) =>
      option
        .setName('tunda_menit')
        .setDescription('Jadwalkan pengiriman pesan setelah X menit (contoh: 5 untuk 5 menit lagi)')
        .setMinValue(1)
        .setMaxValue(1440)
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('mode')
        .setDescription('Pilih tujuan pengiriman')
        .setRequired(false)
        .addChoices(
          { name: '📥 DM Pribadi (Direct Message ke target)', value: 'dm' },
          { name: '📢 Channel Server (Menfess di channel ini)', value: 'channel' }
        )
    ),

  async execute(interaction) {
    // Balas secara privat (ephemeral) agar tidak ada yang tahu di server
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const target = interaction.options.getUser('target');
    const messageContent = interaction.options.getString('pesan');
    const themeKey = interaction.options.getString('tema') || 'classic';
    const selfDestruct = interaction.options.getInteger('hancur_dalam');
    const imageUrl = interaction.options.getString('gambar');
    const delayMinutes = interaction.options.getInteger('tunda_menit');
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

    // Validasi URL gambar jika ada
    if (imageUrl && !imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
      return interaction.editReply({
        content: '⚠️ Link gambar harus diawali dengan `http://` atau `https://`!',
      });
    }

    const guildName = interaction.guild ? interaction.guild.name : 'Server Discord';

    // Fungsi inti pengiriman pesan
    const deliverMessage = async (isScheduled = false) => {
      try {
        const embed = buildMessageEmbed({
          message: messageContent,
          themeKey,
          guildName,
          imageUrl,
          selfDestructSeconds: selfDestruct,
        });

        if (mode === 'channel') {
          const channelMessage = await interaction.channel.send({
            content: `📢 Ada pesan rahasia masuk untuk <@${target.id}>!`,
            embeds: [embed],
          });

          // Fitur Self-Destruct di channel
          if (selfDestruct && selfDestruct > 0) {
            setTimeout(async () => {
              try {
                const expiredEmbed = new EmbedBuilder()
                  .setColor(0x2B2D31)
                  .setTitle('💥 Pesan Ini Telah Hancur Otomatis')
                  .setDescription('*Isi pesan rahasia ini telah dihancurkan demi menjaga privasi.*')
                  .setTimestamp();
                await channelMessage.edit({ content: `📢 Pesan untuk <@${target.id}>:`, embeds: [expiredEmbed] });
              } catch (e) {
                // Diabaikan jika pesan sudah dihapus manual
              }
            }, selfDestruct * 1000);
          }
          return;
        }

        // Mode DM Pribadi dengan Tombol Balas Anonim
        const session = createSession({
          creatorId: interaction.user.id,
          targetId: target.id,
          targetName: target.tag || target.username,
          themeKey,
          lastMessage: messageContent,
          guildName,
        });

        const replyButton = buildReplyButton(session.id);

        const dmMessage = await target.send({
          embeds: [embed],
          components: [replyButton],
        });

        // Fitur Self-Destruct di DM
        if (selfDestruct && selfDestruct > 0) {
          setTimeout(async () => {
            try {
              const expiredEmbed = new EmbedBuilder()
                .setColor(0x2B2D31)
                .setTitle('💥 Pesan Ini Telah Hancur Otomatis')
                .setDescription('*Isi pesan rahasia ini telah dihancurkan otomatis demi privasi.*')
                .setFooter({ text: 'Self-Destruct Activated' })
                .setTimestamp();
              await dmMessage.edit({ embeds: [expiredEmbed], components: [] });
            } catch (e) {
              // Diabaikan jika pesan sudah terhapus
            }
          }, selfDestruct * 1000);
        }
      } catch (error) {
        console.error('Error saat deliverMessage secretmsg:', error);
        if (isScheduled && error.code === 50007) {
          try {
            await interaction.user.send(
              `❌ Gagal mengirim pesan rahasia terjadwal ke DM **${target.tag}**. Pengguna tersebut mematikan fitur DM dari server ini. Coba gunakan opsi \`mode: Channel Server (Menfess)\`.`
            );
          } catch (e) {}
        }
        if (!isScheduled) {
          throw error;
        }
      }
    };

    // 1. Pengiriman Terjadwal
    if (delayMinutes && delayMinutes > 0) {
      const scheduledTime = Math.floor(Date.now() / 1000) + delayMinutes * 60;
      setTimeout(deliverMessage, delayMinutes * 60 * 1000);

      return interaction.editReply({
        content:
          `⏰ **Pesan Rahasiamu Telah Dijadwalkan!**\n\n` +
          `• **Target:** ${target.tag}\n` +
          `• **Waktu Pengiriman:** <t:${scheduledTime}:R> (<t:${scheduledTime}:F>)\n` +
          `• **Tema:** ${THEMES[themeKey]?.name || 'Klasik'}\n` +
          `• **Mode:** ${mode === 'dm' ? '📥 DM Pribadi' : '📢 Channel Server'}\n` +
          (selfDestruct ? `• **Self-Destruct:** Aktif (${selfDestruct / 60} menit setelah terkirim)\n` : '') +
          `🔒 *Identitasmu 100% aman dan dirahasiakan.*`,
      });
    }

    // 2. Pengiriman Langsung (Instan)
    try {
      await deliverMessage();

      let infoText =
        `✅ **Pesan Rahasiamu Berhasil Terkirim!**\n\n` +
        `• **Target:** ${target.tag}\n` +
        `• **Tujuan:** ${mode === 'dm' ? '📥 DM Pribadi (Target bisa membalas secara anonim via tombol!)' : '📢 Channel Server'}\n` +
        `• **Tema:** ${THEMES[themeKey]?.name || 'Klasik'}\n`;

      if (selfDestruct) {
        infoText += `• **Self-Destruct:** 💥 Pesan akan hancur otomatis dalam ${selfDestruct >= 3600 ? `${selfDestruct / 3600} jam` : `${selfDestruct / 60} menit`}.\n`;
      }
      if (imageUrl) {
        infoText += `• **Lampiran:** 🖼️ Gambar/GIF berhasil disertakan.\n`;
      }

      infoText += `\n🔒 *Identitasmu 100% aman dan dirahasiakan oleh GodzTech.*`;

      await interaction.editReply({ content: infoText });
    } catch (error) {
      if (error.code === 50007) {
        return interaction.editReply({
          content:
            `❌ Gagal mengirim ke DM **${target.tag}**.\n` +
            `Pengguna tersebut mematikan fitur Direct Message (DM) dari server ini.\n` +
            `💡 Kamu bisa menggunakan opsi **mode: "Channel Server (Menfess)"**.`,
        });
      }

      await interaction.editReply({
        content: `❌ Terjadi kesalahan: \`${error.message}\``,
      });
    }
  },
};
