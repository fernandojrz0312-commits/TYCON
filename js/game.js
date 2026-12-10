/**
 * SuperMart LEGO Tycoon 3D
 * - Personajes y NPCs estilo minifigura LEGO con cara procedural en <canvas> y stud superior.
 * - Pilas de mercancía y bodega alineadas en cuadrícula ordenada.
 * - Contratación de personal + regla de "atención obligatoria para vender".
 * - Centro de gestión por pestañas (Jugador / Tienda / Personal) con comparativa Actual -> Siguiente.
 * - 10 Niveles de progresión con metas, recompensas y desbloqueos progresivos.
 */
(function () {
  'use strict';

  const SAVE_KEY = 'supermart_lego_tycoon_3d_v2';

  // Definición de los 10 niveles principales de progresión
  const LEVELS = [
    {
      level: 1,
      title: 'Apertura de Barrio',
      goalSales: 4,
      goalRevenue: 40,
      reward: 25,
      unlockText: 'Clientes con pedidos dobles y acceso a contratación'
    },
    {
      level: 2,
      title: 'Primeros Clientes Frecuentes',
      goalSales: 10,
      goalRevenue: 110,
      reward: 45,
      unlockText: 'Desbloquea el Auto-Servicio (Drive-Thru) en la calle'
    },
    {
      level: 3,
      title: 'Hora Pico en la Calle',
      goalSales: 18,
      goalRevenue: 240,
      reward: 70,
      unlockText: 'Cajero de Auto-Servicio disponible en Personal'
    },
    {
      level: 4,
      title: 'Equipo de Trabajo',
      goalSales: 28,
      goalRevenue: 430,
      reward: 100,
      unlockText: 'Desbloquea el Mostrador Gourmet / Panadería VIP'
    },
    {
      level: 5,
      title: 'Expansión Gourmet',
      goalSales: 42,
      goalRevenue: 720,
      reward: 140,
      unlockText: 'Cajero VIP y Reponedor Express disponibles'
    },
    {
      level: 6,
      title: 'Flota de Vehículos',
      goalSales: 60,
      goalRevenue: 1150,
      reward: 190,
      unlockText: 'Llegan vehículos deportivos y camionetas con pedidos grandes'
    },
    {
      level: 7,
      title: 'Logística Sincronizada',
      goalSales: 82,
      goalRevenue: 1750,
      reward: 250,
      unlockText: 'Clientes VIP con corona (+40% propina)'
    },
    {
      level: 8,
      title: 'Supermercado Regional',
      goalSales: 110,
      goalRevenue: 2550,
      reward: 340,
      unlockText: 'Mayor frecuencia de clientes y capacidad de fila'
    },
    {
      level: 9,
      title: 'Cadena Comercial',
      goalSales: 145,
      goalRevenue: 3600,
      reward: 460,
      unlockText: 'Bonificación de eficiencia global +25%'
    },
    {
      level: 10,
      title: 'Magnate SuperMart Empire',
      goalSales: 190,
      goalRevenue: 5000,
      reward: 750,
      unlockText: '¡Imperio completado! Modo Maestro infinito activo'
    }
  ];

  const DEFAULT_STATE = {
    money: 20,
    totalEarned: 0,
    sales: 0,
    currentLevel: 1,
    // Mejoras Jugador
    capacityLevel: 1,
    speedLevel: 1,
    serviceSpeedLevel: 1,
    // Mejoras Tienda
    productionLevel: 1,
    valueLevel: 1,
    trafficLevel: 1,
    // Mejoras Personal
    staffEfficiencyLevel: 1,
    // Desbloqueos de estaciones
    unlocks: {
      driveThru: { unlocked: false, cost: 65, paid: 0 },
      gourmetCounter: { unlocked: false, cost: 160, paid: 0 }
    },
    // Personal contratado (false / true)
    staff: {
      cashierMain: false,
      stocker1: false,
      cashierDriveThru: false,
      cashierGourmet: false,
      stocker2: false
    }
  };

  const COLORS = {
    sky: 0x8be0ff,
    grass: 0x7ed957,
    hill: 0xc9b496,
    treeTrunk: 0x8c5a3c,
    treeLeaf1: 0x58c447,
    treeLeaf2: 0x73dc58,
    floorBase: 0xe6c39c,
    floorTileAlt: 0xdeb78d,
    wallCoral: 0xe87b72,
    fenceBlue: 0x3b82f6,
    legoYellow: 0xffd500,
    meatCrate: 0xd9483b,
    meatTop: 0xff9a8b,
    gourmetCrate: 0xd97706,
    gourmetTop: 0xfde047,
    counterBlue: 0x3b9ae8,
    counterTop: 0x7bc4ff,
    counterGold: 0xf59e0b,
    counterGoldTop: 0xfef08a,
    cashGreen: 0x22c55e,
    cashBand: 0xf8fafc,
    roadGray: 0x64748b,
    roadLine: 0xf8fafc,
    padlockBlue: 0x60a5fa,
    padlockShackle: 0xe2e8f0
  };

  /**
   * Dibuja un rectángulo redondeado compatible con todos los navegadores.
   */
  function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  class TycoonGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.floatingLayer = document.getElementById('floating-layer');

      this.state = this.loadState();
      this.isPlaying = false;
      this.isPaused = false;
      this.activeTab = 'player';
      this.clock = new THREE.Clock();

      // Cámara isométrica
      this.zoomFactor = 1.0;
      this.targetZoom = 1.0;
      this.cameraOffset = new THREE.Vector3(-17, 23, 19);
      this.cameraLookTarget = new THREE.Vector3(0, 0, 1);

      // Entradas
      this.keys = {};
      this.joystickVec = new THREE.Vector2(0, 0);
      this.joystickActive = false;

      // Colecciones dinámicas
      this.supplyItems = [];
      this.flyingItems = [];
      this.particles = [];
      this.cars = [];
      this.unlockPads = {};
      this.employees = {};
      this.faceTextures = {};

      // Temporizadores
      this.spawnTimer = 0;
      this.pickupCooldown = 0;
      this.deliverCooldown = 0;
      this.cashCollectCooldown = 0;
      this.unlockSpendCooldown = 0;
      this.hrPadCooldown = 0;
      this.customerSpawnTimer = 1.2;
      this.carSpawnTimer = 2.0;
      this.needStaffAlertTimer = 0;

      this.initThree();
      this.buildWorld();
      this.buildPlayer();
      this.buildStations();
      this.buildUnlockZones();
      this.syncEmployeesFromState();
      this.bindUI();
      this.updateHUD();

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
            gourmetCounter: { ...DEFAULT_STATE.unlocks.gourmetCounter, ...(parsed.unlocks?.gourmetCounter || {}) }
          },
          staff: {
            ...DEFAULT_STATE.staff,
            ...(parsed.staff || {})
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
        // Ignorar si storage está restringido
      }
    }

    resetGame() {
      localStorage.removeItem(SAVE_KEY);
      window.location.reload();
    }

    /* =========================================================================
       2. CÁLCULOS DE ESTADÍSTICAS Y NIVELES
       ========================================================================= */
    getCurrentLevelSpec() {
      const lvl = this.state.currentLevel;
      if (lvl <= LEVELS.length) {
        return LEVELS[lvl - 1];
      }
      // Niveles maestro 11+
      const extra = lvl - LEVELS.length;
      return {
        level: lvl,
        title: `Imperio Maestro ${lvl}`,
        goalSales: 190 + extra * 55,
        goalRevenue: 5000 + extra * 1800,
        reward: 750 + extra * 250,
        unlockText: 'Bonificación continua de prestigio comercial'
      };
    }

    getMaxCapacity() {
      return 6 + (this.state.capacityLevel - 1) * 4;
    }

    getMoveSpeed() {
      return 7.6 * (1 + (this.state.speedLevel - 1) * 0.14);
    }

    getServiceInterval() {
      return Math.max(0.16, 0.44 * Math.pow(0.84, this.state.serviceSpeedLevel - 1));
    }

    getProductionInterval() {
      return Math.max(0.22, 0.72 * Math.pow(0.84, this.state.productionLevel - 1));
    }

    getItemPrice() {
      const levelBonus = this.state.currentLevel >= 9 ? 1.25 : 1.0;
      return Math.round((10 + (this.state.valueLevel - 1) * 5) * levelBonus);
    }

    getMaxQueueSize() {
      return Math.min(5, 3 + Math.floor((this.state.trafficLevel - 1) / 2));
    }

    getCustomerSpawnDelay() {
      return Math.max(1.1, 2.6 - (this.state.trafficLevel - 1) * 0.25);
    }

    getStaffSpeed() {
      return 4.6 * (1 + (this.state.staffEfficiencyLevel - 1) * 0.18);
    }

    getStaffCapacity() {
      return 4 + (this.state.staffEfficiencyLevel - 1) * 2;
    }

    getUpgradeCost(key) {
      const table = {
        capacity: { base: 25, mult: 1.55, lvl: this.state.capacityLevel },
        speed: { base: 30, mult: 1.6, lvl: this.state.speedLevel },
        serviceSpeed: { base: 35, mult: 1.65, lvl: this.state.serviceSpeedLevel },
        production: { base: 35, mult: 1.6, lvl: this.state.productionLevel },
        value: { base: 45, mult: 1.7, lvl: this.state.valueLevel },
        traffic: { base: 50, mult: 1.68, lvl: this.state.trafficLevel },
        staffEfficiency: { base: 65, mult: 1.75, lvl: this.state.staffEfficiencyLevel }
      };
      const cfg = table[key];
      return Math.round(cfg.base * Math.pow(cfg.mult, cfg.lvl - 1));
    }

    /* =========================================================================
       3. INICIALIZACIÓN DE THREE.JS E ILUMINACIÓN
       ========================================================================= */
    initThree() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(COLORS.sky);
      this.scene.fog = new THREE.Fog(COLORS.sky, 50, 98);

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

      const hemiLight = new THREE.HemisphereLight(0xfffdf7, 0x8cc070, 0.88);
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
       4. ENTORNO 3D Y BODEGA ORDENADA EN CUADRÍCULA
       ========================================================================= */
    buildWorld() {
      // Pradera
      const grass = new THREE.Mesh(
        new THREE.PlaneGeometry(140, 140),
        new THREE.MeshStandardMaterial({ color: COLORS.grass, roughness: 0.9 })
      );
      grass.rotation.x = -Math.PI / 2;
      grass.position.y = -0.05;
      grass.receiveShadow = true;
      this.scene.add(grass);

      // Plataforma de la tienda
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(19.4, 0.3, 16.4),
        new THREE.MeshStandardMaterial({ color: COLORS.floorBase, roughness: 0.8 })
      );
      floor.position.set(0, 0.1, -1);
      floor.receiveShadow = true;
      this.scene.add(floor);

      // Cuadrícula decorativa en el suelo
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

      // Muros perimetrales coral
      const wallMat = new THREE.MeshStandardMaterial({ color: COLORS.wallCoral, roughness: 0.65 });
      this.addWallBox(-9.7, 0.65, -1, 0.45, 1.1, 16.8, wallMat);
      this.addWallBox(9.7, 0.65, -1, 0.45, 1.1, 16.8, wallMat);
      this.addWallBox(0, 0.65, -9.2, 19.8, 1.1, 0.45, wallMat);
      this.addWallBox(0.5, 0.65, 7.1, 5.2, 1.1, 0.45, wallMat);

      // Valla azul que separa la bodega trasera del piso de ventas
      const fenceMat = new THREE.MeshStandardMaterial({ color: COLORS.fenceBlue, roughness: 0.55 });
      for (let x = -8.8; x <= 8.8; x += 0.9) {
        if (x > -5.6 && x < -3.0) continue;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.24), fenceMat);
        post.position.set(x, 0.85, -4.4);
        post.castShadow = true;
        post.receiveShadow = true;
        this.scene.add(post);
      }
      this.addWallBox(3.1, 1.15, -4.4, 12.0, 0.18, 0.18, fenceMat);
      this.addWallBox(3.1, 0.65, -4.4, 12.0, 0.18, 0.18, fenceMat);
      this.addWallBox(-7.3, 1.15, -4.4, 3.3, 0.18, 0.18, fenceMat);
      this.addWallBox(-7.3, 0.65, -4.4, 3.3, 0.18, 0.18, fenceMat);

      // Bodega trasera ordenada en estanterías y pallets en cuadrícula
      this.buildOrderedWarehouse();

      // Calle frontal para vehículos
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(80, 0.16, 4.8),
        new THREE.MeshStandardMaterial({ color: COLORS.roadGray, roughness: 0.88 })
      );
      road.position.set(0, 0.03, 10.7);
      road.receiveShadow = true;
      this.scene.add(road);

      const lineGeo = new THREE.PlaneGeometry(2.2, 0.24);
      const lineMat = new THREE.MeshStandardMaterial({ color: COLORS.roadLine, roughness: 0.6 });
      for (let x = -34; x <= 34; x += 4.5) {
        const line = new THREE.Mesh(lineGeo, lineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.12, 10.7);
        this.scene.add(line);
      }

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

    /**
     * Construye racks y pallets perfectamente alineados en cuadrícula en la bodega trasera,
     * eliminando los montones aleatorios desordenados.
     */
    buildOrderedWarehouse() {
      const palletMat = new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.8 });
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
      const boxRed = new THREE.MeshStandardMaterial({ color: COLORS.meatCrate, roughness: 0.5 });
      const boxGold = new THREE.MeshStandardMaterial({ color: COLORS.gourmetCrate, roughness: 0.5 });

      const palletPositions = [-7.2, -2.0, 1.8, 5.6];
      palletPositions.forEach((px, pIdx) => {
        const pallet = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 2.4), palletMat);
        pallet.position.set(px, 0.33, -6.8);
        pallet.castShadow = true;
        pallet.receiveShadow = true;
        this.scene.add(pallet);

        [
          [-1.3, -1.1],
          [1.3, -1.1],
          [-1.3, 1.1],
          [1.3, 1.1]
        ].forEach(([ox, oz]) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), rackMat);
          post.position.set(px + ox, 1.45, -6.8 + oz);
          post.castShadow = true;
          this.scene.add(post);
        });

        const levels = [0.42, 1.45];
        levels.forEach((ly, lvlIdx) => {
          if (lvlIdx === 1) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.1, 2.35), rackMat);
            shelf.position.set(px, ly - 0.06, -6.8);
            shelf.castShadow = true;
            this.scene.add(shelf);
          }

          for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 2; col++) {
              for (let stack = 0; stack < 2; stack++) {
                const mat = (pIdx + lvlIdx) % 2 === 0 ? boxRed : boxGold;
                const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.85), mat);
                crate.position.set(
                  px + (col === 0 ? -0.58 : 0.58),
                  ly + 0.18 + stack * 0.38,
                  -6.8 + (row === 0 ? -0.52 : 0.52)
                );
                crate.castShadow = true;
                crate.receiveShadow = true;
                this.scene.add(crate);
              }
            }
          }
        });
      });
    }

    buildDecorations() {
      const hillMat = new THREE.MeshStandardMaterial({ color: COLORS.hill, roughness: 0.85 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: COLORS.treeTrunk, roughness: 0.85 });
      const leafMat1 = new THREE.MeshStandardMaterial({ color: COLORS.treeLeaf1, roughness: 0.7 });
      const leafMat2 = new THREE.MeshStandardMaterial({ color: COLORS.treeLeaf2, roughness: 0.7 });

      const hills = [
        { x: -15.5, z: -6, r: 2.8, h: 3.5 },
        { x: -14.0, z: -2.5, r: 2.0, h: 2.3 },
        { x: 15.0, z: -5, r: 3.1, h: 3.8 },
        { x: 15.5, z: 3, r: 2.2, h: 2.4 }
      ];
      hills.forEach((h) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.72, h.r, h.h, 16), hillMat);
        mesh.position.set(h.x, h.h * 0.5 - 0.1, h.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      });

      const trees = [
        { x: -14.0, z: 2.5, s: 1.1 },
        { x: -17.0, z: 6.2, s: 0.9 },
        { x: -12.5, z: -10.5, s: 1.2 },
        { x: 13.5, z: -9.5, s: 1.15 },
        { x: 14.0, z: 6.5, s: 0.95 },
        { x: 18.0, z: 14.8, s: 1.1 },
        { x: -15.0, z: 15.2, s: 1.0 }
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
       5. GENERADOR DE MINIFIGURAS ESTILO LEGO (CARA EN <CANVAS> + STUD SUPERIOR)
       ========================================================================= */
    getLegoFaceTexture(variant = 'player') {
      if (this.faceTextures[variant]) return this.faceTextures[variant];

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');

      // Base amarillo clásico minifigura LEGO
      ctx.fillStyle = '#ffd500';
      ctx.fillRect(0, 0, 512, 256);

      // Centro de la cara (u = 0.5 -> x = 256)
      const cx = 256;
      const eyeY = 114;
      const eyeOffsetX = 36;

      // Cejas expresivas
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - eyeOffsetX - 16, eyeY - 26);
      ctx.quadraticCurveTo(cx - eyeOffsetX, eyeY - 34, cx - eyeOffsetX + 15, eyeY - 27);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + eyeOffsetX - 15, eyeY - 27);
      ctx.quadraticCurveTo(cx + eyeOffsetX, eyeY - 34, cx + eyeOffsetX + 16, eyeY - 26);
      ctx.stroke();

      // Ojos ovalados estilo LEGO con destello blanco
      [-1, 1].forEach((side) => {
        const ex = cx + side * eyeOffsetX;
        ctx.fillStyle = '#141414';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 13, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 4, eyeY - 5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Mejillas rosadas sutiles
      ctx.fillStyle = 'rgba(244, 63, 94, 0.24)';
      ctx.beginPath();
      ctx.ellipse(cx - 56, eyeY + 24, 12, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 56, eyeY + 24, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sonrisa clásica curva estilo LEGO
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (variant === 'vip') {
        ctx.fillStyle = '#ffffff';
        ctx.arc(cx, 146, 32, 0.12 * Math.PI, 0.88 * Math.PI, false);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.arc(cx, 142, 32, 0.16 * Math.PI, 0.84 * Math.PI, false);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.faceTextures[variant] = tex;
      return tex;
    }

    /**
     * Construye un personaje articulado estilo minifigura LEGO con cabeza cilíndrica,
     * stud superior, manos en C y extremidades animables.
     */
    createLegoCharacter({
      torsoColor = 0xef4444,
      legColor = 0x2563eb,
      hasApron = false,
      hatColor = null,
      hairColor = null,
      isVip = false,
      faceVariant = 'player'
    }) {
      const group = new THREE.Group();
      const bodyGroup = new THREE.Group();

      const yellowMat = new THREE.MeshStandardMaterial({ color: COLORS.legoYellow, roughness: 0.35 });
      const torsoMat = new THREE.MeshStandardMaterial({ color: torsoColor, roughness: 0.45 });
      const legMat = new THREE.MeshStandardMaterial({ color: legColor, roughness: 0.5 });

      // 1. Cadera + Piernas estilo bloque LEGO
      const hip = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.38), legMat);
      hip.position.y = 0.58;
      hip.castShadow = true;

      const legGeo = new THREE.BoxGeometry(0.28, 0.52, 0.34);
      legGeo.translate(0, -0.26, 0);

      const leftLeg = new THREE.Mesh(legGeo, legMat);
      leftLeg.position.set(-0.18, 0.54, 0);
      leftLeg.castShadow = true;

      const rightLeg = new THREE.Mesh(legGeo, legMat);
      rightLeg.position.set(0.18, 0.54, 0);
      rightLeg.castShadow = true;

      // 2. Torso trapezoidal LEGO
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.43, 0.68, 4),
        torsoMat
      );
      torso.rotation.y = Math.PI / 4;
      torso.scale.set(1.15, 1.0, 0.68);
      torso.position.y = 0.99;
      torso.castShadow = true;

      bodyGroup.add(hip, leftLeg, rightLeg, torso);

      if (hasApron) {
        const apron = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.56, 0.06),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
        );
        apron.position.set(0, 0.94, 0.21);
        bodyGroup.add(apron);
      }

      // 3. Brazos articulados + manos en C estilo LEGO
      const makeArm = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.44, 1.24, 0);

        const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.48, 12), torsoMat);
        armMesh.position.set(side * 0.04, -0.22, 0);
        armMesh.rotation.z = -side * 0.14;
        armMesh.castShadow = true;

        const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 10), yellowMat);
        wrist.position.set(side * 0.07, -0.47, 0);

        const hand = new THREE.Mesh(
          new THREE.TorusGeometry(0.105, 0.038, 10, 16, Math.PI * 1.45),
          yellowMat
        );
        hand.rotation.x = Math.PI / 2;
        hand.rotation.z = -Math.PI * 0.22;
        hand.position.set(side * 0.07, -0.55, 0.03);
        hand.castShadow = true;

        pivot.add(armMesh, wrist, hand);
        return pivot;
      };

      const leftArm = makeArm(-1);
      const rightArm = makeArm(1);
      bodyGroup.add(leftArm, rightArm);

      // 4. Cuello + Cabeza cilíndrica LEGO con cara procedural + Stud superior
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.12, 16), yellowMat);
      neck.position.y = 1.38;

      const faceTex = this.getLegoFaceTexture(faceVariant);
      const headMaterials = [
        new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.35 }),
        yellowMat,
        yellowMat
      ];
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.48, 24), headMaterials);
      head.position.y = 1.66;
      head.rotation.y = Math.PI;
      head.castShadow = true;

      // Stud clásico superior de LEGO
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.13, 18), yellowMat);
      stud.position.y = 1.95;
      stud.castShadow = true;

      bodyGroup.add(neck, head, stud);

      if (hatColor !== null) {
        const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.45 });
        const capDome = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.35, 0.15, 22),
          hatMat
        );
        capDome.position.y = 1.88;
        capDome.castShadow = true;

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.28), hatMat);
        visor.position.set(0, 1.83, 0.31);
        visor.castShadow = true;

        stud.position.y = 2.01;
        bodyGroup.add(capDome, visor);
      } else if (hairColor !== null) {
        const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.55 });
        const hairCap = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
          hairMat
        );
        hairCap.position.set(0, 1.73, -0.03);
        hairCap.castShadow = true;
        bodyGroup.add(hairCap);
      }

      if (isVip) {
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.2, 0.18, 8),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.3, roughness: 0.3 })
        );
        crown.position.y = 2.06;
        bodyGroup.add(crown);
      }

      group.add(bodyGroup);

      return {
        group,
        bodyGroup,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        head,
        stud
      };
    }

    buildPlayer() {
      const rig = this.createLegoCharacter({
        torsoColor: 0xef4444,
        legColor: 0x1d4ed8,
        hasApron: true,
        hatColor: 0xdc2626,
        faceVariant: 'player'
      });

      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.09, 0.58),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 })
      );
      tray.position.set(0, 0.72, -0.44);
      tray.castShadow = true;
      rig.bodyGroup.add(tray);

      const stackAnchor = new THREE.Group();
      stackAnchor.position.set(0, 0.8, -0.44);
      rig.bodyGroup.add(stackAnchor);

      this.player = {
        ...rig,
        stackAnchor,
        carriedMeshes: [],
        velocity: new THREE.Vector3(),
        smoothVel: new THREE.Vector3(),
        walkCycle: 0
      };

      this.player.group.position.set(-1.5, 0.25, -0.5);
      this.scene.add(this.player.group);
    }

    createProductMesh(type = 'standard') {
      const isGourmet = type === 'gourmet';
      const group = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.22, 0.44),
        new THREE.MeshStandardMaterial({
          color: isGourmet ? COLORS.gourmetCrate : COLORS.meatCrate,
          roughness: 0.45
        })
      );
      base.castShadow = true;
      base.receiveShadow = true;

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.055, 0.32),
        new THREE.MeshStandardMaterial({
          color: isGourmet ? COLORS.gourmetTop : COLORS.meatTop,
          roughness: 0.4
        })
      );
      top.position.y = 0.125;

      group.add(base, top);
      return group;
    }

    /* =========================================================================
       6. ESTACIONES DE TRABAJO, ATENCIÓN OBLIGATORIA Y ZONAS INTERACTIVAS
       ========================================================================= */
    buildStations() {
      // A) Cinta / Zona de Suministro en el almacén
      this.supplyZone = {
        pos: new THREE.Vector3(-4.3, 0.26, -2.5),
        radius: 1.65
      };

      const belt = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.35, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 })
      );
      belt.position.set(-4.3, 0.38, -4.1);
      belt.castShadow = true;
      belt.receiveShadow = true;
      this.scene.add(belt);

      this.supplyPad = this.createFloorZonePad(2.6, 2.3, '#22c55e', 'RECOGER');
      this.supplyPad.position.copy(this.supplyZone.pos);
      this.scene.add(this.supplyPad);

      // B) Estación física de Contratación (RR.HH.)
      this.hrZonePos = new THREE.Vector3(-7.6, 0.26, 1.6);
      this.hrPad = this.createFloorZonePad(2.1, 2.1, '#8b5cf6', 'PERSONAL');
      this.hrPad.position.copy(this.hrZonePos);
      this.scene.add(this.hrPad);

      const hrDesk = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 1.0, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.5 })
      );
      hrDesk.position.set(-8.8, 0.75, 1.6);
      hrDesk.castShadow = true;
      this.scene.add(hrDesk);

      // C) Mostrador Principal de Venta
      this.mainCounter = this.createSalesCounter({
        id: 'main',
        name: 'Mostrador 1',
        counterPos: new THREE.Vector3(5.6, 0.25, -0.8),
        stockPadPos: new THREE.Vector3(3.4, 0.26, -1.7),
        attendPadPos: new THREE.Vector3(3.4, 0.26, 0.3),
        queueStartPos: new THREE.Vector3(7.4, 0.25, -0.8),
        cashPadPos: new THREE.Vector3(5.6, 0.26, 2.3),
        maxStock: 16,
        unlocked: true,
        isGold: false,
        priceMultiplier: 1.0
      });

      for (let i = 0; i < 6; i++) {
        this.spawnSupplyBox();
      }
    }

    createSalesCounter({
      id,
      name,
      counterPos,
      stockPadPos,
      attendPadPos,
      queueStartPos,
      cashPadPos,
      maxStock,
      unlocked,
      isGold,
      priceMultiplier
    }) {
      const group = new THREE.Group();
      group.visible = unlocked;
      this.scene.add(group);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.05, 3.0),
        new THREE.MeshStandardMaterial({
          color: isGold ? COLORS.counterGold : COLORS.counterBlue,
          roughness: 0.48
        })
      );
      body.position.set(counterPos.x, 0.77, counterPos.z);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.14, 3.16),
        new THREE.MeshStandardMaterial({
          color: isGold ? COLORS.counterGoldTop : COLORS.counterTop,
          roughness: 0.42
        })
      );
      top.position.set(counterPos.x, 1.32, counterPos.z);
      top.castShadow = true;
      group.add(top);

      const register = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.42, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
      );
      register.position.set(counterPos.x, 1.56, attendPadPos.z);
      register.castShadow = true;
      group.add(register);

      const stockPad = this.createFloorZonePad(1.75, 1.65, '#3b82f6', 'SURTIR');
      stockPad.position.copy(stockPadPos);
      group.add(stockPad);

      const attendPad = this.createFloorZonePad(1.75, 1.65, '#f59e0b', 'ATENDER');
      attendPad.position.copy(attendPadPos);
      group.add(attendPad);

      const cashPad = this.createFloorZonePad(1.9, 1.9, '#22c55e', 'CAJA');
      cashPad.position.copy(cashPadPos);
      group.add(cashPad);

      const statusSign = this.createStatusBannerSprite();
      statusSign.sprite.position.set(counterPos.x, 2.75, attendPadPos.z);
      statusSign.sprite.visible = false;
      group.add(statusSign.sprite);

      return {
        id,
        name,
        group,
        counterPos,
        stockPadPos,
        attendPadPos,
        queueStartPos,
        cashPadPos,
        stockPad,
        attendPad,
        cashPad,
        statusSign,
        maxStock,
        unlocked,
        isGold,
        priceMultiplier,
        stockedMeshes: [],
        cashMeshes: [],
        pendingMoney: 0,
        queue: [],
        isAttended: false,
        lastStatusText: ''
      };
    }

    createStatusBannerSprite() {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 96;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
      sprite.scale.set(2.6, 0.78, 1);
      return { sprite, canvas, tex };
    }

    updateStationStatusBanner(station, text, bgColor, borderColor) {
      if (station.lastStatusText === text) return;
      station.lastStatusText = text;

      const ctx = station.statusSign.canvas.getContext('2d');
      ctx.clearRect(0, 0, 320, 96);

      ctx.fillStyle = bgColor;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 7;
      drawRoundRect(ctx, 8, 8, 304, 80, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 160, 49);

      station.statusSign.tex.needsUpdate = true;
    }

    createFloorZonePad(w, d, borderColor, labelText) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');

      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 16;

      drawRoundRect(ctx, 14, 14, 228, 228, 34);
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
       7. ZONAS DESBLOQUEABLES CON CANDADO 3D (AUTO-SERVICIO Y MOSTRADOR GOURMET)
       ========================================================================= */
    buildUnlockZones() {
      this.driveThru = {
        id: 'driveThru',
        name: 'Auto-Servicio',
        unlocked: this.state.unlocks.driveThru.unlocked,
        counterPos: new THREE.Vector3(-4.5, 0.25, 6.8),
        stockPadPos: new THREE.Vector3(-5.6, 0.26, 4.9),
        attendPadPos: new THREE.Vector3(-3.4, 0.26, 4.9),
        cashPadPos: new THREE.Vector3(-1.3, 0.26, 5.2),
        carStopPos: new THREE.Vector3(-4.5, 0.12, 9.8),
        group: new THREE.Group(),
        stockedMeshes: [],
        cashMeshes: [],
        pendingMoney: 0,
        maxStock: 16,
        isAttended: false,
        lastStatusText: ''
      };

      const dtBody = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.05, 1.35),
        new THREE.MeshStandardMaterial({ color: COLORS.counterBlue, roughness: 0.5 })
      );
      dtBody.position.set(this.driveThru.counterPos.x, 0.77, this.driveThru.counterPos.z);
      dtBody.castShadow = true;
      dtBody.receiveShadow = true;
      this.driveThru.group.add(dtBody);

      const dtTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.35, 0.14, 1.5),
        new THREE.MeshStandardMaterial({ color: COLORS.counterTop, roughness: 0.45 })
      );
      dtTop.position.set(this.driveThru.counterPos.x, 1.32, this.driveThru.counterPos.z);
      this.driveThru.group.add(dtTop);

      const dtStockPad = this.createFloorZonePad(1.75, 1.65, '#3b82f6', 'SURTIR');
      dtStockPad.position.copy(this.driveThru.stockPadPos);
      this.driveThru.group.add(dtStockPad);

      const dtAttendPad = this.createFloorZonePad(1.75, 1.65, '#f59e0b', 'ATENDER');
      dtAttendPad.position.copy(this.driveThru.attendPadPos);
      this.driveThru.group.add(dtAttendPad);

      const dtCashPad = this.createFloorZonePad(1.85, 1.85, '#22c55e', 'CAJA');
      dtCashPad.position.copy(this.driveThru.cashPadPos);
      this.driveThru.group.add(dtCashPad);

      this.driveThru.statusSign = this.createStatusBannerSprite();
      this.driveThru.statusSign.sprite.position.set(this.driveThru.counterPos.x, 2.75, this.driveThru.counterPos.z);
      this.driveThru.statusSign.sprite.visible = false;
      this.driveThru.group.add(this.driveThru.statusSign.sprite);

      this.driveThru.group.visible = this.driveThru.unlocked;
      this.scene.add(this.driveThru.group);

      if (!this.driveThru.unlocked) {
        this.createPadlockPad(
          'driveThru',
          new THREE.Vector3(-4.5, 0.27, 5.2),
          'AUTO-SERVICIO',
          () => this.unlockDriveThru()
        );
      }

      this.gourmetCounter = this.createSalesCounter({
        id: 'gourmet',
        name: 'Mostrador VIP',
        counterPos: new THREE.Vector3(0.8, 0.25, -2.5),
        stockPadPos: new THREE.Vector3(-1.1, 0.26, -3.2),
        attendPadPos: new THREE.Vector3(-1.1, 0.26, -1.4),
        queueStartPos: new THREE.Vector3(2.4, 0.25, -2.5),
        cashPadPos: new THREE.Vector3(0.8, 0.26, 0.4),
        maxStock: 18,
        unlocked: this.state.unlocks.gourmetCounter.unlocked,
        isGold: true,
        priceMultiplier: 1.65
      });

      if (!this.state.unlocks.gourmetCounter.unlocked) {
        this.createPadlockPad(
          'gourmetCounter',
          new THREE.Vector3(-0.3, 0.27, -2.2),
          'MOSTRADOR VIP',
          () => this.unlockGourmetCounter()
        );
      }
    }

    createPadlockPad(key, pos, title, onUnlockCallback) {
      const padGroup = new THREE.Group();
      padGroup.position.copy(pos);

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

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 12;
      drawRoundRect(ctx, 14, 14, 228, 228, 34);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(padObj.title, 128, 66);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText(`$${remaining}`, 128, 152);

      const pct = Math.min(1, info.paid / info.cost);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(42, 192, 172, 16);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(42, 192, 172 * pct, 16);

      padObj.tex.needsUpdate = true;
    }

    unlockDriveThru() {
      this.state.unlocks.driveThru.unlocked = true;
      this.state.unlocks.driveThru.paid = this.state.unlocks.driveThru.cost;
      this.driveThru.unlocked = true;
      this.driveThru.group.visible = true;
      if (this.unlockPads.driveThru) {
        this.scene.remove(this.unlockPads.driveThru.group);
        delete this.unlockPads.driveThru;
      }
      this.carSpawnTimer = 0.4;
      this.showToast('🚗 ¡Auto-Servicio abierto! Atiende en la ventanilla o contrata un cajero.');
    }

    unlockGourmetCounter() {
      this.state.unlocks.gourmetCounter.unlocked = true;
      this.state.unlocks.gourmetCounter.paid = this.state.unlocks.gourmetCounter.cost;
      this.gourmetCounter.unlocked = true;
      this.gourmetCounter.group.visible = true;
      if (this.unlockPads.gourmetCounter) {
        this.scene.remove(this.unlockPads.gourmetCounter.group);
        delete this.unlockPads.gourmetCounter;
      }
      this.showToast('🥐 ¡Mostrador VIP abierto! Paga +65% por cada venta.');
    }

    /* =========================================================================
       8. SISTEMA DE PERSONAL CONTRATADO CON IA Y ANIMACIÓN LEGO
       ========================================================================= */
    syncEmployeesFromState() {
      const specs = [
        {
          id: 'cashierMain',
          role: 'cashier',
          station: () => this.mainCounter,
          torsoColor: 0x16a34a,
          legColor: 0x1e293b,
          hatColor: 0x15803d,
          spawnPos: new THREE.Vector3(2.2, 0.25, 0.3)
        },
        {
          id: 'stocker1',
          role: 'stocker',
          torsoColor: 0xf97316,
          legColor: 0x1e3a8a,
          hatColor: 0xea580c,
          spawnPos: new THREE.Vector3(-6.0, 0.25, -2.0)
        },
        {
          id: 'cashierDriveThru',
          role: 'cashier',
          station: () => this.driveThru,
          torsoColor: 0x0284c7,
          legColor: 0x1e293b,
          hatColor: 0x0369a1,
          spawnPos: new THREE.Vector3(-3.4, 0.25, 3.6)
        },
        {
          id: 'cashierGourmet',
          role: 'cashier',
          station: () => this.gourmetCounter,
          torsoColor: 0xd97706,
          legColor: 0x1e293b,
          hatColor: 0xb45309,
          spawnPos: new THREE.Vector3(-2.3, 0.25, -1.4)
        },
        {
          id: 'stocker2',
          role: 'stocker',
          torsoColor: 0x7c3aed,
          legColor: 0x1e293b,
          hatColor: 0x6d28d9,
          spawnPos: new THREE.Vector3(-5.8, 0.25, 0.2)
        }
      ];

      specs.forEach((spec) => {
        if (this.state.staff[spec.id] && !this.employees[spec.id]) {
          const rig = this.createLegoCharacter({
            torsoColor: spec.torsoColor,
            legColor: spec.legColor,
            hatColor: spec.hatColor,
            faceVariant: 'player'
          });

          const stackAnchor = new THREE.Group();
          stackAnchor.position.set(0, 0.8, -0.44);
          rig.bodyGroup.add(stackAnchor);

          rig.group.position.copy(spec.spawnPos);
          this.scene.add(rig.group);

          this.employees[spec.id] = {
            ...spec,
            ...rig,
            stackAnchor,
            carriedMeshes: [],
            aiState: 'TO_SUPPLY',
            timer: 0,
            walkCycle: Math.random() * 4,
            atPost: false
          };
        }
      });
    }

    updateEmployees(dt) {
      const speed = this.getStaffSpeed();
      const cap = this.getStaffCapacity();

      Object.values(this.employees).forEach((emp) => {
        if (emp.role === 'cashier') {
          const station = emp.station();
          if (!station || !station.unlocked) return;

          const post = station.attendPadPos;
          const dir = post.clone().sub(emp.group.position);
          dir.y = 0;

          if (dir.length() > 0.16) {
            emp.atPost = false;
            dir.normalize();
            emp.group.position.addScaledVector(dir, dt * speed);
            emp.group.rotation.y = Math.atan2(dir.x, dir.z);
            this.animateLegoWalk(emp, dt, speed);
          } else {
            emp.atPost = true;
            emp.group.position.set(post.x, 0.25, post.z);
            const lookDir = station.counterPos.clone().sub(emp.group.position);
            emp.group.rotation.y = Math.atan2(lookDir.x, lookDir.z);
            this.animateLegoIdle(emp);
          }
        } else if (emp.role === 'stocker') {
          const candidates = [this.mainCounter];
          if (this.driveThru.unlocked) candidates.push(this.driveThru);
          if (this.gourmetCounter.unlocked) candidates.push(this.gourmetCounter);
          candidates.sort((a, b) => a.stockedMeshes.length - b.stockedMeshes.length);
          const targetStation = candidates[0];

          if (emp.aiState === 'TO_SUPPLY') {
            const target = this.supplyZone.pos.clone().add(new THREE.Vector3(-0.9, 0, 0.4));
            const dir = target.sub(emp.group.position);
            dir.y = 0;
            if (dir.length() > 0.25) {
              dir.normalize();
              emp.group.position.addScaledVector(dir, dt * speed);
              emp.group.rotation.y = Math.atan2(dir.x, dir.z);
              this.animateLegoWalk(emp, dt, speed);
            } else {
              this.animateLegoIdle(emp);
              emp.timer += dt;
              if (emp.timer >= 0.22 && emp.carriedMeshes.length < cap && this.supplyItems.length > 0) {
                emp.timer = 0;
                const item = this.supplyItems.pop();
                this.scene.remove(item.mesh);

                const box = this.createProductMesh('standard');
                const idx = emp.carriedMeshes.length;
                const col = idx % 2;
                const row = Math.floor(idx / 2);
                box.position.set(col === 0 ? -0.22 : 0.22, row * 0.24, 0);
                emp.stackAnchor.add(box);
                emp.carriedMeshes.push(box);
              }
              if (
                emp.carriedMeshes.length >= cap ||
                (emp.carriedMeshes.length > 0 && this.supplyItems.length === 0)
              ) {
                emp.aiState = 'TO_STATION';
              }
            }
          } else if (emp.aiState === 'TO_STATION') {
            if (!targetStation || targetStation.stockedMeshes.length >= targetStation.maxStock) {
              this.animateLegoIdle(emp);
              return;
            }
            const target = targetStation.stockPadPos.clone();
            const dir = target.sub(emp.group.position);
            dir.y = 0;
            if (dir.length() > 0.28) {
              dir.normalize();
              emp.group.position.addScaledVector(dir, dt * speed);
              emp.group.rotation.y = Math.atan2(dir.x, dir.z);
              this.animateLegoWalk(emp, dt, speed);
            } else {
              this.animateLegoIdle(emp);
              emp.timer += dt;
              if (
                emp.timer >= 0.2 &&
                emp.carriedMeshes.length > 0 &&
                targetStation.stockedMeshes.length < targetStation.maxStock
              ) {
                emp.timer = 0;
                const rem = emp.carriedMeshes.pop();
                emp.stackAnchor.remove(rem);
                this.placeProductOnCounter(targetStation, targetStation.isGold ? 'gourmet' : 'standard');
              }
              if (emp.carriedMeshes.length === 0) {
                emp.aiState = 'TO_SUPPLY';
              }
            }
          }
        }
      });
    }

    animateLegoWalk(rig, dt, speed) {
      rig.walkCycle += dt * speed * 2.2;
      const swing = Math.sin(rig.walkCycle) * 0.58;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.65;
      rig.rightArm.rotation.x = swing * 0.65;
      rig.bodyGroup.position.y = Math.abs(Math.cos(rig.walkCycle)) * 0.07;
    }

    animateLegoIdle(rig) {
      rig.leftLeg.rotation.x *= 0.8;
      rig.rightLeg.rotation.x *= 0.8;
      rig.leftArm.rotation.x = Math.sin(performance.now() * 0.005) * 0.08;
      rig.rightArm.rotation.x = -Math.sin(performance.now() * 0.005) * 0.08;
      rig.bodyGroup.position.y *= 0.8;
    }

    /* =========================================================================
       9. SUMINISTROS ORDENADOS, CLIENTES Y VEHÍCULOS
       ========================================================================= */
    spawnSupplyBox() {
      if (this.supplyItems.length >= 24) return;
      const idx = this.supplyItems.length;
      const col = idx % 2;
      const depth = Math.floor((idx % 4) / 2);
      const row = Math.floor(idx / 4);

      const mesh = this.createProductMesh('standard');
      const targetPos = new THREE.Vector3(
        this.supplyZone.pos.x + (col === 0 ? -0.42 : 0.42),
        this.supplyZone.pos.y + 0.14 + row * 0.24,
        this.supplyZone.pos.z + (depth === 0 ? -0.32 : 0.32)
      );
      mesh.position.copy(targetPos);
      mesh.scale.setScalar(0.1);
      this.scene.add(mesh);

      this.supplyItems.push({ mesh, targetPos, popProgress: 0 });
    }

    placeProductOnCounter(station, productType) {
      const idx = station.stockedMeshes.length;
      const col = idx % 2;
      const depthIdx = Math.floor((idx % 8) / 2);
      const row = Math.floor(idx / 8);

      let targetPos;
      if (station.id === 'driveThru') {
        targetPos = new THREE.Vector3(
          station.counterPos.x + (depthIdx - 1.5) * 0.68,
          1.48 + row * 0.24,
          station.counterPos.z + (col === 0 ? -0.26 : 0.26)
        );
      } else {
        targetPos = new THREE.Vector3(
          station.counterPos.x + (col === 0 ? -0.34 : 0.34),
          1.48 + row * 0.24,
          station.counterPos.z + (depthIdx - 1.5) * 0.56
        );
      }

      const placed = this.createProductMesh(productType);
      placed.position.copy(targetPos);
      this.scene.add(placed);
      station.stockedMeshes.push(placed);
      return placed;
    }

    createDemandBubble(text, isVip = false) {
      const canvas = document.createElement('canvas');
      canvas.width = 208;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = isVip ? '#fef9c3' : '#ffffff';
      ctx.strokeStyle = isVip ? '#eab308' : '#1e293b';
      ctx.lineWidth = 8;
      drawRoundRect(ctx, 12, 10, 184, 86, 26);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(90, 96);
      ctx.lineTo(104, 118);
      ctx.lineTo(118, 96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 104, 54);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
      sprite.scale.set(1.75, 1.1, 1);
      return { sprite, canvas, tex, isVip };
    }

    spawnCustomer(counter) {
      const maxQ = this.getMaxQueueSize();
      if (counter.queue.length >= maxQ) return;

      const isVip = this.state.currentLevel >= 7 && Math.random() < 0.28;
      const torsoColors = [0x3b82f6, 0xa855f7, 0xec4899, 0x14b8a6, 0xf97316];
      const hairColors = [0x3f2305, 0x111827, 0x92400e, 0xd97706];

      const rig = this.createLegoCharacter({
        torsoColor: isVip ? 0x7c3aed : torsoColors[Math.floor(Math.random() * torsoColors.length)],
        legColor: 0x334155,
        hairColor: hairColors[Math.floor(Math.random() * hairColors.length)],
        isVip,
        faceVariant: isVip ? 'vip' : 'player'
      });

      const maxOrder = this.state.currentLevel >= 2 ? 3 : 2;
      const wanted = 1 + Math.floor(Math.random() * maxOrder);
      const icon = counter.isGold ? '🥐' : '🥩';
      const bubble = this.createDemandBubble(`${icon} x${wanted}`, isVip);
      bubble.sprite.position.set(0, 2.55, 0);
      rig.group.add(bubble.sprite);

      rig.group.position.set(counter.queueStartPos.x + 5.5, 0.25, counter.queueStartPos.z + 3.2);
      this.scene.add(rig.group);

      counter.queue.push({
        ...rig,
        bubble,
        icon,
        isVip,
        wanted,
        received: 0,
        state: 'APPROACHING',
        buyTimer: 0,
        walkCycle: 0
      });
    }

    spawnCar() {
      if (!this.driveThru.unlocked || this.cars.length >= 2) return;

      const carGroup = new THREE.Group();
      const carColors = [0xfacc15, 0x38bdf8, 0xfb7185, 0x4ade80, 0xa78bfa];
      const bodyColor = carColors[Math.floor(Math.random() * carColors.length)];
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38 });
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

      const wheels = [];
      const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
      wheelGeo.rotateX(Math.PI / 2);
      [
        [-1.05, 0.38, 0.95],
        [1.05, 0.38, 0.95],
        [-1.05, 0.38, -0.95],
        [1.05, 0.38, -0.95]
      ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        w.castShadow = true;
        carGroup.add(w);
        wheels.push(w);
      });

      const maxOrder = this.state.currentLevel >= 6 ? 5 : 3;
      const wanted = 2 + Math.floor(Math.random() * (maxOrder - 1));
      const bubble = this.createDemandBubble(`🥩 x${wanted}`, false);
      bubble.sprite.position.set(0, 2.6, 0);
      carGroup.add(bubble.sprite);

      carGroup.position.set(-25, 0.12, 9.8);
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

    updateBubbleCount(bubbleObj, icon, remaining) {
      const ctx = bubbleObj.canvas.getContext('2d');
      ctx.clearRect(0, 0, 208, 128);

      ctx.fillStyle = bubbleObj.isVip ? '#fef9c3' : '#ffffff';
      ctx.strokeStyle = bubbleObj.isVip ? '#eab308' : '#1e293b';
      ctx.lineWidth = 8;
      drawRoundRect(ctx, 12, 10, 184, 86, 26);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(90, 96);
      ctx.lineTo(104, 118);
      ctx.lineTo(118, 96);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remaining > 0 ? `${icon} x${remaining}` : '✅', 104, 54);

      bubbleObj.tex.needsUpdate = true;
    }

    /* =========================================================================
       10. FAJOS DE DINERO 3D, PARTÍCULAS Y VUELOS EN ARCO
       ========================================================================= */
    addCashToPad(station, amount) {
      station.pendingMoney += amount;
      const billsToAdd = Math.max(1, Math.min(10, Math.round(amount / 5)));

      for (let i = 0; i < billsToAdd; i++) {
        if (station.cashMeshes.length >= 54) break;
        const idx = station.cashMeshes.length;
        const col = idx % 3;
        const row = Math.floor(idx / 3) % 3;
        const layer = Math.floor(idx / 9);

        const bill = this.createCashBillMesh();
        bill.position.set(
          station.cashPadPos.x + (col - 1) * 0.54,
          station.cashPadPos.y + 0.08 + layer * 0.13,
          station.cashPadPos.z + (row - 1) * 0.4
        );
        this.scene.add(bill);
        station.cashMeshes.push(bill);
      }
    }

    createCashBillMesh() {
      const group = new THREE.Group();
      const bill = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.1, 0.3),
        new THREE.MeshStandardMaterial({ color: COLORS.cashGreen, roughness: 0.45 })
      );
      bill.castShadow = true;

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.31),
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
        duration: 0.22,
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

      setTimeout(() => el.remove(), 1000);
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
          vel: new THREE.Vector3(Math.cos(angle) * speed, 4.2 + Math.random() * 3, Math.sin(angle) * speed),
          life: 0.68
        });
      }
    }

    /* =========================================================================
       11. BUCLE PRINCIPAL Y REGLA DE ATENCIÓN OBLIGATORIA PARA VENDER
       ========================================================================= */
    update(dt) {
      if (!this.isPlaying || this.isPaused) return;

      this.updatePlayerMovement(dt);

      // Producción de suministro en cinta
      this.spawnTimer += dt;
      if (this.spawnTimer >= this.getProductionInterval()) {
        this.spawnTimer = 0;
        this.spawnSupplyBox();
      }
      this.supplyItems.forEach((item) => {
        if (item.popProgress < 1) {
          item.popProgress = Math.min(1, item.popProgress + dt * 5.5);
          item.mesh.scale.setScalar(item.popProgress);
        }
      });

      // Actualizar personal contratado
      this.updateEmployees(dt);

      // Interacciones del jugador
      this.handlePlayerInteractions(dt);

      // Evaluar si cada estación tiene atención activa (Jugador en ATENDER o Cajero contratado en puesto)
      this.evaluateStationsAttendance();

      // Lógica de mostradores y Drive-Thru
      this.updateCounterLogic(this.mainCounter, dt);
      if (this.gourmetCounter.unlocked) {
        this.updateCounterLogic(this.gourmetCounter, dt);
      }
      this.updateDriveThruCars(dt);

      // Efectos visuales y cámara
      this.updateFlyingItems(dt);
      this.updateParticles(dt);
      Object.values(this.unlockPads).forEach((pad) => {
        pad.lock3D.rotation.y += dt * 1.5;
        pad.lock3D.position.y = 0.15 + Math.sin(performance.now() * 0.004) * 0.08;
      });

      this.updateCamera(dt);
    }

    /**
     * Regla obligatoria: verifica si hay alguien atendiendo cada estación
     * (el jugador parado en attendPadPos o el cajero asignado en su puesto).
     */
    evaluateStationsAttendance() {
      const pPos = this.player.group.position;

      const checkStation = (station, cashierId, hasWaitingCustomer) => {
        if (!station.unlocked) {
          station.isAttended = false;
          return;
        }
        const playerHere = pPos.distanceTo(station.attendPadPos) < 1.35;
        const emp = this.employees[cashierId];
        const staffHere = Boolean(emp && emp.atPost);

        station.isAttended = playerHere || staffHere;

        if (station.isAttended) {
          station.statusSign.sprite.visible = true;
          this.updateStationStatusBanner(station, '✅ ATENDIENDO', 'rgba(22, 163, 74, 0.92)', '#bbf7d0');
        } else if (hasWaitingCustomer) {
          station.statusSign.sprite.visible = true;
          this.updateStationStatusBanner(station, '⚠️ FALTA PERSONAL', 'rgba(220, 38, 38, 0.94)', '#fecaca');
        } else {
          station.statusSign.sprite.visible = false;
        }
      };

      const mainWaiting = this.mainCounter.queue.some((c) => c.state === 'BUYING');
      checkStation(this.mainCounter, 'cashierMain', mainWaiting);

      const gourmetWaiting = this.gourmetCounter.queue.some((c) => c.state === 'BUYING');
      checkStation(this.gourmetCounter, 'cashierGourmet', gourmetWaiting);

      const carWaiting = this.cars.some((c) => c.state === 'WAITING');
      checkStation(this.driveThru, 'cashierDriveThru', carWaiting);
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

      const moveDir = new THREE.Vector3(ix, 0, iz);
      if (moveDir.lengthSq() > 0.001) {
        moveDir.normalize();
        moveDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4);
      }

      const speed = this.getMoveSpeed();
      this.player.velocity.copy(moveDir).multiplyScalar(speed);
      this.player.smoothVel.lerp(this.player.velocity, Math.min(1, dt * 12));

      const nextPos = this.player.group.position.clone().addScaledVector(this.player.velocity, dt);
      nextPos.x = THREE.MathUtils.clamp(nextPos.x, -8.3, 8.3);
      nextPos.z = THREE.MathUtils.clamp(nextPos.z, -3.6, 5.8);
      this.player.group.position.copy(nextPos);

      const currentSpeed = this.player.velocity.length();
      if (currentSpeed > 0.15) {
        const targetAngle = Math.atan2(this.player.velocity.x, this.player.velocity.z);
        const diff = Math.atan2(
          Math.sin(targetAngle - this.player.group.rotation.y),
          Math.cos(targetAngle - this.player.group.rotation.y)
        );
        this.player.group.rotation.y += diff * Math.min(1, dt * 14);
        this.animateLegoWalk(this.player, dt, currentSpeed);
      } else {
        this.animateLegoIdle(this.player);
      }

      // Pilas alineadas en cuadrícula limpia en la espalda con leve balanceo físico
      const localVel = this.player.smoothVel
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.player.group.rotation.y);

      this.player.carriedMeshes.forEach((mesh, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bendFactor = Math.pow(row, 1.3) * 0.014;

        mesh.position.set(
          (col === 0 ? -0.23 : 0.23) - localVel.x * bendFactor,
          row * 0.24,
          -localVel.z * bendFactor
        );
        mesh.rotation.x = -localVel.z * bendFactor * 0.85;
        mesh.rotation.z = localVel.x * bendFactor * 0.85;
      });
    }

    handlePlayerInteractions(dt) {
      const pPos = this.player.group.position;
      this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
      this.deliverCooldown = Math.max(0, this.deliverCooldown - dt);
      this.cashCollectCooldown = Math.max(0, this.cashCollectCooldown - dt);
      this.unlockSpendCooldown = Math.max(0, this.unlockSpendCooldown - dt);
      this.hrPadCooldown = Math.max(0, this.hrPadCooldown - dt);

      // A) Recoger mercancía en cinta de suministro
      if (
        this.pickupCooldown <= 0 &&
        this.player.carriedMeshes.length < this.getMaxCapacity() &&
        this.supplyItems.length > 0 &&
        pPos.distanceTo(this.supplyZone.pos) < this.supplyZone.radius
      ) {
        this.pickupCooldown = 0.07;
        const item = this.supplyItems.pop();
        this.scene.remove(item.mesh);

        const carried = this.createProductMesh('standard');
        this.player.stackAnchor.add(carried);
        this.player.carriedMeshes.push(carried);

        window.SoundFX.playPickup(this.player.carriedMeshes.length);
        this.updateHUD();
      }

      // B) Abastecer mostradores (SURTIR)
      const stations = [this.mainCounter];
      if (this.gourmetCounter.unlocked) stations.push(this.gourmetCounter);
      if (this.driveThru.unlocked) stations.push(this.driveThru);

      if (this.deliverCooldown <= 0 && this.player.carriedMeshes.length > 0) {
        for (const station of stations) {
          if (
            station.stockedMeshes.length < station.maxStock &&
            pPos.distanceTo(station.stockPadPos) < 1.45
          ) {
            this.deliverCooldown = 0.075;
            const removed = this.player.carriedMeshes.pop();
            const startWorld = new THREE.Vector3();
            removed.getWorldPosition(startWorld);
            this.player.stackAnchor.remove(removed);

            const productType = station.isGold ? 'gourmet' : 'standard';
            const placed = this.placeProductOnCounter(station, productType);
            placed.visible = false;

            const flying = this.createProductMesh(productType);
            this.launchFlyingArc(flying, startWorld, placed.position, () => {
              placed.visible = true;
            });

            window.SoundFX.playDeliver();
            this.updateHUD();
            break;
          }
        }
      }

      // C) Recoger fajos de dinero 3D (CAJA)
      if (this.cashCollectCooldown <= 0) {
        for (const station of stations) {
          if (station.pendingMoney > 0 && pPos.distanceTo(station.cashPadPos) < 1.6) {
            this.cashCollectCooldown = 0.055;
            const stepMoney = Math.min(station.pendingMoney, Math.max(5, Math.ceil(station.pendingMoney / 4)));
            station.pendingMoney -= stepMoney;
            this.state.money += stepMoney;
            this.state.totalEarned += stepMoney;

            const bill = station.cashMeshes.pop();
            if (bill) {
              const startPos = bill.position.clone();
              this.scene.remove(bill);
              const flyBill = this.createCashBillMesh();
              this.launchFlyingArc(flyBill, startPos, this.player.group, () => {});
            }

            window.SoundFX.playCash();
            this.spawnFloatingText(pPos.clone().add(new THREE.Vector3(0, 2.35, 0)), `+$${stepMoney}`);
            this.checkLevelProgression();
            this.saveState();
            this.updateHUD(true);
            break;
          }
        }
      }

      // D) Desbloquear candados 3D en el mapa
      if (this.unlockSpendCooldown <= 0 && this.state.money > 0) {
        for (const [key, pad] of Object.entries(this.unlockPads)) {
          if (pPos.distanceTo(pad.pos) < 1.55) {
            this.unlockSpendCooldown = 0.05;
            const info = this.state.unlocks[key];
            const remaining = info.cost - info.paid;
            const step = Math.min(this.state.money, remaining, Math.max(2, Math.ceil(info.cost / 14)));

            this.state.money -= step;
            info.paid += step;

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

      // E) Estación física de RR.HH. / Personal en el suelo
      if (this.hrPadCooldown <= 0 && pPos.distanceTo(this.hrZonePos) < 1.35) {
        this.hrPadCooldown = 2.5;
        this.openManagementModal('staff');
      }
    }

    updateCounterLogic(counter, dt) {
      this.customerSpawnTimer -= dt;
      if (this.customerSpawnTimer <= 0 && counter.queue.length < this.getMaxQueueSize()) {
        this.customerSpawnTimer = this.getCustomerSpawnDelay();
        this.spawnCustomer(counter);
      }

      const serviceInterval = this.getServiceInterval();

      counter.queue.forEach((cust, idx) => {
        const slotPos = new THREE.Vector3(
          counter.queueStartPos.x + idx * 1.25,
          0.25,
          counter.queueStartPos.z
        );

        if (cust.state === 'APPROACHING') {
          const dir = slotPos.clone().sub(cust.group.position);
          if (dir.length() > 0.14) {
            dir.normalize();
            cust.group.position.addScaledVector(dir, dt * 4.5);
            cust.group.rotation.y = Math.atan2(dir.x, dir.z);
            this.animateLegoWalk(cust, dt, 4.5);
          } else {
            cust.group.position.copy(slotPos);
            cust.group.rotation.y = -Math.PI / 2;
            this.animateLegoIdle(cust);
            if (idx === 0) cust.state = 'BUYING';
          }
        } else if (cust.state === 'BUYING') {
          this.animateLegoIdle(cust);

          // REGLA OBLIGATORIA: No vende si nadie está atendiendo el mostrador
          if (!counter.isAttended) {
            this.needStaffAlertTimer -= dt;
            if (this.needStaffAlertTimer <= 0) {
              this.needStaffAlertTimer = 4.5;
              window.SoundFX.playNeedStaffAlert();
            }
            return;
          }

          cust.buyTimer += dt;
          if (cust.buyTimer >= serviceInterval && counter.stockedMeshes.length > 0 && cust.received < cust.wanted) {
            cust.buyTimer = 0;
            const prod = counter.stockedMeshes.pop();
            const startPos = prod.position.clone();
            this.scene.remove(prod);

            const fly = this.createProductMesh(counter.isGold ? 'gourmet' : 'standard');
            this.launchFlyingArc(fly, startPos, cust.group, () => {});
            window.SoundFX.playServeItem();

            cust.received++;
            this.updateBubbleCount(cust.bubble, cust.icon, cust.wanted - cust.received);

            if (cust.received >= cust.wanted) {
              const vipBonus = cust.isVip ? 1.4 : 1.0;
              const earned = Math.round(cust.wanted * this.getItemPrice() * counter.priceMultiplier * vipBonus);
              this.addCashToPad(counter, earned);
              this.state.sales += 1;
              this.checkLevelProgression();
              this.saveState();
              this.updateHUD();
              cust.state = 'LEAVING';
            }
          }
        } else if (cust.state === 'LEAVING') {
          const exitPos = new THREE.Vector3(counter.queueStartPos.x + 8.5, 0.25, 6.2);
          const dir = exitPos.clone().sub(cust.group.position);
          if (dir.length() > 0.25) {
            dir.normalize();
            cust.group.position.addScaledVector(dir, dt * 5.2);
            cust.group.rotation.y = Math.atan2(dir.x, dir.z);
            this.animateLegoWalk(cust, dt, 5.2);
          } else {
            this.scene.remove(cust.group);
            cust.done = true;
          }
        }
      });

      counter.queue = counter.queue.filter((c) => !c.done);
      if (counter.queue.length > 0 && counter.queue[0].state === 'APPROACHING') {
        if (counter.queue[0].group.position.distanceTo(counter.queueStartPos) < 0.25) {
          counter.queue[0].state = 'BUYING';
        }
      }
    }

    updateDriveThruCars(dt) {
      if (!this.driveThru.unlocked) return;

      this.carSpawnTimer -= dt;
      if (this.carSpawnTimer <= 0 && this.cars.length === 0) {
        this.carSpawnTimer = Math.max(1.8, 3.4 - (this.state.trafficLevel - 1) * 0.25);
        this.spawnCar();
      }

      const serviceInterval = this.getServiceInterval();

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
          // REGLA OBLIGATORIA: No despacha vehículos si nadie atiende el Auto-Servicio
          if (!this.driveThru.isAttended) return;

          car.serviceTimer += dt;
          if (
            car.serviceTimer >= serviceInterval &&
            this.driveThru.stockedMeshes.length > 0 &&
            car.received < car.wanted
          ) {
            car.serviceTimer = 0;
            const prod = this.driveThru.stockedMeshes.pop();
            const startPos = prod.position.clone();
            this.scene.remove(prod);

            const fly = this.createProductMesh('standard');
            this.launchFlyingArc(fly, startPos, car.group, () => {});
            window.SoundFX.playServeItem();

            car.received++;
            this.updateBubbleCount(car.bubble, '🥩', car.wanted - car.received);

            if (car.received >= car.wanted) {
              const earned = Math.round(car.wanted * this.getItemPrice() * 1.3);
              this.addCashToPad(this.driveThru, earned);
              this.state.sales += 1;
              this.checkLevelProgression();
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

    /* =========================================================================
       12. PROGRESIÓN DE 10 NIVELES Y MODAL DE SUBIDA DE NIVEL
       ========================================================================= */
    checkLevelProgression() {
      const spec = this.getCurrentLevelSpec();
      if (this.state.sales >= spec.goalSales && this.state.totalEarned >= spec.goalRevenue) {
        const reward = spec.reward;
        this.state.currentLevel += 1;
        this.state.money += reward;
        this.state.totalEarned += reward;

        const nextSpec = this.getCurrentLevelSpec();
        this.saveState();
        this.updateHUD(true);

        window.SoundFX.playLevelUp();
        this.spawnBurstParticles(this.player.group.position, 0xfacc15, 24);

        this.isPaused = true;
        document.getElementById('lvlup-heading').textContent = `¡Subiste al Nivel ${this.state.currentLevel}!`;
        document.getElementById('lvlup-title').textContent = nextSpec.title;
        document.getElementById('lvlup-bonus').textContent = `+$${reward}`;
        document.getElementById('lvlup-unlock').textContent = spec.unlockText;
        document.getElementById('levelup-screen').classList.remove('hidden');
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
       13. CENTRO DE GESTIÓN REDISEÑADO (PESTAÑAS: JUGADOR / TIENDA / PERSONAL)
       ========================================================================= */
    openManagementModal(tab = null) {
      if (tab) this.activeTab = tab;
      const modal = document.getElementById('management-modal');
      modal.classList.remove('hidden');
      document.querySelectorAll('.tab-btn').forEach((b) => {
        const isCurrent = b.dataset.tab === this.activeTab;
        b.classList.toggle('active', isCurrent);
        b.setAttribute('aria-selected', String(isCurrent));
      });
      this.renderManagementTab();
    }

    renderManagementTab() {
      const container = document.getElementById('tab-content');
      container.innerHTML = '';

      let items = [];

      if (this.activeTab === 'player') {
        const curCap = this.getMaxCapacity();
        const curSpd = Math.round(100 + (this.state.speedLevel - 1) * 14);
        const curSrv = (1 / this.getServiceInterval()).toFixed(1);

        items = [
          {
            title: '🎒 Capacidad de Pila',
            badge: `Nv. ${this.state.capacityLevel}`,
            desc: 'Aumenta cuántas cajas puedes apilar en tu espalda.',
            current: `${curCap} cajas`,
            next: `${curCap + 4} cajas`,
            cost: this.getUpgradeCost('capacity'),
            onBuy: () => {
              this.state.capacityLevel++;
            }
          },
          {
            title: '👟 Velocidad de Movimiento',
            badge: `Nv. ${this.state.speedLevel}`,
            desc: 'Corre más rápido entre el almacén, mostradores y cajas.',
            current: `${curSpd}%`,
            next: `${curSpd + 14}%`,
            cost: this.getUpgradeCost('speed'),
            onBuy: () => {
              this.state.speedLevel++;
            }
          },
          {
            title: '⚡ Rapidez de Atención',
            badge: `Nv. ${this.state.serviceSpeedLevel}`,
            desc: 'Despacha pedidos a clientes y vehículos mucho más rápido.',
            current: `${curSrv} ud/s`,
            next: `${(1 / Math.max(0.16, 0.44 * Math.pow(0.84, this.state.serviceSpeedLevel))).toFixed(1)} ud/s`,
            cost: this.getUpgradeCost('serviceSpeed'),
            onBuy: () => {
              this.state.serviceSpeedLevel++;
            }
          }
        ];
      } else if (this.activeTab === 'store') {
        const curProd = (1 / this.getProductionInterval()).toFixed(1);
        const curPrice = this.getItemPrice();
        const curQ = this.getMaxQueueSize();

        items = [
          {
            title: '🏭 Producción de Almacén',
            badge: `Nv. ${this.state.productionLevel}`,
            desc: 'Acelera la llegada de paquetes a la cinta de suministro.',
            current: `${curProd} cajas/s`,
            next: `${(1 / Math.max(0.22, 0.72 * Math.pow(0.84, this.state.productionLevel))).toFixed(1)} cajas/s`,
            cost: this.getUpgradeCost('production'),
            onBuy: () => {
              this.state.productionLevel++;
            }
          },
          {
            title: '💎 Valor de Mercancía',
            badge: `Nv. ${this.state.valueLevel}`,
            desc: 'Incrementa el precio base de cada caja vendida.',
            current: `$${curPrice} / caja`,
            next: `$${curPrice + 5} / caja`,
            cost: this.getUpgradeCost('value'),
            onBuy: () => {
              this.state.valueLevel++;
            }
          },
          {
            title: '👥 Capacidad y Flujo de Clientes',
            badge: `Nv. ${this.state.trafficLevel}`,
            desc: 'Amplía la fila máxima y atrae clientes con mayor frecuencia.',
            current: `Fila máx. ${curQ}`,
            next: `Fila máx. ${Math.min(5, 3 + Math.floor(this.state.trafficLevel / 2))}`,
            cost: this.getUpgradeCost('traffic'),
            onBuy: () => {
              this.state.trafficLevel++;
            }
          },
          {
            title: '🚗 Estación Auto-Servicio',
            badge: this.driveThru.unlocked ? 'Activa' : 'Bloqueada',
            badgeClass: this.driveThru.unlocked ? 'hired' : '',
            desc: 'Ventanilla exterior para vehículos con +30% de ingreso.',
            current: this.driveThru.unlocked ? 'Abierta' : 'Cerrada',
            next: 'Desbloqueada',
            cost: Math.max(0, this.state.unlocks.driveThru.cost - this.state.unlocks.driveThru.paid),
            maxed: this.driveThru.unlocked,
            onBuy: () => this.unlockDriveThru()
          },
          {
            title: '🥐 Mostrador Gourmet VIP',
            badge: this.gourmetCounter.unlocked ? 'Activa' : 'Bloqueada',
            badgeClass: this.gourmetCounter.unlocked ? 'hired' : '',
            desc: 'Segundo mostrador de productos dorados con +65% de valor.',
            current: this.gourmetCounter.unlocked ? 'Abierto' : 'Cerrado',
            next: 'Desbloqueado',
            cost: Math.max(0, this.state.unlocks.gourmetCounter.cost - this.state.unlocks.gourmetCounter.paid),
            maxed: this.gourmetCounter.unlocked,
            onBuy: () => this.unlockGourmetCounter()
          }
        ];
      } else if (this.activeTab === 'staff') {
        const curEffSpd = Math.round(100 + (this.state.staffEfficiencyLevel - 1) * 18);
        const curEffCap = this.getStaffCapacity();

        items = [
          {
            title: '🧑‍💼 Cajero Mostrador 1',
            badge: this.state.staff.cashierMain ? 'Contratado' : 'Disponible',
            badgeClass: this.state.staff.cashierMain ? 'hired' : '',
            desc: 'Atiende permanentemente el Mostrador Principal.',
            current: this.state.staff.cashierMain ? 'En puesto' : 'Sin cajero',
            next: 'Atención 24/7',
            cost: 45,
            isHire: true,
            maxed: this.state.staff.cashierMain,
            onBuy: () => {
              this.state.staff.cashierMain = true;
              this.syncEmployeesFromState();
            }
          },
          {
            title: '📦 Reponedor de Almacén',
            badge: this.state.staff.stocker1 ? 'Contratado' : 'Disponible',
            badgeClass: this.state.staff.stocker1 ? 'hired' : '',
            desc: 'Transporta cajas del almacén a los mostradores automáticamente.',
            current: this.state.staff.stocker1 ? 'Activo' : 'Sin reponedor',
            next: 'Surtido auto',
            cost: 70,
            isHire: true,
            maxed: this.state.staff.stocker1,
            onBuy: () => {
              this.state.staff.stocker1 = true;
              this.syncEmployeesFromState();
            }
          },
          {
            title: '🚗 Cajero Auto-Servicio',
            badge: this.state.staff.cashierDriveThru ? 'Contratado' : 'Disponible',
            badgeClass: this.state.staff.cashierDriveThru ? 'hired' : '',
            desc: 'Atiende los vehículos de la calle (requiere Auto-Servicio).',
            current: this.state.staff.cashierDriveThru ? 'En ventanilla' : 'Sin cajero',
            next: 'Atención auto',
            cost: 95,
            isHire: true,
            maxed: this.state.staff.cashierDriveThru,
            lockedReason: !this.driveThru.unlocked ? 'Abre Auto-Servicio' : null,
            onBuy: () => {
              this.state.staff.cashierDriveThru = true;
              this.syncEmployeesFromState();
            }
          },
          {
            title: '🥐 Cajero Mostrador VIP',
            badge: this.state.staff.cashierGourmet ? 'Contratado' : 'Disponible',
            badgeClass: this.state.staff.cashierGourmet ? 'hired' : '',
            desc: 'Atiende el Mostrador Gourmet VIP automáticamente.',
            current: this.state.staff.cashierGourmet ? 'En puesto' : 'Sin cajero',
            next: 'Atención VIP',
            cost: 135,
            isHire: true,
            maxed: this.state.staff.cashierGourmet,
            lockedReason: !this.gourmetCounter.unlocked ? 'Abre Mostrador VIP' : null,
            onBuy: () => {
              this.state.staff.cashierGourmet = true;
              this.syncEmployeesFromState();
            }
          },
          {
            title: '⚡ Reponedor Express',
            badge: this.state.staff.stocker2 ? 'Contratado' : 'Disponible',
            badgeClass: this.state.staff.stocker2 ? 'hired' : '',
            desc: 'Segundo empleado logístico para mantener todos los estantes llenos.',
            current: this.state.staff.stocker2 ? 'Activo' : 'Sin refuerzo',
            next: 'Doble logística',
            cost: 175,
            isHire: true,
            maxed: this.state.staff.stocker2,
            onBuy: () => {
              this.state.staff.stocker2 = true;
              this.syncEmployeesFromState();
            }
          },
          {
            title: '🎓 Capacitación de Personal',
            badge: `Nv. ${this.state.staffEfficiencyLevel}`,
            desc: 'Aumenta la velocidad y capacidad de carga de todos tus empleados.',
            current: `${curEffSpd}% • ${curEffCap} cajas`,
            next: `${curEffSpd + 18}% • ${curEffCap + 2} cajas`,
            cost: this.getUpgradeCost('staffEfficiency'),
            onBuy: () => {
              this.state.staffEfficiencyLevel++;
            }
          }
        ];
      }

      items.forEach((item) => {
        const card = document.createElement('div');
        card.className = `upgrade-card ${item.isHire && !item.maxed ? 'highlight' : ''}`;

        const info = document.createElement('div');
        info.className = 'upgrade-info';

        const titleRow = document.createElement('div');
        titleRow.className = 'upgrade-title-row';

        const titleEl = document.createElement('span');
        titleEl.className = 'upgrade-title';
        titleEl.textContent = item.title;

        const chip = document.createElement('span');
        chip.className = `lvl-chip ${item.badgeClass || ''}`;
        chip.textContent = item.badge;

        titleRow.append(titleEl, chip);

        const descEl = document.createElement('span');
        descEl.className = 'upgrade-desc';
        descEl.textContent = item.desc;

        const diffEl = document.createElement('div');
        diffEl.className = 'upgrade-diff';
        if (item.maxed) {
          diffEl.innerHTML = `<span class="diff-next">✔ ${item.current}</span>`;
        } else {
          diffEl.innerHTML = `<span>${item.current}</span> <span>→</span> <span class="diff-next">${item.next}</span>`;
        }

        info.append(titleRow, descEl, diffEl);

        const btn = document.createElement('button');
        btn.className = `buy-btn ${item.isHire ? 'hire-btn' : ''} ${item.maxed ? 'maxed' : ''}`;

        if (item.maxed) {
          btn.textContent = 'Activo';
          btn.disabled = true;
        } else if (item.lockedReason) {
          btn.textContent = item.lockedReason;
          btn.disabled = true;
          btn.style.fontSize = '0.72rem';
        } else {
          btn.textContent = item.isHire ? `Contratar $${item.cost}` : `$${item.cost}`;
          btn.disabled = this.state.money < item.cost;
          btn.addEventListener('click', () => {
            if (this.state.money < item.cost) return;
            this.state.money -= item.cost;
            item.onBuy();
            if (item.isHire) {
              window.SoundFX.playHire();
              this.showToast(`👷 ¡Nuevo empleado contratado!`);
            } else {
              window.SoundFX.playUpgrade();
            }
            this.spawnBurstParticles(this.player.group.position, 0xfacc15, 14);
            this.saveState();
            this.updateHUD(true);
            this.renderManagementTab();
          });
        }

        card.append(info, btn);
        container.appendChild(card);
      });
    }

    /* =========================================================================
       14. EVENTOS DE INTERFAZ, JOYSTICK Y ACTUALIZACIÓN DEL HUD
       ========================================================================= */
    bindUI() {
      const startScreen = document.getElementById('start-screen');
      const pauseScreen = document.getElementById('pause-screen');
      const levelupScreen = document.getElementById('levelup-screen');
      const hud = document.getElementById('hud');
      const managementModal = document.getElementById('management-modal');

      document.getElementById('btn-start').addEventListener('click', () => {
        window.SoundFX.init();
        startScreen.classList.add('hidden');
        hud.classList.remove('hidden');
        this.isPlaying = true;
        this.showToast('📦 Recoge cajas, surte el mostrador y párate en ATENDER para vender');
      });

      document.getElementById('btn-continue-level').addEventListener('click', () => {
        levelupScreen.classList.add('hidden');
        this.isPaused = false;
        this.clock.getDelta();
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
        if (confirm('¿Seguro que quieres reiniciar todo tu progreso desde el Nivel 1?')) {
          this.resetGame();
        }
      });

      // Botones del Centro de Gestión
      document.getElementById('btn-upgrades').addEventListener('click', () => {
        if (!managementModal.classList.contains('hidden') && this.activeTab === 'player') {
          managementModal.classList.add('hidden');
        } else {
          this.openManagementModal('player');
        }
      });

      document.getElementById('btn-staff').addEventListener('click', () => {
        if (!managementModal.classList.contains('hidden') && this.activeTab === 'staff') {
          managementModal.classList.add('hidden');
        } else {
          this.openManagementModal('staff');
        }
      });

      document.getElementById('btn-close-management').addEventListener('click', () => {
        managementModal.classList.add('hidden');
      });

      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.openManagementModal(btn.dataset.tab);
        });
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

      // Teclado
      window.addEventListener('keydown', (e) => {
        this.keys[e.code] = true;
      });
      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      this.setupJoystick();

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

      zone.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          this.joystickActive = true;
          const t = e.changedTouches[0];
          handleMove(t.clientX, t.clientY);
        },
        { passive: false }
      );

      zone.addEventListener(
        'touchmove',
        (e) => {
          e.preventDefault();
          if (!this.joystickActive) return;
          const t = e.changedTouches[0];
          handleMove(t.clientX, t.clientY);
        },
        { passive: false }
      );

      zone.addEventListener('touchend', resetJoystick);
      zone.addEventListener('touchcancel', resetJoystick);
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

      const hiredCount = Object.values(this.state.staff).filter(Boolean).length;
      document.getElementById('ui-staff').textContent = `${hiredCount} / 5`;
      document.getElementById('ui-sales').textContent = String(this.state.sales);

      // Barra de Nivel y Metas
      const spec = this.getCurrentLevelSpec();
      document.getElementById('ui-level-badge').textContent = `NV. ${spec.level}`;
      document.getElementById('ui-level-title').textContent = spec.title;

      const salesPct = Math.min(1, this.state.sales / spec.goalSales);
      const revPct = Math.min(1, this.state.totalEarned / spec.goalRevenue);
      const avgPct = Math.round(((salesPct + revPct) / 2) * 100);
      document.getElementById('ui-level-bar').style.width = `${avgPct}%`;
      document.getElementById('ui-level-goal').textContent =
        `Ventas: ${this.state.sales}/${spec.goalSales} • Ingresos: $${this.state.totalEarned}/$${spec.goalRevenue}`;

      // Refrescar panel de gestión si está abierto
      if (!document.getElementById('management-modal').classList.contains('hidden')) {
        this.renderManagementTab();
      }
    }

    showToast(message) {
      const banner = document.getElementById('toast-banner');
      banner.textContent = message;
      banner.classList.remove('hidden');
      clearTimeout(this.toastTimeout);
      this.toastTimeout = setTimeout(() => {
        banner.classList.add('hidden');
      }, 4500);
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
