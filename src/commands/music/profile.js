const { SlashCommandBuilder, AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { getUserStats } = require('../../utils/musicStatsManager');
const { generateMusicProfileCard } = require('../../utils/musicProfileCard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('Melihat kartu statistik profil musik (Top Servers, Top Friends, Top Tracks)')
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('Pilih user yang ingin dilihat profil musiknya (opsional)')
        .setRequired(false)
    ),
  async execute(interaction) {
    await interaction.deferReply();

    const targetUser = interaction.options.getUser('user') || interaction.user;

    try {
      // Ambil data statistik user dengan username Discord asli
      const statsData = await getUserStats(targetUser.id, targetUser, interaction.client);

      // Gunakan avatar berkualitas tinggi
      statsData.avatarUrl = targetUser.displayAvatarURL({
        extension: 'png',
        size: 256,
        forceStatic: true,
      });

      // Render kartu profil bergaya Jockie Music
      const botTag = interaction.client.user.username.toUpperCase();
      const badgeBrand = botTag.includes('MUSIC') ? botTag : `${botTag} MUSIC`;
      const cardBuffer = await generateMusicProfileCard(statsData, badgeBrand);

      const attachment = new AttachmentBuilder(cardBuffer, {
        name: `profile-${targetUser.username}.png`,
      });

      await interaction.editReply({
        files: [attachment],
      });
    } catch (err) {
      console.error('Error saat membuat kartu profil musik:', err);
      await interaction.editReply({
        content: `❌ Gagal membuat kartu profil musik: \`${err.message}\``,
      });
    }
  },
};
