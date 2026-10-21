const { Events } = require('discord.js');
const { handleAnonymousInteraction } = require('../utils/anonymousManager');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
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
        ephemeral: true,
      };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorMessage).catch(console.error);
      } else {
        await interaction.reply(errorMessage).catch(console.error);
      }
    }
  },
};
