const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, EmbedBuilder } = require('discord.js');
const { is247Enabled } = require('./premiumManager');

/**
 * Membuat ActionRow berisi tombol kontrol musik (Kembali, Pause/Resume, Skip, Stop)
 */
function createMusicButtons(isPaused = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('music_previous')
      .setLabel('Back')
      .setEmoji('⏮️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_pause')
      .setLabel(isPaused ? 'Resume' : 'Pause')
      .setEmoji(isPaused ? '▶️' : '⏸️')
      .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_skip')
      .setLabel('Skip')
      .setEmoji('⏭️')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('music_stop')
      .setLabel('Stop')
      .setEmoji('⏹️')
      .setStyle(ButtonStyle.Secondary)
  );
}

/**
 * Menangani interaksi tombol musik dari pesan Now Playing
 */
async function handleMusicButton(interaction) {
  const { customId, client, guild, member } = interaction;
  const queue = client.distube.getQueue(guild.id);

  // Pastikan member berada di voice channel yang sama dengan bot
  const userVoiceChannel = member.voice?.channel;
  const botVoiceChannel = guild.members.me?.voice?.channel;

  if (!userVoiceChannel) {
    return interaction.reply({
      content: '⚠️ Kamu harus bergabung ke dalam voice channel terlebih dahulu!',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (botVoiceChannel && userVoiceChannel.id !== botVoiceChannel.id) {
    return interaction.reply({
      content: `⚠️ Kamu harus berada di voice channel yang sama dengan bot (<#${botVoiceChannel.id}>)!`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!queue) {
    return interaction.reply({
      content: '❌ Tidak ada musik yang sedang diputar saat ini!',
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    if (customId === 'music_previous') {
      if (!queue.previousSongs?.length && queue.repeatMode !== 2) {
        return interaction.reply({
          content: '⚠️ Tidak ada lagu sebelumnya dalam antrean riwayat pemutaran!',
          flags: MessageFlags.Ephemeral,
        });
      }

      await queue.previous();
      return await interaction.deferUpdate().catch(() => null);
    }

    if (customId === 'music_pause') {
      if (queue.paused) {
        queue.resume();
        const updatedRow = createMusicButtons(false);
        return await interaction.update({ components: [updatedRow] });
      } else {
        queue.pause();
        const updatedRow = createMusicButtons(true);
        return await interaction.update({ components: [updatedRow] });
      }
    }

    if (customId === 'music_skip') {
      if (queue.songs.length <= 1 && !queue.autoplay) {
        return interaction.reply({
          content: '⚠️ Tidak ada lagu berikutnya di dalam antrean untuk dilewati!',
          flags: MessageFlags.Ephemeral,
        });
      }

      await queue.skip();
      return await interaction.deferUpdate().catch(() => null);
    }

    if (customId === 'music_stop') {
      await queue.stop();
      const has247 = is247Enabled(guild.id);

      // Hapus pesan queue jika ada
      const qMsg = client.distube.queueMessages?.get(guild.id);
      if (qMsg) {
        qMsg.delete().catch(() => null);
        client.distube.queueMessages.delete(guild.id);
      }

      client.distube.nowPlayingMessages?.delete(guild.id);

      const stopEmbed = new EmbedBuilder()
        .setColor(0xED4245)
        .setDescription(
          `⏹️ Pemutaran musik dihentikan oleh <@${interaction.user.id}>.` +
          (has247
            ? '\n> *(Bot tetap standby 24/7 di voice channel)*'
            : '\n> *(Antrean dibersihkan dan bot keluar dari voice channel)*')
        );

      if (!has247) {
        client.distube.voices.leave(guild.id);
      }

      return await interaction.update({ embeds: [stopEmbed], components: [] });
    }
  } catch (err) {
    console.error('Error saat menangani tombol musik:', err);
    if (!interaction.replied && !interaction.deferred) {
      return interaction.reply({
        content: `⚠️ Terjadi kesalahan: \`${err.message}\``,
        flags: MessageFlags.Ephemeral,
      });
    }
  }
}

module.exports = {
  createMusicButtons,
  handleMusicButton,
};
