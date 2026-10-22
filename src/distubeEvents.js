const { EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('./utils/premiumManager');
const { createMusicButtons } = require('./utils/musicButtonHandler');
const { recordPlayback } = require('./utils/musicStatsManager');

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

// Mutex queue per guild untuk mencegah race condition (misal playSong + addSong bersamaan)
const queueUpdateLocks = new Map();

/**
 * Mencari dan membersihkan pesan antrean duplikat di channel.
 * Mengembalikan pesan antrean terbaru yang valid (jika ada).
 */
async function getOrCleanQueueMessage(channel, botId, currentMsgId = null) {
  if (!channel || !botId) return null;
  try {
    const fetched = await channel.messages.fetch({ limit: 30 }).catch(() => null);
    if (!fetched || fetched.size === 0) return null;

    // Cari semua pesan dari bot yang memiliki judul embed "📜 Daftar Antrean Musik"
    const queueMessages = fetched
      .filter(
        (m) =>
          m.author.id === botId &&
          m.embeds.length > 0 &&
          m.embeds[0].title === '📜 Daftar Antrean Musik'
      )
      .sort((a, b) => b.createdTimestamp - a.createdTimestamp);

    if (queueMessages.size === 0) return null;

    // Jika ada currentMsgId dari sesi aktif ini, pertahankan pesan tersebut
    if (currentMsgId && queueMessages.has(currentMsgId)) {
      const keeper = queueMessages.get(currentMsgId);
      // Hapus duplikat lainnya
      const duplicates = queueMessages.filter((m) => m.id !== keeper.id);
      for (const [, dupMsg] of duplicates) {
        dupMsg.delete().catch(() => null);
      }
      return keeper;
    }

    // Jika TIDAK ada currentMsgId (sesi pemutaran baru atau bot baru aktif):
    // Semua pesan antrean lama di channel adalah sisa sesi sebelumnya.
    // Hapus SEMUA pesan antrean lama tersebut agar pesan antrean baru dikirim fresh di posisi paling bawah!
    for (const [, oldQueueMsg] of queueMessages) {
      oldQueueMsg.delete().catch(() => null);
    }
    return null;
  } catch (err) {
    console.error('Error saat memeriksa pesan antrean duplikat:', err);
    return null;
  }
}

/**
 * Logika internal updateQueueMessage dengan deduplikasi dan pengecekan channel
 */
async function _doUpdateQueueMessage(distube, queue) {
  if (!queue.textChannel) return null;

  const queueEmbed = buildQueueEmbed(queue);
  const botId = distube.client.user?.id;
  let targetMsg = distube.queueMessages.get(queue.id);

  // 1. Cek recent message di channel untuk menemukan dan membersihkan duplikat
  const existingInChannel = await getOrCleanQueueMessage(
    queue.textChannel,
    botId,
    targetMsg?.id
  );

  if (existingInChannel) {
    targetMsg = existingInChannel;
    distube.queueMessages.set(queue.id, targetMsg);
  }

  // 2. Jika pesan antrean sudah ada (atau baru saja diadopsi dari channel), edit pesan tersebut
  if (targetMsg && targetMsg.channelId === queue.textChannel.id) {
    try {
      await targetMsg.edit({ embeds: [queueEmbed] });
      return targetMsg;
    } catch (e) {
      distube.queueMessages.delete(queue.id);
      targetMsg = null;
    }
  }

  // 3. Jika belum ada pesan antrean sama sekali di channel, kirim pesan baru
  try {
    const qMsg = await queue.textChannel.send({ embeds: [queueEmbed] });
    distube.queueMessages.set(queue.id, qMsg);
    return qMsg;
  } catch (err) {
    console.error('Gagal mengirim pesan antrean:', err);
    return null;
  }
}

/**
 * Mengirim atau meng-edit pesan Embed Antrean Musik (Queue Message) dengan Concurrency Lock
 */
async function updateQueueMessage(distube, queue) {
  if (!queue || !queue.textChannel) return null;

  const guildId = queue.id;
  const prevLock = queueUpdateLocks.get(guildId) || Promise.resolve();

  let releaseLock;
  const currentLock = new Promise((resolve) => {
    releaseLock = resolve;
  });
  queueUpdateLocks.set(guildId, currentLock);

  await prevLock;
  try {
    return await _doUpdateQueueMessage(distube, queue);
  } finally {
    releaseLock();
    if (queueUpdateLocks.get(guildId) === currentLock) {
      queueUpdateLocks.delete(guildId);
    }
  }
}

/**
 * Membersihkan pesan antrean saat playback selesai atau dihentikan
 */
async function cleanupQueueMessages(distube, queueOrGuildId, textChannel = null) {
  const guildId = typeof queueOrGuildId === 'string' ? queueOrGuildId : queueOrGuildId?.id;
  const channel = textChannel || (typeof queueOrGuildId === 'object' ? queueOrGuildId.textChannel : null);

  // 1. Hapus dari memory
  const qMsg = distube.queueMessages?.get(guildId);
  if (qMsg) {
    qMsg.delete().catch(() => null);
    distube.queueMessages.delete(guildId);
  }

  // 2. Scan channel untuk membersihkan pesan "📜 Daftar Antrean Musik" yang tersisa
  if (channel) {
    try {
      const fetched = await channel.messages.fetch({ limit: 25 }).catch(() => null);
      if (fetched) {
        const leftovers = fetched.filter(
          (m) =>
            m.author.id === distube.client?.user?.id &&
            m.embeds?.[0]?.title === '📜 Daftar Antrean Musik'
        );
        for (const [, leftover] of leftovers) {
          leftover.delete().catch(() => null);
        }
      }
    } catch (e) {
      // ignore
    }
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
      // Catat waktu mendengarkan untuk lagu sebelumnya jika berganti langsung
      if (queue._songStartTime && queue._currentSong) {
        const playedSec = Math.round((Date.now() - queue._songStartTime) / 1000);
        recordPlayback(queue._currentSong, queue, playedSec);
      }
      queue._songStartTime = Date.now();
      queue._currentSong = song;

      // 1. Tampilkan / Edit pesan Daftar Antrean (Queue Embed) terlebih dahulu di atas
      const qMsg = await updateQueueMessage(distube, queue);

      // 2. Format judul: jika ada artis dan belum tertulis di judul, sertakan "by <Artis>"
      const artist = song.uploader?.name;
      const title = song.name;
      let displayName = title;
      if (artist && !title.toLowerCase().includes(artist.toLowerCase())) {
        displayName = `${title} by ${artist}`;
      }

      console.log(`[DisTube] 🎶 Started playing: "${displayName}" (${song.url})`);

      // Tampilan simpel Started Playing sesuai permintaan user
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setDescription(`🎶 Started playing [**${displayName}**](${song.url})`);

      const buttonsRow = createMusicButtons(Boolean(queue.paused));

      // 3. Tampilkan / Edit pesan Started Playing tepat di bawah pesan antrean
      let existingNpMsg = distube.nowPlayingMessages.get(queue.id);
      const queueMsg = qMsg || distube.queueMessages.get(queue.id);
      const queueMsgId = queueMsg?.id;
      const queueCreated = queueMsg?.createdTimestamp || 0;

      // Jika existingNpMsg lebih tua dari pesan antrean (posisinya di atas antrean),
      // hapus pesan lama tersebut agar Started Playing selalu berada di bawah antrean!
      if (existingNpMsg && existingNpMsg.createdTimestamp < queueCreated) {
        existingNpMsg.delete().catch(() => null);
        distube.nowPlayingMessages.delete(queue.id);
        existingNpMsg = null;
      }

      // Bersihkan pesan Started Playing lama di channel yang posisinya di atas antrean
      if (!existingNpMsg && queue.textChannel) {
        try {
          const recentMsgs = await queue.textChannel.messages.fetch({ limit: 15 }).catch(() => null);
          if (recentMsgs) {
            const oldNpMsgs = recentMsgs.filter(
              (m) =>
                m.author.id === distube.client.user?.id &&
                m.id !== queueMsgId &&
                (m.embeds?.[0]?.description?.startsWith('🎶 Started playing') ||
                  m.components?.[0]?.components?.some((b) => b.customId?.startsWith('music_')))
            );
            for (const [, oldMsg] of oldNpMsgs) {
              oldMsg.delete().catch(() => null);
            }
          }
        } catch (e) {
          // ignore
        }
      }

      let edited = false;
      if (existingNpMsg && existingNpMsg.channelId === queue.textChannel?.id) {
        try {
          await existingNpMsg.edit({ embeds: [embed], components: [buttonsRow] });
          edited = true;
          console.log('[DisTube] ✅ Berhasil update pesan Started Playing.');
        } catch (err) {
          distube.nowPlayingMessages.delete(queue.id);
          existingNpMsg = null;
          edited = false;
        }
      }

      if (!edited && queue.textChannel) {
        try {
          const newMsg = await queue.textChannel.send({ embeds: [embed], components: [buttonsRow] });
          distube.nowPlayingMessages.set(queue.id, newMsg);
          console.log('[DisTube] ✅ Berhasil mengirim pesan Started Playing baru ke bawah antrean.');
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
        let errorMsg = error?.message ? error.message.slice(0, 200) : String(error);
        if (errorMsg.includes('ffmpeg exited with code 1')) {
          errorMsg = 'Stream audio terputus atau dibatasi oleh platform (ffmpeg code 1)';
        }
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

      // Rekam waktu lagu jika terputus
      if (queue._songStartTime && queue._currentSong) {
        const playedSec = Math.round((Date.now() - queue._songStartTime) / 1000);
        recordPlayback(queue._currentSong, queue, playedSec);
        queue._songStartTime = null;
        queue._currentSong = null;
      }

      // Bersihkan pesan antrean
      await cleanupQueueMessages(distube, queue);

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
    .on('finishSong', (queue, song) => {
      if (queue._songStartTime) {
        const playedSec = Math.round((Date.now() - queue._songStartTime) / 1000);
        recordPlayback(song, queue, playedSec);
        queue._songStartTime = null;
        queue._currentSong = null;
      }
    })
    .on('finish', async (queue) => {
      const has247 = is247Enabled(queue.id);

      // Rekam waktu lagu terakhir
      if (queue._songStartTime && queue._currentSong) {
        const playedSec = Math.round((Date.now() - queue._songStartTime) / 1000);
        recordPlayback(queue._currentSong, queue, playedSec);
        queue._songStartTime = null;
        queue._currentSong = null;
      }

      // Bersihkan pesan antrean saat playback selesai
      await cleanupQueueMessages(distube, queue);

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
    .on('deleteQueue', async (queue) => {
      if (queue._songStartTime && queue._currentSong) {
        const playedSec = Math.round((Date.now() - queue._songStartTime) / 1000);
        recordPlayback(queue._currentSong, queue, playedSec);
        queue._songStartTime = null;
        queue._currentSong = null;
      }
      // DisTube menghancurkan antrean
      await cleanupQueueMessages(distube, queue);
    })
    .on('disconnect', async (queue) => {
      console.log('Bot terputus dari voice channel.');
      if (queue._songStartTime && queue._currentSong) {
        const playedSec = Math.round((Date.now() - queue._songStartTime) / 1000);
        recordPlayback(queue._currentSong, queue, playedSec);
        queue._songStartTime = null;
        queue._currentSong = null;
      }
      await cleanupQueueMessages(distube, queue);
      distube.nowPlayingMessages?.delete(queue.id);
    });
};

module.exports.buildQueueEmbed = buildQueueEmbed;
module.exports.updateQueueMessage = updateQueueMessage;
module.exports.cleanupQueueMessages = cleanupQueueMessages;
module.exports.getOrCleanQueueMessage = getOrCleanQueueMessage;
