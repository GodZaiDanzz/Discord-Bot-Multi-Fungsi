const { createCanvas, loadImage } = require('@napi-rs/canvas');

/**
 * Menggambar rounded rectangle pada canvas 2D context
 */
function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

/**
 * Truncate teks agar tidak overflow dari kotak
 */
function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let str = text;
  while (str.length > 0 && ctx.measureText(str + '...').width > maxWidth) {
    str = str.slice(0, -1);
  }
  return str + '...';
}

/**
 * Menggambar pola not musik halus di latar belakang
 */
function drawMusicBackgroundWatermark(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 3;

  // Garis stave musik meliuk
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(0, height * 0.12 + i * 28);
    ctx.bezierCurveTo(
      width * 0.35, height * 0.02 + i * 28,
      width * 0.65, height * 0.38 + i * 28,
      width, height * 0.15 + i * 28
    );
    ctx.stroke();
  }

  // Simbol not balok besar
  ctx.font = 'bold 200px sans-serif';
  ctx.fillText('♪', width * 0.20, height * 0.25);
  ctx.fillText('♫', width * 0.58, height * 0.32);
  ctx.fillText('♬', width * 0.85, height * 0.48);
  ctx.fillText('♩', width * 0.40, height * 0.55);
  ctx.fillText('♪', width * 0.10, height * 0.82);
  ctx.fillText('♫', width * 0.70, height * 0.88);

  ctx.restore();
}

/**
 * Menggambar icon Spotify serasi dengan tema burgundy
 */
function drawSpotifyIcon(ctx, x, y, size) {
  ctx.save();
  ctx.fillStyle = '#551e26';
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = size * 0.09;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.arc(x + size / 2, y + size * 0.68, size * 0.34, Math.PI * 1.25, Math.PI * 1.75);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + size / 2, y + size * 0.65, size * 0.25, Math.PI * 1.23, Math.PI * 1.77);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + size / 2, y + size * 0.62, size * 0.16, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();

  ctx.restore();
}

/**
 * Menggambar icon equalizer bar serasi dengan tema burgundy
 */
function drawEqualizerIcon(ctx, x, y, size) {
  ctx.save();
  ctx.fillStyle = '#551e26';
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  const barWidth = size * 0.1;
  const heights = [0.4, 0.65, 0.5, 0.8, 0.35];
  const startX = x + size * 0.22;
  const gap = size * 0.12;

  heights.forEach((h, i) => {
    const barHeight = size * h;
    const barY = y + (size - barHeight) / 2;
    roundRect(ctx, startX + i * gap, barY, barWidth, barHeight, 2);
    ctx.fill();
  });

  ctx.restore();
}

/**
 * Menggambar icon SoundCloud serasi dengan tema burgundy
 */
function drawSoundCloudIcon(ctx, x, y, size) {
  ctx.save();
  ctx.fillStyle = '#551e26';
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const cx = x + size * 0.5;
  const cy = y + size * 0.56;
  ctx.arc(cx - size * 0.14, cy + size * 0.02, size * 0.14, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.04, cy - size * 0.08, size * 0.18, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.18, cy + size * 0.02, size * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Render kartu profil statistik musik
 * @param {object} statsData Hasil dari getUserStats()
 * @param {string} botName Nama bot untuk badge pojok kanan atas
 * @returns {Promise<Buffer>} Buffer PNG
 */
async function generateMusicProfileCard(statsData, botName = 'WEIRD MUSIC') {
  const width = 1080;
  const height = 750;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // 1. Background Gradient Maroon khas Jockie Music
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#461b22');
  bgGrad.addColorStop(0.45, '#331218');
  bgGrad.addColorStop(1, '#200a0e');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Notasi musik watermark
  drawMusicBackgroundWatermark(ctx, width, height);

  // 3. Top-Right Badge (e.g. WEIRD TECHNOLOGY MUSIC)
  const badgeText = botName.toUpperCase();
  ctx.font = 'bold 15px sans-serif';
  const badgeWidth = ctx.measureText(badgeText).width + 36;
  const badgeHeight = 38;
  const badgeX = width - badgeWidth - 40;
  const badgeY = 0;

  ctx.fillStyle = '#781f2b';
  roundRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, 6);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, badgeX + badgeWidth / 2, badgeY + badgeHeight / 2);

  // 4. User Avatar
  const avatarSize = 125;
  const avatarX = 45;
  const avatarY = 35;

  ctx.save();
  // Border Lingkaran Avatar
  ctx.strokeStyle = '#7c2532';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 2, 0, Math.PI * 2);
  ctx.stroke();

  // Clipping untuk Avatar
  ctx.beginPath();
  ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
  ctx.clip();

  if (statsData.avatarUrl) {
    try {
      const avatarImg = await loadImage(statsData.avatarUrl);
      ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize);
    } catch (e) {
      ctx.fillStyle = '#4a1b22';
      ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 50px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((statsData.username || 'U')[0].toUpperCase(), avatarX + avatarSize / 2, avatarY + avatarSize / 2);
    }
  } else {
    ctx.fillStyle = '#4a1b22';
    ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
  }
  ctx.restore();

  // 5. Username & Badges
  const textX = avatarX + avatarSize + 25;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Username
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 36px sans-serif';
  const displayName = truncateText(ctx, statsData.username, 550);
  ctx.fillText(displayName, textX, avatarY + 24);

  // Platform Badges (Spotify, Equalizer, SoundCloud)
  const iconY = avatarY + 76;
  const iconSize = 26;
  drawSpotifyIcon(ctx, textX, iconY, iconSize);
  drawEqualizerIcon(ctx, textX + 36, iconY, iconSize);
  drawSoundCloudIcon(ctx, textX + 72, iconY, iconSize);

  // 6. Grid Cards Configuration
  const cardBg = 'rgba(28, 9, 13, 0.72)';
  const cardBorder = 'rgba(255, 255, 255, 0.04)';
  const cardRadius = 14;

  const topRowY = 185;
  const colWidth = 480;
  const colHeight = 240;
  const leftColX = 45;
  const rightColX = width - colWidth - 45;

  // Helper untuk menggambar sebuah Item List (Rank Badge + Durasi + Nama)
  function renderListItem(x, y, rank, item, maxNameWidth) {
    const rankSize = 24;
    const isFirst = rank === 1;
    const hasData = Boolean(item && item.name !== undefined ? item.name : item?.title);

    // Kotak Rank Number
    if (isFirst && hasData) {
      ctx.fillStyle = '#7a202c';
      roundRect(ctx, x, y, rankSize, rankSize, 5);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
    } else {
      ctx.fillStyle = hasData ? '#C4B5B8' : '#553a40';
    }

    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rank), x + rankSize / 2, y + rankSize / 2);

    // Teks Durasi (Tebal) & Nama
    const textStartX = x + rankSize + 12;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    if (hasData) {
      const durText = item.formattedTime ? `${item.formattedTime} • ` : '';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(durText, textStartX, y + rankSize / 2);

      const durWidth = ctx.measureText(durText).width;
      ctx.fillStyle = '#F0E6E8';
      ctx.font = 'bold 16px sans-serif';
      const rawTitle = item.name || item.title || '';
      const truncatedName = truncateText(ctx, rawTitle, maxNameWidth - durWidth);
      ctx.fillText(truncatedName, textStartX + durWidth, y + rankSize / 2);
    } else {
      ctx.fillStyle = '#553a40';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('—', textStartX, y + rankSize / 2);
    }
  }

  // --- KOTAK 1: TOP SERVERS (Top 5) ---
  ctx.fillStyle = cardBg;
  roundRect(ctx, leftColX, topRowY, colWidth, colHeight, cardRadius);
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TOP SERVERS', leftColX + 22, topRowY + 16);

  const serverList = statsData.topServers || [];
  for (let i = 0; i < 5; i++) {
    renderListItem(
      leftColX + 22,
      topRowY + 46 + i * 36,
      i + 1,
      serverList[i],
      colWidth - 85
    );
  }

  // --- KOTAK 2: TOP FRIENDS (Top 5) ---
  ctx.fillStyle = cardBg;
  roundRect(ctx, rightColX, topRowY, colWidth, colHeight, cardRadius);
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TOP FRIENDS', rightColX + 22, topRowY + 16);

  const friendsList = statsData.topFriends || [];
  for (let i = 0; i < 5; i++) {
    renderListItem(
      rightColX + 22,
      topRowY + 46 + i * 36,
      i + 1,
      friendsList[i],
      colWidth - 85
    );
  }

  // --- KOTAK 3: TOP TRACKS (Top 10 dalam 2 Kolom) ---
  const bottomRowY = topRowY + colHeight + 20;
  const bottomWidth = width - 90;
  const bottomHeight = 245;

  ctx.fillStyle = cardBg;
  roundRect(ctx, leftColX, bottomRowY, bottomWidth, bottomHeight, cardRadius);
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TOP TRACKS (TOP 10)', leftColX + 22, bottomRowY + 16);

  const trackList = statsData.topTracks || [];
  const trackColWidth = (bottomWidth - 65) / 2; // Lebar masing-masing kolom track
  const col2StartX = leftColX + 22 + trackColWidth + 20;

  // Kolom Kiri: Peringkat 1 - 5
  for (let i = 0; i < 5; i++) {
    renderListItem(
      leftColX + 22,
      bottomRowY + 48 + i * 36,
      i + 1,
      trackList[i],
      trackColWidth - 45
    );
  }

  // Kolom Kanan: Peringkat 6 - 10
  for (let i = 0; i < 5; i++) {
    renderListItem(
      col2StartX,
      bottomRowY + 48 + i * 36,
      i + 6,
      trackList[i + 5],
      trackColWidth - 45
    );
  }

  return canvas.toBuffer('image/png');
}

module.exports = {
  generateMusicProfileCard,
};
