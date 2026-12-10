import * as THREE from 'three';
import {
  createStoreTileTexture,
  createTerraceWoodTexture,
  createRoadTexture,
  createSignTexture
} from './textures.js';
import {
  createWarehouseShelf,
  createCheckoutCounter,
  createDriveThruWindow,
  createTerraceTable,
  createDecorationMesh
} from './models.js';

export const BUSINESS_STAGES = [
  {
    id: 1,
    name: 'Etapa 1: Puesto Inicial',
    minInvested: 0,
    signSub: 'PUESTO INICIAL'
  },
  {
    id: 2,
    name: 'Etapa 2: Minisúper de Barrio',
    minInvested: 650,
    signSub: 'MINISÚPER DE BARRIO'
  },
  {
    id: 3,
    name: 'Etapa 3: Mercado Gourmet',
    minInvested: 2600,
    signSub: 'MERCADO GOURMET'
  },
  {
    id: 4,
    name: 'Etapa 4: Plaza Comercial',
    minInvested: 7800,
    signSub: 'PLAZA COMERCIAL'
  },
  {
    id: 5,
    name: 'Etapa 5: Imperio Comercial',
    minInvested: 18500,
    signSub: 'IMPERIO COMERCIAL'
  }
];

/**
 * Definición completa de las 25 casillas interactivas en el suelo (100% diegético).
 * Curva exponencial equilibrada: baseCost * Math.pow(growth, level)
 */
export const DIEGETIC_PADS = [
  // --- ZONA INICIAL (ETAPA 1) ---
  {
    id: 'pad_cap',
    category: 'player',
    icon: '🎒',
    title: 'Capacidad Carga',
    x: -6.4,
    z: -3.2,
    baseCost: 80,
    growth: 2.35,
    maxLevel: 8,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → Carga hasta ${4 + lvl * 3} cajas`
  },
  {
    id: 'pad_spd',
    category: 'player',
    icon: '⚡',
    title: 'Velocidad Ágil',
    x: -6.4,
    z: -0.3,
    baseCost: 110,
    growth: 2.4,
    maxLevel: 6,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → +${(lvl + 1) * 12}% velocidad al correr`
  },
  {
    id: 'pad_hire_cashier1',
    category: 'staff',
    icon: '🧑‍💼',
    title: 'Cajero Mostrador 1',
    x: -1.1,
    z: -2.4,
    baseCost: 150,
    growth: 2.45,
    maxLevel: 6,
    requires: null,
    describe: (lvl) =>
      lvl === 0
        ? 'Contrata cajero automático para Caja 1'
        : `Nv. ${lvl} → Cobro +${lvl * 22}% más rápido`
  },
  {
    id: 'pad_hire_stocker1',
    category: 'staff',
    icon: '📦',
    title: 'Reponedor 1',
    x: -3.8,
    z: -3.6,
    baseCost: 220,
    growth: 2.5,
    maxLevel: 6,
    requires: null,
    describe: (lvl) =>
      lvl === 0
        ? 'Surte estantes y auto-servicio solo'
        : `Nv. ${lvl} → Lleva ${3 + lvl * 2} cajas y más veloz`
  },
  {
    id: 'pad_hire_drive1',
    category: 'staff',
    icon: '🚗',
    title: 'Auto-Servicio 1',
    x: -6.4,
    z: 2.5,
    baseCost: 300,
    growth: 2.5,
    maxLevel: 6,
    requires: null,
    describe: (lvl) =>
      lvl === 0
        ? 'Atiende autos en ventanilla lateral'
        : `Nv. ${lvl} → Despacho autos +${lvl * 22}% rápido`
  },
  {
    id: 'pad_exp_east',
    category: 'expansion',
    icon: '🧱',
    title: 'Expandir Ala Este',
    x: 3.1,
    z: -3.5,
    baseCost: 450,
    growth: 1,
    maxLevel: 1,
    requires: null,
    describe: () => 'Derriba muro: abre Frutas, Caja 2 y Pan'
  },
  {
    id: 'pad_exp_terrace',
    category: 'terrace',
    icon: '☀️',
    title: 'Abrir Terraza',
    x: 2.0,
    z: 6.4,
    baseCost: 620,
    growth: 1,
    maxLevel: 1,
    requires: null,
    describe: () => 'Habilita comedor exterior con propinas'
  },
  {
    id: 'pad_deco_planter1',
    category: 'deco',
    icon: '🌺',
    title: 'Jardinera Flores',
    x: -4.8,
    z: 6.4,
    baseCost: 180,
    growth: 2.2,
    maxLevel: 3,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → +12% Atractivo del Local`
  },
  {
    id: 'pad_deco_lamp1',
    category: 'deco',
    icon: '🏮',
    title: 'Farola Clásica',
    x: -0.2,
    z: 6.4,
    baseCost: 260,
    growth: 2.2,
    maxLevel: 3,
    requires: null,
    describe: (lvl) => `Nv. ${lvl} → +14% Atractivo y clientes`
  },

  // --- ALA ESTE (TRAS EXPANDIR ALA ESTE) ---
  {
    id: 'pad_prod_fruits',
    category: 'product',
    icon: '🍎',
    title: 'Línea: Frutas',
    x: 6.2,
    z: -3.8,
    baseCost: 340,
    growth: 2.45,
    maxLevel: 6,
    requires: 'pad_exp_east',
    describe: (lvl) =>
      lvl === 0
        ? 'Desbloquea Frutas y Verduras ($32 base)'
        : `Nv. ${lvl} → Calidad +${lvl * 30}% ganancia`
  },
  {
    id: 'pad_counter2',
    category: 'expansion',
    icon: '🧾',
    title: 'Segundo Mostrador',
    x: 6.2,
    z: 0.4,
    baseCost: 850,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_east',
    describe: () => 'Instala Caja 2 para atender el doble'
  },
  {
    id: 'pad_exp_north',
    category: 'expansion',
    icon: '❄️',
    title: 'Expandir Ala Norte',
    x: 1.4,
    z: -5.8,
    baseCost: 1350,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_east',
    describe: () => 'Abre Lácteos Fríos, Carnes y Auto VIP'
  },
  {
    id: 'pad_deco_tree1',
    category: 'deco',
    icon: '🌳',
    title: 'Árbol Ornamental',
    x: 8.8,
    z: 3.1,
    baseCost: 520,
    growth: 2.3,
    maxLevel: 3,
    requires: 'pad_exp_east',
    describe: (lvl) => `Nv. ${lvl} → +18% Atractivo del Local`
  },
  {
    id: 'pad_hire_cashier2',
    category: 'staff',
    icon: '👩‍💼',
    title: 'Cajero Mostrador 2',
    x: 8.7,
    z: -1.4,
    baseCost: 980,
    growth: 2.5,
    maxLevel: 6,
    requires: 'pad_counter2',
    describe: (lvl) =>
      lvl === 0
        ? 'Contrata cajero automático para Caja 2'
        : `Nv. ${lvl} → Cobro Caja 2 +${lvl * 22}% rápido`
  },
  {
    id: 'pad_prod_bakery',
    category: 'product',
    icon: '🥐',
    title: 'Línea: Panadería',
    x: 8.7,
    z: -3.8,
    baseCost: 2400,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_counter2',
    describe: (lvl) =>
      lvl === 0
        ? 'Desbloquea Panadería Artesanal ($110 base)'
        : `Nv. ${lvl} → Pan gourmet +${lvl * 32}% valor`
  },

  // --- ALA NORTE (TRAS EXPANDIR ALA NORTE) ---
  {
    id: 'pad_prod_dairy',
    category: 'product',
    icon: '🥛',
    title: 'Refrigerador Lácteos',
    x: -4.2,
    z: -9.8,
    baseCost: 1150,
    growth: 2.5,
    maxLevel: 6,
    requires: 'pad_exp_north',
    describe: (lvl) =>
      lvl === 0
        ? 'Desbloquea Lácteos Fríos ($52 base)'
        : `Nv. ${lvl} → Lácteos +${lvl * 30}% ganancia`
  },
  {
    id: 'pad_prod_meat',
    category: 'product',
    icon: '🥩',
    title: 'Sección Carnes',
    x: 1.5,
    z: -9.8,
    baseCost: 1900,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_exp_north',
    describe: (lvl) =>
      lvl === 0
        ? 'Desbloquea Carnes Premium ($78 base)'
        : `Nv. ${lvl} → Cortes finos +${lvl * 32}% valor`
  },
  {
    id: 'pad_hire_stocker2',
    category: 'staff',
    icon: '🏃',
    title: 'Reponedor 2',
    x: 6.8,
    z: -9.8,
    baseCost: 2200,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_exp_north',
    describe: (lvl) =>
      lvl === 0
        ? 'Segundo reponedor de alta velocidad'
        : `Nv. ${lvl} → Carga ${4 + lvl * 2} cajas rápido`
  },
  {
    id: 'pad_exp_drive2',
    category: 'expansion',
    icon: '🛣️',
    title: 'Auto-Servicio VIP',
    x: -6.4,
    z: -9.8,
    baseCost: 3400,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_north',
    describe: () => 'Abre 2ª ventanilla de autos en la calle'
  },
  {
    id: 'pad_hire_drive2',
    category: 'staff',
    icon: '🚘',
    title: 'Despachador Auto 2',
    x: -6.4,
    z: 6.4,
    baseCost: 3900,
    growth: 2.55,
    maxLevel: 6,
    requires: 'pad_exp_drive2',
    describe: (lvl) =>
      lvl === 0
        ? 'Atiende automáticamente Auto-Servicio VIP'
        : `Nv. ${lvl} → Despacho VIP +${lvl * 25}% rápido`
  },

  // --- TERRAZA EXTERIOR (TRAS ABRIR TERRAZA) ---
  {
    id: 'pad_table_1',
    category: 'terrace',
    icon: '🪑',
    title: 'Mesa Terraza 1',
    x: 4.8,
    z: 7.4,
    baseCost: 480,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_terrace',
    describe: () => 'Clientes consumen y dejan propinas extra'
  },
  {
    id: 'pad_table_2',
    category: 'terrace',
    icon: '⛱️',
    title: 'Mesa Terraza 2',
    x: 8.6,
    z: 7.4,
    baseCost: 1100,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_exp_terrace',
    describe: () => 'Amplía comedor exterior y propinas'
  },
  {
    id: 'pad_table_3',
    category: 'terrace',
    icon: '🍹',
    title: 'Mesa Terraza 3',
    x: 4.8,
    z: 10.8,
    baseCost: 2400,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_table_1',
    describe: () => 'Más clientes disfrutan y dejan fajos extra'
  },
  {
    id: 'pad_table_4',
    category: 'terrace',
    icon: '🍰',
    title: 'Mesa Terraza 4',
    x: 8.6,
    z: 10.8,
    baseCost: 4600,
    growth: 1,
    maxLevel: 1,
    requires: 'pad_table_2',
    describe: () => 'Capacidad máxima de terraza gourmet'
  },
  {
    id: 'pad_deco_fountain',
    category: 'deco',
    icon: '⛲',
    title: 'Fuente Monumental',
    x: 1.8,
    z: 10.8,
    baseCost: 3100,
    growth: 2.4,
    maxLevel: 3,
    requires: 'pad_exp_terrace',
    describe: (lvl) => `Nv. ${lvl} → +30% Atractivo del Local`
  }
];

export function getPadCost(padDef, level) {
  if (level >= padDef.maxLevel) return 0;
  return Math.round(padDef.baseCost * Math.pow(padDef.growth, level));
}

/**
 * Construye el entorno 3D continuo y administra dinámicamente las alas, muros y objetos desbloqueados.
 */
export function buildContinuousWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Terreno base verde LEGO
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.04;
  grass.receiveShadow = true;
  worldGroup.add(grass);

  // Calle lateral izquierda (Auto-Servicio)
  const roadTex = createRoadTexture();
  roadTex.repeat.set(1, 14);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 80),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.75 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(-11.6, -0.01, 0);
  road.receiveShadow = true;
  worldGroup.add(road);

  // Acera frontal
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
  const frontPlaza = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 10), sidewalkMat);
  frontPlaza.position.set(1, 0.0, 9.5);
  frontPlaza.receiveShadow = true;
  worldGroup.add(frontPlaza);

  // Textura piso interior de la tienda
  const tileTex = createStoreTileTexture();
  function makeStoreFloor(w, d, x, z) {
    const tex = tileTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(w / 2.2, d / 2.2);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.12, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
    );
    mesh.position.set(x, 0.02, z);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Piso Inicial (Starter: X [-8.5..4.5], Z [-7.5..4.5])
  const starterFloor = makeStoreFloor(13, 12, -2.0, -1.5);
  worldGroup.add(starterFloor);

  // Pisos de Expansión (ocultos hasta comprarse)
  const eastFloor = makeStoreFloor(6.5, 12, 7.75, -1.5);
  eastFloor.visible = false;
  worldGroup.add(eastFloor);

  const northFloor = makeStoreFloor(19.5, 6.5, 1.25, -10.75);
  northFloor.visible = false;
  worldGroup.add(northFloor);

  const terraceTex = createTerraceWoodTexture();
  terraceTex.repeat.set(4, 4);
  const terraceFloor = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.14, 7.6),
    new THREE.MeshStandardMaterial({ map: terraceTex, roughness: 0.55 })
  );
  terraceFloor.position.set(6.7, 0.03, 9.1);
  terraceFloor.receiveShadow = true;
  terraceFloor.visible = false;
  worldGroup.add(terraceFloor);

  // Muros LEGO
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

  function makeWall(w, h, d, x, z, withTrim = true) {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.y = h / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    if (withTrim) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.24, d + 0.06), redTrimMat);
      trim.position.y = h + 0.12;
      trim.castShadow = true;
      g.add(trim);
    }
    g.position.set(x, 0, z);
    worldGroup.add(g);
    return g;
  }

  // Muros fijos exteriores
  const westWallTop = makeWall(0.35, 2.3, 4.2, -8.5, -5.4);
  const westWallMid = makeWall(0.35, 2.3, 4.4, -8.5, 1.6);
  const southWallLeft = makeWall(4.8, 2.3, 0.35, -6.1, 4.5);
  const southWallRight = makeWall(4.8, 2.3, 0.35, 2.1, 4.5);

  // Letrero frontal luminoso "SUPERMART"
  const signTex = createSignTexture('SUPERMART', 'PUESTO INICIAL');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.3 });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.15, 0.35), signMat);
  signBoard.position.set(-2.0, 3.05, 4.5);
  signBoard.castShadow = true;
  worldGroup.add(signBoard);

  // Muros derribables (se ocultan al comprar la expansión correspondiente)
  const starterEastWall = makeWall(0.35, 2.3, 12.0, 4.5, -1.5);
  const starterNorthWall = makeWall(13.0, 2.3, 0.35, -2.0, -7.5);
  const eastNorthWall = makeWall(6.5, 2.3, 0.35, 7.75, -7.5);
  eastNorthWall.visible = false;

  // Muros exteriores de expansiones (aparecen al expandir)
  const outerEastWall = makeWall(0.35, 2.3, 12.0, 11.0, -1.5);
  outerEastWall.visible = false;
  const outerEastSouthWall = makeWall(6.5, 2.3, 0.35, 7.75, 4.5);
  outerEastSouthWall.visible = false;

  const outerNorthWall = makeWall(19.5, 2.3, 0.35, 1.25, -14.0);
  outerNorthWall.visible = false;
  const outerNorthWestWall = makeWall(0.35, 2.3, 6.5, -8.5, -10.75);
  outerNorthWestWall.visible = false;
  const outerNorthEastWall = makeWall(0.35, 2.3, 6.5, 11.0, -10.75);
  outerNorthEastWall.visible = false;

  // Estanterías de Almacén (Producción)
  const shelves = {
    grocery: createWarehouseShelf('grocery', false),
    fruits: createWarehouseShelf('fruits', false),
    dairy: createWarehouseShelf('dairy', true),
    meat: createWarehouseShelf('meat', true),
    bakery: createWarehouseShelf('bakery', false)
  };

  shelves.grocery.mesh.position.set(-5.2, 0, -6.5);
  shelves.fruits.mesh.position.set(6.2, 0, -6.5);
  shelves.fruits.mesh.visible = false;

  shelves.bakery.mesh.position.set(9.1, 0, -6.5);
  shelves.bakery.mesh.visible = false;

  shelves.dairy.mesh.position.set(-4.2, 0, -13.0);
  shelves.dairy.mesh.visible = false;

  shelves.meat.mesh.position.set(1.5, 0, -13.0);
  shelves.meat.mesh.visible = false;

  Object.values(shelves).forEach((s) => worldGroup.add(s.mesh));

  // Mostradores de Cobro
  const counter1 = createCheckoutCounter(0x0284c7);
  counter1.mesh.position.set(-3.4, 0, 0.6);
  worldGroup.add(counter1.mesh);

  const counter2 = createCheckoutCounter(0x9333ea);
  counter2.mesh.position.set(6.2, 0, 2.2);
  counter2.mesh.visible = false;
  worldGroup.add(counter2.mesh);

  // Ventanillas de Auto-Servicio
  const driveThru1 = createDriveThruWindow(0xf59e0b);
  driveThru1.mesh.position.set(-8.4, 0, -2.0);
  worldGroup.add(driveThru1.mesh);

  const driveThru2 = createDriveThruWindow(0xec4899);
  driveThru2.mesh.position.set(-8.4, 0, 6.4);
  driveThru2.mesh.visible = false;
  worldGroup.add(driveThru2.mesh);

  // Mesas de Terraza
  const tables = [
    { id: 'pad_table_1', mesh: createTerraceTable(0x0ea5e9), pos: new THREE.Vector3(4.8, 0, 5.5), occupant: null },
    { id: 'pad_table_2', mesh: createTerraceTable(0xf59e0b), pos: new THREE.Vector3(8.6, 0, 5.5), occupant: null },
    { id: 'pad_table_3', mesh: createTerraceTable(0x10b981), pos: new THREE.Vector3(4.8, 0, 9.1), occupant: null },
    { id: 'pad_table_4', mesh: createTerraceTable(0xf43f5e), pos: new THREE.Vector3(8.6, 0, 9.1), occupant: null }
  ];
  tables.forEach((t) => {
    t.mesh.position.copy(t.pos);
    t.mesh.visible = false;
    worldGroup.add(t.mesh);
  });

  // Decoraciones visuales ("Plus del Lugar")
  const decorations = {
    pad_deco_planter1: createDecorationMesh('planter'),
    pad_deco_lamp1: createDecorationMesh('lamp'),
    pad_deco_tree1: createDecorationMesh('tree'),
    pad_deco_fountain: createDecorationMesh('fountain')
  };
  decorations.pad_deco_planter1.position.set(-6.8, 0, 4.9);
  decorations.pad_deco_lamp1.position.set(0.4, 0, 4.9);
  decorations.pad_deco_tree1.position.set(10.1, 0, 3.6);
  decorations.pad_deco_fountain.position.set(1.8, 0, 8.6);

  Object.values(decorations).forEach((d) => {
    d.visible = false;
    worldGroup.add(d);
  });

  function syncVisualState(levels) {
    const hasEast = (levels.pad_exp_east || 0) > 0;
    const hasNorth = (levels.pad_exp_north || 0) > 0;
    const hasTerrace = (levels.pad_exp_terrace || 0) > 0;
    const hasCounter2 = (levels.pad_counter2 || 0) > 0;
    const hasDrive2 = (levels.pad_exp_drive2 || 0) > 0;

    // Ala Este
    eastFloor.visible = hasEast;
    starterEastWall.visible = !hasEast;
    outerEastWall.visible = hasEast;
    outerEastSouthWall.visible = hasEast;
    eastNorthWall.visible = hasEast && !hasNorth;

    // Ala Norte
    northFloor.visible = hasNorth;
    starterNorthWall.visible = !hasNorth;
    outerNorthWall.visible = hasNorth;
    outerNorthWestWall.visible = hasNorth;
    outerNorthEastWall.visible = hasNorth;

    // Terraza
    terraceFloor.visible = hasTerrace;

    // Estanterías de productos
    shelves.fruits.mesh.visible = (levels.pad_prod_fruits || 0) > 0;
    shelves.bakery.mesh.visible = (levels.pad_prod_bakery || 0) > 0;
    shelves.dairy.mesh.visible = (levels.pad_prod_dairy || 0) > 0;
    shelves.meat.mesh.visible = (levels.pad_prod_meat || 0) > 0;

    // Mostradores y Auto-Servicio
    counter2.mesh.visible = hasCounter2;
    driveThru2.mesh.visible = hasDrive2;

    // Mesas
    tables.forEach((t) => {
      t.mesh.visible = (levels[t.id] || 0) > 0;
    });

    // Decoración
    Object.entries(decorations).forEach(([padId, mesh]) => {
      mesh.visible = (levels[padId] || 0) > 0;
    });
  }

  function updateStoreSign(stageSubtitle) {
    signMat.map.dispose();
    signMat.map = createSignTexture('SUPERMART', stageSubtitle);
    signMat.needsUpdate = true;
  }

  return {
    shelves,
    counter1,
    counter2,
    driveThru1,
    driveThru2,
    tables,
    syncVisualState,
    updateStoreSign
  };
}
