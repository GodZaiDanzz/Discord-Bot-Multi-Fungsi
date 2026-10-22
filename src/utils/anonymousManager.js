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

// Sesi percakapan rahasia
// sessionId -> { id, creatorId, targetId, targetName, themeKey, lastMessage, guildName, createdAt, expiresAt }
const activeSessions = new Map();
const MAX_SESSIONS = 2000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

// Pembersihan berkala tanpa membuat ribuan timer aktif di event loop
const sessionCleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [id, s] of activeSessions.entries()) {
    if (s.expiresAt && now > s.expiresAt) {
      activeSessions.delete(id);
    }
  }
}, 3600_000); // Setiap 1 jam
if (sessionCleanupInterval.unref) sessionCleanupInterval.unref();

function getSession(sessionId) {
  const session = activeSessions.get(sessionId);
  if (!session) return null;
  if (session.expiresAt && Date.now() > session.expiresAt) {
    activeSessions.delete(sessionId);
    return null;
  }
  return session;
}

function createSession({ creatorId, targetId, targetName, themeKey, lastMessage, guildName }) {
  // Cegah memory leak jika sesi menumpuk
  if (activeSessions.size >= MAX_SESSIONS) {
    const keysToDelete = Array.from(activeSessions.keys()).slice(0, 200);
    for (const key of keysToDelete) {
      activeSessions.delete(key);
    }
  }

  const sessionId = crypto.randomBytes(6).toString('hex');
  const now = Date.now();
  const session = {
    id: sessionId,
    creatorId,     // Pengirim paling pertama (identitas selalu dilindungi)
    targetId,      // Target yang dikirimi (identitas ditampilkan ke creator saat membalas)
    targetName: targetName || 'Target',
    themeKey: THEMES[themeKey] ? themeKey : 'classic',
    lastMessage,
    guildName: guildName || 'Discord Server',
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  activeSessions.set(sessionId, session);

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
  isReceivingAsCreator = false, // True jika penerima adalah pengirim paling awal
  targetName = 'Target',
}) {
  const theme = THEMES[themeKey] || THEMES.classic;

  let title = theme.title;
  let senderField = {
    name: '🕵️ Identitas Pengirim',
    value: '*Dirahasiakan (100% Anonim)*',
    inline: true,
  };

  if (isReply) {
    if (isReceivingAsCreator) {
      // Pengirim awal menerima balasan dari target -> tampilkan nama target!
      title = `💬 Balasan dari ${targetName}`;
      senderField = {
        name: '👤 Dibalas oleh',
        value: `**${targetName}** *(Target pesan rahasiamu)*`,
        inline: true,
      };
    } else {
      // Target menerima balasan lanjutan dari pengirim awal -> tetap 100% anonim!
      title = `💬 Balasan dari Pengirim Rahasiamu`;
      senderField = {
        name: '🕵️ Identitas Pengirim',
        value: '*Pengirim Rahasiamu (100% Anonim)*',
        inline: true,
      };
    }
  }

  const embed = new EmbedBuilder()
    .setColor(theme.color)
    .setTitle(title)
    .setDescription(`> "${message}"`)
    .addFields(
      {
        name: '🏰 Dari Server',
        value: guildName || 'Server Bersama',
        inline: true,
      },
      senderField
    )
    .setFooter({ text: 'Diteruskan secara otomatis oleh GodzTech • Privasi Terjamin' })
    .setTimestamp();

  if (isReply && originalSnippet) {
    const replierNote = isReceivingAsCreator
      ? `Dibalas oleh **${targetName}**:`
      : 'Dibalas oleh **Pengirim Rahasiamu**:';

    embed.addFields({
      name: '↩️ Membalas Pesan Sebelumnya',
      value: `${replierNote}\n> *"${originalSnippet.length > 120 ? originalSnippet.slice(0, 117) + '...' : originalSnippet}"*`,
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
    const session = getSession(sessionId);

    if (!session) {
      return interaction.reply({
        content: '⚠️ Sesi pesan rahasia ini sudah kedaluwarsa atau tidak ditemukan.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const isUserCreator = interaction.user.id === session.creatorId;

    // Tampilkan Modal Formulir Balasan
    const modal = new ModalBuilder()
      .setCustomId(`modal_anon_reply_${sessionId}`)
      .setTitle(isUserCreator ? `Balas ke ${session.targetName}` : 'Balas Pesan Rahasia');

    const placeholderText = isUserCreator
      ? 'Tulis balasanmu (identitasmu tetap 100% anonim bagi target)...'
      : 'Tulis balasanmu untuk si pengirim rahasia...';

    const replyInput = new TextInputBuilder()
      .setCustomId('reply_text')
      .setLabel(isUserCreator ? 'Balas target (nama kamu tetap dirahasiakan):' : 'Tulis balasanmu untuk pengirim rahasia:')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder(placeholderText)
      .setMaxLength(1000)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(replyInput));
    return interaction.showModal(modal);
  }

  // 2. Submit Modal Balasan
  if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_anon_reply_')) {
    const sessionId = interaction.customId.replace('modal_anon_reply_', '');
    const session = getSession(sessionId);

    if (!session) {
      return interaction.reply({
        content: '⚠️ Sesi pesan rahasia ini sudah kedaluwarsa.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const replyText = interaction.fields.getTextInputValue('reply_text');

    // Tentukan siapa penerima balasan
    const isSenderCreator = interaction.user.id === session.creatorId;
    const recipientId = isSenderCreator ? session.targetId : session.creatorId;
    const isReceivingAsCreator = recipientId === session.creatorId;

    try {
      const recipientUser = await interaction.client.users.fetch(recipientId);

      // Buat sesi lanjutan untuk percakapan berikutnya dengan tetap mempertahankan creatorId & targetId
      const nextSession = createSession({
        creatorId: session.creatorId,
        targetId: session.targetId,
        targetName: session.targetName,
        themeKey: session.themeKey,
        lastMessage: replyText,
        guildName: session.guildName,
      });

      const embed = buildMessageEmbed({
        message: replyText,
        themeKey: session.themeKey,
        guildName: session.guildName,
        isReply: true,
        originalSnippet: session.lastMessage,
        isReceivingAsCreator,
        targetName: session.targetName,
      });

      const button = buildReplyButton(nextSession.id);

      await recipientUser.send({
        embeds: [embed],
        components: [button],
      });

      if (isSenderCreator) {
        await interaction.editReply({
          content: `✅ Balasan rahasiamu berhasil dikirimkan ke **${session.targetName}**!\n🔒 Identitasmu tetap **100% aman dan anonim** baginya.`,
        });
      } else {
        await interaction.editReply({
          content: '✅ Balasanmu berhasil dikirimkan kembali ke pengirim rahasia!',
        });
      }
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
