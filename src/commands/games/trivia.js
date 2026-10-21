const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require('discord.js');

const TRIVIA_BANK = [
  {
    question: 'Siapakah pencipta bahasa pemrograman JavaScript?',
    options: ['Brendan Eich', 'Guido van Rossum', 'James Gosling', 'Bjarne Stroustrup'],
    answer: 0,
    category: 'Teknologi 💻',
  },
  {
    question: 'Planet apakah yang memiliki julukan "Planet Merah"?',
    options: ['Venus', 'Mars', 'Jupiter', 'Merkurius'],
    answer: 1,
    category: 'Sains & Luar Angkasa 🌌',
  },
  {
    question: 'Tahun berapakah Indonesia memproklamasikan kemerdekaannya?',
    options: ['1942', '1944', '1945', '1950'],
    answer: 2,
    category: 'Sejarah 📜',
  },
  {
    question: 'Dalam game Minecraft, material apakah yang paling kuat untuk membuat armor?',
    options: ['Diamond', 'Iron', 'Gold', 'Netherite'],
    answer: 3,
    category: 'Gaming 🎮',
  },
  {
    question: 'Organ tubuh manusia manakah yang memompa darah ke seluruh tubuh?',
    options: ['Jantung', 'Paru-paru', 'Hati', 'Ginjal'],
    answer: 0,
    category: 'Biologi 🧬',
  },
  {
    question: 'Siapakah karakter utama dalam anime "One Piece"?',
    options: ['Roronoa Zoro', 'Monkey D. Luffy', 'Portgas D. Ace', 'Shanks'],
    answer: 1,
    category: 'Anime & Pop Culture 👒',
  },
  {
    question: 'Berapakah hasil dari 2 pangkat 8 (2^8)?',
    options: ['128', '512', '256', '64'],
    answer: 2,
    category: 'Matematika 🔢',
  },
  {
    question: 'Negara manakah yang menjadi pemenang Piala Dunia FIFA 2022 di Qatar?',
    options: ['Prancis', 'Kroasia', 'Brasil', 'Argentina'],
    answer: 3,
    category: 'Olahraga ⚽',
  },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('trivia')
    .setDescription('Mainkan kuis trivia seru berhadiah skor dengan tombol interaktif!'),
  async execute(interaction) {
    const trivia = TRIVIA_BANK[Math.floor(Math.random() * TRIVIA_BANK.length)];
    const buttonLabels = ['A', 'B', 'C', 'D'];

    const row = new ActionRowBuilder().addComponents(
      trivia.options.map((option, index) =>
        new ButtonBuilder()
          .setCustomId(`trivia_${index}`)
          .setLabel(`${buttonLabels[index]}. ${option}`)
          .setStyle(ButtonStyle.Primary)
      )
    );

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`🧠 Kuis Trivia: ${trivia.category}`)
      .setDescription(`### ${trivia.question}\n\n*Pilih salah satu jawaban menggunakan tombol di bawah ini (waktu 30 detik)!*`)
      .setFooter({ text: `Pemain: ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.reply({
      embeds: [embed],
      components: [row],
    });
    const response = await interaction.fetchReply();

    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 30_000,
      filter: (i) => {
        if (i.user.id !== interaction.user.id) {
          i.reply({ content: '⚠️ Ini bukan kuis kamu! Gunakan `/trivia` untuk main sendiri.', ephemeral: true });
          return false;
        }
        return true;
      },
    });

    collector.on('collect', async (i) => {
      const selectedIndex = parseInt(i.customId.replace('trivia_', ''), 10);
      const isCorrect = selectedIndex === trivia.answer;

      // Update button colors: hijau untuk benar, merah untuk yang salah
      const updatedButtons = trivia.options.map((option, idx) => {
        const btn = new ButtonBuilder()
          .setCustomId(`trivia_done_${idx}`)
          .setLabel(`${buttonLabels[idx]}. ${option}`)
          .setDisabled(true);

        if (idx === trivia.answer) {
          btn.setStyle(ButtonStyle.Success);
        } else if (idx === selectedIndex && !isCorrect) {
          btn.setStyle(ButtonStyle.Danger);
        } else {
          btn.setStyle(ButtonStyle.Secondary);
        }
        return btn;
      });

      const resultRow = new ActionRowBuilder().addComponents(updatedButtons);

      const resultEmbed = new EmbedBuilder()
        .setColor(isCorrect ? 0x00FF88 : 0xFF0033)
        .setTitle(isCorrect ? '🎉 Jawaban Benar!' : '❌ Jawaban Salah!')
        .setDescription(
          `**Pertanyaan:**\n${trivia.question}\n\n` +
          `**Jawaban Kamu:** ${buttonLabels[selectedIndex]}. ${trivia.options[selectedIndex]}\n` +
          `**Kunci Jawaban:** ${buttonLabels[trivia.answer]}. ${trivia.options[trivia.answer]}\n\n` +
          (isCorrect ? '🌟 *Hebat sekali, wawasanmu sangat luas!*' : '💪 *Jangan menyerah, coba lagi dengan `/trivia`!*')
        )
        .setFooter({ text: `Dimainkan oleh ${interaction.user.tag}` })
        .setTimestamp();

      await i.update({
        embeds: [resultEmbed],
        components: [resultRow],
      });

      collector.stop('answered');
    });

    collector.on('end', async (_, reason) => {
      if (reason === 'time') {
        const timeoutRow = new ActionRowBuilder().addComponents(
          trivia.options.map((option, idx) =>
            new ButtonBuilder()
              .setCustomId(`trivia_timeout_${idx}`)
              .setLabel(`${buttonLabels[idx]}. ${option}`)
              .setStyle(idx === trivia.answer ? ButtonStyle.Success : ButtonStyle.Secondary)
              .setDisabled(true)
          )
        );

        const timeoutEmbed = new EmbedBuilder()
          .setColor(0x888888)
          .setTitle('⏰ Waktu Habis!')
          .setDescription(`Waktu 30 detik telah habis.\nJawaban yang benar adalah: **${trivia.options[trivia.answer]}**`)
          .setFooter({ text: `Trivia: ${interaction.user.tag}` });

        await interaction.editReply({ embeds: [timeoutEmbed], components: [timeoutRow] }).catch(console.error);
      }
    });
  },
};
