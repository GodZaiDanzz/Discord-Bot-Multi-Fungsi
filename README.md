# Discord Bot Multi-Fungsi (Node.js & Discord.js v14)

Bot Discord modular dan modern yang dibuat menggunakan **Node.js** dan **discord.js v14** dengan pemutar musik multi-platform yang didukung oleh **DisTube**.

## 🎵 Fitur Pemutar Musik Multi-Platform
Mendukung pemutaran musik dari:
- 🔴 **YouTube** (Video & Playlist)
- 🟢 **Spotify** (Track, Album, Playlist)
- 🟠 **SoundCloud** (Track & Playlist)
- 🟣 **Deezer**
- 🔗 **Direct Audio Link** (URL langsung file `.mp3`, `.wav`, `.ogg`, dll.)

### 📋 Daftar Perintah Musik
| Command | Deskripsi |
| :--- | :--- |
| `/play <query>` | Memutar musik dari link atau pencarian judul lagu |
| `/pause` | Menjeda musik yang sedang diputar |
| `/resume` | Melanjutkan pemutaran musik yang dijeda |
| `/skip` | Melewati lagu saat ini ke antrean berikutnya |
| `/stop` | Menghentikan musik dan membersihkan antrean |
| `/queue` | Menampilkan daftar antrean lagu saat ini |
| `/nowplaying` | Menampilkan visual progress bar & detail lagu yang sedang diputar |
| `/volume <1-100>` | Mengatur tingkat volume suara bot |

---

## 🛠️ Fitur Utilitas
| Command | Deskripsi |
| :--- | :--- |
| `/ping` | Cek latensi bot dan API Discord |
| `/server` | Menampilkan informasi detail server Discord |
| `/user [target]` | Menampilkan profil detail pengguna |

---

## 🔗 Link Invite Bot ke Server Anda
Klik tautan berikut untuk mengundang bot ke server Discord Anda:
👉 [Undang Bot ke Server](https://discord.com/oauth2/authorize?client_id=1562285813457223811&permissions=8&scope=bot%20applications.commands)

---

## 🚀 Menjalankan Project

### 1. Install Dependensi:
```bash
npm install
```

### 2. Konfigurasi Environment:
Salin `.env.example` menjadi `.env` lalu masukkan token dan client ID bot Anda:
```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id_here
```

### 3. Deploy Slash Commands:
```bash
npm run deploy
```

### 4. Jalankan Bot:
```bash
npm start
```

---

## 📁 Struktur Direktori
```
BOT DISCORD/
├── src/
│   ├── commands/
│   │   ├── music/
│   │   │   ├── nowplaying.js
│   │   │   ├── pause.js
│   │   │   ├── play.js
│   │   │   ├── queue.js
│   │   │   ├── resume.js
│   │   │   ├── skip.js
│   │   │   ├── stop.js
│   │   │   └── volume.js
│   │   └── utility/
│   │       ├── ping.js
│   │       ├── server.js
│   │       └── user.js
│   ├── events/
│   │   ├── ready.js
│   │   └── interactionCreate.js
│   ├── deploy-commands.js
│   ├── distubeEvents.js
│   └── index.js
├── .env
├── .env.example
├── .gitignore
├── package.json
└── README.md
```
