const {
  SlashCommandBuilder,
  EmbedBuilder,
  AttachmentBuilder,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('imagine')
    .setDescription('Membuat gambar visual realistis atau artistik dari teks imajinasi menggunakan AI')
    .addStringOption((option) =>
      option
        .setName('prompt')
        .setDescription('Deskripsi gambar yang ingin dibuat (bisa bahasa Indonesia atau Inggris)')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('rasio')
        .setDescription('Pilih rasio ukuran gambar')
        .setRequired(false)
        .addChoices(
          { name: '⬛ 1:1 Persegi (Default - 1024x1024)', value: 'square' },
          { name: '🖥️ 16:9 Landscape / Wallpaper (1280x720)', value: 'landscape' },
          { name: '📱 9:16 Portrait / Story (720x1280)', value: 'portrait' }
        )
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const prompt = interaction.options.getString('prompt');
    const ratio = interaction.options.getString('rasio') || 'square';

    let width = 1024;
    let height = 1024;
    let ratioLabel = '1:1 (Persegi)';

    if (ratio === 'landscape') {
      width = 1280;
      height = 720;
      ratioLabel = '16:9 (Landscape)';
    } else if (ratio === 'portrait') {
      width = 720;
      height = 1280;
      ratioLabel = '9:16 (Portrait)';
    }

    const randomSeed = Math.floor(Math.random() * 9999999);
    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&nologo=true&seed=${randomSeed}&enhance=true`;

    try {
      const response = await fetch(imageUrl, {
        signal: AbortSignal.timeout(35000),
      });

      if (!response.ok) {
        throw new Error(`Gagal memuat gambar (Status: ${response.status})`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const attachment = new AttachmentBuilder(buffer, { name: 'imagine.png' });

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('🎨 Karya Seni AI (GodzTech)')
        .setDescription(`> *"**${prompt}**"*`)
        .setImage('attachment://imagine.png')
        .addFields(
          { name: '📐 Ukuran & Rasio', value: `${ratioLabel} (${width}x${height}px)`, inline: true },
          { name: '🎲 Seed Acak', value: `\`#${randomSeed}\``, inline: true }
        )
        .setFooter({
          text: `Dibuat untuk ${interaction.user.tag} • Ditenagai AI Image Synthesis`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      await interaction.editReply({
        embeds: [embed],
        files: [attachment],
      });
    } catch (error) {
      console.error('Error saat membuat gambar AI:', error);
      await interaction.editReply(`❌ Terjadi kesalahan saat memproses gambar: \`${error.message}\``);
    }
  },
};
