const { Events, MessageFlags } = require('discord.js');
const { handleAnonymousInteraction } = require('../utils/anonymousManager');
const { handleMusicButton } = require('../utils/musicButtonHandler');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    // Tangani tombol kontrol musik (Pause, Resume, Skip, Stop)
    if (interaction.isButton() && interaction.customId.startsWith('music_')) {
      return handleMusicButton(interaction);
    }

    // Tangani tombol dan modal balasan pesan anonim
    if (
      (interaction.isButton() && interaction.customId.startsWith('reply_anon_')) ||
      (interaction.isModalSubmit() && interaction.customId.startsWith('modal_anon_reply_'))
    ) {
      return handleAnonymousInteraction(interaction);
    }

    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);

    if (!command) {
      console.error(`Tidak ada perintah yang cocok dengan nama ${interaction.commandName}.`);
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`Error saat menjalankan perintah /${interaction.commandName}:`, error);

      const errorMessage = {
        content: '⚠️ Terjadi kesalahan saat menjalankan perintah ini!',
        flags: MessageFlags.Ephemeral,
      };

      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.followUp(errorMessage).catch(() => null);
        } else {
          await interaction.reply(errorMessage).catch(() => null);
        }
      } catch (e) {
        // Abaikan error secondary jika interaction sudah kedaluwarsa di sisi Discord
      }
    }
  },
};
