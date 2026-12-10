import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { createDiegeticPadTexture } from './textures.js';
import {
  PRODUCT_LINES,
  createLegoMinifig,
  animateLegoMinifig,
  createProductBoxMesh,
  createLegoCar,
  createCashPileMesh
} from './models.js';
import {
  BUSINESS_STAGES,
  DIEGETIC_PADS,
  getPadCost,
  buildContinuousWorld
} from './world.js';

const SAVE_KEY = 'supermart_lego_tycoon_v2_save';

class SuperMartGame {
  constructor() {
    this.sound = new SoundEngine();
    this.paused = false;

    // Estado persistente de la partida
    this.state = this.loadState();

    // Escena, Cámara y Renderer Three.js
    this.container = document.getElementById('game-container');
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x93c5fd);
    this.scene.fog = new THREE.FogExp2(0x93c5fd, 0.009);

    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      160
    );
    this.zoomLevel = 1.0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.setupLights();

    // Mundo continuo
    this.world = buildContinuousWorld(this.scene);

    // Inventario vivo de estantes y mostradores
    this.shelfStock = {
      grocery: 4,
      fruits: 0,
      dairy: 0,
      meat: 0,
      bakery: 0
    };
    this.shelfTimers = { grocery: 0, fruits: 0, dairy: 0, meat: 0, bakery: 0 };

    this.stations = {
      counter1: {
        id: 'counter1',
        type: 'counter',
        stock: ['grocery', 'grocery'],
        maxStock: 10,
        servicePos: new THREE.Vector3(-3.4, 0, -0.65),
        dropPos: new THREE.Vector3(-3.4, 0, -0.65),
        cashPos: new THREE.Vector3(-2.1, 0, 0.6),
        queueOrigin: new THREE.Vector3(-3.4, 0, 2.0),
        queueStep: new THREE.Vector3(0, 0, 1.15),
        queue: [],
        serveProgress: 0,
        visual: this.world.counter1
      },
      counter2: {
        id: 'counter2',
        type: 'counter',
        stock: [],
        maxStock: 10,
        servicePos: new THREE.Vector3(6.2, 0, 0.95),
        dropPos: new THREE.Vector3(6.2, 0, 0.95),
        cashPos: new THREE.Vector3(7.5, 0, 2.2),
        queueOrigin: new THREE.Vector3(6.2, 0, 3.5),
        queueStep: new THREE.Vector3(0, 0, 1.15),
        queue: [],
        serveProgress: 0,
        visual: this.world.counter2
      },
      drive1: {
        id: 'drive1',
        type: 'drive',
        stock: ['grocery', 'grocery'],
        maxStock: 10,
        servicePos: new THREE.Vector3(-7.2, 0, -2.0),
        dropPos: new THREE.Vector3(-7.2, 0, -2.0),
        cashPos: new THREE.Vector3(-6.8, 0, -0.8),
        carStopPos: new THREE.Vector3(-11.2, 0, -2.0),
        car: null,
        serveProgress: 0,
        visual: this.world.driveThru1
      },
      drive2: {
        id: 'drive2',
        type: 'drive',
        stock: [],
        maxStock: 10,
        servicePos: new THREE.Vector3(-7.2, 0, 6.4),
        dropPos: new THREE.Vector3(-7.2, 0, 6.4),
        cashPos: new THREE.Vector3(-6.8, 0, 7.6),
        carStopPos: new THREE.Vector3(-11.2, 0, 6.4),
        car: null,
        serveProgress: 0,
        visual: this.world.driveThru2
      }
    };

    // Jugador Minifigura LEGO
    this.player = {
      fig: createLegoMinifig({
        role: 'player',
        shirtColor: 0x0071e3,
        pantsColor: 0x1e293b,
        hatColor: 0xdc2626
      }),
      pos: new THREE.Vector3(-2.0, 0, 2.2),
      vel: new THREE.Vector3(),
      carriedBoxes: [],
      carriedMeshes: [],
      pickupCooldown: 0,
      dropCooldown: 0
    };
    this.player.fig.mesh.position.copy(this.player.pos);
    this.scene.add(this.player.fig.mesh);

    // Entidades dinámicas
    this.staffEntities = [];
    this.customers = [];
    this.cars = [];
    this.cashPiles = [];
    this.particles = [];

    this.customerSpawnTimer = 1.5;
    this.carSpawnTimer = 3.0;
    this.autoSaveTimer = 0;

    // Casillas Diegéticas en el Suelo
    this.padObjects = [];
    this.activePad = null;
    this.initDiegeticPads();

    // Sincronizar mundo y personal inicial
    this.world.syncVisualState(this.state.levels);
    this.syncStaffEntities();
    this.currentStage = this.computeStage();
    this.world.updateStoreSign(this.currentStage.signSub);

    // Controles Teclado + Joystick Táctil + HUD
    this.keys = {};
    this.joyVec = new THREE.Vector2(0, 0);
    this.bindControls();
    this.updateHUD();

    this.clock = new THREE.Clock();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  loadState() {
    const fallback = {
      money: 150,
      totalInvested: 0,
      levels: {},
      padPaid: {}
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        money: typeof parsed.money === 'number' ? parsed.money : 150,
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
      // Ignorar si el almacenamiento está bloqueado
    }
  }

  resetGame() {
    localStorage.removeItem(SAVE_KEY);
    window.location.reload();
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x3f6212, 0.72);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfff7ed, 1.35);
    dir.position.set(16, 26, 18);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 75;
    const d = 22;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);
  }

  initDiegeticPads() {
    const geo = new THREE.PlaneGeometry(1.95, 1.95);
    DIEGETIC_PADS.forEach((def) => {
      const { texture, update } = createDiegeticPadTexture();
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(def.x, 0.09, def.z);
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
      const progress = cost > 0 ? paid / cost : 1;

      updateTexture({
        category: def.category,
        icon: def.icon,
        title: def.title,
        subtitle: def.describe(lvl),
        costText: `$${remaining.toLocaleString('es-MX')}`,
        progress,
        isMaxed,
        canAfford: this.state.money >= remaining
      });
    });
  }

  getAttractivenessMultiplier() {
    const p1 = this.state.levels.pad_deco_planter1 || 0;
    const l1 = this.state.levels.pad_deco_lamp1 || 0;
    const t1 = this.state.levels.pad_deco_tree1 || 0;
    const f1 = this.state.levels.pad_deco_fountain || 0;
    const tablesCount =
      (this.state.levels.pad_table_1 || 0) +
      (this.state.levels.pad_table_2 || 0) +
      (this.state.levels.pad_table_3 || 0) +
      (this.state.levels.pad_table_4 || 0);

    const bonusPct = p1 * 12 + l1 * 14 + t1 * 18 + f1 * 30 + tablesCount * 8;
    return 1 + bonusPct / 100;
  }

  getPlayerMaxCarry() {
    const lvl = this.state.levels.pad_cap || 0;
    return 4 + lvl * 3;
  }

  getPlayerSpeed() {
    const lvl = this.state.levels.pad_spd || 0;
    return 6.2 * (1 + lvl * 0.12);
  }

  computeStage() {
    let chosen = BUSINESS_STAGES[0];
    for (const st of BUSINESS_STAGES) {
      if (this.state.totalInvested >= st.minInvested) {
        chosen = st;
      }
    }
    return chosen;
  }

  getActiveStaffCount() {
    const ids = [
      'pad_hire_cashier1',
      'pad_hire_stocker1',
      'pad_hire_drive1',
      'pad_hire_cashier2',
      'pad_hire_stocker2',
      'pad_hire_drive2'
    ];
    return ids.reduce((acc, id) => acc + ((this.state.levels[id] || 0) > 0 ? 1 : 0), 0);
  }

  syncStaffEntities() {
    const defs = [
      { id: 'pad_hire_cashier1', role: 'cashier', station: 'counter1', shirt: 0x10b981, hat: 0x065f46, home: new THREE.Vector3(-3.4, 0, -0.65) },
      { id: 'pad_hire_cashier2', role: 'cashier', station: 'counter2', shirt: 0x10b981, hat: 0x065f46, home: new THREE.Vector3(6.2, 0, 0.95) },
      { id: 'pad_hire_drive1', role: 'drive', station: 'drive1', shirt: 0xf59e0b, hat: 0x92400e, home: new THREE.Vector3(-7.2, 0, -2.0) },
      { id: 'pad_hire_drive2', role: 'drive', station: 'drive2', shirt: 0xec4899, hat: 0x831843, home: new THREE.Vector3(-7.2, 0, 6.4) },
      { id: 'pad_hire_stocker1', role: 'stocker', shirt: 0x0ea5e9, hat: 0x0369a1, home: new THREE.Vector3(-4.2, 0, -4.5) },
      { id: 'pad_hire_stocker2', role: 'stocker', shirt: 0x6366f1, hat: 0x3730a3, home: new THREE.Vector3(5.2, 0, -4.5) }
    ];

    defs.forEach((d) => {
      const lvl = this.state.levels[d.id] || 0;
      const existing = this.staffEntities.find((s) => s.id === d.id);
      if (lvl > 0 && !existing) {
        const fig = createLegoMinifig({
          role: 'staff',
          shirtColor: d.shirt,
          pantsColor: 0x1e293b,
          hatColor: d.hat
        });
        fig.mesh.position.copy(d.home);
        this.scene.add(fig.mesh);
        this.staffEntities.push({
          ...d,
          fig,
          pos: d.home.clone(),
          carriedBoxes: [],
          carriedMeshes: [],
          targetStation: null,
          targetShelf: null
        });
      }
    });
  }

  bindControls() {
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
        this.zoomLevel = THREE.MathUtils.clamp(this.zoomLevel + (e.deltaY > 0 ? 0.08 : -0.08), 0.65, 1.65);
      },
      { passive: true }
    );

    // Botones del HUD superior
    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      this.zoomLevel = Math.max(0.65, this.zoomLevel - 0.14);
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      this.zoomLevel = Math.min(1.65, this.zoomLevel + 0.14);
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

    // Joystick Táctil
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

  spawnFloatingText(worldPos, text, color = '#4ade80') {
    const vec = worldPos.clone();
    vec.y += 2.3;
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
    setTimeout(() => el.remove(), 1150);
  }

  spawnBurstParticles(pos, color = 0xfacc15, count = 14) {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      m.position.y += 0.4;
      this.scene.add(m);
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 4 + Math.random() * 4, Math.sin(angle) * speed),
        life: 0.75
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
      boxMesh.scale.setScalar(0.76);
      boxMesh.position.set((col === 0 ? -0.17 : 0.17), row * 0.21, 0);
      entity.fig.carryAnchor.add(boxMesh);
      entity.carriedMeshes.push(boxMesh);
    }
    while (entity.carriedMeshes.length > entity.carriedBoxes.length) {
      const m = entity.carriedMeshes.pop();
      entity.fig.carryAnchor.remove(m);
    }
  }

  clampPositionToWalkableBounds(pos) {
    const hasEast = (this.state.levels.pad_exp_east || 0) > 0;
    const hasNorth = (this.state.levels.pad_exp_north || 0) > 0;

    // Límite oeste (muro de tienda) y límite este
    const minX = -7.8;
    const maxX = hasEast ? 10.2 : 3.9;
    const minZ = hasNorth ? -12.8 : -6.8;
    const maxZ = 12.2;

    pos.x = THREE.MathUtils.clamp(pos.x, minX, maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, minZ, maxZ);

    // Colisión con muro frontal excepto puerta principal (X entre -3.7 y -0.3)
    if (pos.z > 3.95 && pos.z < 4.95) {
      const inDoor = pos.x > -3.65 && pos.x < -0.35;
      if (!inDoor) {
        pos.z = pos.z < 4.45 ? 3.95 : 4.95;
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

    const inputVec = new THREE.Vector2(ix, iz);
    if (inputVec.lengthSq() > 1) inputVec.normalize();

    const speed = this.getPlayerSpeed();
    const targetVx = inputVec.x * speed;
    const targetVz = inputVec.y * speed;

    this.player.vel.x = THREE.MathUtils.lerp(this.player.vel.x, targetVx, 0.22);
    this.player.vel.z = THREE.MathUtils.lerp(this.player.vel.z, targetVz, 0.22);

    this.player.pos.x += this.player.vel.x * dt;
    this.player.pos.z += this.player.vel.z * dt;
    this.clampPositionToWalkableBounds(this.player.pos);

    this.player.fig.mesh.position.copy(this.player.pos);

    const speedMag = Math.hypot(this.player.vel.x, this.player.vel.z);
    const isMoving = speedMag > 0.35;
    if (isMoving) {
      const targetAngle = Math.atan2(this.player.vel.x, this.player.vel.z);
      this.player.fig.mesh.rotation.y = targetAngle;
      this.sound.playStep();
    }

    animateLegoMinifig(
      this.player.fig,
      dt,
      isMoving,
      this.player.carriedBoxes.length,
      -this.player.vel.x * 0.025
    );

    // Recoger cajas de estanterías de almacén
    this.player.pickupCooldown = Math.max(0, this.player.pickupCooldown - dt);
    this.player.dropCooldown = Math.max(0, this.player.dropCooldown - dt);

    const maxCarry = this.getPlayerMaxCarry();
    if (this.player.pickupCooldown <= 0 && this.player.carriedBoxes.length < maxCarry) {
      for (const [lineId, shelfObj] of Object.entries(this.world.shelves)) {
        if (!shelfObj.mesh.visible || this.shelfStock[lineId] <= 0) continue;
        if (this.player.pos.distanceTo(shelfObj.mesh.position) < 2.05) {
          this.shelfStock[lineId]--;
          this.player.carriedBoxes.push(lineId);
          this.updateCarriedVisuals(this.player);
          this.player.pickupCooldown = 0.14;
          this.sound.playPickup();
          break;
        }
      }
    }

    // Depositar cajas en mostradores o ventanillas de auto-servicio
    if (this.player.dropCooldown <= 0 && this.player.carriedBoxes.length > 0) {
      for (const st of Object.values(this.stations)) {
        if (!st.visual.mesh.visible || st.stock.length >= st.maxStock) continue;
        if (this.player.pos.distanceTo(st.dropPos) < 1.95) {
          const box = this.player.carriedBoxes.pop();
          st.stock.push(box);
          this.updateCarriedVisuals(this.player);
          this.player.dropCooldown = 0.12;
          this.sound.playDrop();
          break;
        }
      }
    }
  }

  updateDiegeticPads(dt) {
    let foundPad = null;
    for (const padObj of this.padObjects) {
      if (!padObj.mesh.visible) continue;
      const dist = Math.hypot(
        this.player.pos.x - padObj.def.x,
        this.player.pos.z - padObj.def.z
      );
      if (dist < 1.32) {
        foundPad = padObj;
        break;
      }
    }

    this.activePad = foundPad;
    const tooltip = document.getElementById('pad-tooltip');

    if (!foundPad) {
      tooltip.classList.add('hidden');
      return;
    }

    const { def } = foundPad;
    const lvl = this.state.levels[def.id] || 0;
    const isMaxed = lvl >= def.maxLevel;
    const cost = getPadCost(def, lvl);
    const paid = this.state.padPaid[def.id] || 0;
    const remaining = Math.max(0, cost - paid);

    // Actualizar tooltip contextual flotante
    tooltip.classList.remove('hidden');
    document.getElementById('tooltip-category').textContent = def.category.toUpperCase();
    document.getElementById('tooltip-title').textContent = def.title;
    document.getElementById('tooltip-desc').textContent = def.describe(lvl);
    document.getElementById('tooltip-cost').textContent = isMaxed
      ? 'MÁXIMO'
      : `$${remaining.toLocaleString('es-MX')}`;
    document.getElementById('tooltip-progress-fill').style.width = `${
      isMaxed ? 100 : Math.min(100, (paid / Math.max(1, cost)) * 100)
    }%`;

    if (isMaxed || this.state.money <= 0) return;

    // Transferencia progresiva de dinero mientras el jugador permanece encima
    const payRate = Math.max(60, cost * 1.15);
    const stepPay = Math.min(remaining, this.state.money, Math.ceil(payRate * dt));

    if (stepPay > 0) {
      this.state.money -= stepPay;
      this.state.totalInvested += stepPay;
      this.state.padPaid[def.id] = paid + stepPay;
      this.sound.playPayTick(this.state.padPaid[def.id] / cost);

      if (this.state.padPaid[def.id] >= cost) {
        // ¡Desbloqueo / Mejora completada!
        this.state.padPaid[def.id] = 0;
        this.state.levels[def.id] = lvl + 1;
        this.sound.playUnlock();
        this.spawnBurstParticles(new THREE.Vector3(def.x, 0.2, def.z), 0x34d399, 20);
        this.spawnFloatingText(new THREE.Vector3(def.x, 0.5, def.z), `¡${def.title}!`, '#38bdf8');

        this.world.syncVisualState(this.state.levels);
        this.syncStaffEntities();
        this.checkStageEvolution();
        this.saveState();
      }

      this.refreshAllPads();
    }
  }

  checkStageEvolution() {
    const nextStage = this.computeStage();
    if (nextStage.id > this.currentStage.id) {
      this.currentStage = nextStage;
      this.world.updateStoreSign(nextStage.signSub);
      this.sound.playStageUp();

      const banner = document.getElementById('stage-banner');
      document.getElementById('banner-stage-name').textContent = nextStage.name;
      banner.classList.remove('hidden');
      setTimeout(() => banner.classList.add('hidden'), 3800);
    }
  }

  updateShelvesAndVisualStock(dt) {
    const prodMap = {
      grocery: 1,
      fruits: this.state.levels.pad_prod_fruits || 0,
      dairy: this.state.levels.pad_prod_dairy || 0,
      meat: this.state.levels.pad_prod_meat || 0,
      bakery: this.state.levels.pad_prod_bakery || 0
    };

    for (const [lineId, lvl] of Object.entries(prodMap)) {
      const shelfObj = this.world.shelves[lineId];
      if (lvl <= 0) continue;

      const interval = Math.max(0.85, 2.3 - lvl * 0.22);
      this.shelfTimers[lineId] += dt;
      if (this.shelfTimers[lineId] >= interval && this.shelfStock[lineId] < 8) {
        this.shelfTimers[lineId] = 0;
        this.shelfStock[lineId]++;
      }

      shelfObj.boxSlots.forEach((box, i) => {
        box.visible = i < this.shelfStock[lineId];
      });
    }

    // Actualizar cajas visuales en mostradores y auto-servicio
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
    const lvlKey = {
      grocery: null,
      fruits: 'pad_prod_fruits',
      dairy: 'pad_prod_dairy',
      meat: 'pad_prod_meat',
      bakery: 'pad_prod_bakery'
    }[lineId];
    const lvl = lvlKey ? this.state.levels[lvlKey] || 1 : 1;
    const levelMult = 1 + (lvl - 1) * 0.3;
    return Math.round(info.basePrice * levelMult * this.getAttractivenessMultiplier());
  }

  spawnCashPile(pos, amount) {
    const mesh = createCashPileMesh();
    mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.85,
      0.06,
      pos.z + (Math.random() - 0.5) * 0.85
    );
    this.scene.add(mesh);
    this.cashPiles.push({
      mesh,
      amount,
      bobPhase: Math.random() * Math.PI * 2
    });
  }

  updateCashPiles(dt) {
    for (let i = this.cashPiles.length - 1; i >= 0; i--) {
      const pile = this.cashPiles[i];
      pile.bobPhase += dt * 4;
      pile.mesh.position.y = 0.08 + Math.sin(pile.bobPhase) * 0.04;
      pile.mesh.rotation.y += dt * 1.2;

      const dist = Math.hypot(
        this.player.pos.x - pile.mesh.position.x,
        this.player.pos.z - pile.mesh.position.z
      );
      if (dist < 2.2) {
        // Atracción magnética hacia el jugador
        pile.mesh.position.lerp(this.player.pos, 0.25);
        if (dist < 0.95) {
          this.state.money += pile.amount;
          this.sound.playCoin();
          this.spawnFloatingText(this.player.pos, `+$${pile.amount.toLocaleString('es-MX')}`, '#4ade80');
          this.scene.remove(pile.mesh);
          this.cashPiles.splice(i, 1);
          this.refreshAllPads();
        }
      }
    }
  }

  isStationAttended(st) {
    // Atendida si el jugador está en la zona de servicio O si hay un empleado asignado allí
    const playerDist = this.player.pos.distanceTo(st.servicePos);
    if (playerDist < 1.35) return { attended: true, speedMult: 1.2 };

    const staff = this.staffEntities.find((s) => s.station === st.id);
    if (staff && staff.pos.distanceTo(st.servicePos) < 1.1) {
      const lvl = this.state.levels[staff.id] || 1;
      return { attended: true, speedMult: 0.9 + lvl * 0.22 };
    }
    return { attended: false, speedMult: 0 };
  }

  updateStationsAndSales(dt) {
    // Mostradores de tienda (Counter 1 y Counter 2)
    ['counter1', 'counter2'].forEach((key) => {
      const st = this.stations[key];
      if (!st.visual.mesh.visible) return;

      const status = this.isStationAttended(st);
      st.visual.matRing.material.color.setHex(status.attended ? 0x10b981 : 0xf59e0b);

      if (st.queue.length === 0) {
        st.serveProgress = 0;
        return;
      }

      const leadCustomer = st.queue[0];
      const atFront = leadCustomer.pos.distanceTo(st.queueOrigin) < 0.45;
      if (!atFront || !status.attended || st.stock.length === 0) return;

      st.serveProgress += dt * status.speedMult;
      if (st.serveProgress >= 1.1) {
        st.serveProgress = 0;
        const soldLine = st.stock.pop();
        const price = this.getLineUnitPrice(soldLine);
        leadCustomer.earnedTotal += price;
        leadCustomer.itemsNeeded--;

        if (leadCustomer.itemsNeeded <= 0) {
          this.spawnCashPile(st.cashPos, leadCustomer.earnedTotal);
          st.queue.shift();
          this.assignCustomerPostPurchase(leadCustomer);
        }
      }
    });

    // Ventanillas de Auto-Servicio (Drive 1 y Drive 2)
    ['drive1', 'drive2'].forEach((key) => {
      const st = this.stations[key];
      if (!st.visual.mesh.visible) return;

      const status = this.isStationAttended(st);
      st.visual.matRing.material.color.setHex(status.attended ? 0x10b981 : 0xf59e0b);

      if (!st.car || st.car.state !== 'waiting') {
        st.serveProgress = 0;
        return;
      }

      if (!status.attended || st.stock.length === 0) return;

      st.serveProgress += dt * status.speedMult;
      if (st.serveProgress >= 1.15) {
        st.serveProgress = 0;
        const soldLine = st.stock.pop();
        const price = Math.round(this.getLineUnitPrice(soldLine) * 1.15);
        st.car.earnedTotal += price;
        st.car.itemsNeeded--;

        if (st.car.itemsNeeded <= 0) {
          this.spawnCashPile(st.cashPos, st.car.earnedTotal);
          st.car.state = 'leaving';
          st.car = null;
        }
      }
    });
  }

  assignCustomerPostPurchase(customer) {
    // Buscar una mesa de terraza libre si está desbloqueada
    const freeTables = this.world.tables.filter((t) => t.mesh.visible && !t.occupant);
    if (freeTables.length > 0 && Math.random() < 0.55) {
      const chosen = freeTables[Math.floor(Math.random() * freeTables.length)];
      chosen.occupant = customer;
      customer.targetTable = chosen;
      customer.state = 'to_table';
      customer.sitTimer = 4.5;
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
        if (dist > 0.15) {
          const dir = station.servicePos.clone().sub(stf.pos).normalize();
          stf.pos.addScaledVector(dir, moveSpeed * dt);
          stf.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateLegoMinifig(stf.fig, dt, true, 0, 0);
        } else {
          stf.fig.mesh.rotation.y = stf.role === 'drive' ? -Math.PI / 2 : 0;
          animateLegoMinifig(stf.fig, dt, false, 0, 0);
        }
        stf.fig.mesh.position.copy(stf.pos);
        return;
      }

      // IA de Reponedores (Stockers)
      const stockerCap = 3 + lvl * 2;
      if (stf.carriedBoxes.length === 0) {
        // Buscar estantería con más stock
        let bestLine = null;
        let bestCount = 0;
        for (const [lineId, count] of Object.entries(this.shelfStock)) {
          if (count > bestCount) {
            bestCount = count;
            bestLine = lineId;
          }
        }
        if (bestLine) {
          const shelfPos = this.world.shelves[bestLine].mesh.position.clone();
          shelfPos.z += 1.4;
          const dist = stf.pos.distanceTo(shelfPos);
          if (dist > 0.55) {
            const dir = shelfPos.sub(stf.pos).normalize();
            stf.pos.addScaledVector(dir, moveSpeed * dt);
            stf.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            animateLegoMinifig(stf.fig, dt, true, 0, 0);
          } else {
            while (this.shelfStock[bestLine] > 0 && stf.carriedBoxes.length < stockerCap) {
              this.shelfStock[bestLine]--;
              stf.carriedBoxes.push(bestLine);
            }
            this.updateCarriedVisuals(stf);
          }
        } else {
          animateLegoMinifig(stf.fig, dt, false, 0, 0);
        }
      } else {
        // Llevar cajas a la estación activa con menos stock
        const visibleStations = Object.values(this.stations).filter(
          (s) => s.visual.mesh.visible && s.stock.length < s.maxStock
        );
        visibleStations.sort((a, b) => a.stock.length - b.stock.length);
        const target = visibleStations[0];
        if (target) {
          const dist = stf.pos.distanceTo(target.dropPos);
          if (dist > 0.65) {
            const dir = target.dropPos.clone().sub(stf.pos).normalize();
            stf.pos.addScaledVector(dir, moveSpeed * dt);
            stf.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            animateLegoMinifig(stf.fig, dt, true, stf.carriedBoxes.length, 0);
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

    const shirtPalette = [0xef4444, 0x8b5cf6, 0x06b6d4, 0xf97316, 0xec4899, 0x14b8a6];
    const fig = createLegoMinifig({
      role: 'customer',
      shirtColor: shirtPalette[Math.floor(Math.random() * shirtPalette.length)],
      pantsColor: 0x334155
    });

    const spawnPos = new THREE.Vector3(-2.0 + (Math.random() - 0.5) * 1.4, 0, 13.5);
    fig.mesh.position.copy(spawnPos);
    this.scene.add(fig.mesh);

    const attract = this.getAttractivenessMultiplier();
    const maxItems = attract > 1.8 ? 4 : attract > 1.35 ? 3 : 2;
    const itemsNeeded = 1 + Math.floor(Math.random() * maxItems);

    const customer = {
      fig,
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
    const spawnInterval = Math.max(1.5, 4.4 / attract);
    this.customerSpawnTimer -= dt;
    if (this.customerSpawnTimer <= 0) {
      this.customerSpawnTimer = spawnInterval;
      this.spawnCustomer();
    }

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const speed = 3.8;

      if (c.state === 'entering') {
        const doorSpot = new THREE.Vector3(-2.0, 0, 4.2);
        if (c.pos.distanceTo(doorSpot) > 0.45) {
          const dir = doorSpot.sub(c.pos).normalize();
          c.pos.addScaledVector(dir, speed * dt);
          c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateLegoMinifig(c.fig, dt, true, 0, 0);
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
          animateLegoMinifig(c.fig, dt, true, 0, 0);
        } else {
          c.fig.mesh.rotation.y = Math.PI;
          animateLegoMinifig(c.fig, dt, false, 0, 0);
        }
      } else if (c.state === 'to_table') {
        const seatPos = c.targetTable.pos.clone().add(new THREE.Vector3(-1.12, 0, 0));
        if (c.pos.distanceTo(seatPos) > 0.35) {
          const dir = seatPos.sub(c.pos).normalize();
          c.pos.addScaledVector(dir, speed * dt);
          c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          animateLegoMinifig(c.fig, dt, true, 0, 0);
        } else {
          c.state = 'sitting';
          c.fig.mesh.rotation.y = Math.PI / 2;
        }
      } else if (c.state === 'sitting') {
        animateLegoMinifig(c.fig, dt, false, 0, 0);
        c.sitTimer -= dt;
        if (c.sitTimer <= 0) {
          const tip = Math.round((25 + c.earnedTotal * 0.35) * this.getAttractivenessMultiplier());
          this.spawnCashPile(c.targetTable.pos.clone().add(new THREE.Vector3(0, 0.85, 0)), tip);
          c.targetTable.occupant = null;
          c.state = 'leaving';
        }
      } else if (c.state === 'leaving') {
        const exitPos = new THREE.Vector3(-2.0, 0, 14.5);
        const dir = exitPos.clone().sub(c.pos).normalize();
        c.pos.addScaledVector(dir, speed * dt);
        c.fig.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        animateLegoMinifig(c.fig, dt, true, 0, 0);

        if (c.pos.z > 13.8) {
          this.scene.remove(c.fig.mesh);
          this.customers.splice(i, 1);
          continue;
        }
      }

      c.fig.mesh.position.copy(c.pos);
    }
  }

  spawnCar() {
    const activeDrives = ['drive1', 'drive2']
      .map((k) => this.stations[k])
      .filter((s) => s.visual.mesh.visible && !s.car);
    if (activeDrives.length === 0) return;

    const chosenDrive = activeDrives[0];
    const colors = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xa855f7, 0xf97316];
    const carObj = createLegoCar(colors[Math.floor(Math.random() * colors.length)]);
    const startPos = new THREE.Vector3(-11.2, 0, -22);
    carObj.mesh.position.copy(startPos);
    this.scene.add(carObj.mesh);

    const carEntity = {
      ...carObj,
      pos: startPos,
      drive: chosenDrive,
      state: 'approaching',
      itemsNeeded: 2 + Math.floor(Math.random() * 3),
      earnedTotal: 0
    };
    chosenDrive.car = carEntity;
    this.cars.push(carEntity);
  }

  updateCars(dt) {
    const attract = this.getAttractivenessMultiplier();
    this.carSpawnTimer -= dt;
    if (this.carSpawnTimer <= 0) {
      this.carSpawnTimer = Math.max(3.5, 8.5 / attract);
      this.spawnCar();
    }

    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      if (car.state === 'approaching') {
        const targetZ = car.drive.carStopPos.z;
        const dist = targetZ - car.pos.z;
        if (dist > 0.15) {
          const spd = Math.min(9.5, Math.max(2.5, dist * 2.2));
          car.pos.z += spd * dt;
          car.wheels.forEach((w) => (w.rotation.x += spd * dt * 2.5));
        } else {
          car.state = 'waiting';
          this.sound.playCarChime();
        }
      } else if (car.state === 'leaving') {
        const spd = 11.0;
        car.pos.z += spd * dt;
        car.wheels.forEach((w) => (w.rotation.x += spd * dt * 2.5));
        if (car.pos.z > 24) {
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
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 6;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  updateCamera() {
    const offset = new THREE.Vector3(11.5 * this.zoomLevel, 14.5 * this.zoomLevel, 13.5 * this.zoomLevel);
    const targetCamPos = this.player.pos.clone().add(offset);
    this.camera.position.lerp(targetCamPos, 0.12);
    this.camera.lookAt(this.player.pos.x, 0.6, this.player.pos.z - 0.5);
  }

  updateHUD() {
    document.getElementById('hud-money').textContent = `$${this.state.money.toLocaleString('es-MX')}`;
    document.getElementById('hud-carry').textContent = `${this.player.carriedBoxes.length} / ${this.getPlayerMaxCarry()}`;
    document.getElementById('hud-staff').textContent = `${this.getActiveStaffCount()} / 6`;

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
      this.updateDiegeticPads(dt);
      this.updateShelvesAndVisualStock(dt);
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
  new SuperMartGame();
});
