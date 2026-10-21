const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('roll')
    .setDescription('Mengocok dadu keberuntungan')
    .addIntegerOption((option) =>
      option
        .setName('maksimal')
        .setDescription('Nilai dadu tertinggi (contoh: 6, 20, 100). Default: 6')
        .setMinValue(2)
        .setMaxValue(1000)
        .setRequired(false)
    ),
  async execute(interaction) {
    const max = interaction.options.getInteger('maksimal') || 6;
    const result = Math.floor(Math.random() * max) + 1;

    const diceEmojis = {
      1: '⚀',
      2: '⚁',
      3: '⚂',
      4: '⚃',
      5: '⚄',
      6: '⚅',
    };

    const emoji = max === 6 ? diceEmojis[result] : '🎲';

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('🎲 Kocokan Dadu')
      .setDescription(`Dadu (1 - ${max}) dilempar dan menghasilkan:\n\n# ${emoji} **${result}**`)
      .setFooter({ text: `Dilempar oleh ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
