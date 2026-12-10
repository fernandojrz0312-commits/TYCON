import * as THREE from 'three';

const CATEGORY_COLORS = {
  player: { bg: '#0f172a', border: '#38bdf8', accent: '#0284c7', badge: 'MEJORA' },
  staff: { bg: '#064e3b', border: '#34d399', accent: '#10b981', badge: 'PERSONAL' },
  expansion: { bg: '#451a03', border: '#fbbf24', accent: '#f59e0b', badge: 'EXPANSIÓN' },
  product: { bg: '#3b0764', border: '#c084fc', accent: '#9333ea', badge: 'PRODUCTO' },
  terrace: { bg: '#134e4a', border: '#2dd4bf', accent: '#14b8a6', badge: 'TERRAZA' },
  deco: { bg: '#4c0519', border: '#fb7185', accent: '#e11d48', badge: 'PLUS LUGAR' }
};

export function createLegoFaceTexture(variant = 'player') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 128);

  // Ojos clásicos LEGO
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(104, 52, 8, 0, Math.PI * 2);
  ctx.arc(152, 52, 8, 0, Math.PI * 2);
  ctx.fill();

  // Brillo blanco en ojos
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(106, 49, 2.6, 0, Math.PI * 2);
  ctx.arc(154, 49, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Cejas según rol
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (variant === 'player') {
    ctx.beginPath();
    ctx.moveTo(93, 37);
    ctx.lineTo(113, 35);
    ctx.moveTo(143, 35);
    ctx.lineTo(163, 37);
    ctx.stroke();
  } else if (variant === 'staff') {
    ctx.beginPath();
    ctx.moveTo(95, 39);
    ctx.lineTo(112, 39);
    ctx.moveTo(144, 39);
    ctx.lineTo(161, 39);
    ctx.stroke();
  }

  // Sonrisa LEGO
  ctx.beginPath();
  ctx.lineWidth = 5;
  ctx.arc(128, 66, 22, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // Mejillas ruborizadas sutiles para clientes
  if (variant === 'customer') {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.arc(88, 68, 7, 0, Math.PI * 2);
    ctx.arc(168, 68, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoreTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);

  // Cuadrícula tipo loseta cerámica limpia
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Relieves sutiles tipo stud LEGO en el piso
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  const offsets = [64, 192];
  for (const x of offsets) {
    for (const y of offsets) {
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerraceWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#b45309' : '#c2610c';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, y + 30, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  // Líneas amarillas laterales
  ctx.fillStyle = '#facc15';
  ctx.fillRect(14, 0, 8, 256);
  ctx.fillRect(234, 0, 8, 256);

  // Línea central discontinua blanca
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(124, 24, 8, 84);
  ctx.fillRect(124, 152, 8, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title = 'SUPERMART', subtitle = 'LEGO TYCOON') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#dc2626');
  grad.addColorStop(1, '#991b1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 52);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 22px sans-serif';
  ctx.fillText(subtitle, 256, 95);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crea y actualiza la textura procedural <canvas> de una casilla diegética en el suelo 3D.
 */
export function createDiegeticPadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, 2);
  }

  function update({ category = 'player', icon = '⭐', title = '', subtitle = '', costText = '', progress = 0, isMaxed = false, canAfford = true }) {
    const palette = CATEGORY_COLORS[category] || CATEGORY_COLORS.player;
    ctx.clearRect(0, 0, 512, 512);

    // Fondo principal de la loseta
    drawRoundedRect(14, 14, 484, 484, 46);
    ctx.fillStyle = palette.bg;
    ctx.fill();

    // Borde brillante
    ctx.lineWidth = 14;
    ctx.strokeStyle = isMaxed ? '#94a3b8' : (canAfford ? palette.border : '#64748b');
    ctx.stroke();

    // Etiqueta superior de categoría
    drawRoundedRect(126, 34, 260, 40, 20);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(palette.badge, 256, 55);

    // Ícono central grande
    ctx.font = '76px sans-serif';
    ctx.fillText(icon, 256, 138);

    // Título de acción
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px sans-serif';
    const titleLines = wrapText(title.toUpperCase(), 430);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 256, 212 + idx * 38);
    });

    // Subtítulo / Nivel / Efecto
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 25px sans-serif';
    const subY = titleLines.length > 1 ? 296 : 268;
    const subLines = wrapText(subtitle, 430);
    subLines.forEach((line, idx) => {
      ctx.fillText(line, 256, subY + idx * 30);
    });

    // Costo exacto
    ctx.fillStyle = isMaxed ? '#94a3b8' : (canAfford ? '#4ade80' : '#fbbf24');
    ctx.font = '900 44px sans-serif';
    ctx.fillText(isMaxed ? 'MÁXIMO' : costText, 256, 378);

    // Barra de progreso inferior dentro de la casilla
    const barX = 48;
    const barY = 424;
    const barW = 416;
    const barH = 38;
    drawRoundedRect(barX, barY, barW, barH, 19);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fill();

    const clamped = Math.max(0, Math.min(1, isMaxed ? 1 : progress));
    if (clamped > 0.01) {
      drawRoundedRect(barX, barY, Math.max(38, barW * clamped), barH, 19);
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, '#34d399');
      grad.addColorStop(1, '#facc15');
      ctx.fillStyle = isMaxed ? '#64748b' : grad;
      ctx.fill();
    }

    texture.needsUpdate = true;
  }

  return { texture, update };
}
