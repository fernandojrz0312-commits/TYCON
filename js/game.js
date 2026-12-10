import * as THREE from 'three';
import { SoundEngine } from './audio.js';

const SAVE_KEY = 'supermart_lego_tycoon_3d_v1';

const STAGES = [
  { name: 'Puesto Inicial', minCash: 0, baseDemandInterval: 4.8, maxCustomers: 4 },
  { name: 'Minisúper', minCash: 2500, baseDemandInterval: 4.1, maxCustomers: 6 },
  { name: 'Mercado Gourmet', minCash: 8500, baseDemandInterval: 3.4, maxCustomers: 8 },
  { name: 'Plaza Comercial', minCash: 24000, baseDemandInterval: 2.8, maxCustomers: 10 },
  { name: 'Imperio Comercial', minCash: 65000, baseDemandInterval: 2.2, maxCustomers: 12 }
];

const PRODUCT_TYPES = [
  { id: 'cereal', label: 'Cereal', color: 0xf2b738, price: 32 },
  { id: 'soda', label: 'Refresco', color: 0xe24a3b, price: 26 },
  { id: 'milk', label: 'Lácteo', color: 0x56a3e6, price: 38 },
  { id: 'snack', label: 'Botana', color: 0x49b664, price: 30 }
];

const DEFAULT_SAVE = {
  cash: 1500,
  totalEarned: 1500,
  muted: false,
  upgrades: {
    shelfCap: 0,
    counterSpeed: 0,
    driveThru: 0,
    staffCount: 0,
    expansion: 0,
    tables: 0,
    decor: 0
  }
};

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      cash: typeof parsed.cash === 'number' ? parsed.cash : DEFAULT_SAVE.cash,
      totalEarned: typeof parsed.totalEarned === 'number' ? parsed.totalEarned : DEFAULT_SAVE.totalEarned,
      muted: Boolean(parsed.muted),
      upgrades: {
        ...DEFAULT_SAVE.upgrades,
        ...(parsed.upgrades || {})
      }
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

function writeSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignorar fallo de cuota en modo privado
  }
}

function getUpgradeCost(key, level) {
  const bases = {
    shelfCap: 450,
    counterSpeed: 550,
    driveThru: 900,
    staffCount: 1100,
    expansion: 1600,
    tables: 800,
    decor: 650
  };
  const growths = {
    shelfCap: 1.65,
    counterSpeed: 1.72,
    driveThru: 1.85,
    staffCount: 1.9,
    expansion: 2.05,
    tables: 1.75,
    decor: 1.7
  };
  return Math.round((bases[key] || 500) * Math.pow(growths[key] || 1.75, level));
}

function computeStage(totalEarned) {
  let current = STAGES[0];
  for (const st of STAGES) {
    if (totalEarned >= st.minCash) current = st;
  }
  return current;
}

class SuperMartGame {
  constructor() {
    this.save = loadSave();
    this.audio = new SoundEngine();
    this.audio.setMuted(this.save.muted);

    this.canvas = document.getElementById('game-canvas');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6eb346);
    this.scene.fog = new THREE.FogExp2(0x6eb346, 0.0085);

    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 160);
    this.cameraDistance = 34;
    this.updateCameraPosition();

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.clock = new THREE.Clock();
    this.keys = new Set();
    this.joystickVec = { x: 0, z: 0 };

    // Estado del mundo y entidades
    this.warehouseBoxes = []; // cajas disponibles en almacén
    this.shelfStacks = []; // pilas de productos en góndolas
    this.counters = []; // mostradores de venta
    this.cashPiles = []; // pilas de dinero en el suelo
    this.customers = [];
    this.staffMembers = [];
    this.cars = [];
    this.tableSpots = [];
    this.decorProps = [];
    this.floorPads = []; // casillas interactivas laterales/esquinas

    this.activePadProgress = null; // { pad, elapsed, required }
    this.spawnTimer = 1.2;
    this.carTimer = 4.5;
    this.toastTimeout = null;

    this.setupLighting();
    this.buildEnvironment();
    this.buildStoreLayout();
    this.buildFloorPads();
    this.buildPlayer();
    this.syncWorldToSave();
    this.bindUI();
    this.updateHUD();

    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  setupLighting() {
    const hemi = new THREE.HemisphereLight(0xfffdf7, 0x7a9c59, 0.92);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.35);
    dirLight.position.set(18, 28, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 4;
    dirLight.shadow.camera.far = 85;
    const d = 26;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);
  }

  updateCameraPosition() {
    // Ángulo isométrico clásico limpio
    const offsetX = this.cameraDistance * 0.62;
    const offsetY = this.cameraDistance * 0.72;
    const offsetZ = this.cameraDistance * 0.62;
    const target = this.player ? this.player.group.position : new THREE.Vector3(0, 0, 1);
    this.camera.position.set(target.x * 0.35 + offsetX, offsetY, target.z * 0.35 + offsetZ);
    this.camera.lookAt(target.x * 0.35, 0, target.z * 0.35);
  }

  buildEnvironment() {
    // Césped exterior amplio
    const grassGeo = new THREE.PlaneGeometry(140, 140);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x6eb346, roughness: 0.9 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.08;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Piso interior cálido de madera / arena clara (#cfa980)
    this.storeFloorGroup = new THREE.Group();
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xcfa980, roughness: 0.72 });
    this.mainFloorMesh = new THREE.Mesh(new THREE.BoxGeometry(18, 0.16, 13), floorMat);
    this.mainFloorMesh.position.set(-0.5, 0.0, 0.5);
    this.mainFloorMesh.receiveShadow = true;
    this.storeFloorGroup.add(this.mainFloorMesh);

    // Extensión lateral derecha (desbloqueable con casilla de expansión)
    this.extensionFloorMesh = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.16, 13), floorMat);
    this.extensionFloorMesh.position.set(12.25, 0.0, 0.5);
    this.extensionFloorMesh.receiveShadow = true;
    this.extensionFloorMesh.visible = false;
    this.storeFloorGroup.add(this.extensionFloorMesh);

    this.scene.add(this.storeFloorGroup);

    // Muros bajos color terracota / coral (#c95b49) que nunca bloquean la cámara isométrica
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xc95b49, roughness: 0.65 });
    this.wallsGroup = new THREE.Group();

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.95, 0.45), wallMat);
    backWall.position.set(-0.5, 0.52, -5.8);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.wallsGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 13.4), wallMat);
    leftWall.position.set(-9.5, 0.52, 0.5);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.wallsGroup.add(leftWall);

    // Muro derecho que se desplaza al expandir el terreno
    this.rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 13.4), wallMat);
    this.rightWall.position.set(8.5, 0.52, 0.5);
    this.rightWall.castShadow = true;
    this.rightWall.receiveShadow = true;
    this.wallsGroup.add(this.rightWall);

    // Muro frontal bajo con apertura de entrada centrada
    const frontLeftWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.95, 0.45), wallMat);
    frontLeftWall.position.set(-5.9, 0.52, 6.8);
    frontLeftWall.castShadow = true;
    this.wallsGroup.add(frontLeftWall);

    this.frontRightWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.95, 0.45), wallMat);
    this.frontRightWall.position.set(4.9, 0.52, 6.8);
    frontRightWall.castShadow = true;
    this.wallsGroup.add(this.frontRightWall);

    this.scene.add(this.wallsGroup);

    // Cerca baja de madera azul (#3b78b8) separando zona izquierda de almacén y ventas
    const blueFenceMat = new THREE.MeshStandardMaterial({ color: 0x3b78b8, roughness: 0.55 });
    const fenceGroup = new THREE.Group();
    const fenceBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.35, 7.2), blueFenceMat);
    fenceBar1.position.set(-3.4, 0.46, -1.2);
    fenceBar1.castShadow = true;
    const fenceBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 7.2), blueFenceMat);
    fenceBar2.position.set(-3.4, 0.22, -1.2);
    fenceGroup.add(fenceBar1, fenceBar2);
    for (let z = -4.6; z <= 2.2; z += 1.7) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.26), blueFenceMat);
      post.position.set(-3.4, 0.4, z);
      post.castShadow = true;
      fenceGroup.add(post);
    }
    this.scene.add(fenceGroup);

    // Carretera gris oscura con líneas blancas discontinuas en diagonal inferior derecha
    const roadGroup = new THREE.Group();
    roadGroup.position.set(14, 0.02, 16);
    roadGroup.rotation.y = -Math.PI / 5;

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 });
    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(56, 0.04, 6.2), roadMat);
    roadMesh.receiveShadow = true;
    roadGroup.add(roadMesh);

    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf5f7fa });
    for (let x = -24; x <= 24; x += 4.2) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.2), stripeMat);
      stripe.position.set(x, 0.03, 0);
      roadGroup.add(stripe);
    }
    this.scene.add(roadGroup);

    // Árboles redondeados low-poly decorativos en el césped
    const treePositions = [
      [-12.5, -4.5],
      [-13.5, 5.5],
      [12.5, -7.5],
      [18.5, 2.5],
      [-6.5, 11.5],
      [3.5, 12.5]
    ];
    treePositions.forEach(([tx, tz]) => {
      this.createLowPolyTree(tx, tz);
    });
  }

  createLowPolyTree(x, z) {
    const tree = new THREE.Group();
    tree.position.set(x, 0.08, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.34, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x7b5233, roughness: 0.85 })
    );
    trunk.position.y = 0.6;
    trunk.castShadow = true;
    tree.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x4c9a34, roughness: 0.75 });
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), foliageMat);
    crown1.position.y = 1.75;
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.82, 1), foliageMat);
    crown2.position.set(0.55, 1.45, 0.35);
    crown2.castShadow = true;
    tree.add(crown2);

    this.scene.add(tree);
  }

  buildStoreLayout() {
    // 1) Estanterías de almacén a la izquierda con cajas apiladas
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x8d6748, roughness: 0.75 });
    const shelfCoords = [
      [-7.4, -3.5],
      [-7.4, -0.5],
      [-7.4, 2.5]
    ];

    shelfCoords.forEach(([sx, sz], idx) => {
      const rack = new THREE.Group();
      rack.position.set(sx, 0.08, sz);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 2.2), shelfMat);
      base.position.y = 0.07;
      base.castShadow = true;
      base.receiveShadow = true;

      const mid = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 2.1), shelfMat);
      mid.position.y = 0.95;
      mid.castShadow = true;

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 2.1), shelfMat);
      top.position.y = 1.8;
      top.castShadow = true;

      for (const px of [-0.7, 0.7]) {
        for (const pz of [-0.95, 0.95]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 0.12), shelfMat);
          post.position.set(px, 0.92, pz);
          post.castShadow = true;
          rack.add(post);
        }
      }
      rack.add(base, mid, top);
      this.scene.add(rack);

      // Cajas apiladas que el jugador puede recoger para reabastecer
      const prod = PRODUCT_TYPES[idx % PRODUCT_TYPES.length];
      for (let b = 0; b < 4; b++) {
        const boxGeo = new THREE.BoxGeometry(0.56, 0.44, 0.56);
        const boxMat = new THREE.MeshStandardMaterial({ color: prod.color, roughness: 0.5 });
        const boxMesh = new THREE.Mesh(boxGeo, boxMat);
        const row = b % 2;
        const col = Math.floor(b / 2);
        boxMesh.position.set(sx + (row - 0.5) * 0.62, 0.36 + col * 0.46, sz + (row === 0 ? -0.35 : 0.35));
        boxMesh.castShadow = true;
        this.scene.add(boxMesh);
        this.warehouseBoxes.push({
          mesh: boxMesh,
          product: prod,
          homePos: boxMesh.position.clone(),
          available: true,
          respawnTimer: 0
        });
      }
    });

    // 2) Góndolas de venta en el centro (con pasillos amplios libres alrededor)
    const gondolaSpots = [
      { x: -0.2, z: -2.4, product: PRODUCT_TYPES[0] },
      { x: -0.2, z: 0.6, product: PRODUCT_TYPES[1] },
      { x: 3.4, z: -2.4, product: PRODUCT_TYPES[2] },
      { x: 3.4, z: 0.6, product: PRODUCT_TYPES[3] }
    ];

    gondolaSpots.forEach((spot) => {
      const group = new THREE.Group();
      group.position.set(spot.x, 0.08, spot.z);

      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.85, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xe9dfd1, roughness: 0.65 })
      );
      stand.position.y = 0.425;
      stand.castShadow = true;
      stand.receiveShadow = true;
      group.add(stand);

      const itemsGroup = new THREE.Group();
      itemsGroup.position.y = 0.85;
      group.add(itemsGroup);
      this.scene.add(group);

      this.shelfStacks.push({
        x: spot.x,
        z: spot.z,
        product: spot.product,
        count: 4,
        maxCount: 6,
        itemsGroup,
        swayPhase: Math.random() * Math.PI * 2
      });
      this.rebuildShelfVisual(this.shelfStacks[this.shelfStacks.length - 1]);
    });

    // 3) Mostradores limpios (azul claro y beige) con etiquetas flotantes de estado
    const counterConfigs = [
      { id: 'main', x: 1.6, z: 4.1, isDriveThru: false },
      { id: 'drivethru', x: 5.8, z: 4.1, isDriveThru: true, unlocked: false }
    ];

    counterConfigs.forEach((cfg) => {
      const counterGroup = new THREE.Group();
      counterGroup.position.set(cfg.x, 0.08, cfg.z);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.95, 1.35),
        new THREE.MeshStandardMaterial({ color: 0x7cb5e8, roughness: 0.5 })
      );
      body.position.y = 0.475;
      body.castShadow = true;
      body.receiveShadow = true;

      const topTrim = new THREE.Mesh(
        new THREE.BoxGeometry(2.32, 0.14, 1.45),
        new THREE.MeshStandardMaterial({ color: 0xf0e5d3, roughness: 0.55 })
      );
      topTrim.position.y = 1.0;
      topTrim.castShadow = true;

      const badge = this.createStatusBadge('ATENDIENDO', '#1fa14b');
      badge.position.set(0, 2.05, 0);

      counterGroup.add(body, topTrim, badge);
      counterGroup.visible = !cfg.isDriveThru;
      this.scene.add(counterGroup);

      this.counters.push({
        id: cfg.id,
        x: cfg.x,
        z: cfg.z,
        servePos: new THREE.Vector3(cfg.x, 0.08, cfg.z - 1.35),
        group: counterGroup,
        badge,
        isDriveThru: cfg.isDriveThru,
        unlocked: !cfg.isDriveThru,
        busyCustomer: null,
        serveProgress: 0
      });
    });

    // 4) Tapetes con borde verde para pilas de billetes verdes
    const cashZones = [
      new THREE.Vector3(1.6, 0.09, 2.2),
      new THREE.Vector3(5.8, 0.09, 2.2)
    ];
    cashZones.forEach((pos) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.03, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xeef8f0, roughness: 0.7 })
      );
      pad.position.copy(pos);
      pad.receiveShadow = true;
      this.scene.add(pad);

      const border = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.78, 4),
        new THREE.MeshBasicMaterial({ color: 0x22a04b, side: THREE.DoubleSide })
      );
      border.rotation.x = -Math.PI / 2;
      border.rotation.z = Math.PI / 4;
      border.position.set(pos.x, pos.y + 0.02, pos.z);
      this.scene.add(border);
    });
  }

  rebuildShelfVisual(stack) {
    while (stack.itemsGroup.children.length > 0) {
      stack.itemsGroup.remove(stack.itemsGroup.children[0]);
    }
    const itemMat = new THREE.MeshStandardMaterial({ color: stack.product.color, roughness: 0.45 });
    for (let i = 0; i < stack.count; i++) {
      const col = i % 2;
      const layer = Math.floor(i / 2);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), itemMat);
      mesh.position.set((col - 0.5) * 0.52, 0.18 + layer * 0.36, 0);
      mesh.castShadow = true;
      stack.itemsGroup.add(mesh);
    }
  }

  createStatusBadge(text, bgHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 48, 20);
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(2.3, 0.58, 1);
    return sprite;
  }

  createPadTexture(title, subtitle, borderColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, 512, 256);

    ctx.lineWidth = 18;
    ctx.strokeStyle = borderColor;
    ctx.strokeRect(9, 9, 494, 238);

    ctx.fillStyle = '#1b2028';
    ctx.font = '800 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 98);

    ctx.fillStyle = borderColor;
    ctx.font = '800 38px sans-serif';
    ctx.fillText(subtitle, 256, 168);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildFloorPads() {
    // Casillas ubicadas SOLO en bordes, esquinas y laterales dedicados, lejos de rutas de paso
    const defs = [
      { key: 'shelfCap', title: 'ESTANTERÍAS +CAP', color: '#2f6fb3', x: -5.6, z: -4.6 },
      { key: 'counterSpeed', title: 'CAJA RÁPIDA', color: '#22a04b', x: -1.4, z: -4.6 },
      { key: 'driveThru', title: 'AUTO-SERVICIO', color: '#2f6fb3', x: 2.8, z: -4.6 },
      { key: 'staffCount', title: 'CONTRATAR EMPLEADO', color: '#22a04b', x: -7.8, z: 5.3 },
      { key: 'expansion', title: 'EXPANDIR TERRENO', color: '#d98218', x: 10.6, z: -3.5 },
      { key: 'tables', title: 'MESAS +PROPINAS', color: '#7b4cc4', x: 10.6, z: 0.5 },
      { key: 'decor', title: 'DECORACIÓN +ATRAC', color: '#d98218', x: 10.6, z: 4.5 }
    ];

    defs.forEach((d) => {
      const group = new THREE.Group();
      group.position.set(d.x, 0.09, d.z);

      const mat = new THREE.MeshBasicMaterial({ map: this.createPadTexture(d.title, '$0', d.color) });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 1.25), mat);
      plane.rotation.x = -Math.PI / 2;
      group.add(plane);

      // Barra circular de progreso de 0.7s encima de la casilla
      const ringBg = new THREE.Mesh(
        new THREE.RingGeometry(0.34, 0.45, 28),
        new THREE.MeshBasicMaterial({ color: 0x1d2126, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
      );
      ringBg.rotation.x = -Math.PI / 2;
      ringBg.position.y = 0.03;
      group.add(ringBg);

      const ringFill = new THREE.Mesh(
        new THREE.RingGeometry(0.34, 0.45, 28, 1, 0, 0.001),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(d.color), side: THREE.DoubleSide })
      );
      ringFill.rotation.x = -Math.PI / 2;
      ringFill.position.y = 0.04;
      ringFill.visible = false;
      group.add(ringFill);

      // Las casillas laterales derechas aparecen al expandir el terreno
      if (d.x > 9) {
        group.visible = false;
      }

      this.scene.add(group);
      this.floorPads.push({
        ...d,
        group,
        plane,
        ringFill
      });
    });

    this.refreshPadLabels();
  }

  refreshPadLabels() {
    for (const pad of this.floorPads) {
      if (pad.key === 'driveThru' && this.save.upgrades.driveThru > 0) {
        pad.plane.material.map = this.createPadTexture('AUTO-SERVICIO', 'ACTIVO', pad.color);
      } else {
        const lvl = this.save.upgrades[pad.key] || 0;
        const cost = getUpgradeCost(pad.key, lvl);
        pad.plane.material.map = this.createPadTexture(pad.title, `$${cost.toLocaleString('en-US')}`, pad.color);
      }
      pad.plane.material.needsUpdate = true;
    }
  }

  buildLegoCharacter(shirtColor, hasHat = false) {
    const root = new THREE.Group();

    const legMat = new THREE.MeshStandardMaterial({ color: 0x2c4c7e, roughness: 0.6 });
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.26), legMat);
    legL.position.set(-0.14, 0.22, 0);
    legL.castShadow = true;

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.26), legMat);
    legR.position.set(0.14, 0.22, 0);
    legR.castShadow = true;

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.56, 14),
      new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 })
    );
    torso.position.y = 0.7;
    torso.castShadow = true;

    const armMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 });
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.46, 10), armMat);
    armL.position.set(-0.38, 0.72, 0);
    armL.rotation.z = 0.15;
    armL.castShadow = true;

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.46, 10), armMat);
    armR.position.set(0.38, 0.72, 0);
    armR.rotation.z = -0.15;
    armR.castShadow = true;

    // Cabeza cilíndrica amarilla con rostro expresivo en canvas y stud superior
    const headCanvas = document.createElement('canvas');
    headCanvas.width = 256;
    headCanvas.height = 128;
    const hctx = headCanvas.getContext('2d');
    hctx.fillStyle = '#ffd230';
    hctx.fillRect(0, 0, 256, 128);
    // Ojos y sonrisa
    hctx.fillStyle = '#1b1e24';
    hctx.beginPath();
    hctx.arc(92, 56, 9, 0, Math.PI * 2);
    hctx.arc(164, 56, 9, 0, Math.PI * 2);
    hctx.fill();
    hctx.lineWidth = 6;
    hctx.lineCap = 'round';
    hctx.beginPath();
    hctx.arc(128, 66, 26, 0.15 * Math.PI, 0.85 * Math.PI);
    hctx.stroke();

    const headTex = new THREE.CanvasTexture(headCanvas);
    headTex.colorSpace = THREE.SRGBColorSpace;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.44, 18),
      new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.4 })
    );
    head.position.y = 1.22;
    head.castShadow = true;

    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14),
      new THREE.MeshStandardMaterial({ color: 0xffd230, roughness: 0.4 })
    );
    stud.position.y = 1.48;
    stud.castShadow = true;

    const carryAnchor = new THREE.Group();
    carryAnchor.position.set(0, 1.02, 0.36);

    root.add(legL, legR, torso, armL, armR, head, stud, carryAnchor);

    if (hasHat) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.3, 0.14, 16),
        new THREE.MeshStandardMaterial({ color: 0x22a04b, roughness: 0.5 })
      );
      cap.position.y = 1.44;
      root.add(cap);
    }

    return { root, legL, legR, armL, armR, carryAnchor };
  }

  buildPlayer() {
    const rig = this.buildLegoCharacter(0xe6513a, false);
    rig.root.position.set(0.2, 0.08, 2.2);
    this.scene.add(rig.root);

    this.player = {
      group: rig.root,
      rig,
      speed: 6.4,
      carriedItem: null, // { product, mesh }
      walkPhase: 0
    };
  }

  syncWorldToSave() {
    // Capacidad de estanterías
    const extraCap = this.save.upgrades.shelfCap * 2;
    this.shelfStacks.forEach((st) => {
      st.maxCount = 6 + extraCap;
      st.count = Math.min(st.maxCount, Math.max(st.count, 3));
      this.rebuildShelfVisual(st);
    });

    // Auto-servicio
    const driveCounter = this.counters.find((c) => c.isDriveThru);
    if (driveCounter && this.save.upgrades.driveThru > 0) {
      driveCounter.unlocked = true;
      driveCounter.group.visible = true;
    }

    // Expansión lateral derecha
    const expanded = this.save.upgrades.expansion > 0;
    this.extensionFloorMesh.visible = expanded;
    this.rightWall.position.x = expanded ? 16.0 : 8.5;
    this.floorPads.forEach((pad) => {
      if (pad.x > 9) pad.group.visible = expanded;
    });

    // Empleados
    const targetStaff = this.save.upgrades.staffCount;
    while (this.staffMembers.length < targetStaff) {
      const idx = this.staffMembers.length;
      const rig = this.buildLegoCharacter(0x2f6fb3, true);
      rig.root.position.set(-2.2 + idx * 1.2, 0.08, 1.5);
      this.scene.add(rig.root);
      this.staffMembers.push({
        group: rig.root,
        rig,
        state: 'IDLE', // IDLE, TO_SHELF, TO_COUNTER
        targetPos: null,
        carriedItem: null,
        speed: 5.2,
        walkPhase: Math.random() * 6
      });
    }

    // Mesas funcionales con propinas extra
    const targetTables = this.save.upgrades.tables;
    while (this.tableSpots.length < targetTables) {
      const idx = this.tableSpots.length;
      const tx = 11.4;
      const tz = -1.6 + (idx % 3) * 2.2;
      const tableGroup = new THREE.Group();
      tableGroup.position.set(tx, 0.08, tz);

      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: 0xf7efe2, roughness: 0.5 })
      );
      top.position.y = 0.72;
      top.castShadow = true;

      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 0.7, 10),
        new THREE.MeshStandardMaterial({ color: 0x5c636e, roughness: 0.6 })
      );
      leg.position.y = 0.35;
      leg.castShadow = true;

      tableGroup.add(top, leg);
      this.scene.add(tableGroup);

      this.tableSpots.push({
        x: tx,
        z: tz,
        occupiedBy: null
      });
    }

    // Decoración con bonificación de atractivo
    const targetDecor = this.save.upgrades.decor;
    while (this.decorProps.length < targetDecor) {
      const idx = this.decorProps.length;
      const dx = 13.6;
      const dz = -2.2 + (idx % 4) * 2.0;
      const plant = new THREE.Group();
      plant.position.set(dx, 0.08, dz);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.28, 0.45, 12),
        new THREE.MeshStandardMaterial({ color: 0xc95b49, roughness: 0.6 })
      );
      pot.position.y = 0.225;
      pot.castShadow = true;

      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.55, 1),
        new THREE.MeshStandardMaterial({ color: 0x3fa34d, roughness: 0.7 })
      );
      bush.position.y = 0.72;
      bush.castShadow = true;

      plant.add(pot, bush);
      this.scene.add(plant);
      this.decorProps.push(plant);
    }

    this.refreshPadLabels();
  }

  getAppealMultiplier() {
    const stageBonus = (computeStage(this.save.totalEarned).minCash > 0 ? 0.1 : 0);
    const mult = 1 + this.save.upgrades.decor * 0.2 + this.save.upgrades.tables * 0.1 + stageBonus;
    return Number(mult.toFixed(1));
  }

  showToast(message) {
    const banner = document.getElementById('toast-banner');
    if (!banner) return;
    banner.textContent = message;
    banner.classList.add('visible');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      banner.classList.remove('visible');
    }, 2400);
  }

  updateHUD() {
    const stage = computeStage(this.save.totalEarned);
    document.getElementById('hud-cash').textContent = `$${Math.floor(this.save.cash).toLocaleString('en-US')}`;
    document.getElementById('hud-stage').textContent = stage.name;
    document.getElementById('hud-appeal').textContent = `${this.getAppealMultiplier().toFixed(1)}x`;
    document.getElementById('hud-staff').textContent = String(this.save.upgrades.staffCount);
    document.getElementById('mute-icon').textContent = this.save.muted ? '🔇' : '🔊';
  }

  spawnCashPile(amount, nearPos) {
    const pile = new THREE.Group();
    const jitterX = (Math.random() - 0.5) * 0.75;
    const jitterZ = (Math.random() - 0.5) * 0.75;
    pile.position.set(nearPos.x + jitterX, 0.11, nearPos.z + jitterZ);

    const billMat = new THREE.MeshStandardMaterial({ color: 0x29a34c, roughness: 0.45 });
    for (let i = 0; i < 3; i++) {
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.24), billMat);
      bill.position.set((i - 1) * 0.05, i * 0.075, (i % 2 === 0 ? 0.04 : -0.04));
      bill.rotation.y = (i - 1) * 0.25;
      bill.castShadow = true;
      pile.add(bill);
    }

    this.scene.add(pile);
    this.cashPiles.push({ group: pile, amount });
  }

  spawnCustomer() {
    const stage = computeStage(this.save.totalEarned);
    if (this.customers.length >= stage.maxCustomers) return;

    const availableStacks = this.shelfStacks.filter((s) => s.count > 0);
    if (availableStacks.length === 0) return;

    const targetStack = availableStacks[Math.floor(Math.random() * availableStacks.length)];
    const shirtColors = [0x9b59b6, 0xe67e22, 0x16a085, 0xd35400, 0x2980b9];
    const rig = this.buildLegoCharacter(shirtColors[Math.floor(Math.random() * shirtColors.length)], false);
    rig.root.position.set(0, 0.08, 8.8);
    this.scene.add(rig.root);

    const bubble = this.createStatusBadge(targetStack.product.label.toUpperCase(), '#2f6fb3');
    bubble.position.set(0, 2.0, 0);
    rig.root.add(bubble);

    this.customers.push({
      group: rig.root,
      rig,
      bubble,
      state: 'TO_SHELF', // TO_SHELF, TO_TABLE, TO_COUNTER, WAITING_COUNTER, LEAVING
      targetStack,
      targetCounter: null,
      targetTable: null,
      tableTimer: 0,
      hasTip: false,
      itemProduct: null,
      speed: 3.6 + Math.random() * 0.7,
      walkPhase: Math.random() * 6
    });
  }

  spawnCar() {
    const carGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.4 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.58, 1.15), bodyMat);
    chassis.position.y = 0.42;
    chassis.castShadow = true;

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.44, 0.98),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.25 })
    );
    cabin.position.set(-0.1, 0.88, 0);
    cabin.castShadow = true;

    carGroup.add(chassis, cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.8 });
    [
      [-0.65, 0.24, 0.58],
      [0.65, 0.24, 0.58],
      [-0.65, 0.24, -0.58],
      [0.65, 0.24, -0.58]
    ].forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      carGroup.add(wheel);
    });

    carGroup.position.set(22, 0.04, 18);
    carGroup.rotation.y = -Math.PI / 5;
    this.scene.add(carGroup);

    this.cars.push({
      group: carGroup,
      vx: -7.5,
      vz: 5.4
    });
  }

  updatePlayer(dt) {
    let moveX = this.joystickVec.x;
    let moveZ = this.joystickVec.z;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const pos = this.player.group.position;
    if (len > 0.05) {
      pos.x += moveX * this.player.speed * dt;
      pos.z += moveZ * this.player.speed * dt;
      this.player.group.rotation.y = Math.atan2(moveX, moveZ);
      this.player.walkPhase += dt * 11;
      const swing = Math.sin(this.player.walkPhase) * 0.55;
      this.player.rig.legL.rotation.x = swing;
      this.player.rig.legR.rotation.x = -swing;
      this.player.rig.armL.rotation.x = -swing * 0.7;
      this.player.rig.armR.rotation.x = swing * 0.7;
    } else {
      this.player.rig.legL.rotation.x *= 0.8;
      this.player.rig.legR.rotation.x *= 0.8;
      this.player.rig.armL.rotation.x *= 0.8;
      this.player.rig.armR.rotation.x *= 0.8;
    }

    // Límites del mapa
    const maxX = this.save.upgrades.expansion > 0 ? 15.2 : 7.8;
    pos.x = Math.max(-8.8, Math.min(maxX, pos.x));
    pos.z = Math.max(-5.1, Math.min(7.5, pos.z));

    // Recoger caja de almacén si no lleva nada
    if (!this.player.carriedItem) {
      for (const box of this.warehouseBoxes) {
        if (!box.available) continue;
        if (pos.distanceTo(box.mesh.position) < 1.35) {
          box.available = false;
          box.respawnTimer = 2.4;
          box.mesh.visible = false;

          const carriedMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.36, 0.46),
            new THREE.MeshStandardMaterial({ color: box.product.color, roughness: 0.45 })
          );
          carriedMesh.castShadow = true;
          this.player.rig.carryAnchor.add(carriedMesh);
          this.player.carriedItem = { product: box.product, mesh: carriedMesh };
          this.audio.playPickup();
          break;
        }
      }
    } else {
      // Reabastecer góndola compatible
      for (const st of this.shelfStacks) {
        if (st.product.id !== this.player.carriedItem.product.id) continue;
        if (st.count >= st.maxCount) continue;
        const dist = Math.hypot(pos.x - st.x, pos.z - st.z);
        if (dist < 1.85) {
          st.count += 1;
          this.rebuildShelfVisual(st);
          this.player.rig.carryAnchor.remove(this.player.carriedItem.mesh);
          this.player.carriedItem = null;
          this.audio.playStock();
          break;
        }
      }
    }

    // Recoger billetes caídos
    for (let i = this.cashPiles.length - 1; i >= 0; i--) {
      const pile = this.cashPiles[i];
      if (Math.hypot(pos.x - pile.group.position.x, pos.z - pile.group.position.z) < 1.45) {
        this.save.cash += pile.amount;
        this.save.totalEarned += pile.amount;
        this.scene.remove(pile.group);
        this.cashPiles.splice(i, 1);
        this.audio.playCashCollect();
        this.updateHUD();
        writeSave(this.save);
      }
    }

    // Evaluar casillas de mejora con retardo de 0.7s para evitar compras accidentales
    let hoveredPad = null;
    for (const pad of this.floorPads) {
      if (!pad.group.visible) continue;
      if (Math.hypot(pos.x - pad.x, pos.z - pad.z) < 1.1) {
        hoveredPad = pad;
        break;
      }
    }

    if (hoveredPad) {
      if (!this.activePadProgress || this.activePadProgress.pad !== hoveredPad) {
        this.activePadProgress = { pad: hoveredPad, elapsed: 0, required: 0.7 };
      } else {
        this.activePadProgress.elapsed += dt;
      }

      const ratio = Math.min(1, this.activePadProgress.elapsed / this.activePadProgress.required);
      hoveredPad.ringFill.visible = true;
      hoveredPad.ringFill.scale.setScalar(0.85 + ratio * 0.25);

      if (this.activePadProgress.elapsed >= this.activePadProgress.required) {
        this.triggerPadPurchase(hoveredPad);
        this.activePadProgress = null;
        hoveredPad.ringFill.visible = false;
      }
    } else if (this.activePadProgress) {
      this.activePadProgress.pad.ringFill.visible = false;
      this.activePadProgress = null;
    }
  }

  triggerPadPurchase(pad) {
    if (pad.key === 'driveThru' && this.save.upgrades.driveThru > 0) {
      this.showToast('La ventanilla de auto-servicio ya está activa');
      return;
    }

    const currentLevel = this.save.upgrades[pad.key] || 0;
    const cost = getUpgradeCost(pad.key, currentLevel);

    if (this.save.cash < cost) {
      this.audio.playError();
      this.showToast(`Fondos insuficientes ($${cost.toLocaleString('en-US')} necesarios)`);
      return;
    }

    this.save.cash -= cost;
    this.save.upgrades[pad.key] = currentLevel + 1;
    this.syncWorldToSave();
    this.audio.playUpgrade();
    this.updateHUD();
    writeSave(this.save);
    this.showToast(`¡Mejora aplicada: ${pad.title}!`);
  }

  updateStaff(dt) {
    for (const emp of this.staffMembers) {
      const pos = emp.group.position;
      if (emp.state === 'IDLE') {
        if (!emp.carriedItem) {
          const stackNeedingStock = this.shelfStacks.find((s) => s.count < 2);
          if (stackNeedingStock) {
            emp.targetStack = stackNeedingStock;
            emp.state = 'TO_SHELF';
          }
        }
      } else if (emp.state === 'TO_SHELF' && emp.targetStack) {
        const tx = emp.targetStack.x - 1.1;
        const tz = emp.targetStack.z;
        const dx = tx - pos.x;
        const dz = tz - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          pos.x += (dx / dist) * emp.speed * dt;
          pos.z += (dz / dist) * emp.speed * dt;
          emp.group.rotation.y = Math.atan2(dx, dz);
          emp.walkPhase += dt * 10;
          emp.rig.legL.rotation.x = Math.sin(emp.walkPhase) * 0.45;
          emp.rig.legR.rotation.x = -Math.sin(emp.walkPhase) * 0.45;
        } else {
          emp.targetStack.count = Math.min(emp.targetStack.maxCount, emp.targetStack.count + 2);
          this.rebuildShelfVisual(emp.targetStack);
          emp.targetStack = null;
          emp.state = 'IDLE';
        }
      }
    }
  }

  isCounterStaffed(counter) {
    const pPos = this.player.group.position;
    if (Math.hypot(pPos.x - counter.x, pPos.z - counter.z) < 2.5) {
      return true;
    }
    return this.staffMembers.some(
      (s) => Math.hypot(s.group.position.x - counter.x, s.group.position.z - counter.z) < 2.5
    );
  }

  updateCustomers(dt) {
    const speedMult = 1 + this.save.upgrades.counterSpeed * 0.22;
    const appealMult = this.getAppealMultiplier();

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const pos = c.group.position;

      if (c.state === 'TO_SHELF') {
        const tx = c.targetStack.x + 1.05;
        const tz = c.targetStack.z;
        const dx = tx - pos.x;
        const dz = tz - pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.25) {
          pos.x += (dx / dist) * c.speed * dt;
          pos.z += (dz / dist) * c.speed * dt;
          c.group.rotation.y = Math.atan2(dx, dz);
          c.walkPhase += dt * 9;
          c.rig.legL.rotation.x = Math.sin(c.walkPhase) * 0.45;
          c.rig.legR.rotation.x = -Math.sin(c.walkPhase) * 0.45;
        } else if (c.targetStack.count > 0) {
          c.targetStack.count -= 1;
          this.rebuildShelfVisual(c.targetStack);
          c.itemProduct = c.targetStack.product;

          const itemMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.28, 0.36),
            new THREE.MeshStandardMaterial({ color: c.itemProduct.color, roughness: 0.45 })
          );
          c.rig.carryAnchor.add(itemMesh);

          // ¿Hay mesa libre para sentarse y dejar propina extra?
          const freeTable = this.tableSpots.find((t) => !t.occupiedBy);
          if (freeTable && Math.random() < 0.65) {
            freeTable.occupiedBy = c;
            c.targetTable = freeTable;
            c.tableTimer = 2.4;
            c.hasTip = true;
            c.state = 'TO_TABLE';
          } else {
            this.assignCustomerToCounter(c);
          }
        } else {
          c.state = 'LEAVING';
        }
      } else if (c.state === 'TO_TABLE' && c.targetTable) {
        const dx = c.targetTable.x - pos.x;
        const dz = c.targetTable.z + 0.85 - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          pos.x += (dx / dist) * c.speed * dt;
          pos.z += (dz / dist) * c.speed * dt;
          c.group.rotation.y = Math.atan2(dx, dz);
        } else {
          c.tableTimer -= dt;
          if (c.tableTimer <= 0) {
            c.targetTable.occupiedBy = null;
            c.targetTable = null;
            this.assignCustomerToCounter(c);
          }
        }
      } else if (c.state === 'TO_COUNTER' && c.targetCounter) {
        const tx = c.targetCounter.x;
        const tz = c.targetCounter.z + 1.15;
        const dx = tx - pos.x;
        const dz = tz - pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.25) {
          pos.x += (dx / dist) * c.speed * dt;
          pos.z += (dz / dist) * c.speed * dt;
          c.group.rotation.y = Math.atan2(dx, dz);
        } else {
          c.state = 'WAITING_COUNTER';
        }
      } else if (c.state === 'WAITING_COUNTER' && c.targetCounter) {
        // Regla obligatoria: requiere jugador o empleado atendiendo físicamente
        if (this.isCounterStaffed(c.targetCounter)) {
          c.targetCounter.serveProgress += dt * speedMult;
          if (c.targetCounter.serveProgress >= 1.15) {
            c.targetCounter.serveProgress = 0;
            const basePrice = c.itemProduct ? c.itemProduct.price : 30;
            const tip = c.hasTip ? 14 : 0;
            const payout = Math.round((basePrice + tip) * appealMult);
            this.spawnCashPile(payout, new THREE.Vector3(c.targetCounter.x, 0.09, c.targetCounter.z - 1.7));
            this.audio.playSale();
            c.state = 'LEAVING';
          }
        }
      } else if (c.state === 'LEAVING') {
        const dx = 0 - pos.x;
        const dz = 9.2 - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.3) {
          pos.x += (dx / dist) * c.speed * dt;
          pos.z += (dz / dist) * c.speed * dt;
          c.group.rotation.y = Math.atan2(dx, dz);
        } else {
          this.scene.remove(c.group);
          this.customers.splice(i, 1);
        }
      }
    }
  }

  assignCustomerToCounter(customer) {
    const unlockedCounters = this.counters.filter((c) => c.unlocked);
    customer.targetCounter = unlockedCounters[Math.floor(Math.random() * unlockedCounters.length)];
    customer.state = 'TO_COUNTER';
  }

  updateWorldTimers(dt) {
    for (const box of this.warehouseBoxes) {
      if (!box.available) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.available = true;
          box.mesh.visible = true;
        }
      }
    }

    // Balanceo suave de pilas en estanterías
    const t = this.clock.elapsedTime;
    for (const st of this.shelfStacks) {
      st.itemsGroup.rotation.z = Math.sin(t * 2.4 + st.swayPhase) * 0.035;
    }

    // Generación de clientes
    const stage = computeStage(this.save.totalEarned);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnCustomer();
      this.spawnTimer = stage.baseDemandInterval;
    }

    // Autos amarillos en carretera
    this.carTimer -= dt;
    if (this.carTimer <= 0) {
      this.spawnCar();
      this.carTimer = 5.5;
    }

    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      car.group.position.x += car.vx * dt;
      car.group.position.z += car.vz * dt;
      if (car.group.position.x < -22 || car.group.position.z > 34) {
        this.scene.remove(car.group);
        this.cars.splice(i, 1);
      }
    }
  }

  bindUI() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener(
      'wheel',
      (e) => {
        this.cameraDistance = Math.max(18, Math.min(52, this.cameraDistance + e.deltaY * 0.015));
      },
      { passive: true }
    );

    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      this.cameraDistance = Math.max(18, this.cameraDistance - 3.5);
    });

    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      this.cameraDistance = Math.min(52, this.cameraDistance + 3.5);
    });

    document.getElementById('btn-mute').addEventListener('click', () => {
      this.save.muted = !this.save.muted;
      this.audio.setMuted(this.save.muted);
      writeSave(this.save);
      this.updateHUD();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      if (window.confirm('¿Deseas reiniciar todo el progreso de SuperMart LEGO Tycoon 3D?')) {
        localStorage.removeItem(SAVE_KEY);
        window.location.reload();
      }
    });

    // Joystick táctil
    const zone = document.getElementById('joystick-zone');
    const thumb = document.getElementById('joystick-thumb');
    let pointerId = null;
    const maxRadius = 34;

    const resetJoystick = () => {
      pointerId = null;
      this.joystickVec.x = 0;
      this.joystickVec.z = 0;
      thumb.style.transform = 'translate(0px, 0px)';
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pointerId = e.pointerId;
      zone.setPointerCapture(pointerId);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointerId) return;
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      thumb.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joystickVec.x = dx / maxRadius;
      this.joystickVec.z = dy / maxRadius;
    });

    zone.addEventListener('pointerup', resetJoystick);
    zone.addEventListener('pointercancel', resetJoystick);
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());

    this.updatePlayer(dt);
    this.updateStaff(dt);
    this.updateCustomers(dt);
    this.updateWorldTimers(dt);
    this.updateCameraPosition();

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new SuperMartGame();
});
