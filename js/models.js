import * as THREE from 'three';
import { createLegoFaceTexture } from './textures.js';

export const PRODUCT_LINES = {
  grocery: { id: 'grocery', name: 'Abarrotes', color: 0x3b82f6, basePrice: 18 },
  fruits: { id: 'fruits', name: 'Frutas y Verduras', color: 0x22c55e, basePrice: 32 },
  dairy: { id: 'dairy', name: 'Lácteos Fríos', color: 0x38bdf8, basePrice: 52 },
  meat: { id: 'meat', name: 'Carnes Premium', color: 0xef4444, basePrice: 78 },
  bakery: { id: 'bakery', name: 'Panadería', color: 0xf59e0b, basePrice: 110 }
};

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
 * Minifigura LEGO detallada con cabeza cilíndrica, stud superior, rostro canvas,
 * brazos y piernas articulados y punto de anclaje para cajas apiladas.
 */
export function createLegoMinifig({
  role = 'player',
  shirtColor = 0x0071e3,
  pantsColor = 0x1e293b,
  hatColor = null,
  scale = 1
} = {}) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.55 });

  // Cadera
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.36), pantsMat);
  hips.position.y = 0.68;
  root.add(hips);

  // Piernas articuladas
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.16, 0.65, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.32), pantsMat);
  leftLeg.position.y = -0.325;
  leftLegPivot.add(leftLeg);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.16, 0.65, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.32), pantsMat);
  rightLeg.position.y = -0.325;
  rightLegPivot.add(rightLeg);
  root.add(rightLegPivot);

  // Torso trapezoidal LEGO
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.38), shirtMat);
  torso.position.y = 1.12;
  root.add(torso);

  // Brazos articulados con pinzas amarillas
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.44, 1.38, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.22), shirtMat);
  leftArm.position.y = -0.24;
  const leftHand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12), skinMat);
  leftHand.position.set(0, -0.54, 0.04);
  leftArmPivot.add(leftArm, leftHand);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.44, 1.38, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.22), shirtMat);
  rightArm.position.y = -0.24;
  const rightHand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12), skinMat);
  rightHand.position.set(0, -0.54, 0.04);
  rightArmPivot.add(rightArm, rightHand);
  root.add(rightArmPivot);

  // Cuello y Cabeza cilíndrica amarilla con rostro por <canvas>
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), skinMat);
  neck.position.y = 1.52;
  root.add(neck);

  const faceTex = createLegoFaceTexture(role);
  const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.32 });
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.48, 24), headMat);
  head.position.y = 1.80;
  // Orientar rostro hacia +Z
  head.rotation.y = -Math.PI / 2;
  root.add(head);

  // Stud superior LEGO
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.11, 18), skinMat);
  stud.position.y = 2.09;
  root.add(stud);

  // Gorra / Accesorio opcional
  if (hatColor !== null) {
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.4 });
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.30, 0.18, 20), hatMat);
    capCrown.position.y = 2.06;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.28), hatMat);
    capBrim.position.set(0, 1.98, 0.26);
    root.add(capCrown, capBrim);
  }

  // Punto de anclaje frontal para pila de cajas
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 1.05, 0.52);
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

export function animateLegoMinifig(fig, dt, isMoving, carryingCount = 0, swayX = 0) {
  if (isMoving) {
    fig.walkPhase += dt * 11.5;
    const swing = Math.sin(fig.walkPhase) * 0.65;
    fig.leftLegPivot.rotation.x = swing;
    fig.rightLegPivot.rotation.x = -swing;

    if (carryingCount > 0) {
      fig.leftArmPivot.rotation.x = -1.15;
      fig.rightArmPivot.rotation.x = -1.15;
    } else {
      fig.leftArmPivot.rotation.x = -swing * 0.7;
      fig.rightArmPivot.rotation.x = swing * 0.7;
    }
  } else {
    fig.leftLegPivot.rotation.x *= 0.82;
    fig.rightLegPivot.rotation.x *= 0.82;
    const targetArm = carryingCount > 0 ? -1.15 : 0;
    fig.leftArmPivot.rotation.x += (targetArm - fig.leftArmPivot.rotation.x) * 0.2;
    fig.rightArmPivot.rotation.x += (targetArm - fig.rightArmPivot.rotation.x) * 0.2;
  }

  // Balanceo físico de la pila de cajas al correr
  fig.carryAnchor.rotation.z = THREE.MathUtils.lerp(fig.carryAnchor.rotation.z, swayX, 0.16);
  fig.carryAnchor.rotation.x = isMoving ? Math.sin(fig.walkPhase * 2) * 0.04 : 0;
}

export function createProductBoxMesh(lineId = 'grocery') {
  const info = PRODUCT_LINES[lineId] || PRODUCT_LINES.grocery;
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.38 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.34), boxMat);
  group.add(body);

  // Cinta blanca superior estilo caja LEGO
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.10), tapeMat);
  tape.position.y = 0.12;
  group.add(tape);

  enableShadows(group);
  return group;
}

export function createWarehouseShelf(lineId = 'grocery', isFridge = false) {
  const info = PRODUCT_LINES[lineId] || PRODUCT_LINES.grocery;
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: isFridge ? 0xe2e8f0 : 0x475569,
    roughness: 0.4
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.35 });

  // Base y postes verticales
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 1.1), frameMat);
  base.position.y = 0.11;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 0.14), frameMat);
  back.position.set(0, 1.1, -0.48);
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.32, 1.16), accentMat);
  topHeader.position.y = 2.26;
  group.add(base, back, topHeader);

  // Repisas
  const shelf1 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.0), frameMat);
  shelf1.position.y = 0.85;
  const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.0), frameMat);
  shelf2.position.y = 1.55;
  group.add(shelf1, shelf2);

  // Contenedor de cajas visuales
  const boxSlots = [];
  const positions = [
    [-0.75, 0.36, 0.05], [-0.25, 0.36, 0.05], [0.25, 0.36, 0.05], [0.75, 0.36, 0.05],
    [-0.75, 1.04, 0.05], [-0.25, 1.04, 0.05], [0.25, 1.04, 0.05], [0.75, 1.04, 0.05]
  ];
  positions.forEach(([x, y, z]) => {
    const box = createProductBoxMesh(lineId);
    box.position.set(x, y, z);
    box.visible = false;
    group.add(box);
    boxSlots.push(box);
  });

  enableShadows(group);
  return { mesh: group, boxSlots };
}

export function createCheckoutCounter(color = 0x0284c7) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
  const trimMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // Mueble principal
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.96, 1.15), bodyMat);
  base.position.y = 0.48;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.22, 1.19), trimMat);
  stripe.position.y = 0.52;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.72), darkMat);
  belt.position.set(-0.35, 0.99, 0);
  group.add(base, stripe, belt);

  // Caja registradora LEGO
  const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.48), darkMat);
  regBase.position.set(0.68, 1.10, 0);
  const regScreen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.08), trimMat);
  regScreen.position.set(0.68, 1.35, -0.1);
  regScreen.rotation.x = -0.25;
  group.add(regBase, regScreen);

  // Zona visual en el suelo donde se para el cajero/jugador
  const matRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.72, 28),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
  );
  matRing.rotation.x = -Math.PI / 2;
  matRing.position.set(0, 0.02, -1.25);
  group.add(matRing);

  // Pilas de stock visual en el mostrador
  const stockMeshes = [];
  for (let i = 0; i < 10; i++) {
    const b = createProductBoxMesh('grocery');
    const col = i % 2;
    const row = Math.floor(i / 2);
    b.scale.setScalar(0.75);
    b.position.set(-0.55 + col * 0.36, 1.12 + row * 0.21, 0);
    b.visible = false;
    group.add(b);
    stockMeshes.push(b);
  }

  enableShadows(group);
  return { mesh: group, stockMeshes, matRing };
}

export function createDriveThruWindow(color = 0xf59e0b) {
  const group = new THREE.Group();

  const counterMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const awningMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35 });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.98, 2.2), counterMat);
  desk.position.y = 0.49;

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.28, 2.5), awningMat);
  awning.position.set(-0.35, 2.35, 0);
  awning.rotation.z = 0.22;

  const matRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.72, 28),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  matRing.rotation.x = -Math.PI / 2;
  matRing.position.set(1.2, 0.02, 0);

  group.add(desk, awning, matRing);

  const stockMeshes = [];
  for (let i = 0; i < 10; i++) {
    const b = createProductBoxMesh('grocery');
    const col = i % 2;
    const row = Math.floor(i / 2);
    b.scale.setScalar(0.75);
    b.position.set(0, 1.08 + row * 0.21, -0.35 + col * 0.42);
    b.visible = false;
    group.add(b);
    stockMeshes.push(b);
  }

  enableShadows(group);
  return { mesh: group, stockMeshes, matRing };
}

export function createLegoCar(bodyColor = 0xef4444) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.6 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.58, 3.4), bodyMat);
  chassis.position.y = 0.56;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 1.75), glassMat);
  cabin.position.set(0, 1.08, -0.15);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.8), bodyMat);
  roof.position.set(0, 1.40, -0.15);

  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), lightMat);
  headL.position.set(-0.62, 0.62, 1.71);
  const headR = headL.clone();
  headR.position.x = 0.62;

  car.add(chassis, cabin, roof, headL, headR);

  const wheels = [];
  const wheelCoords = [
    [-0.95, 0.36, 1.05],
    [0.95, 0.36, 1.05],
    [-0.95, 0.36, -1.05],
    [0.95, 0.36, -1.05]
  ];
  wheelCoords.forEach(([x, y, z]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18), wheelMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wGroup.add(tire, rim);
    car.add(wGroup);
    wheels.push(wGroup);
  });

  enableShadows(car);
  return { mesh: car, wheels };
}

export function createTerraceTable(umbrellaColor = 0x0ea5e9) {
  const group = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 });
  const umbMat = new THREE.MeshStandardMaterial({ color: umbrellaColor, roughness: 0.45 });

  // Mesa redonda LEGO
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 0.78, 16), poleMat);
  pedestal.position.y = 0.39;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.12, 24), whiteMat);
  top.position.y = 0.80;

  // Sombrilla
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 12), poleMat);
  pole.position.y = 1.25;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.55, 8), umbMat);
  canopy.position.y = 2.45;

  // Dos sillas LEGO
  const chair1 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.52), whiteMat);
  chair1.position.set(-1.12, 0.23, 0);
  const chair2 = chair1.clone();
  chair2.position.set(1.12, 0.23, 0);

  group.add(pedestal, top, pole, canopy, chair1, chair2);
  enableShadows(group);
  return group;
}

export function createDecorationMesh(type) {
  const group = new THREE.Group();

  if (type === 'planter') {
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });
    const planter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.7), boxMat);
    planter.position.y = 0.225;
    const bush = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.28, 0.54), greenMat);
    bush.position.y = 0.52;
    group.add(planter, bush);

    const flowerColors = [0xf43f5e, 0xfacc15, 0xa855f7, 0x38bdf8];
    for (let i = 0; i < 4; i++) {
      const fMat = new THREE.MeshStandardMaterial({ color: flowerColors[i], roughness: 0.3 });
      const flower = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12), fMat);
      flower.position.set(-0.42 + i * 0.28, 0.72, (i % 2 === 0 ? 0.08 : -0.08));
      group.add(flower);
    }
  } else if (type === 'lamp') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.9
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.35, 16), postMat);
    base.position.y = 0.175;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 2.7, 14), postMat);
    pole.position.y = 1.5;
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.42), bulbMat);
    lantern.position.y = 2.95;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 4), postMat);
    cap.position.y = 3.28;
    cap.rotation.y = Math.PI / 4;
    group.add(base, pole, lantern, cap);
  } else if (type === 'tree') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.5, 14), trunkMat);
    trunk.position.y = 0.75;
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 1.75), leafMat);
    c1.position.y = 1.85;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.75, 1.25), leafMat);
    c2.position.y = 2.55;
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.55, 0.72), leafMat);
    c3.position.y = 3.12;
    group.add(trunk, c1, c2, c3);
  } else if (type === 'fountain') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.15
    });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.48, 24), stoneMat);
    basin.position.y = 0.24;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.42, 24), waterMat);
    water.position.y = 0.28;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.35, 18), stoneMat);
    pillar.position.y = 0.75;
    const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 0.28, 20), stoneMat);
    topBowl.position.y = 1.42;
    group.add(basin, water, pillar, topBowl);
  }

  enableShadows(group);
  return group;
}

export function createCashPileMesh() {
  const group = new THREE.Group();
  const billMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });

  for (let i = 0; i < 3; i++) {
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.32), billMat);
    bill.position.y = 0.06 + i * 0.11;
    bill.rotation.y = (i - 1) * 0.14;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.115, 0.33), bandMat);
    band.position.copy(bill.position);
    band.rotation.copy(bill.rotation);
    group.add(bill, band);
  }

  enableShadows(group);
  return group;
}
