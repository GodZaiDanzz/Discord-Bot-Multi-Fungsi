const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require('discord.js');

const CHOICES = [
  { name: 'Batu', emoji: '🪨', beats: 'Gunting' },
  { name: 'Kertas', emoji: '📄', beats: 'Batu' },
  { name: 'Gunting', emoji: '✂️', beats: 'Kertas' },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rps')
    .setDescription('Bermain duel Gunting Batu Kertas interaktif melawan Bot atau teman!')
    .addUserOption((option) =>
      option
        .setName('lawan')
        .setDescription('Tantang teman di server (kosongkan jika ingin melawan Bot)')
        .setRequired(false)
    ),

  async execute(interaction) {
    const opponent = interaction.options.getUser('lawan');

    // 1. Duel Melawan Teman (PVP Mode)
    if (opponent) {
      if (opponent.bot) {
        return interaction.reply({
          content: '⚠️ Kamu tidak bisa menantang bot lain untuk duel PVP!',
          ephemeral: true,
        });
      }

      if (opponent.id === interaction.user.id) {
        return interaction.reply({
          content: '⚠️ Kamu tidak bisa menantang dirimu sendiri!',
          ephemeral: true,
        });
      }

      const pvpEmbed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle('⚔️ TANTANGAN DUEL GUNTING BATU KERTAS!')
        .setDescription(
          `**${interaction.user}** menantang **${opponent}** untuk bertanding Gunting Batu Kertas!\n\n` +
          `Kedua pemain harus mengklik tombol di bawah ini dalam waktu 60 detik untuk memilih senjatanya secara rahasia!`
        )
        .setFooter({ text: 'Pilihan masing-masing pemain akan dirahasiakan sampai keduanya siap' })
        .setTimestamp();

      const pvpRow = new ActionRowBuilder().addComponents(
        CHOICES.map((c) =>
          new ButtonBuilder()
            .setCustomId(`rps_pvp_${c.name.toLowerCase()}`)
            .setLabel(c.name)
            .setEmoji(c.emoji)
            .setStyle(ButtonStyle.Primary)
        )
      );

      await interaction.reply({ embeds: [pvpEmbed], components: [pvpRow] });
      const pvpResponse = await interaction.fetchReply();

      const moves = new Map();

      const pvpCollector = pvpResponse.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 60_000,
      });

      pvpCollector.on('collect', async (i) => {
        if (i.user.id !== interaction.user.id && i.user.id !== opponent.id) {
          return i.reply({
            content: '⚠️ Kamu bukan peserta dari pertandingan duel ini!',
            ephemeral: true,
          });
        }

        if (moves.has(i.user.id)) {
          return i.reply({
            content: '⚠️ Kamu sudah menentukan pilihanmu sebelumnya! Tunggu lawanmu memilih.',
            ephemeral: true,
          });
        }

        const choiceName = i.customId.replace('rps_pvp_', '');
        moves.set(i.user.id, choiceName);

        await i.reply({
          content: `✅ Pilihanmu telah dikunci secara rahasia!`,
          ephemeral: true,
        });

        // Jika kedua pemain sudah memilih
        if (moves.has(interaction.user.id) && moves.has(opponent.id)) {
          pvpCollector.stop('done');

          const p1ChoiceName = moves.get(interaction.user.id);
          const p2ChoiceName = moves.get(opponent.id);

          const p1Choice = CHOICES.find((c) => c.name.toLowerCase() === p1ChoiceName);
          const p2Choice = CHOICES.find((c) => c.name.toLowerCase() === p2ChoiceName);

          let winnerText = '';
          let color = 0x5865F2;

          if (p1Choice.name === p2Choice.name) {
            winnerText = '🤝 **HASIL SERI / DRAW!** Kedua pemain memilih hal yang sama!';
            color = 0xFEE75C;
          } else if (p1Choice.beats === p2Choice.name) {
            winnerText = `🏆 **PEMENANG: ${interaction.user}!** (${p1Choice.name} mengalahkan ${p2Choice.name})`;
            color = 0x00FF88;
          } else {
            winnerText = `🏆 **PEMENANG: ${opponent}!** (${p2Choice.name} mengalahkan ${p1Choice.name})`;
            color = 0x00FF88;
          }

          const resultPvpEmbed = new EmbedBuilder()
            .setColor(color)
            .setTitle('⚔️ HASIL DUEL GUNTING BATU KERTAS')
            .setDescription(
              `• **${interaction.user.username}:** ${p1Choice.emoji} ${p1Choice.name}\n` +
              `• **${opponent.username}:** ${p2Choice.emoji} ${p2Choice.name}\n\n` +
              `${winnerText}`
            )
            .setFooter({ text: 'Duel Selesai • Dimainkan di ' + (interaction.guild?.name || 'Server') })
            .setTimestamp();

          await interaction.editReply({ embeds: [resultPvpEmbed], components: [] });
        }
      });

      pvpCollector.on('end', (_, reason) => {
        if (reason === 'time' && (!moves.has(interaction.user.id) || !moves.has(opponent.id))) {
          const timeoutEmbed = new EmbedBuilder()
            .setColor(0x888888)
            .setTitle('⏰ Waktu Duel Habis!')
            .setDescription('Salah satu atau kedua pemain tidak menentukan pilihan dalam 60 detik. Pertandingan dibatalkan.');

          interaction.editReply({ embeds: [timeoutEmbed], components: [] }).catch(() => null);
        }
      });

      return;
    }

    // 2. Solo Melawan Bot (Solo Mode)
    const row = new ActionRowBuilder().addComponents(
      CHOICES.map((c) =>
        new ButtonBuilder()
          .setCustomId(`rps_solo_${c.name.toLowerCase()}`)
          .setLabel(c.name)
          .setEmoji(c.emoji)
          .setStyle(ButtonStyle.Primary)
      )
    );

    const soloEmbed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('✌️ Gunting Batu Kertas (vs Bot)')
      .setDescription('Pilih senjata andalanmu dengan menekan salah satu tombol di bawah ini!')
      .setFooter({ text: `Pemain: ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.reply({ embeds: [soloEmbed], components: [row] });
    const soloResponse = await interaction.fetchReply();

    const collector = soloResponse.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 30_000,
      filter: (i) => {
        if (i.user.id !== interaction.user.id) {
          i.reply({ content: '⚠️ Ini bukan sesi permainanmu! Gunakan `/rps` untuk bermain sendiri.', ephemeral: true });
          return false;
        }
        return true;
      },
    });

    collector.on('collect', async (i) => {
      const playerChoiceName = i.customId.replace('rps_solo_', '');
      const playerChoice = CHOICES.find((c) => c.name.toLowerCase() === playerChoiceName);

      // Pilihan Bot
      const botChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];

      let resultTitle = '';
      let resultDesc = '';
      let color = 0x5865F2;

      if (playerChoice.name === botChoice.name) {
        resultTitle = '🤝 HASIL SERI / DRAW!';
        resultDesc = `Kamu dan Bot sama-sama memilih **${playerChoice.emoji} ${playerChoice.name}**!`;
        color = 0xFEE75C;
      } else if (playerChoice.beats === botChoice.name) {
        resultTitle = '🎉 SELAMAT, KAMU MENANG!';
        resultDesc = `Pilihanmu **${playerChoice.emoji} ${playerChoice.name}** berhasil mengalahkan **${botChoice.emoji} ${botChoice.name}** milik Bot!`;
        color = 0x00FF88;
      } else {
        resultTitle = '💀 YAH, KAMU KALAH!';
        resultDesc = `Pilihanmu **${playerChoice.emoji} ${playerChoice.name}** dikalahkan oleh **${botChoice.emoji} ${botChoice.name}** milik Bot!`;
        color = 0xFF0033;
      }

      const resultEmbed = new EmbedBuilder()
        .setColor(color)
        .setTitle(resultTitle)
        .setDescription(
          `• **Pilihan Kamu:** ${playerChoice.emoji} ${playerChoice.name}\n` +
          `• **Pilihan Bot:** ${botChoice.emoji} ${botChoice.name}\n\n` +
          `${resultDesc}`
        )
        .setFooter({ text: `Dimainkan oleh ${interaction.user.tag}` })
        .setTimestamp();

      const disabledButtons = CHOICES.map((c) => {
        const btn = new ButtonBuilder()
          .setCustomId(`rps_done_${c.name}`)
          .setLabel(c.name)
          .setEmoji(c.emoji)
          .setDisabled(true);

        if (c.name === playerChoice.name) {
          btn.setStyle(playerChoice.beats === botChoice.name ? ButtonStyle.Success : ButtonStyle.Primary);
        } else {
          btn.setStyle(ButtonStyle.Secondary);
        }
        return btn;
      });

      await i.update({
        embeds: [resultEmbed],
        components: [new ActionRowBuilder().addComponents(disabledButtons)],
      });

      collector.stop('done');
    });

    collector.on('end', (_, reason) => {
      if (reason === 'time') {
        const timeoutEmbed = new EmbedBuilder()
          .setColor(0x888888)
          .setTitle('⏰ Waktu Habis!')
          .setDescription('Kamu tidak memilih dalam 30 detik.');

        interaction.editReply({ embeds: [timeoutEmbed], components: [] }).catch(() => null);
      }
    });
  },
};
