const { EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('./utils/premiumManager');

module.exports = (distube) => {
  distube
    .on('playSong', (queue, song) => {
      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('🎶 Sedang Memutar')
        .setDescription(`[**${song.name}**](${song.url})`)
        .setThumbnail(song.thumbnail || null)
        .addFields(
          { name: '⏱️ Durasi', value: `\`${song.formattedDuration}\``, inline: true },
          { name: '👤 Diminta oleh', value: `${song.user}`, inline: true },
          { name: '📡 Platform / Artis', value: song.uploader?.name || song.source || 'Tidak diketahui', inline: true }
        )
        .setFooter({ text: `Volume: ${queue.volume}% | Loop: ${queue.repeatMode ? (queue.repeatMode === 2 ? 'Semua' : 'Lagu') : 'Mati'}` })
        .setTimestamp();

      if (queue.textChannel) {
        queue.textChannel.send({ embeds: [embed] }).catch(console.error);
      }
    })
    .on('addSong', (queue, song) => {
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
        queue.textChannel.send({ embeds: [embed] }).catch(console.error);
      }
    })
    .on('addList', (queue, playlist) => {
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
        queue.textChannel.send({ embeds: [embed] }).catch(console.error);
      }
    })
    .on('error', (error, queue, song) => {
      console.error('DisTube Error:', error);
      const textChannel = queue?.textChannel;
      if (textChannel) {
        const errorMsg = error?.message ? error.message.slice(0, 200) : String(error);
        textChannel.send(`⚠️ Terjadi kesalahan saat memutar lagu: \`${errorMsg}\``).catch(console.error);
      }
    })
    .on('empty', (queue) => {
      // Jika server mengaktifkan 24/7, jangan keluar dan jangan kirim notif keluar
      if (is247Enabled(queue.id)) {
        console.log(`[DisTube] Channel kosong di server ${queue.id}, tetapi 24/7 aktif.`);
        return;
      }

      if (queue.textChannel) {
        queue.textChannel.send('👋 Voice channel kosong, bot keluar dari channel. *(Aktifkan /247 untuk standby terus-menerus)*').catch(console.error);
      }
    })
    .on('finish', (queue) => {
      const has247 = is247Enabled(queue.id);
      if (queue.textChannel) {
        if (has247) {
          queue.textChannel.send('🏁 Semua lagu dalam antrean telah selesai diputar. *(Bot tetap standby 24/7 di voice channel)*').catch(console.error);
        } else {
          queue.textChannel.send('🏁 Semua lagu dalam antrean telah selesai diputar.').catch(console.error);
        }
      }
    })
    .on('disconnect', (queue) => {
      console.log('Bot terputus dari voice channel.');
    });
};
