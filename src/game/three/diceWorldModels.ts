import * as THREE from 'three';
import type { FurnitureItem, PhotocardItem } from '../types/gameWorld';
import { createPhotocardCanvasTexture } from '../utils/proceduralArt';

export function buildPlayerAvatar(
  colorHex: string,
  accessory: 'dice-cap' | 'star-pin' | 'headphones' | 'crown'
): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex || '#7C5CFF',
    roughness: 0.48,
    metalness: 0.08,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#FFF6F0',
    roughness: 0.55,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.35,
    metalness: 0.1,
  });

  // Ground shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.42, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#2A1D4D',
    transparent: true,
    opacity: 0.16,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.24, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, trimMat);
  leftLeg.position.set(-0.15, 0.24, 0);
  const rightLeg = new THREE.Mesh(legGeo, trimMat);
  rightLeg.position.set(0.15, 0.24, 0);
  leftLeg.castShadow = true;
  rightLeg.castShadow = true;
  group.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.34, 6, 12), bodyMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  group.add(torso);

  // Scarf accent
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.06, 8, 16),
    new THREE.MeshStandardMaterial({ color: '#F472B6', roughness: 0.4 })
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.01;
  group.add(scarf);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), headMat);
  head.position.y = 1.32;
  head.castShadow = true;
  group.add(head);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#241F35', roughness: 0.2 });
  const eyeGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.1, 1.35, 0.28);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.1, 1.35, 0.28);
  group.add(leftEye, rightEye);

  // Accessory
  if (accessory === 'dice-cap') {
    const diceHat = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.26, 0.26),
      new THREE.MeshStandardMaterial({ color: '#6D4AFF', roughness: 0.3 })
    );
    diceHat.position.set(0, 1.69, 0);
    diceHat.rotation.y = 0.4;
    group.add(diceHat);
  } else if (accessory === 'crown') {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: '#FBBF24', roughness: 0.28, metalness: 0.55 })
    );
    crown.position.set(0, 1.7, 0);
    group.add(crown);
  } else if (accessory === 'headphones') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.04, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.35 })
    );
    band.position.y = 1.35;
    group.add(band);
  } else {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.12),
      new THREE.MeshStandardMaterial({ color: '#F472B6', roughness: 0.25, metalness: 0.35 })
    );
    star.position.set(0.22, 1.62, 0.08);
    group.add(star);
  }

  return group;
}

export function buildPlazaFountain(): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#F5F2FF',
    roughness: 0.72,
    metalness: 0.05,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#93C5FD',
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.85,
  });
  const diceMat = new THREE.MeshStandardMaterial({
    color: '#7C5CFF',
    roughness: 0.25,
    metalness: 0.18,
  });

  // Outer pool ring
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.45, 24), stoneMat);
  outer.position.y = 0.225;
  outer.receiveShadow = true;
  outer.castShadow = true;
  group.add(outer);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.15, 24), waterMat);
  water.position.y = 0.42;
  group.add(water);

  // Pedestal
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.25, 1.3, 12), stoneMat);
  pedestal.position.y = 1.0;
  pedestal.castShadow = true;
  group.add(pedestal);

  // Giant Dice centerpiece
  const centerDice = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), diceMat);
  centerDice.position.y = 2.55;
  centerDice.rotation.set(0.35, 0.65, 0.2);
  centerDice.castShadow = true;
  centerDice.name = 'fountain-dice';
  group.add(centerDice);

  // White pips on centerDice
  const pipMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.2 });
  const pipGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const offsets: Array<[number, number, number]> = [
    [0, 0, 0.59],
    [-0.28, 0.28, 0.59],
    [0.28, -0.28, 0.59],
    [0.59, 0, 0],
    [-0.59, 0.25, 0.25],
    [-0.59, -0.25, -0.25],
  ];
  for (const [px, py, pz] of offsets) {
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.position.set(px, py, pz);
    centerDice.add(pip);
  }

  return group;
}

export function buildZonePavilion(accentColor: string, roofShape: 'dome' | 'gable' | 'prism'): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.38, metalness: 0.12 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#E9E2FF', roughness: 0.5 });

  // Base platform
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 3.0), pillarMat);
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main kiosk body
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.0, 2.3), baseMat);
  body.position.y = 1.28;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Entrance arch frame
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.14), roofMat);
  door.position.set(0, 0.96, 1.15);
  group.add(door);

  // Decorative side pillars
  for (const sx of [-1.2, 1.2]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 10), pillarMat);
    p.position.set(sx, 1.38, 1.15);
    p.castShadow = true;
    group.add(p);
  }

  // Roof silhouette
  if (roofShape === 'dome') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.55, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
    dome.position.y = 2.26;
    dome.castShadow = true;
    group.add(dome);
  } else if (roofShape === 'prism') {
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(1.25), roofMat);
    prism.position.y = 2.95;
    prism.castShadow = true;
    group.add(prism);
  } else {
    const gable = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.25, 4), roofMat);
    gable.position.y = 2.9;
    gable.rotation.y = Math.PI / 4;
    gable.castShadow = true;
    group.add(gable);
  }

  // Glowing beacon orb above entrance
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    })
  );
  orb.position.set(0, 3.8, 0);
  group.add(orb);

  return group;
}

export function buildNoticeBoard(accentColor: string): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#EAE2FA', roughness: 0.7 });
  const boardMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35 });

  for (const x of [-0.95, 0.95]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.0, 8), woodMat);
    post.position.set(x, 1.0, 0);
    post.castShadow = true;
    group.add(post);
  }

  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.35, 0.14), trimMat);
  panel.position.set(0, 1.5, 0);
  panel.castShadow = true;
  group.add(panel);

  const face = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.15, 0.16), boardMat);
  face.position.set(0, 1.5, 0.01);
  group.add(face);

  return group;
}

export function buildFurnitureMesh(
  item: FurnitureItem | undefined,
  attachedCard?: PhotocardItem
): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.primaryColor || '#B8A5FF';
  const accent = item?.accentColor || '#FFFFFF';
  const matPrimary = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.62 });
  const matAccent = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.42 });
  const matWood = new THREE.MeshStandardMaterial({ color: '#E8DFD1', roughness: 0.72 });

  const type = item?.modelType || 'dice-cube';

  switch (type) {
    case 'sofa': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.46, 0.96), matPrimary);
      seat.position.y = 0.34;
      seat.castShadow = true;
      seat.receiveShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 0.24), matPrimary);
      back.position.set(0, 0.68, -0.36);
      back.castShadow = true;
      const cushionL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.24), matAccent);
      cushionL.position.set(-0.65, 0.66, -0.15);
      const cushionR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.24), matAccent);
      cushionR.position.set(0.65, 0.66, -0.15);
      group.add(seat, back, cushionL, cushionR);
      break;
    }
    case 'rug': {
      const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.38, 0.04, 28), matPrimary);
      rug.position.y = 0.02;
      rug.receiveShadow = true;
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.045, 24), matAccent);
      inner.position.y = 0.022;
      group.add(rug, inner);
      break;
    }
    case 'photocard-stand':
    case 'poster-frame': {
      const isPoster = type === 'poster-frame';
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(isPoster ? 1.0 : 0.62, 0.12, 0.38),
        matPrimary
      );
      base.position.y = 0.06;
      const holder = new THREE.Mesh(
        new THREE.BoxGeometry(isPoster ? 0.92 : 0.56, isPoster ? 1.32 : 0.82, 0.06),
        matAccent
      );
      holder.position.y = isPoster ? 0.78 : 0.52;
      holder.castShadow = true;
      group.add(base, holder);

      const tex = createPhotocardCanvasTexture(attachedCard);
      const cardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(isPoster ? 0.82 : 0.48, isPoster ? 1.18 : 0.7),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      cardFace.position.set(0, isPoster ? 0.78 : 0.52, 0.035);
      group.add(cardFace);
      break;
    }
    case 'shelf': {
      for (const sx of [-0.75, 0.75]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.52), matWood);
        side.position.set(sx, 0.85, 0);
        side.castShadow = true;
        group.add(side);
      }
      for (const sy of [0.18, 0.75, 1.32, 1.66]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.06, 0.54), matPrimary);
        board.position.set(0, sy, 0);
        board.castShadow = true;
        group.add(board);
      }
      const miniCube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), matAccent);
      miniCube.position.set(-0.35, 0.91, 0);
      const miniOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), matAccent);
      miniOrb.position.set(0.35, 1.49, 0);
      group.add(miniCube, miniOrb);
      break;
    }
    case 'lamp': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.5, 10), matWood);
      pole.position.y = 0.75;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 16), matAccent);
      base.position.y = 0.04;
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 14),
        new THREE.MeshStandardMaterial({
          color: '#FFF7D6',
          emissive: '#FDE68A',
          emissiveIntensity: 0.55,
          roughness: 0.2,
        })
      );
      globe.position.y = 1.62;
      group.add(base, pole, globe);
      break;
    }
    case 'plant': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.42, 12), matAccent);
      pot.position.y = 0.21;
      pot.castShadow = true;
      group.add(pot);
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), matPrimary);
        const angle = (i / 5) * Math.PI * 2;
        leaf.scale.set(1.2, 0.45, 0.8);
        leaf.position.set(Math.cos(angle) * 0.24, 0.58 + (i % 2) * 0.14, Math.sin(angle) * 0.24);
        group.add(leaf);
      }
      break;
    }
    case 'keyboard': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.6), matWood);
      stand.position.y = 0.36;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.52), matPrimary);
      board.position.y = 0.79;
      const keys = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.24), matAccent);
      keys.position.set(0, 0.88, 0.08);
      group.add(stand, board, keys);
      break;
    }
    case 'cafe-counter': {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.85), matPrimary);
      counter.position.y = 0.5;
      counter.castShadow = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.94), matAccent);
      top.position.y = 1.04;
      const machine = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.4), matWood);
      machine.position.set(-0.55, 1.31, 0);
      group.add(counter, top, machine);
      break;
    }
    case 'bistro-table': {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.72, 10), matWood);
      leg.position.y = 0.36;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 20), matPrimary);
      top.position.y = 0.74;
      top.castShadow = true;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 10), matAccent);
      cup.position.set(0.18, 0.84, 0.1);
      group.add(leg, top, cup);
      break;
    }
    case 'pastry-case': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.68, 0.72), matPrimary);
      base.position.y = 0.34;
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.62, 0.64),
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          transparent: true,
          opacity: 0.45,
          roughness: 0.1,
        })
      );
      glass.position.y = 0.99;
      const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 12), matAccent);
      cake.position.set(-0.3, 0.84, 0);
      group.add(base, glass, cake);
      break;
    }
    default: {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.78), matPrimary);
      cube.position.y = 0.39;
      cube.castShadow = true;
      group.add(cube);
      break;
    }
  }

  return group;
}
