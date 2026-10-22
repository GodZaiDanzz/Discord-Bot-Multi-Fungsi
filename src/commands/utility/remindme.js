const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');

function parseDuration(input) {
  if (!input || typeof input !== 'string') return null;

  const regex = /^(\d+)\s*(s|detik|m|menit|h|j|jam|d|hari)$/i;
  const match = input.trim().toLowerCase().match(regex);

  if (!match) return null;

  const value = parseInt(match[1], 10);
  const unit = match[2];

  if (isNaN(value) || value <= 0) return null;

  switch (unit) {
    case 's':
    case 'detik':
      return value * 1000;
    case 'm':
    case 'menit':
      return value * 60 * 1000;
    case 'h':
    case 'j':
    case 'jam':
      return value * 60 * 60 * 1000;
    case 'd':
    case 'hari':
      return value * 24 * 60 * 60 * 1000;
    default:
      return null;
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remindme')
    .setDescription('Mengatur pengingat waktu otomatis untuk tugas, jadwal, atau catatan penting')
    .addStringOption((option) =>
      option
        .setName('waktu')
        .setDescription('Berapa lama lagi? Contoh: 30s, 10m, 1h, 2d (s=detik, m=menit, h=jam, d=hari)')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('pesan')
        .setDescription('Catatan atau hal yang ingin kamu ingatkan')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('tujuan')
        .setDescription('Pilih tempat pengiriman pengingat')
        .setRequired(false)
        .addChoices(
          { name: '📥 DM Pribadi (Direct Message)', value: 'dm' },
          { name: '📢 Channel Ini (Mention kamu di chat)', value: 'channel' }
        )
    ),

  async execute(interaction) {
    const timeInput = interaction.options.getString('waktu');
    const note = interaction.options.getString('pesan');
    const destination = interaction.options.getString('tujuan') || 'dm';

    const durationMs = parseDuration(timeInput);

    if (!durationMs) {
      return interaction.reply({
        content:
          '⚠️ Format waktu tidak valid!\n' +
          'Gunakan format angka + satuan waktu:\n' +
          '• `30s` (30 detik)\n' +
          '• `10m` (10 menit)\n' +
          '• `2h` (2 jam)\n' +
          '• `1d` (1 hari)',
        flags: MessageFlags.Ephemeral,
      });
    }

    // Maksimal 14 hari
    if (durationMs > 14 * 24 * 60 * 60 * 1000) {
      return interaction.reply({
        content: '⚠️ Waktu pengingat maksimal adalah 14 hari!',
        flags: MessageFlags.Ephemeral,
      });
    }

    const fireTimestamp = Math.floor((Date.now() + durationMs) / 1000);
    const createdAtTimestamp = Math.floor(Date.now() / 1000);
    const userId = interaction.user.id;
    const channelId = interaction.channel.id;

    const confirmEmbed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('⏰ Pengingat Berhasil Dibuat!')
      .setDescription(`Saya akan mengingatkanmu tentang:\n\n> **"${note}"**`)
      .addFields(
        {
          name: '⏳ Waktu Pengingat',
          value: `<t:${fireTimestamp}:R> (<t:${fireTimestamp}:F>)`,
          inline: true,
        },
        {
          name: '📍 Dikirim ke',
          value: destination === 'dm' ? '📥 DM Pribadi' : '📢 Channel Ini',
          inline: true,
        }
      )
      .setFooter({ text: `Diminta oleh ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.reply({ embeds: [confirmEmbed] });

    // Jadwalkan pengingat
    setTimeout(async () => {
      try {
        const reminderEmbed = new EmbedBuilder()
          .setColor(0xFFA500)
          .setTitle('🔔 WAKTU PENGINGAT TELAH TIBA!')
          .setDescription(`Halo <@${userId}>, ini pengingat yang kamu minta:\n\n# 📌 "${note}"`)
          .addFields({
            name: '📅 Dibuat Pada',
            value: `<t:${createdAtTimestamp}:R> (<t:${createdAtTimestamp}:F>)`,
            inline: true,
          })
          .setFooter({ text: 'Personal Reminder • GodzTech' })
          .setTimestamp();

        if (destination === 'channel') {
          const channel = await interaction.client.channels.fetch(channelId).catch(() => null);
          if (channel) {
            return channel.send({ content: `🔔 <@${userId}>!`, embeds: [reminderEmbed] });
          }
        }

        // Default: DM
        const user = await interaction.client.users.fetch(userId);
        await user.send({ embeds: [reminderEmbed] });
      } catch (error) {
        console.error('Gagal mengirimkan pengingat:', error);
      }
    }, durationMs);
  },
};
