import * as THREE from 'three';
import { SoundEngine } from './audio.js';

const SAVE_KEY = 'supermart_casual_tycoon_v3';
const ACTIVATION_DELAY = 0.7; // 0.7s de espera antes de activar compra en el suelo

// ============================================================================
// 1. CONFIGURACIÓN DE PRODUCTOS, ETAPAS Y CASILLAS DEL SUELO (FUERA DE PASILLOS)
// ============================================================================

const PRODUCT_LINES = {
  grocery: { id: 'grocery', name: 'Abarrotes', color: 0x3b82f6, basePrice: 20 },
  fruits: { id: 'fruits', name: 'Frutas', color: 0x22c55e, basePrice: 36 },
  dairy: { id: 'dairy', name: 'Lácteos', color: 0x38bdf8, basePrice: 58 },
  meat: { id: 'meat', name: 'Carnes', color: 0xf43f5e, basePrice: 86 },
  bakery: { id: 'bakery', name: 'Panadería', color: 0xf59e0b, basePrice: 120 }
};

const BUSINESS_STAGES = [
  { id: 1, name: 'Etapa 1: Puesto Inicial', minInvested: 0 },
  { id: 2, name: 'Etapa 2: Minisúper', minInvested: 550 },
  { id: 3, name: 'Etapa 3: Mercado Gourmet', minInvested: 2200 },
  { id: 4, name: 'Etapa 4: Plaza Comercial', minInvested: 6800 },
  { id: 5, name: 'Etapa 5: Imperio Comercial', minInvested: 16500 }
];

const PAD_CATEGORY_STYLES = {
  player: { border: '#2563eb', ring: '#2563eb', pillBg: '#dbeafe', pillText: '#1d4ed8', label: 'MEJORA' },
  staff: { border: '#16a34a', ring: '#16a34a', pillBg: '#dcfce7', pillText: '#15803d', label: 'PERSONAL' },
  product: { border: '#9333ea', ring: '#9333ea', pillBg: '#f3e8ff', pillText: '#7e22ce', label: 'PRODUCTO' },
  expansion: { border: '#d97706', ring: '#d97706', pillBg: '#fef3c7', pillText: '#b45309', label: 'EXPANSIÓN' },
  terrace: { border: '#0d9488', ring: '#0d9488', pillBg: '#ccfbf1', pillText: '#0f766e', label: 'PATIO' },
  deco: { border: '#e11d48', ring: '#e11d48', pillBg: '#ffe4e6', pillText: '#be123c', label: 'ATRACTIVO' }
};

/**
 * Todas las casillas interactivas están ubicadas exclusivamente en:
 * - Borde norte pegado al muro superior (z = -7.5)
 * - Esquina inferior izquierda para contratación de personal (x = -7.4.. -2.4, z = 6.7)
 * - Patio lateral derecho para expansiones, mesas y decoración (x = 8.4.. 11.4)
 * Dejando los pasillos centrales de trabajo 100% libres y despejados.
 */
const FLOOR_PADS = [
  // --- BORDE SUPERIOR (PEGADOS AL MURO NORTE, LEJOS DE PASILLOS) ---
  {
    id: 'pad_cap',
    category: 'player',
    icon: '📦',
    title: 'Capacidad Carga',
    x: -7.4,
    z: -7.5,
    baseCost: 80,
    growth: 2.35,
    maxLevel: 8,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → Carga hasta ${4 + lvl * 3} cajas`
  },
  {
    id: 'pad_spd',
    category: 'player',
    icon: '👟',
    title: 'Velocidad Paso',
    x: -4.7,
    z: -7.5,
    baseCost: 110,
    growth: 2.4,
    maxLevel: 6,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → +${(lvl + 1) * 12}% rapidez`
  },
  {
    id: 'pad_prod_fruits',
    category: 'product',
    icon: '🍎',
    title: 'Estante Frutas',
    x: -2.0,
    z: -7.5,
    baseCost: 260,
    growth: 2.45,
    maxLevel: 6,
    requires: null,
    describe: (lvl) => (lvl === 0 ? 'Desbloquea Frutas ($36 base)' : `Nv. ${lvl} → Valor +${lvl * 30}%`)
  },
  {
    id: 'pad_prod_dairy',
    category: 'product',
    icon: '🥛',
    title: 'Estante Lácteos',
    x: 0.7,
    z: -7.5,
    baseCost: 680,
    growth: 2.5,
    maxLevel: 6,
    requires: 'pad_prod_fruits',
    describe: (lvl) => (lvl === 0 ? 'Desbloquea Lácteos ($58 base)' : `Nv. ${lvl} → Valor +${lvl * 30}%`)
  },
  {
    id: 'pad_prod_meat',
    category: 'product',
    icon: '🥩',
    title: 'Estante Carnes',
    x: 3.4,
    z: -7.5,
    baseCost: 1450,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_exp_east',
    describe: (lvl) => (lvl === 0 ? 'Desbloquea Carnes ($86 base)' : `Nv. ${lvl} → Valor +${lvl * 32}%`)
  },
  {
    id: 'pad_prod_bakery',
    category: 'product',
    icon: '🥐',
    title: 'Panadería',
    x: 6.1,
    z: -7.5,
    baseCost: 2900,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_exp_east',
    describe: (lvl) => (lvl === 0 ? 'Desbloquea Panadería ($120 base)' : `Nv. ${lvl} → Valor +${lvl * 32}%`)
  },

  // --- ESQUINA INFERIOR IZQUIERDA (CONTRATACIÓN DE PERSONAL) ---
  {
    id: 'pad_hire_cashier1',
    category: 'staff',
    icon: '🧑‍💼',
    title: 'Cajero Caja 1',
    x: -7.4,
    z: 6.7,
    baseCost: 140,
    growth: 2.45,
    maxLevel: 6,
    requires: null,
    describe: (lvl) => (lvl === 0 ? 'Atiende Caja 1 automáticamente' : `Nv. ${lvl} → Cobro +${lvl * 22}% rápido`)
  },
  {
    id: 'pad_hire_stocker1',
    category: 'staff',
    icon: '📋',
    title: 'Reponedor 1',
    x: -4.8,
    z: 6.7,
    baseCost: 210,
    growth: 2.5,
    maxLevel: 6,
    requires: null,
    describe: (lvl) => (lvl === 0 ? 'Surte mostradores y auto-servicio' : `Nv. ${lvl} → Lleva ${3 + lvl * 2} cajas`)
  },
  {
    id: 'pad_hire_drive1',
    category: 'staff',
    icon: '🚗',
    title: 'Cajero Auto-Serv',
    x: -2.2,
    z: 6.7,
    baseCost: 290,
    growth: 2.5,
    maxLevel: 6,
    requires: null,
    describe: (lvl) => (lvl === 0 ? 'Atiende ventanilla de autos' : `Nv. ${lvl} → Despacho +${lvl * 22}% rápido`)
  },
  {
    id: 'pad_hire_cashier2',
    category: 'staff',
    icon: '👩‍💼',
    title: 'Cajero Caja 2',
    x: -7.4,
    z: 4.3,
    baseCost: 850,
    growth: 2.5,
    maxLevel: 6,
    requires: 'pad_exp_east',
    describe: (lvl) => (lvl === 0 ? 'Atiende Caja 2 automáticamente' : `Nv. ${lvl} → Cobro +${lvl * 22}% rápido`)
  },
  {
    id: 'pad_hire_stocker2',
    category: 'staff',
    icon: '🏃',
    title: 'Reponedor 2',
    x: -4.8,
    z: 4.3,
    baseCost: 1650,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_exp_east',
    describe: (lvl) => (lvl === 0 ? 'Segundo reponedor veloz' : `Nv. ${lvl} → Carga ${4 + lvl * 2} cajas`)
  },

  // --- PATIO LATERAL DERECHO (EXPANSIONES, MESAS Y DECORACIÓN) ---
  {
    id: 'pad_exp_east',
    category: 'expansion',
    icon: '🏗️',
    title: 'Ampliar Salón + Caja 2',
    x: 8.6,
    z: -4.8,
    baseCost: 480,
    growth: 1,
    maxLevel: 1,
    requires: null,
    describe: () => 'Expande piso cálido e instala Caja 2'
  },
  {
    id: 'pad_exp_terrace',
    category: 'terrace',
    icon: '☀️',
    title: 'Abrir Patio Gourmet',
    x: 8.6,
    z: -2.1,
    baseCost: 620,
    growth: 1,
    maxLevel: 1,
    requires: null,
    describe: () => 'Habilita área de mesas con propinas'
  },
  {
    id: 'pad_deco_planter',
    category: 'deco',
    icon: '🌺',
    title: 'Jardinera Floral',
    x: 8.6,
    z: 0.6,
    baseCost: 190,
    growth: 2.25,
    maxLevel: 3,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → +14% Atractivo del Local`
  },
  {
    id: 'pad_deco_tree',
    category: 'deco',
    icon: '🌳',
    title: 'Árbol Ornamental',
    x: 8.6,
    z: 3.3,
    baseCost: 380,
    growth: 2.3,
    maxLevel: 3,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → +18% Atractivo y clientes`
  },
  {
    id: 'pad_table_1',
    category: 'terrace',
    icon: '🪑',
    title: 'Mesa Patio 1',
    x: 11.4,
    z: -4.8,
    baseCost: 450,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_terrace',
    describe: () => 'Clientes se sientan y dejan propinas'
  },
  {
    id: 'pad_table_2',
    category: 'terrace',
    icon: '⛱️',
    title: 'Mesa Patio 2',
    x: 11.4,
    z: -2.1,
    baseCost: 1150,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_terrace',
    describe: () => 'Segunda mesa con sombrilla y propinas'
  },
  {
    id: 'pad_table_3',
    category: 'terrace',
    icon: '🍹',
    title: 'Mesa Patio 3',
    x: 11.4,
    z: 0.6,
    baseCost: 2600,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_table_1',
    describe: () => 'Tercera mesa de consumo exterior'
  },
  {
    id: 'pad_deco_fountain',
    category: 'deco',
    icon: '⛲',
    title: 'Fuente de Agua',
    x: 11.4,
    z: 3.3,
    baseCost: 2400,
    growth: 2.4,
    maxLevel: 3,
    requires: 'pad_exp_terrace',
    describe: (lvl) => `Nv. ${lvl} → +28% Atractivo del Local`
  }
];

function getPadCost(padDef, level) {
  if (level >= padDef.maxLevel) return 0;
  return Math.round(padDef.baseCost * Math.pow(padDef.growth, level));
}

// ============================================================================
// 2. TEXTURAS PROCEDURALES LIMPIAS (MADERA CÁLIDA, CARRETERA, TAPETES, BADGES)
// ============================================================================

function createWarmWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Base color madera/arena clara #cfa980
  ctx.fillStyle = '#cfa980';
  ctx.fillRect(0, 0, 256, 256);

  // Tablones suaves y cálidos
  const plankH = 64;
  for (let i = 0; i < 4; i++) {
    const y = i * plankH;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 238, 0.14)' : 'rgba(168, 124, 82, 0.12)';
    ctx.fillRect(0, y, 256, plankH - 2);
    ctx.fillStyle = 'rgba(138, 98, 60, 0.24)';
    ctx.fillRect(0, y + plankH - 2, 256, 2);
  }

  // Juntas verticales alternadas
  ctx.fillStyle = 'rgba(138, 98, 60, 0.2)';
  ctx.fillRect(128, 0, 2, 64);
  ctx.fillRect(64, 64, 2, 64);
  ctx.fillRect(192, 128, 2, 64);
  ctx.fillRect(110, 192, 2, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDiagonalRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Asfalto gris oscuro limpio
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 0, 256, 256);

  // Bordes claros sutiles
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(10, 0, 6, 256);
  ctx.fillRect(240, 0, 6, 256);

  // Línea blanca discontinua central
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(123, 20, 10, 88);
  ctx.fillRect(123, 148, 10, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCashMatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(240, 253, 244, 0.92)';
  ctx.beginPath();
  ctx.roundRect(14, 14, 228, 228, 36);
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#22c55e';
  ctx.stroke();

  ctx.fillStyle = '#16a34a';
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLegoFaceTexture(variant = 'player') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 128);

  // Ojos expresivos estilo LEGO casual
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(105, 52, 7.5, 0, Math.PI * 2);
  ctx.arc(151, 52, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(107, 49, 2.5, 0, Math.PI * 2);
  ctx.arc(153, 49, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Cejas amigables
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(95, 38);
  ctx.lineTo(113, 36);
  ctx.moveTo(143, 36);
  ctx.lineTo(161, 38);
  ctx.stroke();

  // Sonrisa
  ctx.beginPath();
  ctx.lineWidth = 4.5;
  ctx.arc(128, 65, 20, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  if (variant === 'customer') {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
    ctx.beginPath();
    ctx.arc(89, 67, 6.5, 0, Math.PI * 2);
    ctx.arc(167, 67, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tapete plano compacto y luminoso (fondo blanco/crema, borde por categoría,
 * texto oscuro muy legible, costo claro y anillo circular de progreso).
 */
function createCompactFloorMatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  function wrapLines(text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let curr = '';
    for (const w of words) {
      const test = curr ? `${curr} ${w}` : w;
      if (ctx.measureText(test).width > maxW && curr) {
        lines.push(curr);
        curr = w;
      } else {
        curr = test;
      }
    }
    if (curr) lines.push(curr);
    return lines.slice(0, 2);
  }

  function update({
    category = 'player',
    icon = '📦',
    title = '',
    costText = '$80',
    chargeRatio = 0,
    payRatio = 0,
    isMaxed = false,
    canAfford = true
  }) {
    const style = PAD_CATEGORY_STYLES[category] || PAD_CATEGORY_STYLES.player;
    ctx.clearRect(0, 0, 512, 512);

    // Sombra suave del tapete
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.beginPath();
    ctx.roundRect(22, 26, 468, 468, 56);
    ctx.fill();

    // Base blanca/crema luminosa
    ctx.fillStyle = '#fffdf9';
    ctx.beginPath();
    ctx.roundRect(20, 20, 472, 472, 56);
    ctx.fill();

    // Borde de color por categoría
    ctx.lineWidth = 18;
    ctx.strokeStyle = isMaxed ? '#94a3b8' : style.border;
    ctx.stroke();

    // Etiqueta superior de categoría
    ctx.fillStyle = isMaxed ? '#f1f5f9' : style.pillBg;
    ctx.beginPath();
    ctx.roundRect(136, 42, 240, 42, 21);
    ctx.fill();

    ctx.fillStyle = isMaxed ? '#64748b' : style.pillText;
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, 256, 64);

    // Anillo circular de progreso alrededor del ícono central (retardo 0.7s + pago)
    const cx = 256;
    const cy = 172;
    const radius = 64;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#e2e8f0';
    ctx.stroke();

    const activeRatio = isMaxed ? 1 : payRatio > 0 ? payRatio : chargeRatio;
    if (activeRatio > 0.01) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, activeRatio));
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.strokeStyle = isMaxed ? '#94a3b8' : payRatio > 0 ? '#16a34a' : style.ring;
      ctx.stroke();
    }

    // Ícono central
    ctx.font = '68px sans-serif';
    ctx.fillText(icon, cx, cy + 4);

    // Título oscuro muy legible
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 34px sans-serif';
    const lines = wrapLines(title, 420);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 256, 286 + idx * 38);
    });

    // Costo claro en la parte inferior
    const costY = lines.length > 1 ? 396 : 374;
    ctx.fillStyle = isMaxed ? '#94a3b8' : canAfford ? '#15803d' : '#b45309';
    ctx.font = '900 46px sans-serif';
    ctx.fillText(isMaxed ? 'MÁXIMO' : costText, 256, costY);

    texture.needsUpdate = true;
  }

  return { texture, update };
}

/**
 * Etiqueta flotante 3D limpia para mostradores (`ATENDIENDO` / `SIN CAJERO`) y globos de pedido.
 */
function createFloatingStatusSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.66, 1);

  let lastKey = '';
  function setStatus(text, isReady = true) {
    const key = `${text}_${isReady}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.clearRect(0, 0, 320, 96);
    ctx.fillStyle = isReady ? '#16a34a' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(14, 16, 292, 64, 32);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 160, 49);

    tex.needsUpdate = true;
  }

  setStatus('SIN CAJERO', false);
  return { sprite, setStatus };
}

function createOrderBubbleSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.68, 1);

  let lastCount = -1;
  function setCount(count) {
    if (count === lastCount) return;
    lastCount = count;
    ctx.clearRect(0, 0, 192, 96);
    if (count <= 0) return;

    ctx.fillStyle = '#fffdf9';
    ctx.beginPath();
    ctx.roundRect(16, 12, 160, 64, 30);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3b82f6';
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.font = '800 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`📦 ×${count}`, 96, 45);

    tex.needsUpdate = true;
  }

  return { sprite, setCount };
}

// ============================================================================
// 3. MODELOS ESTILIZADOS CASUAL TYCOON / LEGO SUAVE (CERO ESTÉTICA ROBLOX)
// ============================================================================

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return obj;
}

/**
 * Minifigura LEGO casual con proporciones suaves y estilizadas:
 * cabeza cilíndrica amarilla con stud superior, torso y extremidades redondeadas.
 */
function createCasualLegoCharacter({
  role = 'player',
  shirtColor = 0x3b82f6,
  pantsColor = 0x334155,
  hatColor = null
} = {}) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.5 });

  // Cadera redondeada
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.18, 20), pantsMat);
  hips.position.y = 0.66;
  root.add(hips);

  // Piernas cilíndricas suaves con pies redondeados
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.15, 0.62, 0);
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.38, 8, 16), pantsMat);
  leftLeg.position.y = -0.28;
  leftLegPivot.add(leftLeg);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.15, 0.62, 0);
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.38, 8, 16), pantsMat);
  rightLeg.position.y = -0.28;
  rightLegPivot.add(rightLeg);
  root.add(rightLegPivot);

  // Torso estilizado redondeado (cilindro suavizado con hombros curvos)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.66, 22), shirtMat);
  torso.position.y = 1.06;
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 14), shirtMat);
  shoulders.scale.set(1.08, 0.45, 0.72);
  shoulders.position.y = 1.36;
  root.add(torso, shoulders);

  // Brazos redondeados tipo cápsula con manos curvas amarillas
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.38, 1.32, 0);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 8, 14), shirtMat);
  leftArm.position.y = -0.22;
  const leftHand = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.032, 10, 16, Math.PI * 1.45), skinMat);
  leftHand.position.set(0, -0.46, 0.03);
  leftHand.rotation.x = Math.PI / 2;
  leftArmPivot.add(leftArm, leftHand);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.38, 1.32, 0);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 8, 14), shirtMat);
  rightArm.position.y = -0.22;
  const rightHand = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.032, 10, 16, Math.PI * 1.45), skinMat);
  rightHand.position.set(0, -0.46, 0.03);
  rightHand.rotation.x = Math.PI / 2;
  rightArmPivot.add(rightArm, rightHand);
  root.add(rightArmPivot);

  // Cuello y Cabeza cilíndrica amarilla con bordes suavizados y stud superior
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.12, 18), skinMat);
  neck.position.y = 1.46;
  root.add(neck);

  const faceTex = createLegoFaceTexture(role);
  const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.32 });
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.44, 28), headMat);
  head.position.y = 1.73;
  head.rotation.y = -Math.PI / 2;

  const headTopBevel = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), skinMat);
  headTopBevel.scale.y = 0.32;
  headTopBevel.position.y = 1.94;

  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.11, 20), skinMat);
  stud.position.y = 2.04;
  root.add(head, headTopBevel, stud);

  // Gorra opcional redondeada
  if (hatColor !== null) {
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.38 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.285, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
    dome.position.y = 1.91;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 18), hatMat);
    brim.scale.set(0.95, 1, 1.25);
    brim.position.set(0, 1.92, 0.18);
    root.add(dome, brim);
  }

  // Punto frontal donde se apilan las cajas
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 1.02, 0.48);
  root.add(carryAnchor);

  enableShadows(root);

  return {
    mesh: root,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    carryAnchor,
    walkPhase: Math.random() * Math.PI * 2
  };
}

function animateCharacter(fig, dt, isMoving, carryingCount = 0, swayX = 0) {
  if (isMoving) {
    fig.walkPhase += dt * 11.5;
    const swing = Math.sin(fig.walkPhase) * 0.6;
    fig.leftLegPivot.rotation.x = swing;
    fig.rightLegPivot.rotation.x = -swing;

    if (carryingCount > 0) {
      fig.leftArmPivot.rotation.x = -1.1;
      fig.rightArmPivot.rotation.x = -1.1;
    } else {
      fig.leftArmPivot.rotation.x = -swing * 0.65;
      fig.rightArmPivot.rotation.x = swing * 0.65;
    }
  } else {
    fig.leftLegPivot.rotation.x *= 0.82;
    fig.rightLegPivot.rotation.x *= 0.82;
    const targetArm = carryingCount > 0 ? -1.1 : 0;
    fig.leftArmPivot.rotation.x += (targetArm - fig.leftArmPivot.rotation.x) * 0.2;
    fig.rightArmPivot.rotation.x += (targetArm - fig.rightArmPivot.rotation.x) * 0.2;
  }

  fig.carryAnchor.rotation.z = THREE.MathUtils.lerp(fig.carryAnchor.rotation.z, swayX, 0.16);
  fig.carryAnchor.rotation.x = isMoving ? Math.sin(fig.walkPhase * 2) * 0.035 : 0;
}

function createProductBoxMesh(lineId = 'grocery') {
  const info = PRODUCT_LINES[lineId] || PRODUCT_LINES.grocery;
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.36 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.32), boxMat);
  group.add(body);

  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfffdf9, roughness: 0.45 });
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.04, 0.09), tapeMat);
  tape.position.y = 0.11;
  group.add(tape);

  enableShadows(group);
  return group;
}

function createWarehouseShelf(lineId = 'grocery') {
  const info = PRODUCT_LINES[lineId] || PRODUCT_LINES.grocery;
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb08358, roughness: 0.55 });
  const headerMat = new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.35 });

  // Estantería baja y abierta para no obstruir la vista isométrica
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.9), woodMat);
  base.position.y = 0.08;
  const midShelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 1.84), woodMat);
  midShelf.position.y = 0.72;
  const topShelf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.9), headerMat);
  topShelf.position.y = 1.36;

  // Postes laterales esbeltos
  const postCoords = [
    [-0.5, -0.88],
    [0.5, -0.88],
    [-0.5, 0.88],
    [0.5, 0.88]
  ];
  postCoords.forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.38, 12), woodMat);
    post.position.set(px, 0.69, pz);
    group.add(post);
  });

  group.add(base, midShelf, topShelf);

  // 8 cajas visibles apiladas
  const boxSlots = [];
  const slotPositions = [
    [0, 0.28, -0.56],
    [0, 0.28, -0.18],
    [0, 0.28, 0.18],
    [0, 0.28, 0.56],
    [0, 0.89, -0.56],
    [0, 0.89, -0.18],
    [0, 0.89, 0.18],
    [0, 0.89, 0.56]
  ];
  slotPositions.forEach(([x, y, z]) => {
    const b = createProductBoxMesh(lineId);
    b.rotation.y = Math.PI / 2;
    b.position.set(x, y, z);
    b.visible = false;
    group.add(b);
    boxSlots.push(b);
  });

  enableShadows(group);
  return { mesh: group, boxSlots };
}

/**
 * Mostrador limpio (azul claro #60a5fa y beige #f3e5d0) con etiqueta flotante ATENDIENDO / SIN CAJERO.
 */
function createCleanCounter(accentHex = 0x60a5fa) {
  const group = new THREE.Group();

  const beigeMat = new THREE.MeshStandardMaterial({ color: 0xf3e5d0, roughness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.88, 1.05), beigeMat);
  base.position.y = 0.44;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.22, 1.09), accentMat);
  band.position.y = 0.48;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.1, 1.14), beigeMat);
  counterTop.position.y = 0.92;

  // Caja registradora compacta
  const reg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.42), slateMat);
  reg.position.set(0.62, 1.08, 0);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.06), accentMat);
  screen.position.set(0.62, 1.28, -0.08);
  screen.rotation.x = -0.22;

  group.add(base, band, counterTop, reg, screen);

  // Aro discreto en el suelo donde se para el cajero/jugador
  const serviceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.62, 28),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  serviceRing.rotation.x = -Math.PI / 2;
  serviceRing.position.set(0, 0.02, -1.1);
  group.add(serviceRing);

  // Etiqueta flotante de estado ("ATENDIENDO" / "SIN CAJERO")
  const statusLabel = createFloatingStatusSprite();
  statusLabel.sprite.position.set(0, 2.35, 0);
  group.add(statusLabel.sprite);

  // Pilas de cajas disponibles en el mostrador
  const stockMeshes = [];
  for (let i = 0; i < 10; i++) {
    const b = createProductBoxMesh('grocery');
    const col = i % 2;
    const row = Math.floor(i / 2);
    b.scale.setScalar(0.72);
    b.position.set(-0.55 + col * 0.34, 1.07 + row * 0.2, 0);
    b.visible = false;
    group.add(b);
    stockMeshes.push(b);
  }

  enableShadows(group);
  return { mesh: group, stockMeshes, serviceRing, statusLabel };
}

/**
 * Ventanilla de Auto-Servicio limpia mirando hacia la carretera diagonal inferior derecha.
 */
function createCleanDriveThru() {
  const group = new THREE.Group();

  const beigeMat = new THREE.MeshStandardMaterial({ color: 0xf3e5d0, roughness: 0.42 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.35 });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.88, 1.0), beigeMat);
  desk.position.y = 0.44;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.22, 1.04), blueMat);
  trim.position.y = 0.48;

  const serviceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.62, 28),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  serviceRing.rotation.x = -Math.PI / 2;
  serviceRing.position.set(0, 0.02, -1.05);

  const statusLabel = createFloatingStatusSprite();
  statusLabel.sprite.position.set(0, 2.35, 0);

  group.add(desk, trim, serviceRing, statusLabel.sprite);

  const stockMeshes = [];
  for (let i = 0; i < 10; i++) {
    const b = createProductBoxMesh('grocery');
    const col = i % 2;
    const row = Math.floor(i / 2);
    b.scale.setScalar(0.72);
    b.position.set(-0.4 + col * 0.36, 1.02 + row * 0.2, 0);
    b.visible = false;
    group.add(b);
    stockMeshes.push(b);
  }

  enableShadows(group);
  return { mesh: group, stockMeshes, serviceRing, statusLabel };
}

/**
 * Auto amarillo redondeado estilo casual LEGO que circula por la carretera diagonal.
 */
function createRoundedYellowCar(bodyHex = 0xfacc15) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.28 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });

  // Chasis redondeado
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 3.2), bodyMat);
  chassis.position.y = 0.52;

  const hoodRound = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.52, 20), bodyMat);
  hoodRound.scale.set(1, 1, 0.55);
  hoodRound.position.set(0, 0.52, 1.42);

  const trunkRound = hoodRound.clone();
  trunkRound.position.z = -1.42;

  // Cabina curva
  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.54, 22), glassMat);
  cabin.scale.set(1.05, 1, 1.25);
  cabin.position.set(0, 0.98, -0.1);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.12, 22), bodyMat);
  roof.scale.set(1.05, 1, 1.25);
  roof.position.set(0, 1.28, -0.1);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 0.18), bumperMat);
  bumperF.position.set(0, 0.34, 1.72);
  const bumperR = bumperF.clone();
  bumperR.position.z = -1.72;

  car.add(chassis, hoodRound, trunkRound, cabin, roof, bumperF, bumperR);

  const wheels = [];
  const wheelCoords = [
    [-0.9, 0.34, 0.98],
    [0.9, 0.34, 0.98],
    [-0.9, 0.34, -0.98],
    [0.9, 0.34, -0.98]
  ];
  wheelCoords.forEach(([x, y, z]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 14), hubMat);
    hub.rotation.z = Math.PI / 2;
    wGroup.add(tire, hub);
    car.add(wGroup);
    wheels.push(wGroup);
  });

  enableShadows(car);
  return { mesh: car, wheels };
}

/**
 * Árboles redondeados low-poly sobre césped verde brillante (#6eb346).
 */
function createRoundedLowPolyTree(scale = 1) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d5b3c, roughness: 0.75 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x4ca638, roughness: 0.65 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x65bd45, roughness: 0.6 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.35, 14), trunkMat);
  trunk.position.y = 0.675;

  const puff1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), leafDark);
  puff1.position.set(0, 1.85, 0);
  const puff2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), leafLight);
  puff2.position.set(0.45, 2.15, 0.35);
  const puff3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), leafLight);
  puff3.position.set(-0.42, 2.05, -0.3);

  group.add(trunk, puff1, puff2, puff3);
  enableShadows(group);
  return group;
}

function createPatioTable(umbrellaColor = 0x3b82f6) {
  const group = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffdf9, roughness: 0.4 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 });
  const umbMat = new THREE.MeshStandardMaterial({ color: umbrellaColor, roughness: 0.45 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 0.72, 18), poleMat);
  base.position.y = 0.36;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.1, 24), whiteMat);
  top.position.y = 0.74;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.15, 12), poleMat);
  pole.position.y = 1.15;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.5, 12), umbMat);
  canopy.position.y = 2.25;

  const chair1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 16), whiteMat);
  chair1.position.set(-1.02, 0.21, 0);
  const chair2 = chair1.clone();
  chair2.position.set(1.02, 0.21, 0);

  group.add(base, top, pole, canopy, chair1, chair2);
  enableShadows(group);
  return group;
}

function createDecorationProp(type) {
  const group = new THREE.Group();

  if (type === 'planter') {
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xc95b49, roughness: 0.55 });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4ca638, roughness: 0.55 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 0.65), boxMat);
    box.position.y = 0.21;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), bushMat);
    bush.scale.set(1.35, 0.65, 0.7);
    bush.position.y = 0.48;
    group.add(box, bush);

    const colors = [0xf43f5e, 0xfacc15, 0x38bdf8];
    colors.forEach((c, idx) => {
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 10),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })
      );
      f.position.set(-0.34 + idx * 0.34, 0.68, 0);
      group.add(f);
    });
  } else if (type === 'tree') {
    return createRoundedLowPolyTree(1.05);
  } else if (type === 'fountain') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15 });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.42, 24), stoneMat);
    basin.position.y = 0.21;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.36, 24), waterMat);
    water.position.y = 0.25;
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.15, 18), stoneMat);
    tier.position.y = 0.65;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.4, 0.24, 20), stoneMat);
    bowl.position.y = 1.25;
    group.add(basin, water, tier, bowl);
  }

  enableShadows(group);
  return group;
}

function createCashStackMesh() {
  const group = new THREE.Group();
  const billMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.38 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });

  for (let i = 0; i < 3; i++) {
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.3), billMat);
    bill.position.y = 0.05 + i * 0.1;
    bill.rotation.y = (i - 1) * 0.12;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.105, 0.31), bandMat);
    band.position.copy(bill.position);
    band.rotation.copy(bill.rotation);
    group.add(bill, band);
  }

  enableShadows(group);
  return group;
}

// ============================================================================
// 4. CONSTRUCCIÓN DEL MUNDO CONTINUO Y DISTRIBUCIÓN DE ZONAS
// ============================================================================

function buildWarmTycoonWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);

  // Césped verde brillante #6eb346
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x6eb346, roughness: 0.85 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.04;
  grass.receiveShadow = true;
  world.add(grass);

  // Carretera gris oscura con líneas blancas discontinuas en la diagonal inferior derecha
  const roadTex = createDiagonalRoadTexture();
  roadTex.repeat.set(1, 16);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 90),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.78 })
  );
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = Math.PI / 4; // Diagonal inferior derecha
  road.position.set(9.2, -0.01, 8.4);
  road.receiveShadow = true;
  world.add(road);

  // Piso interior cálido color madera/arena clara #cfa980
  const woodTex = createWarmWoodTexture();
  function createWarmFloor(w, d, x, z) {
    const t = woodTex.clone();
    t.needsUpdate = true;
    t.repeat.set(w / 3.2, d / 3.2);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.1, d),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.52 })
    );
    mesh.position.set(x, 0.01, z);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Salón principal (x: -9.0 .. 7.4, z: -9.0 .. 8.0)
  const mainFloor = createWarmFloor(16.4, 17.0, -0.8, -0.5);
  world.add(mainFloor);

  // Patio lateral derecho (se ilumina al expandir)
  const patioFloor = createWarmFloor(5.4, 12.0, 10.0, -1.0);
  patioFloor.visible = false;
  world.add(patioFloor);

  // Muros bajos color terracota/coral (#c95b49) que nunca bloquean la vista isométrica
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xc95b49, roughness: 0.48 });
  const coralCapMat = new THREE.MeshStandardMaterial({ color: 0xd97362, roughness: 0.42 });

  function createLowTerracottaWall(w, d, x, z) {
    const g = new THREE.Group();
    const h = 0.68;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), coralMat);
    body.position.y = h / 2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.1, d + 0.08), coralCapMat);
    cap.position.y = h + 0.05;
    g.add(body, cap);
    g.position.set(x, 0, z);
    enableShadows(g);
    world.add(g);
    return g;
  }

  // Muros perimetrales bajos (abiertos en la entrada sur para clientes)
  createLowTerracottaWall(16.6, 0.34, -0.8, -9.0); // Muro norte
  createLowTerracottaWall(0.34, 17.0, -9.0, -0.5); // Muro oeste
  createLowTerracottaWall(6.2, 0.34, -5.9, 8.0);   // Muro sur izquierdo
  createLowTerracottaWall(3.8, 0.34, 2.2, 8.0);    // Muro sur derecho (deja entrada libre en x: -2.8..0.3)

  // Muro este (desaparece al expandir hacia el patio derecho)
  const eastLowWall = createLowTerracottaWall(0.34, 13.0, 7.4, -2.5);

  // Cerca baja de madera azul (#3b78b8) separando el almacén izquierdo del área de ventas
  const blueWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b78b8, roughness: 0.45 });
  function createBlueWoodFence(lengthZ, x, z) {
    const fence = new THREE.Group();
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, lengthZ), blueWoodMat);
    rail1.position.y = 0.34;
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, lengthZ), blueWoodMat);
    rail2.position.y = 0.62;
    fence.add(rail1, rail2);

    const postCount = Math.max(2, Math.round(lengthZ / 1.4) + 1);
    for (let i = 0; i < postCount; i++) {
      const pz = -lengthZ / 2 + (i * lengthZ) / (postCount - 1);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.78, 14), blueWoodMat);
      post.position.set(0, 0.39, pz);
      fence.add(post);
    }

    fence.position.set(x, 0, z);
    enableShadows(fence);
    world.add(fence);
    return fence;
  }

  // Cerca azul en x = -4.2 con pasos amplios arriba (z < -4.2) y abajo (z > 3.2)
  createBlueWoodFence(7.4, -4.2, -0.5);

  // Estanterías de Almacén en el lado izquierdo (x = -7.2)
  const shelves = {
    grocery: createWarehouseShelf('grocery'),
    fruits: createWarehouseShelf('fruits'),
    dairy: createWarehouseShelf('dairy'),
    meat: createWarehouseShelf('meat'),
    bakery: createWarehouseShelf('bakery')
  };

  shelves.grocery.mesh.position.set(-7.2, 0, -3.6);
  shelves.fruits.mesh.position.set(-7.2, 0, -1.2);
  shelves.fruits.mesh.visible = false;

  shelves.dairy.mesh.position.set(-7.2, 0, 1.2);
  shelves.dairy.mesh.visible = false;

  shelves.meat.mesh.position.set(-4.6, 0, -5.2);
  shelves.meat.mesh.rotation.y = Math.PI / 2;
  shelves.meat.mesh.visible = false;

  shelves.bakery.mesh.position.set(-1.8, 0, -5.2);
  shelves.bakery.mesh.rotation.y = Math.PI / 2;
  shelves.bakery.mesh.visible = false;

  Object.values(shelves).forEach((s) => world.add(s.mesh));

  // Mostradores de Ventas (Azul claro y Beige)
  const counter1 = createCleanCounter(0x60a5fa);
  counter1.mesh.position.set(-0.8, 0, -1.2);
  world.add(counter1.mesh);

  const counter2 = createCleanCounter(0x38bdf8);
  counter2.mesh.position.set(3.2, 0, -1.2);
  counter2.mesh.visible = false;
  world.add(counter2.mesh);

  // Ventanilla de Auto-Servicio orientada hacia la carretera diagonal inferior derecha
  const driveThru1 = createCleanDriveThru();
  driveThru1.mesh.position.set(5.4, 0, 4.6);
  driveThru1.mesh.rotation.y = -Math.PI / 4;
  world.add(driveThru1.mesh);

  // Tapetes con borde verde para pilas de billetes
  const cashMatTex = createCashMatTexture();
  function createCashMatMesh(x, z) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 1.35),
      new THREE.MeshBasicMaterial({ map: cashMatTex, transparent: true, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.065, z);
    world.add(m);
    return m;
  }

  const cashMatC1 = createCashMatMesh(1.1, -1.2);
  const cashMatC2 = createCashMatMesh(5.1, -1.2);
  cashMatC2.visible = false;
  const cashMatDrive = createCashMatMesh(3.2, 4.8);

  // Mesas funcionales en el Patio Lateral Derecho
  const tables = [
    { id: 'pad_table_1', mesh: createPatioTable(0x3b82f6), pos: new THREE.Vector3(10.0, 0, -4.8), occupant: null },
    { id: 'pad_table_2', mesh: createPatioTable(0xf59e0b), pos: new THREE.Vector3(10.0, 0, -2.1), occupant: null },
    { id: 'pad_table_3', mesh: createPatioTable(0x10b981), pos: new THREE.Vector3(10.0, 0, 0.6), occupant: null }
  ];
  tables.forEach((t) => {
    t.mesh.position.copy(t.pos);
    t.mesh.visible = false;
    world.add(t.mesh);
  });

  // Decoración con bonificación de atractivo
  const decorations = {
    pad_deco_planter: createDecorationProp('planter'),
    pad_deco_tree: createDecorationProp('tree'),
    pad_deco_fountain: createDecorationProp('fountain')
  };
  decorations.pad_deco_planter.position.set(6.8, 0, 0.6);
  decorations.pad_deco_tree.position.set(6.8, 0, -4.8);
  decorations.pad_deco_fountain.position.set(10.0, 0, 3.3);
  Object.values(decorations).forEach((d) => {
    d.visible = false;
    world.add(d);
  });

  // Árboles redondeados low-poly ambientales en el césped verde brillante
  const ambientTreeCoords = [
    [-12.5, -9.5, 1.1],
    [-13.0, -1.5, 0.95],
    [-12.2, 7.5, 1.15],
    [-7.5, 11.5, 1.0],
    [13.8, -8.5, 1.1],
    [14.5, -1.0, 0.92],
    [1.5, -12.2, 1.05],
    [-5.5, -12.0, 0.95]
  ];
  ambientTreeCoords.forEach(([tx, tz, sc]) => {
    const tree = createRoundedLowPolyTree(sc);
    tree.position.set(tx, 0, tz);
    world.add(tree);
  });

  function syncVisualState(levels) {
    const hasEast = (levels.pad_exp_east || 0) > 0;
    const hasPatio = (levels.pad_exp_terrace || 0) > 0;

    eastLowWall.visible = !hasEast;
    counter2.mesh.visible = hasEast;
    cashMatC2.visible = hasEast;
    patioFloor.visible = hasPatio;

    shelves.fruits.mesh.visible = (levels.pad_prod_fruits || 0) > 0;
    shelves.dairy.mesh.visible = (levels.pad_prod_dairy || 0) > 0;
    shelves.meat.mesh.visible = (levels.pad_prod_meat || 0) > 0;
    shelves.bakery.mesh.visible = (levels.pad_prod_bakery || 0) > 0;

    tables.forEach((t) => {
      t.mesh.visible = (levels[t.id] || 0) > 0;
    });

    Object.entries(decorations).forEach(([padId, mesh]) => {
      mesh.visible = (levels[padId] || 0) > 0;
    });
  }

  return {
    shelves,
    counter1,
    counter2,
    driveThru1,
    tables,
    syncVisualState
  };
}

// ============================================================================
// 5. MOTOR PRINCIPAL DEL JUEGO
// ============================================================================

class SuperMartTycoonGame {
  constructor() {
    this.sound = new SoundEngine();
    this.paused = false;
    this.state = this.loadState();

    // Escena luminosa y cálida
    this.container = document.getElementById('game-container');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbfe3f7);
    this.scene.fog = new THREE.FogExp2(0xbfe3f7, 0.0075);

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 160);
    this.zoomLevel = 1.0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.container.appendChild(this.renderer.domElement);

    this.setupLighting();
    this.world = buildWarmTycoonWorld(this.scene);

    // Inventario de estanterías
    this.shelfStock = { grocery: 5, fruits: 0, dairy: 0, meat: 0, bakery: 0 };
    this.shelfTimers = { grocery: 0, fruits: 0, dairy: 0, meat: 0, bakery: 0 };

    // Estaciones de atención (requieren jugador o empleado presente)
    this.stations = {
      counter1: {
        id: 'counter1',
        stock: ['grocery', 'grocery'],
        maxStock: 10,
        servicePos: new THREE.Vector3(-0.8, 0, -2.3),
        dropPos: new THREE.Vector3(-0.8, 0, -2.3),
        cashPos: new THREE.Vector3(1.1, 0, -1.2),
        queueOrigin: new THREE.Vector3(-0.8, 0, 0.25),
        queueStep: new THREE.Vector3(0, 0, 1.15),
        queue: [],
        serveProgress: 0,
        visual: this.world.counter1
      },
      counter2: {
        id: 'counter2',
        stock: [],
        maxStock: 10,
        servicePos: new THREE.Vector3(3.2, 0, -2.3),
        dropPos: new THREE.Vector3(3.2, 0, -2.3),
        cashPos: new THREE.Vector3(5.1, 0, -1.2),
        queueOrigin: new THREE.Vector3(3.2, 0, 0.25),
        queueStep: new THREE.Vector3(0, 0, 1.15),
        queue: [],
        serveProgress: 0,
        visual: this.world.counter2
      },
      drive1: {
        id: 'drive1',
        stock: ['grocery', 'grocery'],
        maxStock: 10,
        servicePos: new THREE.Vector3(4.65, 0, 3.85),
        dropPos: new THREE.Vector3(4.65, 0, 3.85),
        cashPos: new THREE.Vector3(3.2, 0, 4.8),
        carStopPos: new THREE.Vector3(7.9, 0, 7.1),
        car: null,
        serveProgress: 0,
        visual: this.world.driveThru1
      }
    };

    // Jugador Minifigura LEGO casual
    this.player = {
      fig: createCasualLegoCharacter({
        role: 'player',
        shirtColor: 0x3b82f6,
        pantsColor: 0x1e293b,
        hatColor: 0xef4444
      }),
      pos: new THREE.Vector3(-1.2, 0, 2.2),
      vel: new THREE.Vector3(),
      carriedBoxes: [],
      carriedMeshes: [],
      pickupCooldown: 0,
      dropCooldown: 0
    };
    this.player.fig.mesh.position.copy(this.player.pos);
    this.scene.add(this.player.fig.mesh);

    this.staffEntities = [];
    this.customers = [];
    this.cars = [];
    this.cashPiles = [];
    this.particles = [];

    this.customerSpawnTimer = 1.4;
    this.carSpawnTimer = 2.8;
    this.autoSaveTimer = 0;

    // Casillas del suelo con retardo de activación de 0.7s
    this.padObjects = [];
    this.activePadId = null;
    this.padStandTimer = 0;
    this.initFloorPads();

    this.world.syncVisualState(this.state.levels);
    this.syncStaffEntities();
    this.currentStage = this.computeStage();

    this.keys = {};
    this.joyVec = new THREE.Vector2(0, 0);
    this.bindUIAndInput();
    this.updateHUD();

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  loadState() {
    const fallback = { money: 160, totalInvested: 0, levels: {}, padPaid: {} };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        money: typeof parsed.money === 'number' ? parsed.money : 160,
        totalInvested: typeof parsed.totalInvested === 'number' ? parsed.totalInvested : 0,
        levels: parsed.levels || {},
        padPaid: parsed.padPaid || {}
      };
    } catch {
      return fallback;
    }
  }

  saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }

  resetGame() {
    localStorage.removeItem(SAVE_KEY);
    window.location.reload();
  }

  setupLighting() {
    const hemi = new THREE.HemisphereLight(0xfffdf5, 0x6eb346, 0.82);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.3);
    sun.position.set(14, 24, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 70;
    const d = 20;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
  }

  initFloorPads() {
    const geo = new THREE.PlaneGeometry(1.85, 1.85);
    FLOOR_PADS.forEach((def) => {
      const { texture, update } = createCompactFloorMatTexture();
      const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(def.x, 0.075, def.z);
      this.scene.add(mesh);

      this.padObjects.push({ def, mesh, updateTexture: update });
    });
    this.refreshAllPads();
  }

  isPadUnlocked(def) {
    if (!def.requires) return true;
    return (this.state.levels[def.requires] || 0) > 0;
  }

  refreshAllPads() {
    this.padObjects.forEach((padObj) => {
      const { def, mesh, updateTexture } = padObj;
      const unlocked = this.isPadUnlocked(def);
      mesh.visible = unlocked;
      if (!unlocked) return;

      const lvl = this.state.levels[def.id] || 0;
      const isMaxed = lvl >= def.maxLevel;
      const cost = getPadCost(def, lvl);
      const paid = this.state.padPaid[def.id] || 0;
      const remaining = Math.max(0, cost - paid);

      const isStandingHere = this.activePadId === def.id;
      const chargeRatio = isStandingHere ? Math.min(1, this.padStandTimer / ACTIVATION_DELAY) : 0;
      const payRatio = cost > 0 ? paid / cost : 1;

      updateTexture({
        category: def.category,
        icon: def.icon,
        title: def.title,
        costText: `$${remaining.toLocaleString('es-MX')}`,
        chargeRatio,
        payRatio,
        isMaxed,
        canAfford: this.state.money >= remaining
      });
    });
  }

  getAttractivenessMultiplier() {
    const p1 = this.state.levels.pad_deco_planter || 0;
    const t1 = this.state.levels.pad_deco_tree || 0;
    const f1 = this.state.levels.pad_deco_fountain || 0;
    const tablesCount =
      (this.state.levels.pad_table_1 || 0) +
      (this.state.levels.pad_table_2 || 0) +
      (this.state.levels.pad_table_3 || 0);

    const bonusPct = p1 * 14 + t1 * 18 + f1 * 28 + tablesCount * 10;
    return 1 + bonusPct / 100;
  }

  getPlayerMaxCarry() {
    return 4 + (this.state.levels.pad_cap || 0) * 3;
  }

  getPlayerSpeed() {
    return 6.2 * (1 + (this.state.levels.pad_spd || 0) * 0.12);
  }

  computeStage() {
    let chosen = BUSINESS_STAGES[0];
    for (const st of BUSINESS_STAGES) {
      if (this.state.totalInvested >= st.minInvested) chosen = st;
    }
    return chosen;
  }

  getActiveStaffCount() {
    const ids = [
      'pad_hire_cashier1',
      'pad_hire_stocker1',
      'pad_hire_drive1',
      'pad_hire_cashier2',
      'pad_hire_stocker2'
    ];
    return ids.reduce((acc, id) => acc + ((this.state.levels[id] || 0) > 0 ? 1 : 0), 0);
  }

  syncStaffEntities() {
    const defs = [
      { id: 'pad_hire_cashier1', role: 'cashier', station: 'counter1', shirt: 0x22c55e, hat: 0x15803d, home: new THREE.Vector3(-0.8, 0, -2.3) },
      { id: 'pad_hire_cashier2', role: 'cashier', station: 'counter2', shirt: 0x22c55e, hat: 0x15803d, home: new THREE.Vector3(3.2, 0, -2.3) },
      { id: 'pad_hire_drive1', role: 'drive', station: 'drive1', shirt: 0xf59e0b, hat: 0xb45309, home: new THREE.Vector3(4.65, 0, 3.85) },
      { id: 'pad_hire_stocker1', role: 'stocker', shirt: 0x0ea5e9, hat: 0x0369a1, home: new THREE.Vector3(-5.6, 0, -3.6) },
      { id: 'pad_hire_stocker2', role: 'stocker', shirt: 0x8b5cf6, hat: 0x5b21b6, home: new THREE.Vector3(-5.6, 0, 1.2) }
    ];

    defs.forEach((d) => {
      const lvl = this.state.levels[d.id] || 0;
      const exists = this.staffEntities.find((s) => s.id === d.id);
      if (lvl > 0 && !exists) {
        const fig = createCasualLegoCharacter({
          role: 'staff',
          shirtColor: d.shirt,
          pantsColor: 0x334155,
          hatColor: d.hat
        });
        fig.mesh.position.copy(d.home);
        this.scene.add(fig.mesh);
        this.staffEntities.push({
          ...d,
          fig,
          pos: d.home.clone(),
          carriedBoxes: [],
          carriedMeshes: []
        });
      }
    });
  }

  bindUIAndInput() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      this.sound.ensureContext();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener(
      'wheel',
      (e) => {
        this.zoomLevel = THREE.MathUtils.clamp(this.zoomLevel + (e.deltaY > 0 ? 0.08 : -0.08), 0.65, 1.6);
      },
      { passive: true }
    );

    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      this.zoomLevel = Math.max(0.65, this.zoomLevel - 0.14);
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      this.zoomLevel = Math.min(1.6, this.zoomLevel + 0.14);
    });

    const btnAudio = document.getElementById('btn-audio');
    btnAudio.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      btnAudio.textContent = muted ? '🔇' : '🔊';
    });

    const pauseOverlay = document.getElementById('pause-overlay');
    document.getElementById('btn-pause').addEventListener('click', () => {
      this.paused = true;
      pauseOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-resume').addEventListener('click', () => {
      this.paused = false;
      pauseOverlay.classList.add('hidden');
    });

    const resetOverlay = document.getElementById('reset-overlay');
    document.getElementById('btn-reset').addEventListener('click', () => {
      this.paused = true;
      resetOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-cancel-reset').addEventListener('click', () => {
      this.paused = false;
      resetOverlay.classList.add('hidden');
    });
    document.getElementById('btn-confirm-reset').addEventListener('click', () => {
      this.resetGame();
    });

    // Joystick táctil
    const zone = document.getElementById('joystick-zone');
    const base = document.getElementById('joystick-base');
    const stick = document.getElementById('joystick-stick');
    let dragging = false;

    const handleMove = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.42;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      stick.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joyVec.set(dx / maxR, dy / maxR);
    };

    zone.addEventListener('pointerdown', (e) => {
      dragging = true;
      base.classList.add('active');
      this.sound.ensureContext();
      handleMove(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      handleMove(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      base.classList.remove('active');
      stick.style.transform = 'translate(0px, 0px)';
      this.joyVec.set(0, 0);
    });
  }

  spawnFloatingText(worldPos, text, color = '#16a34a') {
    const vec = worldPos.clone();
    vec.y += 2.2;
    vec.project(this.camera);

    const x = (vec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-vec.y * 0.5 + 0.5) * window.innerHeight;

    const el = document.createElement('div');
    el.className = 'float-label';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    el.textContent = text;
    document.getElementById('floating-texts').appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  spawnCelebrationBurst(pos, color = 0x22c55e) {
    const geo = new THREE.SphereGeometry(0.11, 10, 8);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      m.position.y += 0.35;
      this.scene.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 3.5;
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(angle) * spd, 3.8 + Math.random() * 3.5, Math.sin(angle) * spd),
        life: 0.7
      });
    }
  }

  updateCarriedVisuals(entity) {
    while (entity.carriedMeshes.length < entity.carriedBoxes.length) {
      const idx = entity.carriedMeshes.length;
      const lineId = entity.carriedBoxes[idx];
      const boxMesh = createProductBoxMesh(lineId);
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      boxMesh.scale.setScalar(0.72);
      boxMesh.position.set(col === 0 ? -0.16 : 0.16, row * 0.2, 0);
      entity.fig.carryAnchor.add(boxMesh);
      entity.carriedMeshes.push(boxMesh);
    }
    while (entity.carriedMeshes.length > entity.carriedBoxes.length) {
      const m = entity.carriedMeshes.pop();
      entity.fig.carryAnchor.remove(m);
    }
  }

  clampWalkablePosition(pos) {
    const hasEast = (this.state.levels.pad_exp_east || 0) > 0;
    const minX = -8.3;
    const maxX = hasEast ? 12.1 : 6.7;
    const minZ = -8.2;
    const maxZ = 10.2;

    pos.x = THREE.MathUtils.clamp(pos.x, minX, maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, minZ, maxZ);

    // Colisión suave con la cerca azul del almacén (x = -4.2, z entre -4.2 y 3.2)
    if (pos.z > -4.0 && pos.z < 3.0 && Math.abs(pos.x - -4.2) < 0.42) {
      pos.x = pos.x < -4.2 ? -4.62 : -3.78;
    }

    // Colisión con muro sur excepto la entrada amplia (x entre -2.7 y 0.2)
    if (pos.z > 7.5 && pos.z < 8.45) {
      const inDoor = pos.x > -2.7 && pos.x < 0.2;
      if (!inDoor) {
        pos.z = pos.z < 8.0 ? 7.5 : 8.45;
      }
    }
  }

  updatePlayer(dt) {
    let ix = 0;
    let iz = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) iz -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown) iz += 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) ix -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) ix += 1;

    if (Math.abs(this.joyVec.x) > 0.08 || Math.abs(this.joyVec.y) > 0.08) {
      ix = this.joyVec.x;
      iz = this.joyVec.y;
    }

    const input = new THREE.Vector2(ix, iz);
    if (input.lengthSq() > 1) input.normalize();

    const speed = this.getPlayerSpeed();
    this.player.vel.x = THREE.MathUtils.lerp(this.player.vel.x, input.x * speed, 0.22);
    this.player.vel.z = THREE.MathUtils.lerp(this.player.vel.z, input.y * speed, 0.22);

    this.player.pos.x += this.player.vel.x * dt;
    this.player.pos.z += this.player.vel.z * dt;
    this.clampWalkablePosition(this.player.pos);

    this.player.fig.mesh.position.copy(this.player.pos);

    const speedMag = Math.hypot(this.player.vel.x, this.player.vel.z);
    const isMoving = speedMag > 0.35;
    if (isMoving) {
      this.player.fig.mesh.rotation.y = Math.atan2(this.player.vel.x, this.player.vel.z);
      this.sound.playStep();
    }

    animateCharacter(
      this.player.fig,
      dt,
      isMoving,
      this.player.carriedBoxes.length,
      -this.player.vel.x * 0.025
    );

    // Recoger cajas en el almacén izquierdo
    this.player.pickupCooldown = Math.max(0, this.player.pickupCooldown - dt);
    this.player.dropCooldown = Math.max(0, this.player.dropCooldown - dt);

    const maxCarry = this.getPlayerMaxCarry();
    if (this.player.pickupCooldown <= 0 && this.player.carriedBoxes.length < maxCarry) {
      for (const [lineId, shelfObj] of Object.entries(this.world.shelves)) {
        if (!shelfObj.mesh.visible || this.shelfStock[lineId] <= 0) continue;
        if (this.player.pos.distanceTo(shelfObj.mesh.position) < 2.0) {
          this.shelfStock[lineId]--;
          this.player.carriedBoxes.push(lineId);
          this.updateCarriedVisuals(this.player);
          this.player.pickupCooldown = 0.14;
          this.sound.playPickup();
          break;
        }
      }
    }

    // Depositar cajas en mostradores o auto-servicio
    if (this.player.dropCooldown <= 0 && this.player.carriedBoxes.length > 0) {
      for (const st of Object.values(this.stations)) {
        if (!st.visual.mesh.visible || st.stock.length >= st.maxStock) continue;
        if (this.player.pos.distanceTo(st.dropPos) < 1.95) {
          st.stock.push(this.player.carriedBoxes.pop());
          this.updateCarriedVisuals(this.player);
          this.player.dropCooldown = 0.12;
          this.sound.playDrop();
          break;
        }
      }
    }
  }

  /**
   * Gestión de casillas en el suelo con retardo de 0.7 segundos y barra circular de progreso
   * para evitar compras accidentales al correr cerca.
   */
  updateFloorPads(dt) {
    let hoveredPad = null;
    for (const padObj of this.padObjects) {
      if (!padObj.mesh.visible) continue;
      const dist = Math.hypot(this.player.pos.x - padObj.def.x, this.player.pos.z - padObj.def.z);
      if (dist < 1.15) {
        hoveredPad = padObj;
        break;
      }
    }

    const tooltip = document.getElementById('pad-tooltip');
    const ringCircle = document.getElementById('tooltip-ring-progress');
    const circumference = 113.1;

    if (!hoveredPad) {
      if (this.activePadId !== null) {
        this.activePadId = null;
        this.padStandTimer = 0;
        this.refreshAllPads();
      }
      tooltip.classList.add('hidden');
      return;
    }

    const { def } = hoveredPad;
    if (this.activePadId !== def.id) {
      this.activePadId = def.id;
      this.padStandTimer = 0;
    }

    const lvl = this.state.levels[def.id] || 0;
    const isMaxed = lvl >= def.maxLevel;
    const cost = getPadCost(def, lvl);
    const paid = this.state.padPaid[def.id] || 0;
    const remaining = Math.max(0, cost - paid);

    if (!isMaxed && this.state.money > 0) {
      this.padStandTimer += dt;
      if (this.padStandTimer < ACTIVATION_DELAY) {
        this.sound.playChargeTick(this.padStandTimer / ACTIVATION_DELAY);
      }
    }

    const readyToPay = this.padStandTimer >= ACTIVATION_DELAY;
    const chargeRatio = Math.min(1, this.padStandTimer / ACTIVATION_DELAY);
    const payRatio = cost > 0 ? paid / cost : 1;

    // Actualizar tooltip compacto con progreso circular
    const catStyle = PAD_CATEGORY_STYLES[def.category] || PAD_CATEGORY_STYLES.player;
    tooltip.classList.remove('hidden');
    tooltip.style.borderColor = isMaxed ? '#cbd5e1' : catStyle.border;

    const badge = document.getElementById('tooltip-category');
    badge.textContent = catStyle.label;
    badge.style.background = catStyle.pillBg;
    badge.style.color = catStyle.pillText;

    document.getElementById('tooltip-title').textContent = def.title;
    document.getElementById('tooltip-desc').textContent = def.describe(lvl);
    document.getElementById('tooltip-cost').textContent = isMaxed
      ? 'MÁXIMO'
      : `$${remaining.toLocaleString('es-MX')}`;

    const statusEl = document.getElementById('tooltip-status');
    if (isMaxed) {
      statusEl.textContent = 'Completado';
    } else if (!readyToPay) {
      const leftSec = Math.max(0, ACTIVATION_DELAY - this.padStandTimer).toFixed(1);
      statusEl.textContent = `Activando en ${leftSec}s...`;
    } else {
      statusEl.textContent = 'Comprando...';
    }

    const displayRatio = isMaxed ? 1 : readyToPay ? Math.max(0.05, payRatio) : chargeRatio;
    ringCircle.style.strokeDashoffset = `${circumference * (1 - displayRatio)}`;
    ringCircle.style.stroke = readyToPay ? '#16a34a' : catStyle.ring;

    // Transferir dinero solo después de cumplir los 0.7 segundos parado encima
    if (readyToPay && !isMaxed && this.state.money > 0) {
      const payRate = Math.max(70, cost * 1.25);
      const stepPay = Math.min(remaining, this.state.money, Math.ceil(payRate * dt));

      if (stepPay > 0) {
        this.state.money -= stepPay;
        this.state.totalInvested += stepPay;
        this.state.padPaid[def.id] = paid + stepPay;
        this.sound.playPayTick(this.state.padPaid[def.id] / cost);

        if (this.state.padPaid[def.id] >= cost) {
          this.state.padPaid[def.id] = 0;
          this.state.levels[def.id] = lvl + 1;
          this.padStandTimer = 0;
          this.sound.playUnlock();
          this.spawnCelebrationBurst(new THREE.Vector3(def.x, 0.2, def.z), 0x22c55e);
          this.spawnFloatingText(new THREE.Vector3(def.x, 0.5, def.z), `¡${def.title}!`, '#2563eb');

          this.world.syncVisualState(this.state.levels);
          this.syncStaffEntities();
          this.checkStageProgression();
          this.saveState();
        }
      }
    }

    this.refreshAllPads();
  }

  checkStageProgression() {
    const nextStage = this.computeStage();
    if (nextStage.id > this.currentStage.id) {
      this.currentStage = nextStage;
      this.sound.playStageUp();

      const banner = document.getElementById('stage-banner');
      document.getElementById('banner-stage-name').textContent = nextStage.name;
      banner.classList.remove('hidden');
      setTimeout(() => banner.classList.add('hidden'), 3600);
    }
  }

  updateShelvesAndStock(dt) {
    const levelsMap = {
      grocery: 1,
      fruits: this.state.levels.pad_prod_fruits || 0,
      dairy: this.state.levels.pad_prod_dairy || 0,
      meat: this.state.levels.pad_prod_meat || 0,
      bakery: this.state.levels.pad_prod_bakery || 0
    };

    for (const [lineId, lvl] of Object.entries(levelsMap)) {
      const shelfObj = this.world.shelves[lineId];
      if (lvl <= 0) continue;

      const interval = Math.max(0.85, 2.25 - lvl * 0.2);
      this.shelfTimers[lineId] += dt;
      if (this.shelfTimers[lineId] >= interval && this.shelfStock[lineId] < 8) {
        this.shelfTimers[lineId] = 0;
        this.shelfStock[lineId]++;
      }

      shelfObj.boxSlots.forEach((b, i) => {
        b.visible = i < this.shelfStock[lineId];
      });
    }

    Object.values(this.stations).forEach((st) => {
      st.visual.stockMeshes.forEach((boxMesh, i) => {
        if (i < st.stock.length) {
          boxMesh.visible = true;
          const line = PRODUCT_LINES[st.stock[i]] || PRODUCT_LINES.grocery;
          boxMesh.children[0].material.color.setHex(line.color);
        } else {
          boxMesh.visible = false;
        }
      });
    });
  }

  getLineUnitPrice(lineId) {
    const info = PRODUCT_LINES[lineId] || PRODUCT_LINES.grocery;
    const keyMap = {
      grocery: null,
      fruits: 'pad_prod_fruits',
      dairy: 'pad_prod_dairy',
      meat: 'pad_prod_meat',
      bakery: 'pad_prod_bakery'
    };
    const key = keyMap[lineId];
    const lvl = key ? this.state.levels[key] || 1 : 1;
    const mult = 1 + (lvl - 1) * 0.3;
    return Math.round(info.basePrice * mult * this.getAttractivenessMultiplier());
  }

  spawnCashPile(pos, amount) {
    const mesh = createCashStackMesh();
    mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.55,
      0.07,
      pos.z + (Math.random() - 0.5) * 0.55
    );
    this.scene.add(mesh);
    this.cashPiles.push({ mesh, amount, bobPhase: Math.random() * Math.PI * 2 });
  }

  updateCashPiles(dt) {
    for (let i = this.cashPiles.length - 1; i >= 0; i--) {
      const pile = this.cashPiles[i];
      pile.bobPhase += dt * 4;
      pile.mesh.position.y = 0.08 + Math.sin(pile.bobPhase) * 0.035;
      pile.mesh.rotation.y += dt * 1.1;

      const dist = Math.hypot(
        this.player.pos.x - pile.mesh.position.x,
        this.player.pos.z - pile.mesh.position.z
      );
      if (dist < 2.2) {
        pile.mesh.position.lerp(this.player.pos, 0.25);
        if (dist < 0.95) {
          this.state.money += pile.amount;
          this.sound.playCoin();
          this.spawnFloatingText(this.player.pos, `+$${pile.amount.toLocaleString('es-MX')}`, '#16a34a');
          this.scene.remove(pile.mesh);
          this.cashPiles.splice(i, 1);
          this.refreshAllPads();
        }
      }
    }
  }

  getStationAttendance(st) {
    if (this.player.pos.distanceTo(st.servicePos) < 1.35) {
      return { attended: true, speedMult: 1.2 };
    }
    const staff = this.staffEntities.find((s) => s.station === st.id);
    if (staff && staff.pos.distanceTo(st.servicePos) < 1.1) {
      const lvl = this.state.levels[staff.id] || 1;
      return { attended: true, speedMult: 0.9 + lvl * 0.22 };
    }
    return { attended: false, speedMult: 0 };
  }

  updateStationsAndSales(dt) {
    ['counter1', 'counter2'].forEach((key) => {
      const st = this.stations[key];
      if (!st.visual.mesh.visible) return;

      const att = this.getStationAttendance(st);
      st.visual.serviceRing.material.color.setHex(att.attended ? 0x22c55e : 0xf59e0b);
      st.visual.statusLabel.setStatus(att.attended ? 'ATENDIENDO' : 'SIN CAJERO', att.attended);

      if (st.queue.length === 0) {
        st.serveProgress = 0;
        return;
      }

      const lead = st.queue[0];
      lead.orderBubble.sprite.visible = true;
      lead.orderBubble.setCount(lead.itemsNeeded);

      const atFront = lead.pos.distanceTo(st.queueOrigin) < 0.42;
      if (!atFront || !att.attended || st.stock.length === 0) return;

      st.serveProgress += dt * att.speedMult;
      if (st.serveProgress >= 1.05) {
        st.serveProgress = 0;
        const soldLine = st.stock.pop();
        lead.earnedTotal += this.getLineUnitPrice(soldLine);
        lead.itemsNeeded--;
        lead.orderBubble.setCount(lead.itemsNeeded);

        if (lead.itemsNeeded <= 0) {
          lead.orderBubble.sprite.visible = false;
          this.spawnCashPile(st.cashPos, lead.earnedTotal);
          st.queue.shift();
          this.routeCustomerAfterPurchase(lead);
        }
      }
    });

    // Ventanilla de Auto-Servicio
    const drive = this.stations.drive1;
    const driveAtt = this.getStationAttendance(drive);
    drive.visual.serviceRing.material.color.setHex(driveAtt.attended ? 0x22c55e : 0xf59e0b);
    drive.visual.statusLabel.setStatus(driveAtt.attended ? 'ATENDIENDO' : 'SIN CAJERO', driveAtt.attended);

    if (drive.car && drive.car.state === 'waiting') {
      drive.car.orderBubble.sprite.visible = true;
      drive.car.orderBubble.setCount(drive.car.itemsNeeded);

      if (driveAtt.attended && drive.stock.length > 0) {
        drive.serveProgress += dt * driveAtt.speedMult;
        if (drive.serveProgress >= 1.1) {
          drive.serveProgress = 0;
          const soldLine = drive.stock.pop();
          drive.car.earnedTotal += Math.round(this.getLineUnitPrice(soldLine) * 1.15);
          drive.car.itemsNeeded--;
          drive.car.orderBubble.setCount(drive.car.itemsNeeded);

          if (drive.car.itemsNeeded <= 0) {
            drive.car.orderBubble.sprite.visible = false;
            this.spawnCashPile(drive.cashPos, drive.car.earnedTotal);
            drive.car.state = 'leaving';
            drive.car = null;
          }
        }
      }
    }
  }

  routeCustomerAfterPurchase(customer) {
    const freeTables = this.world.tables.filter((t) => t.mesh.visible && !t.occupant);
    if (freeTables.length > 0 && Math.random() < 0.6) {
      const chosen = freeTables[Math.floor(Math.random() * freeTables.length)];
      chosen.occupant = customer;
      customer.targetTable = chosen;
      customer.state = 'to_table';
      customer.sitTimer = 4.2;
    } else {
      customer.state = 'leaving';
    }
  }

  updateStaffAI(dt) {
    this.staffEntities.forEach((stf) => {
      const lvl = this.state.levels[stf.id] || 1;
      const moveSpeed = 4.6 + lvl * 0.45;

      if (stf.role === 'cashier' || stf.role === 'drive') {
        const station = this.stations[stf.station];
        const dist = stf.pos.distanceTo(station.servicePos);
        if (dist > 0.14) {
          const dir = station.servicePos.clone().sub(stf.pos).normalize();
          stf.pos.addScaledVector(dir, moveSpeed * dt);
          stf.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateCharacter(stf.fig, dt, true, 0, 0);
        } else {
          stf.fig.mesh.rotation.y = stf.role === 'drive' ? -Math.PI / 4 : 0;
          animateCharacter(stf.fig, dt, false, 0, 0);
        }
        stf.fig.mesh.position.copy(stf.pos);
        return;
      }

      // Reponedores automáticos
      const cap = 3 + lvl * 2;
      if (stf.carriedBoxes.length === 0) {
        let bestLine = null;
        let bestCount = 0;
        for (const [lineId, count] of Object.entries(this.shelfStock)) {
          if (count > bestCount) {
            bestCount = count;
            bestLine = lineId;
          }
        }
        if (bestLine) {
          const targetPos = this.world.shelves[bestLine].mesh.position.clone();
          targetPos.x += 1.25;
          const dist = stf.pos.distanceTo(targetPos);
          if (dist > 0.5) {
            const dir = targetPos.sub(stf.pos).normalize();
            stf.pos.addScaledVector(dir, moveSpeed * dt);
            stf.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            animateCharacter(stf.fig, dt, true, 0, 0);
          } else {
            while (this.shelfStock[bestLine] > 0 && stf.carriedBoxes.length < cap) {
              this.shelfStock[bestLine]--;
              stf.carriedBoxes.push(bestLine);
            }
            this.updateCarriedVisuals(stf);
          }
        } else {
          animateCharacter(stf.fig, dt, false, 0, 0);
        }
      } else {
        const activeStations = Object.values(this.stations).filter(
          (s) => s.visual.mesh.visible && s.stock.length < s.maxStock
        );
        activeStations.sort((a, b) => a.stock.length - b.stock.length);
        const target = activeStations[0];
        if (target) {
          const dist = stf.pos.distanceTo(target.dropPos);
          if (dist > 0.6) {
            const dir = target.dropPos.clone().sub(stf.pos).normalize();
            stf.pos.addScaledVector(dir, moveSpeed * dt);
            stf.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            animateCharacter(stf.fig, dt, true, stf.carriedBoxes.length, 0);
          } else {
            while (stf.carriedBoxes.length > 0 && target.stock.length < target.maxStock) {
              target.stock.push(stf.carriedBoxes.pop());
            }
            this.updateCarriedVisuals(stf);
          }
        }
      }
      stf.fig.mesh.position.copy(stf.pos);
    });
  }

  spawnCustomer() {
    const activeCounters = ['counter1', 'counter2']
      .map((k) => this.stations[k])
      .filter((s) => s.visual.mesh.visible && s.queue.length < 4);
    if (activeCounters.length === 0) return;

    activeCounters.sort((a, b) => a.queue.length - b.queue.length);
    const chosenCounter = activeCounters[0];

    const shirts = [0xf43f5e, 0x8b5cf6, 0x06b6d4, 0xf97316, 0xec4899, 0x10b981];
    const fig = createCasualLegoCharacter({
      role: 'customer',
      shirtColor: shirts[Math.floor(Math.random() * shirts.length)],
      pantsColor: 0x475569
    });

    const orderBubble = createOrderBubbleSprite();
    orderBubble.sprite.position.set(0, 2.55, 0);
    orderBubble.sprite.visible = false;
    fig.mesh.add(orderBubble.sprite);

    const spawnPos = new THREE.Vector3(-1.25 + (Math.random() - 0.5) * 1.1, 0, 11.2);
    fig.mesh.position.copy(spawnPos);
    this.scene.add(fig.mesh);

    const attract = this.getAttractivenessMultiplier();
    const maxItems = attract > 1.75 ? 4 : attract > 1.3 ? 3 : 2;
    const itemsNeeded = 1 + Math.floor(Math.random() * maxItems);

    const customer = {
      fig,
      orderBubble,
      pos: spawnPos,
      counter: chosenCounter,
      state: 'entering',
      itemsNeeded,
      earnedTotal: 0,
      targetTable: null,
      sitTimer: 0
    };
    chosenCounter.queue.push(customer);
    this.customers.push(customer);
  }

  updateCustomers(dt) {
    const attract = this.getAttractivenessMultiplier();
    const spawnInterval = Math.max(1.6, 4.3 / attract);
    this.customerSpawnTimer -= dt;
    if (this.customerSpawnTimer <= 0) {
      this.customerSpawnTimer = spawnInterval;
      this.spawnCustomer();
    }

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const speed = 3.8;

      if (c.state === 'entering') {
        const doorPos = new THREE.Vector3(-1.25, 0, 7.2);
        if (c.pos.distanceTo(doorPos) > 0.4) {
          const dir = doorPos.sub(c.pos).normalize();
          c.pos.addScaledVector(dir, speed * dt);
          c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateCharacter(c.fig, dt, true, 0, 0);
        } else {
          c.state = 'queuing';
        }
      } else if (c.state === 'queuing') {
        const idx = c.counter.queue.indexOf(c);
        const slotPos = c.counter.queueOrigin
          .clone()
          .addScaledVector(c.counter.queueStep, Math.max(0, idx));
        const dist = c.pos.distanceTo(slotPos);
        if (dist > 0.18) {
          const dir = slotPos.sub(c.pos).normalize();
          c.pos.addScaledVector(dir, speed * dt);
          c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateCharacter(c.fig, dt, true, 0, 0);
        } else {
          c.fig.mesh.rotation.y = Math.PI;
          animateCharacter(c.fig, dt, false, 0, 0);
        }
      } else if (c.state === 'to_table') {
        const seatPos = c.targetTable.pos.clone().add(new THREE.Vector3(-1.02, 0, 0));
        if (c.pos.distanceTo(seatPos) > 0.32) {
          const dir = seatPos.sub(c.pos).normalize();
          c.pos.addScaledVector(dir, speed * dt);
          c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateCharacter(c.fig, dt, true, 0, 0);
        } else {
          c.state = 'sitting';
          c.fig.mesh.rotation.y = Math.PI / 2;
        }
      } else if (c.state === 'sitting') {
        animateCharacter(c.fig, dt, false, 0, 0);
        c.sitTimer -= dt;
        if (c.sitTimer <= 0) {
          const tip = Math.round((28 + c.earnedTotal * 0.35) * this.getAttractivenessMultiplier());
          this.spawnCashPile(c.targetTable.pos.clone().add(new THREE.Vector3(0, 0.78, 0)), tip);
          c.targetTable.occupant = null;
          c.state = 'leaving';
        }
      } else if (c.state === 'leaving') {
        const exitPos = new THREE.Vector3(-1.25, 0, 11.8);
        const dir = exitPos.clone().sub(c.pos).normalize();
        c.pos.addScaledVector(dir, speed * dt);
        c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        animateCharacter(c.fig, dt, true, 0, 0);

        if (c.pos.z > 11.2) {
          this.scene.remove(c.fig.mesh);
          this.customers.splice(i, 1);
          continue;
        }
      }

      c.fig.mesh.position.copy(c.pos);
    }
  }

  spawnDiagonalCar() {
    const drive = this.stations.drive1;
    if (drive.car) return;

    // Autos amarillos redondeados (con variantes cálidas ocasionales)
    const palette = [0xfacc15, 0xfde047, 0xfbbf24, 0xfacc15];
    const carObj = createRoundedYellowCar(palette[Math.floor(Math.random() * palette.length)]);

    const orderBubble = createOrderBubbleSprite();
    orderBubble.sprite.position.set(0, 2.25, 0);
    orderBubble.sprite.visible = false;
    carObj.mesh.add(orderBubble.sprite);

    // Trayectoria diagonal inferior derecha: entra desde arriba-derecha hacia abajo-izquierda
    const diagDir = new THREE.Vector3(-1, 0, 1).normalize();
    const stopPos = drive.carStopPos.clone();
    const startPos = stopPos.clone().addScaledVector(diagDir, -18);
    const endPos = stopPos.clone().addScaledVector(diagDir, 22);

    carObj.mesh.position.copy(startPos);
    carObj.mesh.rotation.y = Math.atan2(diagDir.x, diagDir.z);
    this.scene.add(carObj.mesh);

    const carEntity = {
      ...carObj,
      orderBubble,
      pos: startPos,
      stopPos,
      endPos,
      diagDir,
      state: 'approaching',
      itemsNeeded: 2 + Math.floor(Math.random() * 2),
      earnedTotal: 0
    };
    drive.car = carEntity;
    this.cars.push(carEntity);
  }

  updateCars(dt) {
    const attract = this.getAttractivenessMultiplier();
    this.carSpawnTimer -= dt;
    if (this.carSpawnTimer <= 0) {
      this.carSpawnTimer = Math.max(3.6, 8.2 / attract);
      this.spawnDiagonalCar();
    }

    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      if (car.state === 'approaching') {
        const dist = car.pos.distanceTo(car.stopPos);
        if (dist > 0.16) {
          const spd = Math.min(8.5, Math.max(2.4, dist * 2.0));
          car.pos.addScaledVector(car.diagDir, spd * dt);
          car.wheels.forEach((w) => (w.rotation.x += spd * dt * 2.6));
        } else {
          car.state = 'waiting';
          this.sound.playCarChime();
        }
      } else if (car.state === 'leaving') {
        const spd = 10.0;
        car.pos.addScaledVector(car.diagDir, spd * dt);
        car.wheels.forEach((w) => (w.rotation.x += spd * dt * 2.6));
        if (car.pos.distanceTo(car.endPos) < 0.8) {
          this.scene.remove(car.mesh);
          this.cars.splice(i, 1);
          continue;
        }
      }
      car.mesh.position.copy(car.pos);
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 13 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  updateCamera() {
    const offset = new THREE.Vector3(11.0 * this.zoomLevel, 14.0 * this.zoomLevel, 13.0 * this.zoomLevel);
    const targetCamPos = this.player.pos.clone().add(offset);
    this.camera.position.lerp(targetCamPos, 0.12);
    this.camera.lookAt(this.player.pos.x, 0.5, this.player.pos.z - 0.4);
  }

  updateHUD() {
    document.getElementById('hud-money').textContent = `$${this.state.money.toLocaleString('es-MX')}`;
    document.getElementById('hud-carry').textContent = `${this.player.carriedBoxes.length} / ${this.getPlayerMaxCarry()}`;
    document.getElementById('hud-staff').textContent = `${this.getActiveStaffCount()} / 5`;

    const attractPct = Math.round(this.getAttractivenessMultiplier() * 100);
    document.getElementById('hud-attract').textContent = `${attractPct}%`;

    const stage = this.currentStage;
    const nextIdx = BUSINESS_STAGES.findIndex((s) => s.id === stage.id) + 1;
    const nextStage = BUSINESS_STAGES[nextIdx];

    document.getElementById('hud-stage-title').textContent = stage.name;
    if (!nextStage) {
      document.getElementById('hud-stage-pct').textContent = '100%';
      document.getElementById('hud-stage-fill').style.width = '100%';
    } else {
      const span = nextStage.minInvested - stage.minInvested;
      const done = Math.max(0, this.state.totalInvested - stage.minInvested);
      const pct = Math.min(100, Math.round((done / span) * 100));
      document.getElementById('hud-stage-pct').textContent = `${pct}%`;
      document.getElementById('hud-stage-fill').style.width = `${pct}%`;
    }
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (!this.paused) {
      this.updatePlayer(dt);
      this.updateFloorPads(dt);
      this.updateShelvesAndStock(dt);
      this.updateStaffAI(dt);
      this.updateCustomers(dt);
      this.updateCars(dt);
      this.updateStationsAndSales(dt);
      this.updateCashPiles(dt);
      this.updateParticles(dt);
      this.updateCamera();
      this.updateHUD();

      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 4.0) {
        this.autoSaveTimer = 0;
        this.saveState();
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new SuperMartTycoonGame();
});
