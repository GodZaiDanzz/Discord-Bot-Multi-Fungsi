const { EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('./utils/premiumManager');
const { createMusicButtons } = require('./utils/musicButtonHandler');

module.exports = (distube) => {
  // Map untuk menyimpan pesan Now Playing per guild agar dapat di-edit secara dinamis (Zero Spam)
  if (!distube.nowPlayingMessages) {
    distube.nowPlayingMessages = new Map();
  }

  distube
    .on('playSong', async (queue, song) => {
      // Format judul: jika ada artis dan belum tertulis di judul, sertakan "by <Artis>"
      const artist = song.uploader?.name;
      const title = song.name;
      let displayName = title;
      if (artist && !title.toLowerCase().includes(artist.toLowerCase())) {
        displayName = `${title} by ${artist}`;
      }

      // Tampilan simpel sesuai permintaan user
      const embed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setDescription(`🎶 Started playing [**${displayName}**](${song.url})`);

      const buttonsRow = createMusicButtons(Boolean(queue.paused));

      // Cek apakah sudah ada pesan Now Playing sebelumnya di guild ini
      const existingMsg = distube.nowPlayingMessages.get(queue.id);
      let edited = false;

      if (existingMsg && existingMsg.channelId === queue.textChannel?.id) {
        try {
          await existingMsg.edit({ embeds: [embed], components: [buttonsRow] });
          edited = true;
        } catch (err) {
          // Jika pesan telah dihapus oleh member/bot, tandai false agar mengirim pesan baru
          edited = false;
        }
      }

      // Jika belum ada pesan atau pesan lama terhapus, kirim pesan baru dan simpan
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
      const embed = new EmbedBuilder()
        .setColor(0x00FF88)
        .setTitle('➕ Ditambahkan ke Antrean')
        .setDescription(`[**${song.name}**](${song.url})`)
        .setThumbnail(song.thumbnail || null)
        .addFields(
          { name: '⏱️ Durasi', value: `\`${song.formattedDuration}\``, inline: true },
          { name: '🔢 Posisi Antrean', value: `#${queue.songs.length}`, inline: true },
          { name: '👤 Diminta oleh', value: `${song.user}`, inline: true }
        )
        .setTimestamp();

      if (queue.textChannel) {
        try {
          const msg = await queue.textChannel.send({ embeds: [embed] });
          // Auto-delete pesan notifikasi addSong setelah 6 detik agar chat tetap bersih
          setTimeout(() => msg.delete().catch(() => null), 6000);
        } catch (err) {
          console.error(err);
        }
      }
    })
    .on('addList', async (queue, playlist) => {
      const embed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle('📑 Playlist Ditambahkan')
        .setDescription(`[**${playlist.name}**](${playlist.url})`)
        .addFields(
          { name: '🎵 Total Lagu', value: `${playlist.songs.length} lagu`, inline: true },
          { name: '⏱️ Total Durasi', value: `\`${playlist.formattedDuration}\``, inline: true },
          { name: '👤 Diminta oleh', value: `${playlist.user}`, inline: true }
        )
        .setTimestamp();

      if (queue.textChannel) {
        try {
          const msg = await queue.textChannel.send({ embeds: [embed] });
          // Auto-delete notifikasi playlist setelah 8 detik agar chat rapi
          setTimeout(() => msg.delete().catch(() => null), 8000);
        } catch (err) {
          console.error(err);
        }
      }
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

      const emptyEmbed = new EmbedBuilder()
        .setColor(0xED4245)
        .setDescription('👋 Voice channel kosong, bot keluar dari channel.\n> *(Aktifkan `/247` untuk standby terus-menerus)*');

      // Edit pesan Now Playing yang ada alih-alih spam pesan baru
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
      const finishEmbed = new EmbedBuilder()
        .setColor(0x2B2D31)
        .setDescription(
          '🏁 **Semua lagu dalam antrean telah selesai diputar.**' +
          (has247 ? '\n> *(Bot tetap standby 24/7 di voice channel)*' : '')
        );

      // Edit pesan Now Playing yang ada alih-alih spam pesan baru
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
      distube.nowPlayingMessages?.delete(queue.id);
    });
};
