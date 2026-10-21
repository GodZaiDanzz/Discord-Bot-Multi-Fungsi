# Discord Bot Multi-Fungsi (Node.js & Discord.js v14)

Bot Discord serbaguna, interaktif, dan modern yang dibuat menggunakan **Node.js** dan **discord.js v14**. Dilengkapi dengan pemutar musik multi-platform, kecerdasan buatan (Gemini AI & Image Generator), mini-games interaktif, polling, pesan rahasia anonim, pengingat jadwal, informasi cuaca, dan alat moderasi chat.

---

## 🤖 1. AI Assistant & Image Synthesis (Gemini AI & Image Generator)
| Command | Contoh Penggunaan | Deskripsi |
| :--- | :--- | :--- |
| `/ask <pertanyaan>` | `/ask jelaskan cara kerja closure di JavaScript` | Bertanya apa saja ke asisten AI cerdas GodzTech |
| `/translate <teks> <ke_bahasa>` | `/translate teks:Hello world ke_bahasa:Bahasa Indonesia` | Menerjemahkan bahasa apa pun secara akurat dengan AI |
| `/imagine <prompt> [rasio]` | `/imagine prompt:cyberpunk cat in neon tokyo rasio:16:9` | Membuat karya seni visual HD dari deskripsi teks menggunakan AI |

> **Catatan**: Masukkan `GEMINI_API_KEY` gratis dari [Google AI Studio](https://aistudio.google.com/app/apikey) ke dalam file `.env` Anda.

---

## 🛡️ 2. Moderasi Server
| Command | Contoh Penggunaan | Deskripsi |
| :--- | :--- | :--- |
| `/clear <jumlah> [target]` | `/clear jumlah: 25 target: @spammer` | Menghapus 1–100 pesan sekaligus dari channel secara cepat |

---

## ⏰ 3. Pengingat Jadwal (Personal Reminder)
| Command | Contoh Penggunaan | Deskripsi |
| :--- | :--- | :--- |
| `/remindme <waktu> <pesan> [tujuan]` | `/remindme waktu: 30m pesan: Angkat jemuran tujuan: DM Pribadi` | Mengingatkan tugas atau jadwal otomatis tepat waktu via DM / channel |

---

## 💌 4. Pesan Rahasia Anonim (Secret Message)
| Command | Contoh Penggunaan | Deskripsi |
| :--- | :--- | :--- |
| `/secretmsg` | `/secretmsg target: @teman pesan: Semangat ya! tema: love hancur_dalam: 5 Menit` | Kirim pesan rahasia anonim dengan tema kartu, foto/GIF, self-destruct timer, pengiriman terjadwal, dan tombol balas anonim 2 arah (One-Way Anonymity) |

---

## 🎮 5. Mini-Games & Hiburan Interaktif
| Command | Contoh Penggunaan | Deskripsi |
| :--- | :--- | :--- |
| `/rps [lawan]` | `/rps` atau `/rps lawan:@teman` | Duel Gunting Batu Kertas interaktif solo melawan bot atau tanding PVP dengan teman |
| `/trivia` | `/trivia` | Kuis pengetahuan seru (teknologi, gaming, sains, sejarah) dengan tombol A, B, C, D interaktif |
| `/tebakangka` | `/tebakangka` | Game tebak angka rahasia 1-100 dengan pop-up modal interaktif dan petunjuk pintar |
| `/coinflip [tebakan]` | `/coinflip tebakan:Gambar` | Lempar koin keberuntungan (Gambar atau Angka) dengan perbandingan tebakan |
| `/roll [maksimal]` | `/roll maksimal:20` | Mengocok dadu acak (default: 1 - 6, bisa custom misal d20 / d100) |

---

## 📊 6. Sistem Polling & Utilitas
| Command | Contoh Penggunaan | Deskripsi |
| :--- | :--- | :--- |
| `/help [perintah]` | `/help` atau `/help perintah:secretmsg` | Pusat panduan interaktif, pengenalan bot, dan detail seluruh 25 perintah |
| `/weather <kota>` | `/weather kota:Jakarta` | Menampilkan ramalan dan kondisi cuaca real-time (suhu, kelembapan, angin) kota mana pun |
| `/poll <tanya> <opsi1> <opsi2>...` | `/poll Makan siang apa? Bakso Mie Ayam Nasi Goreng` | Membuat voting resmi dengan reaksi emoji instan |
| `/ping` | `/ping` | Cek latensi bot dan API Discord Gateway |
| `/server` | `/server` | Menampilkan informasi detail server Discord |
| `/user [target]` | `/user` | Menampilkan profil detail pengguna |

---

## 🎵 7. Pemutar Musik Multi-Platform (DisTube)
Mendukung pemutaran dari:
- 🔴 **YouTube** (Video & Playlist)
- 🟢 **Spotify** (Track, Album, Playlist)
- 🟠 **SoundCloud** (Track & Playlist)
- 🟣 **Deezer**
- 🔗 **Direct Audio Link** (`.mp3`, `.wav`, `.ogg`, dll.)

| Command | Deskripsi |
| :--- | :--- |
| `/play <query>` | Memutar musik dari link atau pencarian judul lagu |
| `/pause` | Menjeda musik yang sedang diputar |
| `/resume` | Melanjutkan pemutaran musik yang dijeda |
| `/skip` | Melewati lagu saat ini ke antrean berikutnya |
| `/stop` | Menghentikan musik dan membersihkan antrean |
| `/queue` | Menampilkan daftar antrean lagu saat ini |
| `/nowplaying` | Menampilkan visual progress bar & detail lagu saat ini |
| `/volume <1-100>` | Mengatur tingkat volume suara bot |

---

## 🔗 Link Invite Bot ke Server
👉 **[Undang GodzTech ke Server Discord](https://discord.com/oauth2/authorize?client_id=1562285813457223811&permissions=8&scope=bot%20applications.commands)**

---

## 🛠️ Menjalankan Project

### 1. Konfigurasi File `.env`:
Salin template `.env.example` ke `.env`:
```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id_here
GUILD_ID=your_guild_id_here
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2. Mendaftarkan Slash Commands:
```bash
npm run deploy
```

### 3. Menjalankan Bot:
```bash
npm start
```
