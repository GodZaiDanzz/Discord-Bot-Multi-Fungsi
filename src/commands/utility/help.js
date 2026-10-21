const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require('discord.js');

const CATEGORIES = {
  music: {
    label: 'Pemutar Musik',
    emoji: '🎵',
    description: 'Perintah pemutar musik multi-platform (YouTube, Spotify, SoundCloud, dll.)',
    commands: [
      { name: '/play <query>', desc: 'Memutar musik dengan prioritas bertingkat Spotify -> YouTube -> SoundCloud atau URL audio langsung.' },
      { name: '/pause', desc: 'Menjeda pemutaran lagu saat ini.' },
      { name: '/resume', desc: 'Melanjutkan lagu yang sedang dijeda.' },
      { name: '/skip', desc: 'Melewati lagu saat ini ke antrean berikutnya.' },
      { name: '/previous', desc: 'Memutar kembali lagu sebelumnya dari riwayat antrean.' },
      { name: '/stop', desc: 'Menghentikan musik, mengosongkan antrean, dan keluar dari voice channel.' },
      { name: '/queue', desc: 'Melihat daftar urutan lagu yang ada di antrean.' },
      { name: '/nowplaying', desc: 'Melihat detail lagu yang sedang diputar lengkap dengan visual progress bar.' },
      { name: '/volume <1-100>', desc: 'Mengatur tingkat kenyaringan suara musik bot.' },
      { name: '/247 [status]', desc: 'Mengaktifkan atau menonaktifkan mode standby 24/7 di voice channel (Fitur Premium & Owner).' },
    ],
  },
  ai: {
    label: 'Kecerdasan Buatan (Gemini & Image AI)',
    emoji: '🤖',
    description: 'Chatbot pintar, penerjemah, dan generator gambar AI',
    commands: [
      { name: '/ask <pertanyaan>', desc: 'Bertanya apa saja ke asisten AI pintar (bisa tanya coding, tugas, cerita, dll.).' },
      { name: '/translate <teks> <ke_bahasa>', desc: 'Menerjemahkan teks kalimat/paragraf ke 10+ bahasa dunia secara akurat.' },
      { name: '/imagine <prompt> [rasio]', desc: 'Membuat gambar seni atau visual realistis dari deskripsi teks menggunakan AI.' },
    ],
  },
  secret: {
    label: 'Pesan Rahasia (Secret Message)',
    emoji: '💌',
    description: 'Sistem pesan rahasia anonim dua arah dengan tema kartu dan self-destruct',
    commands: [
      {
        name: '/secretmsg <target> <pesan> [tema] [hancur_dalam] [gambar] [tunda_menit] [mode]',
        desc: 'Kirim pesan rahasia anonim ke seseorang via DM atau channel (Menfess). Dilengkapi 5 tema kartu, balas anonim 2 arah (One-Way Anonymity), self-destruct timer, lampiran gambar/GIF, dan pengiriman terjadwal.',
      },
    ],
  },
  games: {
    label: 'Mini-Games & Hiburan',
    emoji: '🎮',
    description: 'Permainan interaktif untuk seru-seruan bareng member server',
    commands: [
      { name: '/trivia', desc: 'Kuis trivia wawasan umum dengan tombol pilihan ganda A, B, C, D interaktif.' },
      { name: '/tebakangka', desc: 'Mini-game menebak angka rahasia 1-100 dengan pop-up formulir modal dan petunjuk pintar.' },
      { name: '/rps [lawan]', desc: 'Bermain duel Gunting Batu Kertas interaktif solo melawan Bot atau tantang teman (PVP).' },
      { name: '/coinflip [tebakan]', desc: 'Lempar koin keberuntungan (Gambar atau Angka) dengan pencocokan hasil tebakan.' },
      { name: '/roll [maksimal]', desc: 'Mengocok dadu acak (default 1-6, atau custom seperti d20 / d100).' },
    ],
  },
  moderation: {
    label: 'Moderasi Server',
    emoji: '🛡️',
    description: 'Alat bantu admin & moderator untuk merapikan server',
    commands: [
      { name: '/clear <jumlah> [target]', desc: 'Menghapus 1–100 pesan sekaligus dari channel secara instan. Bisa filter per member (khusus pemegang izin Manage Messages).' },
    ],
  },
  utility: {
    label: 'Utilitas & Pengingat',
    emoji: '📊',
    description: 'Alat bantu produktivitas, polling, cuaca, pengingat, dan info server',
    commands: [
      { name: '/remindme <waktu> <pesan> [tujuan]', desc: 'Mengatur pengingat otomatis (contoh waktu: 10m, 1h, 1d) via DM atau channel.' },
      { name: '/weather <kota>', desc: 'Melihat info ramalan dan kondisi cuaca real-time di kota mana pun di dunia.' },
      { name: '/poll <tanya> <opsi1> <opsi2>...', desc: 'Membuat voting resmi server dengan reaksi emoji angka instan.' },
      { name: '/ping', desc: 'Cek latensi respon bot dan koneksi Gateway API Discord.' },
      { name: '/server', desc: 'Melihat ringkasan informasi dan statistik server saat ini.' },
      { name: '/user [target]', desc: 'Melihat profil detail akun Discord pengguna.' },
      { name: '/premium <status|add|remove|list>', desc: 'Cek status lisensi Premium dan pengelolaan hak akses bot (Khusus Owner).' },
      { name: '/help [perintah]', desc: 'Membuka menu panduan interaktif ini atau melihat detail perintah tertentu.' },
    ],
  },
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Panduan lengkap, pengenalan bot, dan daftar seluruh perintah yang tersedia')
    .addStringOption((option) =>
      option
        .setName('perintah')
        .setDescription('Cari detail perintah tertentu (contoh: play, secretmsg, remindme)')
        .setRequired(false)
    ),

  async execute(interaction) {
    const query = interaction.options.getString('perintah');

    // Jika pengguna mencari spesifik 1 perintah
    if (query) {
      const cleanQuery = query.toLowerCase().replace('/', '');
      let foundCommand = null;
      let foundCategory = null;

      for (const [catKey, catData] of Object.entries(CATEGORIES)) {
        const cmd = catData.commands.find((c) => c.name.toLowerCase().includes(cleanQuery));
        if (cmd) {
          foundCommand = cmd;
          foundCategory = catData;
          break;
        }
      }

      if (foundCommand) {
        const detailEmbed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle(`📖 Detail Perintah: \`${foundCommand.name.split(' ')[0]}\``)
          .addFields(
            { name: '📂 Kategori', value: `${foundCategory.emoji} ${foundCategory.label}`, inline: true },
            { name: '⚙️ Format Penggunaan', value: `\`${foundCommand.name}\``, inline: false },
            { name: '📝 Fungsi & Penjelasan', value: foundCommand.desc, inline: false }
          )
          .setFooter({ text: 'Ketik /help tanpa opsi untuk melihat seluruh menu kategori' })
          .setTimestamp();

        return interaction.reply({ embeds: [detailEmbed] });
      } else {
        return interaction.reply({
          content: `⚠️ Perintah \`/${cleanQuery}\` tidak ditemukan! Ketik \`/help\` untuk melihat seluruh daftar perintah.`,
          ephemeral: true,
        });
      }
    }

    // Tampilan Menu Utama (Overview Embed)
    const botUser = interaction.client.user;

    const buildOverviewEmbed = () => {
      return new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`🌟 Pusat Panduan & Informasi ${botUser.username}`)
        .setThumbnail(botUser.displayAvatarURL({ dynamic: true }))
        .setDescription(
          `### 🤖 Apa itu ${botUser.username}?\n` +
          `**${botUser.username}** adalah **Bot Discord Multi-Fungsi All-in-One** yang dirancang untuk melengkapi kebutuhan hiburan, produktivitas, dan kenyamanan server Discord Anda!\n\n` +
          `Dilengkapi teknologi mutakhir mulai dari **Pemutar Musik Multi-Platform** tanpa lag, **Standby Voice 24/7 (Premium)**, **Kecerdasan Buatan (Google Gemini AI)**, **Pesan Rahasia Anonim 2 Arah**, **Mini-Games**, hingga alat **Moderasi & Pengingat Otomatis**.\n\n` +
          `---`
        )
        .addFields(
          {
            name: '🎵 Pemutar Musik & Voice (10 Perintah)',
            value: '`/play`, `/pause`, `/resume`, `/skip`, `/previous`, `/stop`, `/queue`, `/nowplaying`, `/volume`, `/247`',
            inline: false,
          },
          {
            name: '🤖 Kecerdasan Buatan (3 Perintah)',
            value: '`/ask`, `/translate`, `/imagine`',
            inline: false,
          },
          {
            name: '💌 Pesan Rahasia Anonim (1 Perintah)',
            value: '`/secretmsg` *(Dukungan tema, foto, balas anonim, self-destruct)*',
            inline: false,
          },
          {
            name: '🎮 Mini-Games & Hiburan (5 Perintah)',
            value: '`/trivia`, `/tebakangka`, `/rps`, `/coinflip`, `/roll`',
            inline: false,
          },
          {
            name: '🛡️ Moderasi Server (1 Perintah)',
            value: '`/clear`',
            inline: false,
          },
          {
            name: '📊 Utilitas & Lisensi (8 Perintah)',
            value: '`/remindme`, `/weather`, `/poll`, `/ping`, `/server`, `/user`, `/premium`, `/help`',
            inline: false,
          }
        )
        .setFooter({
          text: `Total: 28 Perintah Aktif • Melayani ${interaction.client.guilds.cache.size} Server`,
          iconURL: interaction.user.displayAvatarURL(),
        })
        .setTimestamp();
    };

    const buildCategoryEmbed = (catKey) => {
      const cat = CATEGORIES[catKey];
      const cmdList = cat.commands
        .map((c) => `### \`${c.name}\`\n> ${c.desc}`)
        .join('\n\n');

      return new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`${cat.emoji} Kategori: ${cat.label}`)
        .setDescription(`*${cat.description}*\n\n${cmdList}`)
        .setFooter({ text: 'Pilih "🏠 Menu Utama" pada dropdown untuk kembali ke ringkasan' })
        .setTimestamp();
    };

    const menuRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('help_category_select')
        .setPlaceholder('📂 Pilih Kategori Perintah untuk Melihat Detail...')
        .addOptions(
          {
            label: 'Menu Utama (Ringkasan)',
            value: 'home',
            description: 'Kembali ke halaman informasi umum & ringkasan bot',
            emoji: '🏠',
          },
          {
            label: 'Pemutar Musik',
            value: 'music',
            description: 'Daftar perintah memutar musik & antrean lagu',
            emoji: '🎵',
          },
          {
            label: 'Kecerdasan Buatan (AI)',
            value: 'ai',
            description: 'Chatbot tanya jawab dan penerjemah bahasa',
            emoji: '🤖',
          },
          {
            label: 'Pesan Rahasia Anonim',
            value: 'secret',
            description: 'Kirim pesan rahasia DM/channel dan balas anonim',
            emoji: '💌',
          },
          {
            label: 'Mini-Games & Hiburan',
            value: 'games',
            description: 'Kuis trivia, tebak angka, koin, dadu',
            emoji: '🎮',
          },
          {
            label: 'Moderasi Server',
            value: 'moderation',
            description: 'Hapus pesan massal cepat (Clear)',
            emoji: '🛡️',
          },
          {
            label: 'Utilitas & Pengingat',
            value: 'utility',
            description: 'Pengingat waktu, voting poll, latensi, dan info',
            emoji: '📊',
          }
        )
    );

    const buttonRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Undang Bot ke Server')
        .setStyle(ButtonStyle.Link)
        .setURL(`https://discord.com/oauth2/authorize?client_id=${interaction.client.user.id}&permissions=8&scope=bot%20applications.commands`),
      new ButtonBuilder()
        .setLabel('GitHub Repositori')
        .setStyle(ButtonStyle.Link)
        .setURL('https://github.com/GodZaiDanzz/Discord-Bot-Multi-Fungsi')
    );

    await interaction.reply({
      embeds: [buildOverviewEmbed()],
      components: [menuRow, buttonRow],
    });
    const response = await interaction.fetchReply();

    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.StringSelect,
      time: 120_000,
    });

    collector.on('collect', async (i) => {
      if (i.user.id !== interaction.user.id) {
        return i.reply({
          content: '⚠️ Menu ini dibuka oleh orang lain. Jalankan `/help` untuk membuka menu interaktif milikmu!',
          ephemeral: true,
        });
      }

      const selected = i.values[0];

      if (selected === 'home') {
        await i.update({ embeds: [buildOverviewEmbed()] });
      } else if (CATEGORIES[selected]) {
        await i.update({ embeds: [buildCategoryEmbed(selected)] });
      }
    });

    collector.on('end', () => {
      interaction.editReply({ components: [buttonRow] }).catch(() => null);
    });
  },
};
