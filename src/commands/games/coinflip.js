const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Lempar koin keberuntungan (Gambar atau Angka)')
    .addStringOption((option) =>
      option
        .setName('tebakan')
        .setDescription('Tebak sisi koin yang akan muncul')
        .setRequired(false)
        .addChoices(
          { name: '🪙 Gambar (Heads)', value: 'Gambar' },
          { name: '🔢 Angka (Tails)', value: 'Angka' }
        )
    ),
  async execute(interaction) {
    const tebakan = interaction.options.getString('tebakan');
    const sides = ['Gambar', 'Angka'];
    const result = sides[Math.floor(Math.random() * sides.length)];

    const embed = new EmbedBuilder()
      .setColor(0xFEE75C)
      .setTitle('🪙 Hasil Lempar Koin')
      .setDescription(`Koin berputar di udara dan mendarat pada:\n\n# 🪙 **${result}**`)
      .setTimestamp();

    if (tebakan) {
      const isWin = tebakan === result;
      embed.setColor(isWin ? 0x00FF88 : 0xFF0033);
      embed.addFields(
        { name: '🎯 Tebakan Kamu', value: tebakan, inline: true },
        { name: '🎲 Hasil Akhir', value: result, inline: true },
        { name: '📢 Status', value: isWin ? '🎉 **Selamat, kamu BENAR!**' : '😢 **Sayang sekali, kamu SALAH!**', inline: false }
      );
    }

    embed.setFooter({ text: `Dilempar oleh ${interaction.user.tag}` });
    await interaction.reply({ embeds: [embed] });
  },
};
