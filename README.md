# Discord Bot (Node.js & Discord.js v14)

Bot Discord modular yang dibuat menggunakan **Node.js** dan **discord.js v14**.

## 🚀 Fitur Saat Ini
- 🏓 `/ping` - Cek latensi bot dan API Discord.
- 🏰 `/server` - Informasi detail server Discord.
- 👤 `/user` - Informasi profil akun Discord pengguna.
- ⚡ **Modular Event & Command Handler** - Memudahkan penambahan fitur baru tanpa merusak kode utama.

## 🔗 Link Invite Bot ke Server Anda
Klik tautan berikut untuk mengundang bot ke server Discord Anda:
👉 [Undang Bot ke Server](https://discord.com/oauth2/authorize?client_id=1562285813457223811&permissions=8&scope=bot%20applications.commands)

---

## 🛠️ Perintah Terminal

### 1. Mendaftarkan Slash Commands ke Discord:
```bash
npm run deploy
```

### 2. Menjalankan Bot:
```bash
npm start
```

---

## 📁 Struktur Direktori
```
BOT DISCORD/
├── src/
│   ├── commands/
│   │   └── utility/
│   │       ├── ping.js
│   │       ├── server.js
│   │       └── user.js
│   ├── events/
│   │   ├── ready.js
│   │   └── interactionCreate.js
│   ├── deploy-commands.js
│   └── index.js
├── .env
├── .gitignore
├── package.json
└── README.md
```
