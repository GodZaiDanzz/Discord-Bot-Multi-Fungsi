require('dotenv').config();
const { REST, Routes } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

const commands = [];
const foldersPath = path.join(__dirname, 'commands');
const commandFolders = fs.readdirSync(foldersPath);

for (const folder of commandFolders) {
  const commandsPath = path.join(foldersPath, folder);
  const commandFiles = fs.readdirSync(commandsPath).filter((file) => file.endsWith('.js'));
  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
      commands.push(command.data.toJSON());
    } else {
      console.warn(`[PERINGATAN] File perintah di ${filePath} tidak memiliki properti "data" atau "execute" yang valid.`);
    }
  }
}

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`🚀 Mulai mendaftarkan ${commands.length} application (/) commands...`);

    // 1. Jika ada GUILD_ID di .env, daftarkan langsung ke server agar instan muncul (0 detik delay)
    if (process.env.GUILD_ID) {
      const guildData = await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
        { body: commands }
      );
      console.log(`⚡ [INSTAN] Berhasil mendaftarkan ${guildData.length} commands ke Server (Guild ID: ${process.env.GUILD_ID})!`);
    }

    // 2. Daftarkan juga secara global untuk semua server
    const globalData = await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log(`🌐 [GLOBAL] Berhasil mendaftarkan ${globalData.length} commands secara global!`);
  } catch (error) {
    console.error('❌ Terjadi kesalahan saat deploy commands:', error);
  }
})();
