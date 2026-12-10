/**
 * SuperMart 3D - Videojuego Tycoon Isométrico
 * Desarrollado con Three.js (sin dependencias externas ni backend).
 */
(function () {
  'use strict';

  const SAVE_KEY = 'supermart_tycoon_3d_save_v1';

  // Configuración base y progresión
  const DEFAULT_STATE = {
    money: 15,
    sales: 0,
    capacityLevel: 1,
    speedLevel: 1,
    productionLevel: 1,
    valueLevel: 1,
    unlocks: {
      driveThru: { unlocked: false, cost: 25, paid: 0 },
      gourmetCounter: { unlocked: false, cost: 75, paid: 0 },
      helperBot: { unlocked: false, cost: 140, paid: 0 }
    }
  };

  // Colores estilizados (paleta brillante y cálida casual 3D)
  const COLORS = {
    sky: 0x8be0ff,
    grass: 0x7ed957,
    grassDark: 0x68c443,
    hill: 0xc9b496,
    treeTrunk: 0x8c5a3c,
    treeLeaf1: 0x58c447,
    treeLeaf2: 0x73dc58,
    floorBase: 0xe6c39c,
    floorTileAlt: 0xdeb78d,
    wallCoral: 0xe87b72,
    fenceBlue: 0x55a6e8,
    meatCrate: 0xc85544,
    meatTop: 0xf4978e,
    counterBlue: 0x3b9ae8,
    counterTop: 0x7bc4ff,
    cashGreen: 0x38c172,
    cashBand: 0xf8fafc,
    roadGray: 0x70757f,
    roadLine: 0xf1f5f9,
    padlockBlue: 0x89b4d8,
    padlockShackle: 0xdbeafe
  };

  class TycoonGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.floatingLayer = document.getElementById('floating-layer');

      this.state = this.loadState();
      this.isPlaying = false;
      this.isPaused = false;
      this.clock = new THREE.Clock();

      // Cámara y zoom
      this.zoomFactor = 1.0;
      this.targetZoom = 1.0;
      this.cameraOffset = new THREE.Vector3(-17, 23, 19);
      this.cameraLookTarget = new THREE.Vector3(0, 0, 1);

      // Entradas de usuario (teclado + joystick táctil/ratón)
      this.keys = {};
      this.joystickVec = new THREE.Vector2(0, 0);
      this.joystickActive = false;

      // Colecciones dinámicas
      this.supplyItems = [];
      this.flyingItems = [];
      this.particles = [];
      this.customers = [];
      this.cars = [];
      this.unlockPads = {};

      // Temporizadores de juego
      this.spawnTimer = 0;
      this.pickupCooldown = 0;
      this.deliverCooldown = 0;
      this.cashCollectCooldown = 0;
      this.unlockSpendCooldown = 0;
      this.customerSpawnTimer = 1.5;
      this.carSpawnTimer = 2.0;

      this.initThree();
      this.buildWorld();
      this.buildPlayer();
      this.buildStations();
      this.buildUnlockZones();
      this.buildHelperBot();
      this.bindUI();
      this.updateHUD();

      // Render inicial de fondo detrás del menú
      this.renderer.render(this.scene, this.camera);
      this.animate = this.animate.bind(this);
      requestAnimationFrame(this.animate);
    }

    /* =========================================================================
       1. PERSISTENCIA EN LOCALSTORAGE
       ========================================================================= */
    loadState() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
        const parsed = JSON.parse(raw);
        return {
          ...JSON.parse(JSON.stringify(DEFAULT_STATE)),
          ...parsed,
          unlocks: {
            driveThru: { ...DEFAULT_STATE.unlocks.driveThru, ...(parsed.unlocks?.driveThru || {}) },
            gourmetCounter: { ...DEFAULT_STATE.unlocks.gourmetCounter, ...(parsed.unlocks?.gourmetCounter || {}) },
            helperBot: { ...DEFAULT_STATE.unlocks.helperBot, ...(parsed.unlocks?.helperBot || {}) }
          }
        };
      } catch (e) {
        return JSON.parse(JSON.stringify(DEFAULT_STATE));
      }
    }

    saveState() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
      } catch (e) {
        // Ignorar errores de cuota si el navegador bloquea storage
      }
    }

    resetGame() {
      localStorage.removeItem(SAVE_KEY);
      window.location.reload();
    }

    /* =========================================================================
       2. CÁLCULO DE ESTADÍSTICAS SEGÚN NIVEL DE MEJORA
       ========================================================================= */
    getMaxCapacity() {
      return 8 + (this.state.capacityLevel - 1) * 4;
    }

    getMoveSpeed() {
      return 7.6 * (1 + (this.state.speedLevel - 1) * 0.14);
    }

    getProductionInterval() {
      return Math.max(0.22, 0.72 * Math.pow(0.84, this.state.productionLevel - 1));
    }

    getItemPrice() {
      return 8 + (this.state.valueLevel - 1) * 4;
    }

    getUpgradeCost(type) {
      const map = {
        capacity: { base: 20, mult: 1.55, lvl: this.state.capacityLevel },
        speed: { base: 25, mult: 1.6, lvl: this.state.speedLevel },
        production: { base: 30, mult: 1.6, lvl: this.state.productionLevel },
        value: { base: 40, mult: 1.7, lvl: this.state.valueLevel }
      };
      const cfg = map[type];
      return Math.round(cfg.base * Math.pow(cfg.mult, cfg.lvl - 1));
    }

    /* =========================================================================
       3. INICIALIZACIÓN DE THREE.JS, ILUMINACIÓN Y SOMBRAS SUAVES
       ========================================================================= */
    initThree() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(COLORS.sky);
      this.scene.fog = new THREE.Fog(COLORS.sky, 48, 95);

      const aspect = window.innerWidth / window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(38, aspect, 0.5, 160);
      this.camera.position.copy(this.cameraOffset);
      this.camera.lookAt(this.cameraLookTarget);

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;

      // Iluminación cálida/neutra equilibrada
      const hemiLight = new THREE.HemisphereLight(0xfffdf7, 0x8cc070, 0.85);
      hemiLight.position.set(0, 30, 0);
      this.scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xfff4df, 1.15);
      dirLight.position.set(-16, 28, 14);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 5;
      dirLight.shadow.camera.far = 75;
      const d = 24;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0005;
      this.scene.add(dirLight);
    }

    /* =========================================================================
       4. CONSTRUCCIÓN DEL ENTORNO 3D (TIENDA, ALMACÉN, CALLE Y PAISAJE)
       ========================================================================= */
    buildWorld() {
      // Pradera exterior
      const grassGeo = new THREE.PlaneGeometry(140, 140);
      const grassMat = new THREE.MeshStandardMaterial({ color: COLORS.grass, roughness: 0.9 });
      const grass = new THREE.Mesh(grassGeo, grassMat);
      grass.rotation.x = -Math.PI / 2;
      grass.position.y = -0.05;
      grass.receiveShadow = true;
      this.scene.add(grass);

      // Plataforma de la tienda (piso cálido de madera/baldosa)
      const storeW = 19;
      const storeD = 16;
      const floorGeo = new THREE.BoxGeometry(storeW, 0.3, storeD);
      const floorMat = new THREE.MeshStandardMaterial({ color: COLORS.floorBase, roughness: 0.8 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.set(0, 0.1, -1);
      floor.receiveShadow = true;
      this.scene.add(floor);

      // Cuadrícula sutil en el suelo de la tienda
      const tileGeo = new THREE.PlaneGeometry(1.75, 1.75);
      const tileMat = new THREE.MeshStandardMaterial({ color: COLORS.floorTileAlt, roughness: 0.85 });
      for (let x = -8; x <= 8; x += 2) {
        for (let z = -7; z <= 5; z += 2) {
          if ((x + z) % 4 === 0) {
            const tile = new THREE.Mesh(tileGeo, tileMat);
            tile.rotation.x = -Math.PI / 2;
            tile.position.set(x, 0.255, z);
            tile.receiveShadow = true;
            this.scene.add(tile);
          }
        }
      }

      // Paredes bajas perimetrales color coral (abiertas en zona de Auto-Servicio y entrada)
      const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.wallCoral, roughness: 0.65 });
      this.addWallBox(-9.5, 0.65, -1, 0.45, 1.1, 16.4, wallMat); // Izquierda
      this.addWallBox(9.5, 0.65, -1, 0.45, 1.1, 16.4, wallMat);  // Derecha
      this.addWallBox(0, 0.65, -9.1, 19.4, 1.1, 0.45, wallMat);  // Fondo
      // Pared frontal dividida para dejar paso al Drive-Thru (izquierda) y clientes (derecha)
      this.addWallBox(0.5, 0.65, 7.0, 5.2, 1.1, 0.45, wallMat);

      // Valla azul que separa la bodega trasera del área de tienda
      const fenceMat = new THREE.MeshStandardMaterial({ color: COLORS.fenceBlue, roughness: 0.55 });
      for (let x = -8.8; x <= 8.8; x += 0.9) {
        // Dejar abertura de despacho de mercancía en x entre -5.6 y -3.2
        if (x > -5.6 && x < -3.0) continue;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.24), fenceMat);
        post.position.set(x, 0.85, -4.4);
        post.castShadow = true;
        post.receiveShadow = true;
        this.scene.add(post);
      }
      // Travesaño horizontal de la valla (lado derecho)
      this.addWallBox(3.1, 1.15, -4.4, 12.0, 0.18, 0.18, fenceMat);
      this.addWallBox(3.1, 0.65, -4.4, 12.0, 0.18, 0.18, fenceMat);
      // Travesaño izquierdo
      this.addWallBox(-7.3, 1.15, -4.4, 3.3, 0.18, 0.18, fenceMat);
      this.addWallBox(-7.3, 0.65, -4.4, 3.3, 0.18, 0.18, fenceMat);

      // Montaña abundante de mercancía en la bodega trasera (visual igual al estilo del juego)
      this.buildWarehouseStockpile();

      // Calle asfaltada frontal para los vehículos del Auto-Servicio
      const roadGeo = new THREE.BoxGeometry(75, 0.16, 4.8);
      const roadMat = new THREE.MeshStandardMaterial({ color: COLORS.roadGray, roughness: 0.88 });
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.position.set(0, 0.03, 10.6);
      road.receiveShadow = true;
      this.scene.add(road);

      // Líneas blancas discontinuas de la calle
      const lineGeo = new THREE.PlaneGeometry(2.2, 0.24);
      const lineMat = new THREE.MeshStandardMaterial({ color: COLORS.roadLine, roughness: 0.6 });
      for (let x = -32; x <= 32; x += 4.5) {
        const line = new THREE.Mesh(lineGeo, lineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.12, 10.6);
        this.scene.add(line);
      }

      // Decoración exterior: colinas estilizadas y árboles redondeados
      this.buildDecorations();
    }

    addWallBox(x, y, z, w, h, d, mat) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      return mesh;
    }

    buildWarehouseStockpile() {
      // Base de bodega detrás de la valla (z entre -8.6 y -4.8)
      const pileGroup = new THREE.Group();
      const boxGeo = new THREE.BoxGeometry(1.15, 0.55, 0.85);
      const matA = new THREE.MeshStandardMaterial({ color: 0xe86458, roughness: 0.65 });
      const matB = new THREE.MeshStandardMaterial({ color: 0xf48c82, roughness: 0.65 });

      for (let i = 0; i < 95; i++) {
        const box = new THREE.Mesh(boxGeo, i % 2 === 0 ? matA : matB);
        const rx = -8.2 + Math.random() * 16.4;
        const rz = -8.3 + Math.random() * 3.2;
        const distCenter = 1 - Math.abs(rx) / 10;
        const ry = 0.45 + Math.random() * (1.8 + distCenter * 1.6);
        box.position.set(rx, ry, rz);
        box.rotation.set(
          (Math.random() - 0.5) * 0.45,
          Math.random() * Math.PI,
          (Math.random() - 0.5) * 0.45
        );
        box.castShadow = true;
        box.receiveShadow = true;
        pileGroup.add(box);
      }
      this.scene.add(pileGroup);
    }

    buildDecorations() {
      const hillMat = new THREE.MeshStandardMaterial({ color: COLORS.hill, roughness: 0.85 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: COLORS.treeTrunk, roughness: 0.85 });
      const leafMat1 = new THREE.MeshStandardMaterial({ color: COLORS.treeLeaf1, roughness: 0.7 });
      const leafMat2 = new THREE.MeshStandardMaterial({ color: COLORS.treeLeaf2, roughness: 0.7 });

      // Colinas suaves
      const hills = [
        { x: -15, z: -6, r: 2.8, h: 3.5 },
        { x: -13.5, z: -2.5, r: 2.0, h: 2.3 },
        { x: 14.5, z: -5, r: 3.1, h: 3.8 },
        { x: 15, z: 3, r: 2.2, h: 2.4 }
      ];
      hills.forEach((h) => {
        const geo = new THREE.CylinderGeometry(h.r * 0.72, h.r, h.h, 16);
        const mesh = new THREE.Mesh(geo, hillMat);
        mesh.position.set(h.x, h.h * 0.5 - 0.1, h.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      });

      // Árboles estilizados tipo cápsula/esfera
      const trees = [
        { x: -13.5, z: 2.5, s: 1.1 },
        { x: -16.5, z: 6.2, s: 0.9 },
        { x: -12.0, z: -10.5, s: 1.2 },
        { x: 13.0, z: -9.5, s: 1.15 },
        { x: 13.5, z: 6.5, s: 0.95 },
        { x: 17.5, z: 14.5, s: 1.1 },
        { x: -14.5, z: 15.0, s: 1.0 }
      ];

      trees.forEach((t, idx) => {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.5, 10), trunkMat);
        trunk.position.y = 0.75;
        trunk.castShadow = true;
        tree.add(trunk);

        const crown = new THREE.Mesh(
          new THREE.SphereGeometry(1.25, 14, 12),
          idx % 2 === 0 ? leafMat1 : leafMat2
        );
        crown.scale.set(1, 1.35, 1);
        crown.position.y = 2.45;
        crown.castShadow = true;
        crown.receiveShadow = true;
        tree.add(crown);

        tree.position.set(t.x, 0, t.z);
        tree.scale.setScalar(t.s);
        this.scene.add(tree);
      });
    }

    /* =========================================================================
       5. PERSONAJE JUGADOR Y PILA DINÁMICA EN LA ESPALDA
       ========================================================================= */
    buildPlayer() {
      this.player = {
        group: new THREE.Group(),
        bodyGroup: new THREE.Group(),
        leftLeg: null,
        rightLeg: null,
        leftArm: null,
        rightArm: null,
        stackAnchor: new THREE.Group(),
        carriedMeshes: [],
        velocity: new THREE.Vector3(),
        smoothVel: new THREE.Vector3(),
        walkCycle: 0,
        radius: 0.65
      };

      const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd1b3, roughness: 0.6 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
      const apronMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 });

      // Piernas
      const legGeo = new THREE.BoxGeometry(0.26, 0.55, 0.28);
      this.player.leftLeg = new THREE.Mesh(legGeo, pantsMat);
      this.player.leftLeg.position.set(-0.18, 0.3, 0);
      this.player.leftLeg.castShadow = true;

      this.player.rightLeg = new THREE.Mesh(legGeo, pantsMat);
      this.player.rightLeg.position.set(0.18, 0.3, 0);
      this.player.rightLeg.castShadow = true;

      // Torso + delantal
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.46), shirtMat);
      torso.position.y = 0.92;
      torso.castShadow = true;

      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.08), apronMat);
      apron.position.set(0, 0.86, 0.23);

      // Brazos
      const armGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
      this.player.leftArm = new THREE.Mesh(armGeo, skinMat);
      this.player.leftArm.position.set(-0.5, 0.92, 0);
      this.player.leftArm.castShadow = true;

      this.player.rightArm = new THREE.Mesh(armGeo, skinMat);
      this.player.rightArm.position.set(0.5, 0.92, 0);
      this.player.rightArm.castShadow = true;

      // Cabeza y gorra roja
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), skinMat);
      head.position.y = 1.62;
      head.castShadow = true;

      const capCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.37, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        shirtMat
      );
      capCrown.position.y = 1.65;

      const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.32), shirtMat);
      capVisor.position.set(0, 1.66, 0.34);

      // Mochila / bandeja trasera donde se apilan las cajas
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.1, 0.62),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
      );
      tray.position.set(0, 0.72, -0.46);
      tray.castShadow = true;

      this.player.stackAnchor.position.set(0, 0.82, -0.48);

      this.player.bodyGroup.add(
        this.player.leftLeg,
        this.player.rightLeg,
        torso,
        apron,
        this.player.leftArm,
        this.player.rightArm,
        head,
        capCrown,
        capVisor,
        tray,
        this.player.stackAnchor
      );

      this.player.group.add(this.player.bodyGroup);
      this.player.group.position.set(-1.5, 0.25, -0.5);
      this.scene.add(this.player.group);
    }

    /**
     * Crea la malla 3D de un paquete/corte de mercancía apilable.
     */
    createProductMesh() {
      const group = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.24, 0.46),
        new THREE.MeshStandardMaterial({ color: COLORS.meatCrate, roughness: 0.55 })
      );
      base.castShadow = true;
      base.receiveShadow = true;

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.06, 0.34),
        new THREE.MeshStandardMaterial({ color: COLORS.meatTop, roughness: 0.5 })
      );
      top.position.y = 0.13;

      group.add(base, top);
      return group;
    }

    /* =========================================================================
       6. ESTACIONES DE TRABAJO, MOSTRADORES Y ZONAS DE COBRO
       ========================================================================= */
    buildStations() {
      // A) Cinta / Zona de Suministro en el almacén (arriba-izquierda)
      this.supplyZone = {
        pos: new THREE.Vector3(-4.3, 0.26, -2.5),
        radius: 1.65,
        slots: []
      };

      // Cinta transportadora visual
      const belt = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.35, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
      );
      belt.position.set(-4.3, 0.38, -4.1);
      belt.castShadow = true;
      belt.receiveShadow = true;
      this.scene.add(belt);

      // Marco verde en el suelo de recogida
      const supplyPad = this.createFloorZonePad(2.6, 2.3, '#22c55e', 'RECOGER');
      supplyPad.position.copy(this.supplyZone.pos);
      this.scene.add(supplyPad);

      // B) Mostrador Principal de Venta (derecha) + Zona de Cobro 3D
      this.mainCounter = this.createSalesCounter({
        id: 'main',
        counterPos: new THREE.Vector3(5.6, 0.25, -0.8),
        stockPadPos: new THREE.Vector3(3.6, 0.26, -0.8),
        queueStartPos: new THREE.Vector3(7.4, 0.25, -0.8),
        cashPadPos: new THREE.Vector3(3.6, 0.26, 2.2),
        maxStock: 16,
        unlocked: true
      });

      // Prellenar 4 cajas iniciales en el almacén para acción inmediata
      for (let i = 0; i < 4; i++) {
        this.spawnSupplyBox();
      }
    }

    createSalesCounter({ id, counterPos, stockPadPos, queueStartPos, cashPadPos, maxStock, unlocked }) {
      const group = new THREE.Group();
      group.visible = unlocked;
      this.scene.add(group);

      // Mostrador azul estilizado
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.05, 2.8),
        new THREE.MeshStandardMaterial({ color: COLORS.counterBlue, roughness: 0.5 })
      );
      body.position.set(counterPos.x, 0.77, counterPos.z);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.14, 2.96),
        new THREE.MeshStandardMaterial({ color: COLORS.counterTop, roughness: 0.45 })
      );
      top.position.set(counterPos.x, 1.32, counterPos.z);
      top.castShadow = true;
      group.add(top);

      // Pad de abastecimiento para el jugador
      const stockPad = this.createFloorZonePad(1.9, 2.3, '#3b82f6', 'SURTIR');
      stockPad.position.copy(stockPadPos);
      group.add(stockPad);

      // Pad de dinero en 3D
      const cashPad = this.createFloorZonePad(2.0, 2.0, '#22c55e', 'CAJA');
      cashPad.position.copy(cashPadPos);
      group.add(cashPad);

      return {
        id,
        group,
        counterPos,
        stockPadPos,
        queueStartPos,
        cashPadPos,
        maxStock,
        unlocked,
        stockedMeshes: [],
        cashMeshes: [],
        pendingMoney: 0,
        queue: []
      };
    }

    /**
     * Genera un tapete de suelo con borde redondeado y texto limpio mediante CanvasTexture.
     */
    createFloorZonePad(w, d, borderColor, labelText) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');

      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 16;

      const r = 34;
      ctx.beginPath();
      ctx.roundRect(14, 14, 228, 228, r);
      ctx.fill();
      ctx.stroke();

      if (labelText) {
        ctx.fillStyle = borderColor;
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, 128, 128);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI / 2;
      return mesh;
    }

    /* =========================================================================
       7. ZONAS BLOQUEADAS CON CANDADO 3D Y CONTADOR DINÁMICO
       ========================================================================= */
    buildUnlockZones() {
      // Zona 1: Auto-Servicio (Drive-Thru) en la esquina inferior izquierda ($25)
      this.driveThru = {
        unlocked: this.state.unlocks.driveThru.unlocked,
        counterPos: new THREE.Vector3(-4.5, 0.25, 6.8),
        stockPadPos: new THREE.Vector3(-4.5, 0.26, 4.9),
        cashPadPos: new THREE.Vector3(-1.8, 0.26, 5.2),
        carStopPos: new THREE.Vector3(-4.5, 0.12, 9.7),
        group: new THREE.Group(),
        stockedMeshes: [],
        cashMeshes: [],
        pendingMoney: 0,
        maxStock: 16
      };

      // Construir mostrador del Drive-Thru
      const dtBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 1.05, 1.35),
        new THREE.MeshStandardMaterial({ color: COLORS.counterBlue, roughness: 0.5 })
      );
      dtBody.position.set(this.driveThru.counterPos.x, 0.77, this.driveThru.counterPos.z);
      dtBody.castShadow = true;
      dtBody.receiveShadow = true;
      this.driveThru.group.add(dtBody);

      const dtTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.05, 0.14, 1.5),
        new THREE.MeshStandardMaterial({ color: COLORS.counterTop, roughness: 0.45 })
      );
      dtTop.position.set(this.driveThru.counterPos.x, 1.32, this.driveThru.counterPos.z);
      this.driveThru.group.add(dtTop);

      const dtStockPad = this.createFloorZonePad(2.4, 1.8, '#3b82f6', 'SURTIR');
      dtStockPad.position.copy(this.driveThru.stockPadPos);
      this.driveThru.group.add(dtStockPad);

      const dtCashPad = this.createFloorZonePad(1.9, 1.9, '#22c55e', 'CAJA');
      dtCashPad.position.copy(this.driveThru.cashPadPos);
      this.driveThru.group.add(dtCashPad);

      this.driveThru.group.visible = this.driveThru.unlocked;
      this.scene.add(this.driveThru.group);

      if (!this.driveThru.unlocked) {
        this.createPadlockPad(
          'driveThru',
          new THREE.Vector3(-4.5, 0.27, 5.4),
          'AUTO-SERVICIO',
          () => this.unlockDriveThru()
        );
      }

      // Zona 2: Segundo Mostrador Gourmet ($75)
      this.gourmetCounter = this.createSalesCounter({
        id: 'gourmet',
        counterPos: new THREE.Vector3(1.2, 0.25, -2.5),
        stockPadPos: new THREE.Vector3(-0.7, 0.26, -2.5),
        queueStartPos: new THREE.Vector3(2.9, 0.25, -2.5),
        cashPadPos: new THREE.Vector3(-0.7, 0.26, 0.3),
        maxStock: 20,
        unlocked: this.state.unlocks.gourmetCounter.unlocked
      });

      if (!this.state.unlocks.gourmetCounter.unlocked) {
        this.createPadlockPad(
          'gourmetCounter',
          new THREE.Vector3(0.4, 0.27, -2.2),
          'MOSTRADOR VIP',
          () => {
            this.gourmetCounter.unlocked = true;
            this.gourmetCounter.group.visible = true;
            this.showToast('🎉 ¡Mostrador VIP desbloqueado!');
          }
        );
      }

      // Zona 3: Robot Ayudante Automático ($140)
      if (!this.state.unlocks.helperBot.unlocked) {
        this.createPadlockPad(
          'helperBot',
          new THREE.Vector3(-7.0, 0.27, 0.8),
          'AYUDANTE BOT',
          () => {
            this.helperBot.active = true;
            this.helperBot.group.visible = true;
            this.showToast('🤖 ¡Ayudante automático activado!');
          }
        );
      }
    }

    createPadlockPad(key, pos, title, onUnlockCallback) {
      const padGroup = new THREE.Group();
      padGroup.position.copy(pos);

      // Textura dinámica del suelo con icono de candado y costo restante
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;

      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.3),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      plane.rotation.x = -Math.PI / 2;
      padGroup.add(plane);

      // Candado 3D estilizado encima del pad
      const lock3D = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.82, 0.42),
        new THREE.MeshStandardMaterial({ color: COLORS.padlockBlue, roughness: 0.45 })
      );
      body.position.y = 0.55;
      body.castShadow = true;

      const shackle = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.09, 10, 20, Math.PI),
        new THREE.MeshStandardMaterial({ color: COLORS.padlockShackle, roughness: 0.35 })
      );
      shackle.position.y = 0.96;
      shackle.castShadow = true;

      lock3D.add(body, shackle);
      lock3D.position.set(0, 0.1, -0.55);
      padGroup.add(lock3D);

      this.scene.add(padGroup);

      const padObj = {
        key,
        pos,
        title,
        group: padGroup,
        lock3D,
        canvas,
        tex,
        lastRenderedRemaining: -1,
        onUnlock: onUnlockCallback
      };

      this.updatePadlockVisual(padObj);
      this.unlockPads[key] = padObj;
    }

    updatePadlockVisual(padObj) {
      const info = this.state.unlocks[padObj.key];
      const remaining = Math.max(0, info.cost - info.paid);
      if (padObj.lastRenderedRemaining === remaining) return;
      padObj.lastRenderedRemaining = remaining;

      const ctx = padObj.canvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);

      // Fondo oscuro redondeado con borde blanco
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.roundRect(14, 14, 228, 228, 34);
      ctx.fill();
      ctx.stroke();

      // Título de zona
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(padObj.title, 128, 66);

      // Precio restante grande
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText(`$${remaining}`, 128, 152);

      // Barra de progreso
      const pct = Math.min(1, info.paid / info.cost);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(42, 192, 172, 16);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(42, 192, 172 * pct, 16);

      padObj.tex.needsUpdate = true;
    }

    unlockDriveThru() {
      this.driveThru.unlocked = true;
      this.driveThru.group.visible = true;
      this.carSpawnTimer = 0.4;
      this.showToast('🚗 ¡Auto-Servicio abierto! Llegarán clientes en coche.');
    }

    /* =========================================================================
       8. ROBOT AYUDANTE AUTOMÁTICO (DESBLOQUEABLE)
       ========================================================================= */
    buildHelperBot() {
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.95, 16),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })
      );
      body.position.y = 0.6;
      body.castShadow = true;

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      head.position.y = 1.25;
      head.castShadow = true;

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.16, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.4 })
      );
      visor.position.set(0, 1.26, 0.3);

      const stackAnchor = new THREE.Group();
      stackAnchor.position.set(0, 0.75, -0.45);

      group.add(body, head, visor, stackAnchor);
      group.position.set(-6.5, 0.25, -1.5);
      group.visible = this.state.unlocks.helperBot.unlocked;
      this.scene.add(group);

      this.helperBot = {
        active: this.state.unlocks.helperBot.unlocked,
        group,
        stackAnchor,
        carriedMeshes: [],
        state: 'TO_SUPPLY',
        timer: 0
      };
    }

    /* =========================================================================
       9. SUMINISTROS, CLIENTES A PIE Y VEHÍCULOS EN LA CALLE
       ========================================================================= */
    spawnSupplyBox() {
      if (this.supplyItems.length >= 24) return;
      const idx = this.supplyItems.length;
      const col = idx % 2;
      const row = Math.floor(idx / 2);

      const mesh = this.createProductMesh();
      const targetPos = new THREE.Vector3(
        this.supplyZone.pos.x + (col === 0 ? -0.42 : 0.42),
        this.supplyZone.pos.y + 0.14 + row * 0.26,
        this.supplyZone.pos.z
      );
      mesh.position.copy(targetPos);
      mesh.scale.setScalar(0.1);
      this.scene.add(mesh);

      this.supplyItems.push({ mesh, targetPos, popProgress: 0 });
    }

    createDemandBubble(text) {
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(12, 10, 168, 86, 26);
      ctx.fill();
      ctx.stroke();

      // Triángulo inferior del globo
      ctx.beginPath();
      ctx.moveTo(82, 96);
      ctx.lineTo(96, 118);
      ctx.lineTo(110, 96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 96, 54);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
      sprite.scale.set(1.65, 1.1, 1);
      return { sprite, canvas, tex };
    }

    spawnCustomer(counter) {
      if (counter.queue.length >= 3) return;

      const group = new THREE.Group();
      const shirtColors = [0xfacc15, 0xa855f7, 0xec4899, 0x14b8a6];
      const mat = new THREE.MeshStandardMaterial({
        color: shirtColors[Math.floor(Math.random() * shirtColors.length)],
        roughness: 0.6
      });
      const skin = new THREE.MeshStandardMaterial({ color: 0xffd1b3, roughness: 0.6 });

      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.6, 6, 12), mat);
      body.position.y = 0.75;
      body.castShadow = true;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skin);
      head.position.y = 1.48;
      head.castShadow = true;

      const wanted = 1 + Math.floor(Math.random() * 3);
      const bubble = this.createDemandBubble(`🥩 x${wanted}`);
      bubble.sprite.position.set(0, 2.35, 0);

      group.add(body, head, bubble.sprite);
      group.position.set(counter.queueStartPos.x + 6, 0.25, counter.queueStartPos.z + 3.5);
      this.scene.add(group);

      counter.queue.push({
        group,
        bubble,
        wanted,
        received: 0,
        state: 'APPROACHING',
        buyTimer: 0
      });
    }

    spawnCar() {
      if (!this.driveThru.unlocked || this.cars.length >= 2) return;

      const carGroup = new THREE.Group();
      const carColors = [0xfacc15, 0x38bdf8, 0xfb7185, 0x4ade80];
      const bodyColor = carColors[Math.floor(Math.random() * carColors.length)];
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.4 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.85, 1.85), bodyMat);
      chassis.position.y = 0.65;
      chassis.castShadow = true;
      chassis.receiveShadow = true;

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 1.58), bodyMat);
      cabin.position.set(-0.15, 1.35, 0);
      cabin.castShadow = true;

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 1.62), glassMat);
      windshield.position.set(-0.15, 1.32, 0);

      carGroup.add(chassis, cabin, windshield);

      // Ruedas
      const wheels = [];
      const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
      wheelGeo.rotateX(Math.PI / 2);
      const wheelOffsets = [
        [-1.05, 0.38, 0.95],
        [1.05, 0.38, 0.95],
        [-1.05, 0.38, -0.95],
        [1.05, 0.38, -0.95]
      ];
      wheelOffsets.forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        w.castShadow = true;
        carGroup.add(w);
        wheels.push(w);
      });

      const wanted = 2 + Math.floor(Math.random() * 3);
      const bubble = this.createDemandBubble(`🥩 x${wanted}`);
      bubble.sprite.position.set(0, 2.55, 0);
      carGroup.add(bubble.sprite);

      carGroup.position.set(-24, 0.12, 9.7);
      this.scene.add(carGroup);

      this.cars.push({
        group: carGroup,
        wheels,
        bubble,
        wanted,
        received: 0,
        state: 'ARRIVING',
        serviceTimer: 0,
        honked: false
      });
    }

    updateBubbleCount(bubbleObj, remaining) {
      const ctx = bubbleObj.canvas.getContext('2d');
      ctx.clearRect(0, 0, 192, 128);

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(12, 10, 168, 86, 26);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(82, 96);
      ctx.lineTo(96, 118);
      ctx.lineTo(110, 96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remaining > 0 ? `🥩 x${remaining}` : '✅', 96, 54);

      bubbleObj.tex.needsUpdate = true;
    }

    /* =========================================================================
       10. EFECTOS VISUALES: FAJOS DE DINERO 3D Y ANIMACIONES EN ARCO
       ========================================================================= */
    addCashToPad(station, amount) {
      station.pendingMoney += amount;
      const billsToAdd = Math.max(1, Math.round(amount / 4));

      for (let i = 0; i < billsToAdd; i++) {
        if (station.cashMeshes.length >= 54) break;
        const idx = station.cashMeshes.length;
        const col = idx % 3;
        const row = Math.floor(idx / 3) % 3;
        const layer = Math.floor(idx / 9);

        const bill = this.createCashBillMesh();
        bill.position.set(
          station.cashPadPos.x + (col - 1) * 0.56,
          station.cashPadPos.y + 0.08 + layer * 0.14,
          station.cashPadPos.z + (row - 1) * 0.42
        );
        this.scene.add(bill);
        station.cashMeshes.push(bill);
      }
    }

    createCashBillMesh() {
      const group = new THREE.Group();
      const bill = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.11, 0.32),
        new THREE.MeshStandardMaterial({ color: COLORS.cashGreen, roughness: 0.45 })
      );
      bill.castShadow = true;

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.12, 0.33),
        new THREE.MeshStandardMaterial({ color: COLORS.cashBand, roughness: 0.4 })
      );
      group.add(bill, band);
      return group;
    }

    launchFlyingArc(mesh, startPos, targetObjOrPos, onComplete) {
      mesh.position.copy(startPos);
      this.scene.add(mesh);
      this.flyingItems.push({
        mesh,
        start: startPos.clone(),
        target: targetObjOrPos,
        progress: 0,
        duration: 0.24,
        onComplete
      });
    }

    spawnFloatingText(worldPos, text, color = '#16a34a') {
      const projected = worldPos.clone().project(this.camera);
      if (projected.z > 1) return;

      const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;

      const el = document.createElement('div');
      el.className = 'floating-text';
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.color = color;
      this.floatingLayer.appendChild(el);

      setTimeout(() => el.remove(), 950);
    }

    spawnBurstParticles(pos, colorHex, count = 14) {
      const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4 });
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.position.y += 0.6;
        this.scene.add(mesh);

        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 2.5 + Math.random() * 3.5;
        this.particles.push({
          mesh,
          vel: new THREE.Vector3(Math.cos(angle) * speed, 4 + Math.random() * 3, Math.sin(angle) * speed),
          life: 0.65
        });
      }
    }

    /* =========================================================================
       11. BUCLE DE ACTUALIZACIÓN Y MECÁNICAS DE JUEGO
       ========================================================================= */
    update(dt) {
      if (!this.isPlaying || this.isPaused) return;

      // 1. Movimiento del jugador y física de balanceo de la pila
      this.updatePlayerMovement(dt);

      // 2. Generación de mercancía en el almacén
      this.spawnTimer += dt;
      if (this.spawnTimer >= this.getProductionInterval()) {
        this.spawnTimer = 0;
        this.spawnSupplyBox();
      }
      this.supplyItems.forEach((item) => {
        if (item.popProgress < 1) {
          item.popProgress = Math.min(1, item.popProgress + dt * 5);
          item.mesh.scale.setScalar(item.popProgress);
        }
      });

      // 3. Interacciones del jugador con zonas
      this.handlePlayerInteractions(dt);

      // 4. Actualización de mostradores, clientes y vehículos
      this.updateCounterLogic(this.mainCounter, dt);
      if (this.gourmetCounter.unlocked) {
        this.updateCounterLogic(this.gourmetCounter, dt);
      }
      this.updateDriveThruCars(dt);

      // 5. Robot ayudante (si está desbloqueado)
      if (this.helperBot.active) {
        this.updateHelperBot(dt);
      }

      // 6. Vuelos en arco, partículas y candados
      this.updateFlyingItems(dt);
      this.updateParticles(dt);
      Object.values(this.unlockPads).forEach((pad) => {
        pad.lock3D.rotation.y += dt * 1.4;
        pad.lock3D.position.y = 0.15 + Math.sin(performance.now() * 0.004) * 0.08;
      });

      // 7. Seguimiento suave de cámara
      this.updateCamera(dt);
    }

    updatePlayerMovement(dt) {
      let ix = 0;
      let iz = 0;

      if (this.keys['KeyW'] || this.keys['ArrowUp']) iz -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) iz += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

      if (this.joystickActive) {
        ix = this.joystickVec.x;
        iz = this.joystickVec.y;
      }

      // Alinear movimiento con la perspectiva isométrica de la cámara (-45 grados)
      const moveDir = new THREE.Vector3(ix, 0, iz);
      if (moveDir.lengthSq() > 0.001) {
        moveDir.normalize();
        moveDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4);
      }

      const speed = this.getMoveSpeed();
      this.player.velocity.copy(moveDir).multiplyScalar(speed);
      this.player.smoothVel.lerp(this.player.velocity, Math.min(1, dt * 12));

      // Aplicar desplazamiento y mantener dentro de los límites transitables
      const nextPos = this.player.group.position.clone().addScaledVector(this.player.velocity, dt);
      nextPos.x = THREE.MathUtils.clamp(nextPos.x, -8.3, 8.3);
      nextPos.z = THREE.MathUtils.clamp(nextPos.z, -3.6, 5.8);
      this.player.group.position.copy(nextPos);

      // Rotación suave hacia la dirección de avance y animación de extremidades
      const currentSpeed = this.player.velocity.length();
      if (currentSpeed > 0.15) {
        const targetAngle = Math.atan2(this.player.velocity.x, this.player.velocity.z);
        const diff = Math.atan2(
          Math.sin(targetAngle - this.player.group.rotation.y),
          Math.cos(targetAngle - this.player.group.rotation.y)
        );
        this.player.group.rotation.y += diff * Math.min(1, dt * 14);

        this.player.walkCycle += dt * currentSpeed * 2.1;
        const swing = Math.sin(this.player.walkCycle) * 0.55;
        this.player.leftLeg.rotation.x = swing;
        this.player.rightLeg.rotation.x = -swing;
        this.player.leftArm.rotation.x = -swing * 0.65;
        this.player.rightArm.rotation.x = swing * 0.65;
        this.player.bodyGroup.position.y = Math.abs(Math.cos(this.player.walkCycle)) * 0.08;
      } else {
        this.player.leftLeg.rotation.x *= 0.82;
        this.player.rightLeg.rotation.x *= 0.82;
        this.player.leftArm.rotation.x *= 0.82;
        this.player.rightArm.rotation.x *= 0.82;
        this.player.bodyGroup.position.y *= 0.82;
      }

      // Física / balanceo orgánico de las torres apiladas en la espalda
      const localVel = this.player.smoothVel
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.player.group.rotation.y);

      this.player.carriedMeshes.forEach((mesh, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bendFactor = Math.pow(row, 1.35) * 0.016;

        const baseX = col === 0 ? -0.24 : 0.24;
        const baseY = row * 0.25;
        const baseZ = 0;

        mesh.position.set(
          baseX - localVel.x * bendFactor,
          baseY,
          baseZ - localVel.z * bendFactor
        );
        mesh.rotation.x = -localVel.z * bendFactor * 0.9;
        mesh.rotation.z = localVel.x * bendFactor * 0.9;
      });
    }

    handlePlayerInteractions(dt) {
      const pPos = this.player.group.position;
      this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
      this.deliverCooldown = Math.max(0, this.deliverCooldown - dt);
      this.cashCollectCooldown = Math.max(0, this.cashCollectCooldown - dt);
      this.unlockSpendCooldown = Math.max(0, this.unlockSpendCooldown - dt);

      // A) Recoger mercancía en el almacén
      if (
        this.pickupCooldown <= 0 &&
        this.player.carriedMeshes.length < this.getMaxCapacity() &&
        this.supplyItems.length > 0 &&
        pPos.distanceTo(this.supplyZone.pos) < this.supplyZone.radius
      ) {
        this.pickupCooldown = 0.075;
        const item = this.supplyItems.pop();
        this.scene.remove(item.mesh);

        const carried = this.createProductMesh();
        this.player.stackAnchor.add(carried);
        this.player.carriedMeshes.push(carried);

        window.SoundFX.playPickup(this.player.carriedMeshes.length);
        this.updateHUD();
      }

      // B) Abastecer mostradores y Auto-Servicio
      const stockTargets = [this.mainCounter];
      if (this.gourmetCounter.unlocked) stockTargets.push(this.gourmetCounter);
      if (this.driveThru.unlocked) stockTargets.push(this.driveThru);

      if (this.deliverCooldown <= 0 && this.player.carriedMeshes.length > 0) {
        for (const station of stockTargets) {
          if (
            station.stockedMeshes.length < station.maxStock &&
            pPos.distanceTo(station.stockPadPos) < 1.55
          ) {
            this.deliverCooldown = 0.08;
            const removed = this.player.carriedMeshes.pop();
            const startWorld = new THREE.Vector3();
            removed.getWorldPosition(startWorld);
            this.player.stackAnchor.remove(removed);

            const idx = station.stockedMeshes.length;
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const targetPos = new THREE.Vector3(
              station.counterPos.x + (col === 0 ? -0.34 : 0.34),
              1.48 + row * 0.25,
              station.counterPos.z + ((idx % 4) - 1.5) * 0.22
            );

            const flying = this.createProductMesh();
            const placed = this.createProductMesh();
            placed.position.copy(targetPos);
            placed.visible = false;
            this.scene.add(placed);
            station.stockedMeshes.push(placed);

            this.launchFlyingArc(flying, startWorld, targetPos, () => {
              placed.visible = true;
            });

            window.SoundFX.playDeliver();
            this.updateHUD();
            break;
          }
        }
      }

      // C) Recoger fajos de dinero 3D de cualquier zona de cobro
      if (this.cashCollectCooldown <= 0) {
        for (const station of stockTargets) {
          if (station.pendingMoney > 0 && pPos.distanceTo(station.cashPadPos) < 1.65) {
            this.cashCollectCooldown = 0.06;
            const stepMoney = Math.min(station.pendingMoney, Math.max(4, Math.ceil(station.pendingMoney / 4)));
            station.pendingMoney -= stepMoney;
            this.state.money += stepMoney;

            const bill = station.cashMeshes.pop();
            if (bill) {
              const startPos = bill.position.clone();
              this.scene.remove(bill);
              const flyBill = this.createCashBillMesh();
              this.launchFlyingArc(flyBill, startPos, this.player.group, () => {});
            }

            window.SoundFX.playCash();
            this.spawnFloatingText(pPos.clone().add(new THREE.Vector3(0, 2.2, 0)), `+$${stepMoney}`);
            this.saveState();
            this.updateHUD(true);
            break;
          }
        }
      }

      // D) Invertir dinero en zonas bloqueadas con candado
      if (this.unlockSpendCooldown <= 0 && this.state.money > 0) {
        for (const [key, pad] of Object.entries(this.unlockPads)) {
          if (pPos.distanceTo(pad.pos) < 1.6) {
            this.unlockSpendCooldown = 0.055;
            const info = this.state.unlocks[key];
            const remaining = info.cost - info.paid;
            const step = Math.min(this.state.money, remaining, Math.max(1, Math.ceil(info.cost / 15)));

            this.state.money -= step;
            info.paid += step;

            // Billete volando del jugador al candado
            const flyBill = this.createCashBillMesh();
            this.launchFlyingArc(
              flyBill,
              pPos.clone().add(new THREE.Vector3(0, 1.1, 0)),
              pad.pos.clone().add(new THREE.Vector3(0, 0.4, 0)),
              () => {}
            );

            window.SoundFX.playUnlockTick();
            this.updatePadlockVisual(pad);

            if (info.paid >= info.cost) {
              info.unlocked = true;
              this.scene.remove(pad.group);
              delete this.unlockPads[key];
              this.spawnBurstParticles(pad.pos, 0x60a5fa, 18);
              window.SoundFX.playUnlockComplete();
              pad.onUnlock();
            }

            this.saveState();
            this.updateHUD();
            break;
          }
        }
      }
    }

    updateCounterLogic(counter, dt) {
      this.customerSpawnTimer -= dt;
      if (this.customerSpawnTimer <= 0 && counter.queue.length < 3) {
        this.customerSpawnTimer = 2.6 + Math.random() * 1.4;
        this.spawnCustomer(counter);
      }

      counter.queue.forEach((cust, idx) => {
        const slotPos = new THREE.Vector3(
          counter.queueStartPos.x + idx * 1.25,
          0.25,
          counter.queueStartPos.z
        );

        if (cust.state === 'APPROACHING') {
          const dir = slotPos.clone().sub(cust.group.position);
          if (dir.length() > 0.12) {
            dir.normalize();
            cust.group.position.addScaledVector(dir, dt * 4.4);
            cust.group.rotation.y = Math.atan2(dir.x, dir.z);
          } else {
            cust.group.position.copy(slotPos);
            cust.group.rotation.y = -Math.PI / 2;
            if (idx === 0) cust.state = 'BUYING';
          }
        } else if (cust.state === 'BUYING') {
          cust.buyTimer += dt;
          if (cust.buyTimer >= 0.42 && counter.stockedMeshes.length > 0 && cust.received < cust.wanted) {
            cust.buyTimer = 0;
            const prod = counter.stockedMeshes.pop();
            const startPos = prod.position.clone();
            this.scene.remove(prod);

            const fly = this.createProductMesh();
            this.launchFlyingArc(fly, startPos, cust.group, () => {});

            cust.received++;
            this.updateBubbleCount(cust.bubble, cust.wanted - cust.received);

            if (cust.received >= cust.wanted) {
              const earned = cust.wanted * this.getItemPrice();
              this.addCashToPad(counter, earned);
              this.state.sales += 1;
              this.saveState();
              this.updateHUD();
              cust.state = 'LEAVING';
            }
          }
        } else if (cust.state === 'LEAVING') {
          const exitPos = new THREE.Vector3(counter.queueStartPos.x + 8, 0.25, 6.2);
          const dir = exitPos.clone().sub(cust.group.position);
          if (dir.length() > 0.25) {
            dir.normalize();
            cust.group.position.addScaledVector(dir, dt * 5.2);
            cust.group.rotation.y = Math.atan2(dir.x, dir.z);
          } else {
            this.scene.remove(cust.group);
            cust.done = true;
          }
        }
      });

      counter.queue = counter.queue.filter((c) => !c.done);
      if (counter.queue.length > 0 && counter.queue[0].state === 'APPROACHING') {
        if (counter.queue[0].group.position.distanceTo(counter.queueStartPos) < 0.2) {
          counter.queue[0].state = 'BUYING';
        }
      }
    }

    updateDriveThruCars(dt) {
      if (!this.driveThru.unlocked) return;

      this.carSpawnTimer -= dt;
      if (this.carSpawnTimer <= 0 && this.cars.length === 0) {
        this.carSpawnTimer = 3.2;
        this.spawnCar();
      }

      this.cars.forEach((car) => {
        if (car.state === 'ARRIVING') {
          const targetX = this.driveThru.carStopPos.x;
          if (car.group.position.x < targetX) {
            const step = Math.min(targetX - car.group.position.x, dt * 8.5);
            car.group.position.x += step;
            car.wheels.forEach((w) => (w.rotation.z -= step * 2.4));
          } else {
            car.state = 'WAITING';
            if (!car.honked) {
              car.honked = true;
              window.SoundFX.playCarHorn();
            }
          }
        } else if (car.state === 'WAITING') {
          car.serviceTimer += dt;
          if (
            car.serviceTimer >= 0.38 &&
            this.driveThru.stockedMeshes.length > 0 &&
            car.received < car.wanted
          ) {
            car.serviceTimer = 0;
            const prod = this.driveThru.stockedMeshes.pop();
            const startPos = prod.position.clone();
            this.scene.remove(prod);

            const fly = this.createProductMesh();
            this.launchFlyingArc(fly, startPos, car.group, () => {});

            car.received++;
            this.updateBubbleCount(car.bubble, car.wanted - car.received);

            if (car.received >= car.wanted) {
              // Bonificación del 25% extra en Auto-Servicio
              const earned = Math.round(car.wanted * this.getItemPrice() * 1.25);
              this.addCashToPad(this.driveThru, earned);
              this.state.sales += 1;
              this.saveState();
              this.updateHUD();
              car.state = 'LEAVING';
            }
          }
        } else if (car.state === 'LEAVING') {
          const step = dt * 10.5;
          car.group.position.x += step;
          car.wheels.forEach((w) => (w.rotation.z -= step * 2.4));
          if (car.group.position.x > 26) {
            this.scene.remove(car.group);
            car.done = true;
          }
        }
      });

      this.cars = this.cars.filter((c) => !c.done);
    }

    updateHelperBot(dt) {
      const bot = this.helperBot;
      const targetPos =
        bot.state === 'TO_SUPPLY'
          ? this.supplyZone.pos.clone().add(new THREE.Vector3(-1.1, 0, 0.4))
          : this.mainCounter.stockPadPos.clone().add(new THREE.Vector3(-0.6, 0, -0.6));

      const dir = targetPos.clone().sub(bot.group.position);
      dir.y = 0;
      if (dir.length() > 0.25) {
        dir.normalize();
        bot.group.position.addScaledVector(dir, dt * 4.5);
        bot.group.rotation.y = Math.atan2(dir.x, dir.z);
      } else {
        bot.timer += dt;
        if (bot.state === 'TO_SUPPLY') {
          if (bot.timer >= 0.25 && bot.carriedMeshes.length < 4 && this.supplyItems.length > 0) {
            bot.timer = 0;
            const item = this.supplyItems.pop();
            this.scene.remove(item.mesh);
            const box = this.createProductMesh();
            box.position.y = bot.carriedMeshes.length * 0.25;
            bot.stackAnchor.add(box);
            bot.carriedMeshes.push(box);
          }
          if (bot.carriedMeshes.length >= 4 || (bot.carriedMeshes.length > 0 && this.supplyItems.length === 0)) {
            bot.state = 'TO_COUNTER';
          }
        } else if (bot.state === 'TO_COUNTER') {
          if (bot.timer >= 0.25 && bot.carriedMeshes.length > 0 && this.mainCounter.stockedMeshes.length < this.mainCounter.maxStock) {
            bot.timer = 0;
            const rem = bot.carriedMeshes.pop();
            bot.stackAnchor.remove(rem);

            const idx = this.mainCounter.stockedMeshes.length;
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const placed = this.createProductMesh();
            placed.position.set(
              this.mainCounter.counterPos.x + (col === 0 ? -0.34 : 0.34),
              1.48 + row * 0.25,
              this.mainCounter.counterPos.z + ((idx % 4) - 1.5) * 0.22
            );
            this.scene.add(placed);
            this.mainCounter.stockedMeshes.push(placed);
          }
          if (bot.carriedMeshes.length === 0) {
            bot.state = 'TO_SUPPLY';
          }
        }
      }
    }

    updateFlyingItems(dt) {
      this.flyingItems.forEach((f) => {
        f.progress += dt / f.duration;
        const t = Math.min(1, f.progress);
        const endPos = f.target.position ? f.target.position.clone().add(new THREE.Vector3(0, 1.0, 0)) : f.target;

        f.mesh.position.lerpVectors(f.start, endPos, t);
        f.mesh.position.y += Math.sin(t * Math.PI) * 1.45;
        f.mesh.rotation.y += dt * 8;

        if (t >= 1) {
          this.scene.remove(f.mesh);
          f.done = true;
          if (f.onComplete) f.onComplete();
        }
      });
      this.flyingItems = this.flyingItems.filter((f) => !f.done);
    }

    updateParticles(dt) {
      this.particles.forEach((p) => {
        p.life -= dt;
        p.vel.y -= 14 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += dt * 6;
        p.mesh.rotation.y += dt * 6;
        p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.5));
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
        }
      });
      this.particles = this.particles.filter((p) => p.life > 0);
    }

    updateCamera(dt) {
      this.zoomFactor += (this.targetZoom - this.zoomFactor) * Math.min(1, dt * 8);
      const portraitBoost = window.innerWidth < window.innerHeight ? 1.28 : 1.0;
      const desiredTarget = new THREE.Vector3(
        this.player.group.position.x * 0.55,
        0.5,
        this.player.group.position.z * 0.55 + 1.2
      );
      this.cameraLookTarget.lerp(desiredTarget, Math.min(1, dt * 5));

      const desiredCamPos = this.cameraLookTarget
        .clone()
        .addScaledVector(this.cameraOffset, this.zoomFactor * portraitBoost);

      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 5));
      this.camera.lookAt(this.cameraLookTarget);
    }

    /* =========================================================================
       12. INTERFAZ DE USUARIO (HUD, ZOOM, JOYSTICK Y EVENTOS)
       ========================================================================= */
    bindUI() {
      const startScreen = document.getElementById('start-screen');
      const pauseScreen = document.getElementById('pause-screen');
      const hud = document.getElementById('hud');
      const upgradesPanel = document.getElementById('upgrades-panel');

      document.getElementById('btn-start').addEventListener('click', () => {
        window.SoundFX.init();
        startScreen.classList.add('hidden');
        hud.classList.remove('hidden');
        this.isPlaying = true;
        this.showToast('📦 Recoge cajas del almacén y súrtelas en los mostradores');
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        this.isPaused = true;
        pauseScreen.classList.remove('hidden');
      });

      document.getElementById('btn-resume').addEventListener('click', () => {
        this.isPaused = false;
        pauseScreen.classList.add('hidden');
        this.clock.getDelta();
      });

      document.getElementById('btn-reset').addEventListener('click', () => {
        if (confirm('¿Seguro que quieres borrar tu progreso y empezar desde cero?')) {
          this.resetGame();
        }
      });

      // Sonido
      const btnMute = document.getElementById('btn-mute');
      btnMute.textContent = window.SoundFX.muted ? '🔇' : '🔊';
      btnMute.addEventListener('click', () => {
        const muted = window.SoundFX.toggleMute();
        btnMute.textContent = muted ? '🔇' : '🔊';
      });

      // Zoom botones y rueda
      document.getElementById('btn-zoom-in').addEventListener('click', () => {
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom - 0.14, 0.65, 1.55);
      });
      document.getElementById('btn-zoom-out').addEventListener('click', () => {
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + 0.14, 0.65, 1.55);
      });
      window.addEventListener(
        'wheel',
        (e) => {
          if (!this.isPlaying || this.isPaused) return;
          this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + e.deltaY * 0.0008, 0.65, 1.55);
        },
        { passive: true }
      );

      // Panel de mejoras
      document.getElementById('btn-upgrades').addEventListener('click', () => {
        upgradesPanel.classList.toggle('hidden');
        this.updateHUD();
      });
      document.getElementById('btn-close-upgrades').addEventListener('click', () => {
        upgradesPanel.classList.add('hidden');
      });

      document.getElementById('btn-upg-cap').addEventListener('click', () => this.buyUpgrade('capacity'));
      document.getElementById('btn-upg-spd').addEventListener('click', () => this.buyUpgrade('speed'));
      document.getElementById('btn-upg-prd').addEventListener('click', () => this.buyUpgrade('production'));
      document.getElementById('btn-upg-val').addEventListener('click', () => this.buyUpgrade('value'));

      // Teclado
      window.addEventListener('keydown', (e) => {
        this.keys[e.code] = true;
      });
      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Joystick táctil
      this.setupJoystick();

      // Redimensionado
      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });
    }

    setupJoystick() {
      const zone = document.getElementById('joystick-zone');
      const knob = document.getElementById('joystick-knob');
      const maxRadius = 36;

      const handleMove = (clientX, clientY) => {
        const rect = zone.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        let dx = clientX - centerX;
        let dy = clientY - centerY;
        const dist = Math.hypot(dx, dy);

        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }

        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.joystickVec.set(dx / maxRadius, dy / maxRadius);
      };

      const resetJoystick = () => {
        this.joystickActive = false;
        this.joystickVec.set(0, 0);
        knob.style.transform = 'translate(0px, 0px)';
      };

      zone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.joystickActive = true;
        const t = e.changedTouches[0];
        handleMove(t.clientX, t.clientY);
      }, { passive: false });

      zone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (!this.joystickActive) return;
        const t = e.changedTouches[0];
        handleMove(t.clientX, t.clientY);
      }, { passive: false });

      zone.addEventListener('touchend', resetJoystick);
      zone.addEventListener('touchcancel', resetJoystick);
    }

    buyUpgrade(type) {
      const cost = this.getUpgradeCost(type);
      if (this.state.money < cost) return;

      this.state.money -= cost;
      if (type === 'capacity') this.state.capacityLevel++;
      if (type === 'speed') this.state.speedLevel++;
      if (type === 'production') this.state.productionLevel++;
      if (type === 'value') this.state.valueLevel++;

      window.SoundFX.playUpgrade();
      this.spawnBurstParticles(this.player.group.position, 0xfacc15, 14);
      this.saveState();
      this.updateHUD(true);
    }

    updateHUD(popMoney = false) {
      const moneyEl = document.getElementById('ui-money');
      moneyEl.textContent = `$${this.state.money}`;
      if (popMoney) {
        const pill = moneyEl.parentElement;
        pill.classList.remove('pop');
        void pill.offsetWidth;
        pill.classList.add('pop');
      }

      document.getElementById('ui-stack').textContent = `${this.player.carriedMeshes.length} / ${this.getMaxCapacity()}`;
      document.getElementById('ui-sales').textContent = String(this.state.sales);

      // Actualizar botones de mejoras
      const upgrades = [
        {
          type: 'capacity',
          btn: 'btn-upg-cap',
          desc: 'upg-cap-desc',
          text: `Nv. ${this.state.capacityLevel} • Máx. ${this.getMaxCapacity()} cajas`
        },
        {
          type: 'speed',
          btn: 'btn-upg-spd',
          desc: 'upg-spd-desc',
          text: `Nv. ${this.state.speedLevel} • ${Math.round(100 + (this.state.speedLevel - 1) * 14)}%`
        },
        {
          type: 'production',
          btn: 'btn-upg-prd',
          desc: 'upg-prd-desc',
          text: `Nv. ${this.state.productionLevel} • ${(1 / this.getProductionInterval()).toFixed(1)} cajas/s`
        },
        {
          type: 'value',
          btn: 'btn-upg-val',
          desc: 'upg-val-desc',
          text: `Nv. ${this.state.valueLevel} • $${this.getItemPrice()} / caja`
        }
      ];

      upgrades.forEach((u) => {
        const cost = this.getUpgradeCost(u.type);
        const btn = document.getElementById(u.btn);
        document.getElementById(u.desc).textContent = u.text;
        btn.textContent = `$${cost}`;
        btn.disabled = this.state.money < cost;
      });
    }

    showToast(message) {
      const banner = document.getElementById('toast-banner');
      banner.textContent = message;
      banner.classList.remove('hidden');
      clearTimeout(this.toastTimeout);
      this.toastTimeout = setTimeout(() => {
        banner.classList.add('hidden');
      }, 4200);
    }

    animate() {
      requestAnimationFrame(this.animate);
      const dt = Math.min(0.05, this.clock.getDelta());
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.game = new TycoonGame();
  });
})();
