const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} = require('discord.js');
const crypto = require('crypto');

const THEMES = {
  classic: {
    name: 'Klasik 💌',
    color: 0x5865F2,
    title: '💌 Pesan Rahasia Anonim',
    badge: '💌',
  },
  love: {
    name: 'Romantis / Crush 💖',
    color: 0xFF69B4,
    title: '💖 Surat Cinta / Pengakuan Rahasia',
    badge: '💖',
  },
  birthday: {
    name: 'Ulang Tahun 🎂',
    color: 0xFFD700,
    title: '🎂 Ucapan Ulang Tahun Rahasia',
    badge: '🎂',
  },
  friendship: {
    name: 'Semangat Sahabat ☕',
    color: 0x00BFFF,
    title: '☕ Pesan Semangat & Apresiasi',
    badge: '☕',
  },
  mystery: {
    name: 'Super Rahasia 👻',
    color: 0x2B2D31,
    title: '👻 Pesan Super Rahasia',
    badge: '👻',
  },
};

// Menyimpan sesi obrolan anonim untuk fitur balas anonim
// sessionId -> { id, senderId, receiverId, themeKey, lastMessage, guildName }
const activeSessions = new Map();

function createSession(senderId, receiverId, themeKey, lastMessage, guildName) {
  const sessionId = crypto.randomBytes(6).toString('hex');
  const session = {
    id: sessionId,
    senderId,
    receiverId,
    themeKey: THEMES[themeKey] ? themeKey : 'classic',
    lastMessage,
    guildName: guildName || 'Discord Server',
    createdAt: Date.now(),
  };
  activeSessions.set(sessionId, session);

  // Bersihkan sesi lama setelah 7 hari
  setTimeout(() => {
    activeSessions.delete(sessionId);
  }, 7 * 24 * 60 * 60 * 1000);

  return session;
}

function buildMessageEmbed({
  message,
  themeKey = 'classic',
  guildName,
  imageUrl,
  selfDestructSeconds,
  isReply = false,
  originalSnippet,
}) {
  const theme = THEMES[themeKey] || THEMES.classic;

  const embed = new EmbedBuilder()
    .setColor(theme.color)
    .setTitle(isReply ? `💬 Balasan Pesan Rahasia Anonim` : `${theme.title}`)
    .setDescription(`> "${message}"`)
    .addFields(
      {
        name: '🏰 Dari Server',
        value: guildName || 'Server Bersama',
        inline: true,
      },
      {
        name: '🕵️ Identitas Pengirim',
        value: '*Dirahasiakan (100% Anonim)*',
        inline: true,
      }
    )
    .setFooter({ text: 'Diteruskan secara otomatis oleh GodzTech • Privasi Terjamin' })
    .setTimestamp();

  if (isReply && originalSnippet) {
    embed.addFields({
      name: '↩️ Membalas Pesan Sebelumnya',
      value: `*${originalSnippet.length > 100 ? originalSnippet.slice(0, 97) + '...' : originalSnippet}*`,
      inline: false,
    });
  }

  if (selfDestructSeconds && selfDestructSeconds > 0) {
    const expireTimestamp = Math.floor(Date.now() / 1000) + selfDestructSeconds;
    embed.addFields({
      name: '💣 Self-Destruct Timer',
      value: `⚠️ *Pesan ini akan otomatis hancur <t:${expireTimestamp}:R>!*`,
      inline: false,
    });
  }

  if (imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://'))) {
    embed.setImage(imageUrl);
  }

  return embed;
}

function buildReplyButton(sessionId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`reply_anon_${sessionId}`)
      .setLabel('💬 Balas Pesan (Anonim)')
      .setStyle(ButtonStyle.Primary)
  );
}

// Handler interaksi untuk tombol dan modal balas pesan anonim
async function handleAnonymousInteraction(interaction) {
  // 1. Klik Tombol "Balas Pesan"
  if (interaction.isButton() && interaction.customId.startsWith('reply_anon_')) {
    const sessionId = interaction.customId.replace('reply_anon_', '');
    const session = activeSessions.get(sessionId);

    if (!session) {
      return interaction.reply({
        content: '⚠️ Sesi pesan rahasia ini sudah kedaluwarsa atau tidak ditemukan.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // Tampilkan Modal Formulir Balasan
    const modal = new ModalBuilder()
      .setCustomId(`modal_anon_reply_${sessionId}`)
      .setTitle('Balas Pesan Rahasia (Anonim)');

    const replyInput = new TextInputBuilder()
      .setCustomId('reply_text')
      .setLabel('Tulis balasanmu (identitasmu tetap anonim):')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('Tulis pesan balasan di sini...')
      .setMaxLength(1000)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(replyInput));
    return interaction.showModal(modal);
  }

  // 2. Submit Modal Balasan
  if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_anon_reply_')) {
    const sessionId = interaction.customId.replace('modal_anon_reply_', '');
    const session = activeSessions.get(sessionId);

    if (!session) {
      return interaction.reply({
        content: '⚠️ Sesi pesan rahasia ini sudah kedaluwarsa.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const replyText = interaction.fields.getTextInputValue('reply_text');

    // Tentukan siapa penerima balasan (si pengirim sebelumnya)
    const targetUserId = interaction.user.id === session.senderId ? session.receiverId : session.senderId;

    try {
      const targetUser = await interaction.client.users.fetch(targetUserId);

      // Buat sesi lanjutan untuk balasan berikutnya
      const nextSession = createSession(
        interaction.user.id,
        targetUserId,
        session.themeKey,
        replyText,
        session.guildName
      );

      const embed = buildMessageEmbed({
        message: replyText,
        themeKey: session.themeKey,
        guildName: session.guildName,
        isReply: true,
        originalSnippet: session.lastMessage,
      });

      const button = buildReplyButton(nextSession.id);

      await targetUser.send({
        embeds: [embed],
        components: [button],
      });

      await interaction.editReply({
        content: '✅ Balasan rahasiamu berhasil dikirimkan secara **anonim**! Percakapan rahasia tetap aman.',
      });
    } catch (error) {
      console.error('Error saat meneruskan balasan anonim:', error);
      await interaction.editReply({
        content: `❌ Gagal mengirimkan balasan: Pengguna mungkin memblokir DM atau mematikan pesan langsung.`,
      });
    }
  }
}

module.exports = {
  THEMES,
  createSession,
  buildMessageEmbed,
  buildReplyButton,
  handleAnonymousInteraction,
};
