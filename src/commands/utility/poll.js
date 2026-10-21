const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const NUMBER_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Membuat pemungutan suara (polling/voting) interaktif untuk server')
    .addStringOption((option) =>
      option
        .setName('pertanyaan')
        .setDescription('Topik atau pertanyaan yang ingin ditanyakan')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option.setName('opsi1').setDescription('Pilihan pertama').setRequired(true)
    )
    .addStringOption((option) =>
      option.setName('opsi2').setDescription('Pilihan kedua').setRequired(true)
    )
    .addStringOption((option) =>
      option.setName('opsi3').setDescription('Pilihan ketiga (opsional)').setRequired(false)
    )
    .addStringOption((option) =>
      option.setName('opsi4').setDescription('Pilihan keempat (opsional)').setRequired(false)
    )
    .addStringOption((option) =>
      option.setName('opsi5').setDescription('Pilihan kelima (opsional)').setRequired(false)
    ),
  async execute(interaction) {
    const question = interaction.options.getString('pertanyaan');
    const options = [
      interaction.options.getString('opsi1'),
      interaction.options.getString('opsi2'),
      interaction.options.getString('opsi3'),
      interaction.options.getString('opsi4'),
      interaction.options.getString('opsi5'),
    ].filter(Boolean);

    const formattedOptions = options
      .map((opt, i) => `${NUMBER_EMOJIS[i]} **${opt}**`)
      .join('\n\n');

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('📊 POLLING / VOTING SERVER')
      .setDescription(`### ❓ ${question}\n\n${formattedOptions}\n\n*Gunakan reaksi emoji di bawah pesan ini untuk memberikan suaramu!*`)
      .setFooter({
        text: `Dibuat oleh ${interaction.user.tag}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    await interaction.reply({ content: '✅ Polling berhasil dibuat!', ephemeral: true });
    const pollMessage = await interaction.channel.send({ embeds: [embed] });

    // Tambahkan reaksi secara berurutan
    for (let i = 0; i < options.length; i++) {
      await pollMessage.react(NUMBER_EMOJIS[i]).catch(console.error);
    }
  },
};
