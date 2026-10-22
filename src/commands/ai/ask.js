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
    .setName('ask')
    .setDescription('Tanya apa saja ke AI Chatbot (Gemini)')
    .addStringOption((option) =>
      option
        .setName('pertanyaan')
        .setDescription('Tulis pertanyaan atau topik yang ingin kamu tanyakan')
        .setRequired(true)
    ),
  async execute(interaction) {
    await interaction.deferReply();

    const prompt = interaction.options.getString('pertanyaan');
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      const setupEmbed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle('🔑 Gemini API Key Belum Dikonfigurasi')
        .setDescription(
          'Untuk menggunakan fitur AI Chatbot, kamu perlu memasukkan **GEMINI_API_KEY** gratis di file `.env` bot kamu.'
        )
        .addFields(
          {
            name: '1. Dapatkan API Key Gratis',
            value: '[Klik di sini untuk AI Studio Google](https://aistudio.google.com/app/apikey)',
          },
          {
            name: '2. Masukkan ke file .env',
            value: '```env\nGEMINI_API_KEY=AIzaSy...\n```',
          }
        )
        .setFooter({ text: 'Dibuat dengan Google Gemini AI' });

      return interaction.editReply({ embeds: [setupEmbed] });
    }

    try {
      const ai = getAIClient(apiKey);
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Kamu adalah asisten Discord bot multifungsi yang ramah, cerdas, dan santai bernama GodzTech. Jawab pertanyaan pengguna berikut secara jelas, akurat, dan gunakan format markdown Discord jika diperlukan:\n\nPertanyaan: ${prompt}`,
              },
            ],
          },
        ],
      });

      const replyText = response.text || 'Maaf, saya tidak dapat menghasilkan respon.';

      // Discord membatasi pesan maksimal 2000 karakter
      if (replyText.length <= 4000) {
        const embed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle('🤖 Jawaban AI (GodzTech)')
          .setDescription(replyText.length > 4096 ? replyText.slice(0, 4093) + '...' : replyText)
          .addFields({ name: '❓ Pertanyaan', value: prompt.slice(0, 1024) })
          .setFooter({
            text: `Ditanyakan oleh ${interaction.user.tag}`,
            iconURL: interaction.user.displayAvatarURL(),
          })
          .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
      } else {
        await interaction.editReply(`**❓ Pertanyaan:** ${prompt}\n\n${replyText.slice(0, 1950)}...`);
      }
    } catch (error) {
      console.error('Error saat memproses /ask:', error);
      await interaction.editReply(`❌ Terjadi kesalahan saat memproses pertanyaan: \`${error.message}\``);
    }
  },
};
