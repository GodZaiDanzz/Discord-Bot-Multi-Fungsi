const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

function getWeatherEmoji(desc) {
  const d = desc.toLowerCase();
  if (d.includes('rain') || d.includes('drizzle')) return '🌧️';
  if (d.includes('thunder') || d.includes('storm')) return '⛈️';
  if (d.includes('snow') || d.includes('ice')) return '❄️';
  if (d.includes('cloud') || d.includes('overcast')) return '☁️';
  if (d.includes('fog') || d.includes('mist') || d.includes('haze')) return '🌫️';
  if (d.includes('clear') || d.includes('sun')) return '☀️';
  return '🌤️';
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('weather')
    .setDescription('Menampilkan ramalan dan kondisi cuaca real-time di kota mana pun')
    .addStringOption((option) =>
      option
        .setName('kota')
        .setDescription('Nama kota (contoh: Jakarta, Bandung, Tokyo, London, Seoul)')
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const city = interaction.options.getString('kota');

    try {
      const response = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, {
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        throw new Error('Kota tidak ditemukan atau layanan cuaca sedang sibuk.');
      }

      const data = await response.json();

      if (!data.current_condition || data.current_condition.length === 0) {
        return interaction.editReply(`⚠️ Tidak dapat menemukan informasi cuaca untuk kota **${city}**.`);
      }

      const current = data.current_condition[0];
      const area = data.nearest_area?.[0];
      const areaName = area?.areaName?.[0]?.value || city;
      const country = area?.country?.[0]?.value || '';
      const conditionDesc = current.weatherDesc?.[0]?.value || 'Cerah';
      const emoji = getWeatherEmoji(conditionDesc);

      const embed = new EmbedBuilder()
        .setColor(0x00A8FF)
        .setTitle(`${emoji} Cuaca Real-Time: ${areaName}${country ? `, ${country}` : ''}`)
        .setDescription(`Kondisi saat ini: **${conditionDesc}**`)
        .addFields(
          { name: '🌡️ Suhu Saat Ini', value: `**${current.temp_C}°C** / ${(Number(current.temp_C) * 9 / 5 + 32).toFixed(1)}°F`, inline: true },
          { name: '🤒 Terasa Seperti', value: `**${current.FeelsLikeC}°C**`, inline: true },
          { name: '💧 Kelembapan', value: `**${current.humidity}%**`, inline: true },
          { name: '💨 Kecepatan Angin', value: `**${current.windspeedKmph} km/jam**`, inline: true },
          { name: '☀️ Indeks UV', value: `**${current.uvIndex}**`, inline: true },
          { name: '👁️ Jarak Pandang', value: `**${current.visibility} km**`, inline: true }
        )
        .setFooter({ text: `Diminta oleh ${interaction.user.tag} • Data Live wttr.in` })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('Error saat mengambil data cuaca:', error);
      await interaction.editReply(`❌ Gagal mengambil info cuaca: \`${error.message}\``);
    }
  },
};
