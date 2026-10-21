const { EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('./utils/premiumManager');
const { createMusicButtons } = require('./utils/musicButtonHandler');

module.exports = (distube) => {
  distube
    .on('playSong', (queue, song) => {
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

      if (queue.textChannel) {
        queue.textChannel.send({ embeds: [embed], components: [buttonsRow] }).catch(console.error);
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
        const errorEmbed = new EmbedBuilder()
          .setColor(0xED4245)
          .setDescription(`⚠️ Terjadi kesalahan saat memutar lagu: \`${errorMsg}\``);
        textChannel.send({ embeds: [errorEmbed] }).catch(console.error);
      }
    })
    .on('empty', (queue) => {
      // Jika server mengaktifkan 24/7, jangan keluar dan jangan kirim notif keluar
      if (is247Enabled(queue.id)) {
        console.log(`[DisTube] Channel kosong di server ${queue.id}, tetapi 24/7 aktif.`);
        return;
      }

      if (queue.textChannel) {
        const emptyEmbed = new EmbedBuilder()
          .setColor(0xED4245)
          .setDescription('👋 Voice channel kosong, bot keluar dari channel.\n> *(Aktifkan `/247` untuk standby terus-menerus)*');
        queue.textChannel.send({ embeds: [emptyEmbed] }).catch(console.error);
      }
    })
    .on('finish', (queue) => {
      const has247 = is247Enabled(queue.id);
      if (queue.textChannel) {
        const finishEmbed = new EmbedBuilder()
          .setColor(0x2B2D31)
          .setDescription(
            '🏁 **Semua lagu dalam antrean telah selesai diputar.**' +
            (has247 ? '\n> *(Bot tetap standby 24/7 di voice channel)*' : '')
          );
        queue.textChannel.send({ embeds: [finishEmbed] }).catch(console.error);
      }
    })
    .on('disconnect', (queue) => {
      console.log('Bot terputus dari voice channel.');
    });
};
