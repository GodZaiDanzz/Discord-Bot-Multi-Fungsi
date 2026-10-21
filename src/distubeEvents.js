const { EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('./utils/premiumManager');
const { createMusicButtons } = require('./utils/musicButtonHandler');

/**
 * Membuat Embed untuk Daftar Antrean Musik (Queue)
 */
function buildQueueEmbed(queue) {
  const currentSong = queue.songs[0];
  const upcoming = queue.songs.slice(1);

  let desc = '';
  if (currentSong) {
    const artist = currentSong.uploader?.name;
    const title = currentSong.name;
    const currentName =
      artist && !title.toLowerCase().includes(artist.toLowerCase())
        ? `${title} by ${artist}`
        : title;

    desc += `🎶 **Sedang Memutar:**\n[**${currentName}**](${currentSong.url}) \`[${currentSong.formattedDuration}]\` • Diminta oleh ${currentSong.user}\n\n`;
  }

  if (upcoming.length > 0) {
    desc += `📋 **Antrean Berikutnya (${upcoming.length} lagu):**\n`;
    const limit = 8;
    const list = upcoming.slice(0, limit);
    list.forEach((s, i) => {
      const a = s.uploader?.name;
      const t = s.name;
      const name = a && !t.toLowerCase().includes(a.toLowerCase()) ? `${t} by ${a}` : t;
      desc += `\`${i + 1}.\` [${name}](${s.url}) \`[${s.formattedDuration}]\` • ${s.user}\n`;
    });

    if (upcoming.length > limit) {
      desc += `\n*...dan ${upcoming.length - limit} lagu lainnya dalam antrean.*`;
    }
  } else {
    desc += `📋 **Antrean Berikutnya:**\n*Belum ada lagu berikutnya di dalam antrean.*`;
  }

  return new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('📜 Daftar Antrean Musik')
    .setDescription(desc)
    .setFooter({
      text: `Total: ${queue.songs.length} Lagu • Total Durasi: ${queue.formattedDuration} • Loop: ${queue.repeatMode ? (queue.repeatMode === 2 ? 'Queue' : 'Song') : 'Off'}`,
    })
    .setTimestamp();
}

/**
 * Mengirim atau meng-edit pesan Embed Antrean Musik (Queue Message)
 */
async function updateQueueMessage(distube, queue) {
  if (!queue.textChannel) return null;

  const queueEmbed = buildQueueEmbed(queue);
  const existingQueueMsg = distube.queueMessages.get(queue.id);

  if (existingQueueMsg && existingQueueMsg.channelId === queue.textChannel.id) {
    try {
      await existingQueueMsg.edit({ embeds: [queueEmbed] });
      return existingQueueMsg;
    } catch (e) {
      distube.queueMessages.delete(queue.id);
    }
  }

  // Jika belum ada atau terhapus, kirim pesan antrean baru
  try {
    const qMsg = await queue.textChannel.send({ embeds: [queueEmbed] });
    distube.queueMessages.set(queue.id, qMsg);
    return qMsg;
  } catch (err) {
    console.error('Gagal mengirim pesan antrean:', err);
    return null;
  }
}

module.exports = (distube) => {
  // Inisialisasi Map penyimpanan pesan Queue dan Now Playing
  if (!distube.queueMessages) {
    distube.queueMessages = new Map();
  }
  if (!distube.nowPlayingMessages) {
    distube.nowPlayingMessages = new Map();
  }

  distube
    .on('playSong', async (queue, song) => {
      // 1. Tampilkan / Edit pesan Daftar Antrean (Queue Embed) terlebih dahulu di atas
      await updateQueueMessage(distube, queue);

      // 2. Format judul: jika ada artis dan belum tertulis di judul, sertakan "by <Artis>"
      const artist = song.uploader?.name;
      const title = song.name;
      let displayName = title;
      if (artist && !title.toLowerCase().includes(artist.toLowerCase())) {
        displayName = `${title} by ${artist}`;
      }

      // Tampilan simpel Started Playing sesuai permintaan user
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setDescription(`🎶 Started playing [**${displayName}**](${song.url})`);

      const buttonsRow = createMusicButtons(Boolean(queue.paused));

      // 3. Tampilkan / Edit pesan Started Playing di bawah pesan antrean
      const existingNpMsg = distube.nowPlayingMessages.get(queue.id);
      let edited = false;

      if (existingNpMsg && existingNpMsg.channelId === queue.textChannel?.id) {
        try {
          await existingNpMsg.edit({ embeds: [embed], components: [buttonsRow] });
          edited = true;
        } catch (err) {
          edited = false;
        }
      }

      if (!edited && queue.textChannel) {
        try {
          const newMsg = await queue.textChannel.send({ embeds: [embed], components: [buttonsRow] });
          distube.nowPlayingMessages.set(queue.id, newMsg);
        } catch (err) {
          console.error('Gagal mengirim pesan now playing:', err);
        }
      }
    })
    .on('addSong', async (queue, song) => {
      // Otomatis edit Embed Queue yang ada di atas tanpa mengirim pesan baru!
      await updateQueueMessage(distube, queue);
    })
    .on('addList', async (queue, playlist) => {
      // Otomatis edit Embed Queue yang ada di atas tanpa mengirim pesan baru!
      await updateQueueMessage(distube, queue);
    })
    .on('error', (error, queue, song) => {
      console.error('DisTube Error:', error);
      const textChannel = queue?.textChannel;
      if (textChannel) {
        const errorMsg = error?.message ? error.message.slice(0, 200) : String(error);
        const errorEmbed = new EmbedBuilder()
          .setColor(0xED4245)
          .setDescription(`⚠️ Terjadi kesalahan saat memutar lagu: \`${errorMsg}\``);
        textChannel.send({ embeds: [errorEmbed] }).catch(console.error);
      }
    })
    .on('empty', async (queue) => {
      // Jika server mengaktifkan 24/7, jangan keluar dan jangan kirim notif keluar
      if (is247Enabled(queue.id)) {
        console.log(`[DisTube] Channel kosong di server ${queue.id}, tetapi 24/7 aktif.`);
        return;
      }

      // Hapus pesan queue jika ada
      const qMsg = distube.queueMessages?.get(queue.id);
      if (qMsg) {
        qMsg.delete().catch(() => null);
        distube.queueMessages.delete(queue.id);
      }

      const emptyEmbed = new EmbedBuilder()
        .setColor(0xED4245)
        .setDescription('👋 Voice channel kosong, bot keluar dari channel.\n> *(Aktifkan `/247` untuk standby terus-menerus)*');

      const existingMsg = distube.nowPlayingMessages?.get(queue.id);
      if (existingMsg) {
        try {
          await existingMsg.edit({ embeds: [emptyEmbed], components: [] });
          distube.nowPlayingMessages.delete(queue.id);
          return;
        } catch (e) {
          distube.nowPlayingMessages.delete(queue.id);
        }
      }

      if (queue.textChannel) {
        queue.textChannel.send({ embeds: [emptyEmbed] }).catch(console.error);
      }
    })
    .on('finish', async (queue) => {
      const has247 = is247Enabled(queue.id);

      // Hapus pesan queue saat antrean selesai
      const qMsg = distube.queueMessages?.get(queue.id);
      if (qMsg) {
        qMsg.delete().catch(() => null);
        distube.queueMessages.delete(queue.id);
      }

      const finishEmbed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setDescription(
          '🏁 **Semua lagu dalam antrean telah selesai diputar.**' +
          (has247 ? '\n> *(Bot tetap standby 24/7 di voice channel)*' : '')
        );

      const existingMsg = distube.nowPlayingMessages?.get(queue.id);
      if (existingMsg) {
        try {
          await existingMsg.edit({ embeds: [finishEmbed], components: [] });
          distube.nowPlayingMessages.delete(queue.id);
          return;
        } catch (e) {
          distube.nowPlayingMessages.delete(queue.id);
        }
      }

      if (queue.textChannel) {
        queue.textChannel.send({ embeds: [finishEmbed] }).catch(console.error);
      }
    })
    .on('disconnect', (queue) => {
      console.log('Bot terputus dari voice channel.');
      const qMsg = distube.queueMessages?.get(queue.id);
      if (qMsg) {
        qMsg.delete().catch(() => null);
        distube.queueMessages.delete(queue.id);
      }
      distube.nowPlayingMessages?.delete(queue.id);
    });
};

module.exports.buildQueueEmbed = buildQueueEmbed;
module.exports.updateQueueMessage = updateQueueMessage;
