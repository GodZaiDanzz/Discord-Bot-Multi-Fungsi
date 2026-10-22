const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { GoogleGenAI } = require('@google/genai');

let cachedAI = null;
let cachedApiKey = null;

function getAIClient(apiKey) {
  if (cachedAI && cachedApiKey === apiKey) return cachedAI;
  cachedAI = new GoogleGenAI({ apiKey });
  cachedApiKey = apiKey;
  return cachedAI;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('translate')
    .setDescription('Menerjemahkan teks ke berbagai bahasa dunia secara akurat menggunakan Gemini AI')
    .addStringOption((option) =>
      option
        .setName('teks')
        .setDescription('Tulis teks atau kalimat yang ingin diterjemahkan')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('ke_bahasa')
        .setDescription('Pilih bahasa tujuan penerjemahan')
        .setRequired(true)
        .addChoices(
          { name: '🇮🇩 Indonesia', value: 'Bahasa Indonesia' },
          { name: '🇬🇧 Inggris (English)', value: 'Bahasa Inggris' },
          { name: '🇯🇵 Jepang (Japanese)', value: 'Bahasa Jepang' },
          { name: '🇰🇷 Korea (Korean)', value: 'Bahasa Korea' },
          { name: '🇸🇦 Arab (Arabic)', value: 'Bahasa Arab' },
          { name: '🇨🇳 Mandarin (Chinese)', value: 'Bahasa Mandarin' },
          { name: '🇪🇸 Spanyol (Spanish)', value: 'Bahasa Spanyol' },
          { name: '🇩🇪 Jerman (German)', value: 'Bahasa Jerman' },
          { name: '🇫🇷 Prancis (French)', value: 'Bahasa Prancis' },
          { name: '🇷🇺 Rusia (Russian)', value: 'Bahasa Rusia' }
        )
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const textToTranslate = interaction.options.getString('teks');
    const targetLanguage = interaction.options.getString('ke_bahasa');
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return interaction.editReply({
        content: '⚠️ `GEMINI_API_KEY` belum dikonfigurasi di file `.env`!',
      });
    }

    try {
      const ai = getAIClient(apiKey);
      const prompt =
        `Kamu adalah penerjemah profesional multibahasa. ` +
        `Tolong terjemahkan teks berikut ke dalam ${targetLanguage} secara alami, akurat, dan sesuai konteks. ` +
        `Jika teks memiliki makna santai/gaul, sesuaikan dengan padanan yang luwes di bahasa tujuan.\n\n` +
        `Format balasanmu HANYA teks hasil terjemahannya saja tanpa penjelasan tambahan yang tidak perlu.\n\n` +
        `Teks: "${textToTranslate}"`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
      });

      const translatedText = response.text ? response.text.trim() : 'Gagal menghasilkan terjemahan.';

      const embed = new EmbedBuilder()
        .setColor(0x00FF88)
        .setTitle('🌐 Penerjemah AI (GodzTech)')
        .addFields(
          {
            name: '📥 Teks Asli',
            value: `> ${textToTranslate.length > 1000 ? textToTranslate.slice(0, 997) + '...' : textToTranslate}`,
            inline: false,
          },
          {
            name: `📤 Hasil Terjemahan (${targetLanguage})`,
            value: `> **${translatedText.length > 1000 ? translatedText.slice(0, 997) + '...' : translatedText}**`,
            inline: false,
          }
        )
        .setFooter({
          text: `Diterjemahkan oleh Gemini AI • Diminta oleh ${interaction.user.tag}`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('Error saat menjalankan /translate:', error);
      await interaction.editReply(`❌ Gagal menerjemahkan teks: \`${error.message}\``);
    }
  },
};
