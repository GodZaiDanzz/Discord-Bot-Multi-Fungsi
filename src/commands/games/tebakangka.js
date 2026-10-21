const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ComponentType,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tebakangka')
    .setDescription('Main game tebak angka rahasia (1 - 100) interaktif dengan pop-up modal!'),
  async execute(interaction) {
    const secretNumber = Math.floor(Math.random() * 100) + 1;
    let attemptsLeft = 5;
    let history = [];

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_guess')
        .setLabel('🎯 Masukkan Tebakan')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_giveup')
        .setLabel('🏳️ Menyerah')
        .setStyle(ButtonStyle.Secondary)
    );

    const generateEmbed = (status = 'Silakan klik tombol di bawah untuk menebak!') => {
      return new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('🎯 Mini Game: Tebak Angka Rahasia (1 - 100)')
        .setDescription(
          `Saya telah memilih sebuah angka acak antara **1 sampai 100**.\n\n` +
          `❤️ Kesempatan tersisa: **${attemptsLeft} kali**\n` +
          `📢 Status: **${status}**\n\n` +
          (history.length > 0 ? `📜 Riwayat Tebakan:\n${history.join('\n')}` : '*Belum ada tebakan.*')
        )
        .setFooter({ text: `Pemain: ${interaction.user.tag}` })
        .setTimestamp();
    };

    await interaction.reply({
      embeds: [generateEmbed()],
      components: [row],
    });
    const reply = await interaction.fetchReply();

    const collector = reply.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 90_000,
      filter: (i) => {
        if (i.user.id !== interaction.user.id) {
          i.reply({ content: '⚠️ Ini sesi game orang lain! Gunakan `/tebakangka` untuk bermain sendiri.', ephemeral: true });
          return false;
        }
        return true;
      },
    });

    collector.on('collect', async (i) => {
      if (i.customId === 'btn_giveup') {
        collector.stop('surrender');
        const giveUpEmbed = new EmbedBuilder()
          .setColor(0x888888)
          .setTitle('🏳️ Kamu Menyerah!')
          .setDescription(`Angka rahasianya adalah: **${secretNumber}**.\nCoba lagi lain kali dengan \`/tebakangka\`!`)
          .setFooter({ text: `Pemain: ${interaction.user.tag}` });

        return i.update({ embeds: [giveUpEmbed], components: [] });
      }

      if (i.customId === 'btn_guess') {
        const modal = new ModalBuilder()
          .setCustomId(`modal_guess_${interaction.id}`)
          .setTitle('Tebak Angka Rahasia (1 - 100)');

        const input = new TextInputBuilder()
          .setCustomId('guess_input')
          .setLabel('Masukkan angka tebakanmu (1 - 100):')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Contoh: 50')
          .setMinLength(1)
          .setMaxLength(3)
          .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await i.showModal(modal);

        // Tunggu submit modal dari pemain
        const modalSubmit = await i.awaitModalSubmit({
          time: 60_000,
          filter: (m) => m.customId === `modal_guess_${interaction.id}` && m.user.id === interaction.user.id,
        }).catch(() => null);

        if (!modalSubmit) return;

        const guess = parseInt(modalSubmit.fields.getTextInputValue('guess_input'), 10);

        if (isNaN(guess) || guess < 1 || guess > 100) {
          return modalSubmit.reply({
            content: '⚠️ Harap masukkan angka yang valid antara 1 sampai 100!',
            ephemeral: true,
          });
        }

        attemptsLeft--;

        if (guess === secretNumber) {
          collector.stop('won');
          history.push(`🎯 **${guess}** (BENAR!)`);
          const winEmbed = new EmbedBuilder()
            .setColor(0x00FF88)
            .setTitle('🏆 SELAMAT, TEBAKANMU TEPAT!')
            .setDescription(`🎉 Angka rahasianya memang **${secretNumber}**!\nKamu berhasil menebak dengan sisa **${attemptsLeft}** kesempatan.`)
            .addFields({ name: '📜 Riwayat', value: history.join('\n') })
            .setFooter({ text: `Juara: ${interaction.user.tag}` });

          return modalSubmit.update({ embeds: [winEmbed], components: [] });
        }

        const hint = guess < secretNumber ? '📈 Terlalu KECIL!' : '📉 Terlalu BESAR!';
        history.push(`• **${guess}** ➔ ${hint}`);

        if (attemptsLeft <= 0) {
          collector.stop('lost');
          const loseEmbed = new EmbedBuilder()
            .setColor(0xFF0033)
            .setTitle('💀 KESEMPATAN HABIS!')
            .setDescription(`Kamu gagal menebak. Angka rahasianya adalah: **${secretNumber}**.\n\n${history.join('\n')}`)
            .setFooter({ text: `Pemain: ${interaction.user.tag}` });

          return modalSubmit.update({ embeds: [loseEmbed], components: [] });
        }

        await modalSubmit.update({
          embeds: [generateEmbed(`${hint} Coba lagi!`)],
          components: [row],
        });
      }
    });

    collector.on('end', (_, reason) => {
      if (reason === 'time') {
        const timeoutEmbed = new EmbedBuilder()
          .setColor(0x888888)
          .setTitle('⏰ Waktu Bermain Habis!')
          .setDescription(`Waktu telah habis. Angka rahasianya adalah: **${secretNumber}**.`);

        interaction.editReply({ embeds: [timeoutEmbed], components: [] }).catch(console.error);
      }
    });
  },
};
