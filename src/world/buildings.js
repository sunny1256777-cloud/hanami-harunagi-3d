// Authentic Seto Inland Sea town buildings, shops, vending machine, payphone, laundry,
// harbour waiting shelter (港の待合), floating pier, ferry (はるなぎ丸), and catenary utility poles.
// Upgraded with recessed windows (dark interior backing + cream blind + wooden sill),
// kawara ridge caps, gutters/downspouts, and soft feathered Contact AO strips/discs.
import * as THREE from "three";
import {
  getGroundHeight,
  addCollider,
  addInteractable,
  PROMENADE_Y,
  SEA_LEVEL,
} from "../config.js";
import {
  makeMaterial,
  makeSignTexture,
  makeStripedAwningTex,
  makeVendingFrontTex,
  makeTimetableTex,
  makeCommunityBoardTex,
  makeHazardStripeTex,
  makeContactAOTex,
} from "../textures.js";
import { loadGLBProp } from "./humanBuilder.js";

function addGableRoof(parent, w, d, h, y, mat, over = 0.55, ridgeMat = null) {
  const shape = new THREE.Shape();
  shape.moveTo(-(d * 0.5 + over), 0);
  shape.lineTo(0, h);
  shape.lineTo(d * 0.5 + over, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w + over * 2, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  geo.translate(-(w + over * 2) * 0.5, y, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Kawara tile spine ridge cap + end caps (onigawara silhouette)
  const rMat = ridgeMat || new THREE.MeshStandardMaterial({ color: "#262b31", roughness: 0.52, metalness: 0.18 });
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + over * 2 + 0.12, 0.22, 0.28), rMat);
  ridge.position.set(0, y + h + 0.08, 0);
  ridge.castShadow = true;
  parent.add(ridge);
  [-1, 1].forEach((side) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.34), rMat);
    cap.position.set(side * (w * 0.5 + over + 0.02), y + h + 0.12, 0);
    parent.add(cap);
  });

  // Wooden eaves fascia boards + projecting rafter tails (daruki) under overhangs
  const fasciaMat = new THREE.MeshStandardMaterial({ color: "#32241a", roughness: 0.8 });
  const slopeLen = w + over * 2 + 0.04;
  [-1, 1].forEach((zSide) => {
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.16, 0.06), fasciaMat);
    fascia.position.set(0, y - 0.05, zSide * (d * 0.5 + over - 0.04));
    parent.add(fascia);
    for (let rx = -w * 0.5 - over + 0.25; rx <= w * 0.5 + over - 0.24; rx += 0.65) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.32), fasciaMat);
      rafter.position.set(rx, y - 0.08, zSide * (d * 0.5 + over - 0.22));
      rafter.rotation.x = zSide * Math.atan2(h, d * 0.5 + over);
      parent.add(rafter);
    }
  });

  return mesh;
}

export function buildBuildings(scene, onBuyDrink) {
  const group = new THREE.Group();
  const swayItems = [];

  const kawaraMat = makeMaterial("kawara", 4, 2.5, { roughness: 0.58, metalness: 0.12, normalScale: 1.15 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: "#2d3238", roughness: 0.52, metalness: 0.18 });
  const cedarMat = makeMaterial("cedar", 3, 2, { roughness: 0.86, normalScale: 0.85 });
  const plasterMat = makeMaterial("plaster", 2, 1.5, { roughness: 0.9, normalScale: 0.55 });
  const stuccoSageMat = makeMaterial("stuccoSage", 2.5, 2, { roughness: 0.88, normalScale: 0.55 });
  const concreteMat = makeMaterial("concrete", 3, 2, { roughness: 0.88, normalScale: 0.65 });
  const blockMat = makeMaterial("block", 3, 1.2, { roughness: 0.92, normalScale: 0.9 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: "#34261c", roughness: 0.78 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: "#5c6564", roughness: 0.52, metalness: 0.45 });
  const blindMat = new THREE.MeshStandardMaterial({ color: "#e8e0cf", roughness: 0.9, transparent: true, opacity: 0.88 });
  const darkInteriorMat = new THREE.MeshStandardMaterial({ color: "#15181c", roughness: 0.96 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: "#384e5c",
    roughness: 0.08,
    metalness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.56,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: "#2c221a", roughness: 0.76 });
  const redBoxMat = new THREE.MeshStandardMaterial({ color: "#a82f25", roughness: 0.42, metalness: 0.12 });

  const aoRadialMat = new THREE.MeshBasicMaterial({
    map: makeContactAOTex("radial"),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const aoStripMat = new THREE.MeshBasicMaterial({
    map: makeContactAOTex("strip"),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  const addRadialAO = (parent, x, y, z, rx, rz = rx) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), aoRadialMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.renderOrder = 1;
    parent.add(m);
  };

  // Helper: add vertical gutter/downspout attached to a corner of a building
  const addDownspout = (parent, x, z, h, yBase = 0, mat = pipeMat) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, h, 8), mat);
    pipe.position.set(x, yBase + h * 0.5, z);
    pipe.castShadow = true;
    parent.add(pipe);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.09), mat);
    foot.position.set(x, yBase + 0.06, z);
    parent.add(foot);
  };

  // Helper: recessed architectural window (dark interior backing + cream blind/curtain + glazed glass + outer sill + wooden frame/lattice)
  const addWindow = (parent, w, h, x, y, z, ry = 0, lattice = false, blindFrac = 0.34) => {
    const wg = new THREE.Group();
    const backing = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), darkInteriorMat);
    backing.position.z = -0.055;
    wg.add(backing);

    if (blindFrac > 0.05) {
      const bh = h * blindFrac;
      const blind = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, bh), blindMat);
      blind.position.set(0, h * 0.5 - bh * 0.5 - 0.02, -0.032);
      wg.add(blind);
    }

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), windowGlassMat);
    glass.position.z = 0.0;
    wg.add(glass);

    // 4-sided recessed wooden outer frame (top/bottom/left/right)
    const fThick = 0.075;
    const fDepth = 0.11;
    const topF = new THREE.Mesh(new THREE.BoxGeometry(w + fThick * 2, fThick, fDepth), frameMat);
    topF.position.set(0, h * 0.5 + fThick * 0.5, -0.01);
    const botF = topF.clone();
    botF.position.y = -h * 0.5 - fThick * 0.5;
    const lF = new THREE.Mesh(new THREE.BoxGeometry(fThick, h, fDepth), frameMat);
    lF.position.set(-w * 0.5 - fThick * 0.5, 0, -0.01);
    const rF = lF.clone();
    rF.position.x = w * 0.5 + fThick * 0.5;
    // Protruding wooden drip sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + fThick * 2 + 0.08, 0.055, 0.19), darkWoodMat);
    sill.position.set(0, -h * 0.5 - fThick - 0.01, 0.045);
    sill.castShadow = true;
    wg.add(topF, botF, lF, rF, sill);

    if (lattice) {
      for (let lx = -w * 0.42; lx <= w * 0.43; lx += 0.14) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, h, 0.04), frameMat);
        bar.position.set(lx, 0, 0.028);
        wg.add(bar);
      }
      // Subtle center horizontal rail on machiya lattice
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, 0.04), frameMat);
      midRail.position.set(0, 0, 0.026);
      wg.add(midRail);
    } else {
      // Center vertical mullion
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.045), frameMat);
      mul.position.set(0, 0, 0.02);
      wg.add(mul);
    }

    wg.position.set(x, y, z);
    wg.rotation.y = ry;
    parent.add(wg);
  };

  // Helper: outdoor AC condenser unit with curved refrigerant conduit actually entering a wall collar!
  const addACUnit = (parent, x, y, z, ry = 0) => {
    const ac = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: "#c5c7c1", roughness: 0.62 });
    const ductMat = new THREE.MeshStandardMaterial({ color: "#8e918c", roughness: 0.68 });
    const collarMat = new THREE.MeshStandardMaterial({ color: "#5e625e", roughness: 0.72 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.58, 0.32), bodyMat);
    box.castShadow = true;
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), new THREE.MeshStandardMaterial({ color: "#282c31", roughness: 0.74 }));
    grille.rotation.x = Math.PI / 2;
    grille.position.set(-0.14, 0, 0.16);
    // Steel mounting feet brackets flush on wall/ground
    [-0.28, 0.28].forEach((fx) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.34), collarMat);
      foot.position.set(fx, -0.32, 0);
      ac.add(foot);
    });
    // Refrigerant insulated line curving smoothly from condenser valve block up into wall collar
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, -0.14, -0.02),
      new THREE.Vector3(0.54, -0.02, -0.08),
      new THREE.Vector3(0.52, 0.36, -0.11),
      new THREE.Vector3(0.52, 1.05, -0.12),
      new THREE.Vector3(0.52, 1.18, -0.18),
    ]);
    const conduit = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.03, 8, false), ductMat);
    conduit.castShadow = true;
    const wallCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), collarMat);
    wallCollar.rotation.x = Math.PI / 2;
    wallCollar.position.set(0.52, 1.18, -0.17);
    // Conduit clip straps anchoring pipe cleanly against wall
    [0.36, 0.78].forEach((cy) => {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.09), collarMat);
      clip.position.set(0.52, cy, -0.13);
      ac.add(clip);
    });
    ac.add(box, grille, conduit, wallCollar);
    ac.position.set(x, y, z);
    ac.rotation.y = ry;
    parent.add(ac);
  };

  // Helper: hanging laundry towel swaying in coastal breeze
  const addLaundry = (parent, x, y, z, color, w = 0.72, h = 0.92, ry = 0) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.94, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(w, h, 2, 4);
    geo.translate(0, -h * 0.5, 0);
    const cloth = new THREE.Mesh(geo, mat);
    cloth.position.set(x, y, z);
    cloth.rotation.y = ry;
    cloth.castShadow = true;
    parent.add(cloth);
    swayItems.push({ mesh: cloth, phase: x * 1.3 + z * 0.7, amp: 0.11 });
  };

  // Helper: real CC-BY terracotta potted plant GLB (replaces cartoon sphere clusters)
  const addPottedPlant = (x, y, z, flowerColor = null) => {
    const modelUrl = flowerColor === "#c9382e" ? "/assets/models/plant.glb" : "/assets/models/potted_plant.glb";
    const targetH = flowerColor === "#c9382e" ? 0.68 : 0.46;
    const planted = loadGLBProp(modelUrl, {
      targetHeight: targetH,
      rotY: ((x * 3.1 + z * 1.7) % 6.28),
      minRoughness: 0.72,
      envMapIntensity: 0.42,
    });
    planted.group.position.set(x, y, z);
    group.add(planted.group);
    addRadialAO(group, x, y + 0.015, z, 0.28);
  };

  // --------------------------------------------------------------
  // 1. Old Machiya Cedar Townhouse (West South, x = -8.1, z = 14.5)
  // --------------------------------------------------------------
  {
    const m = new THREE.Group();
    const gy = getGroundHeight(-8.4, 14.5);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.0, 9.6), cedarMat);
    bot.position.y = 1.5;
    bot.castShadow = true;
    bot.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.75, 9.4), plasterMat);
    top.position.y = 4.37;
    top.castShadow = true;
    top.receiveShadow = true;
    m.add(bot, top);

    addGableRoof(m, 7.2, 9.6, 2.0, 5.75, kawaraMat, 0.55, ridgeMat);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 10.0), kawaraMat);
    eave.position.set(4.1, 2.86, 0);
    eave.rotation.z = -0.26;
    eave.castShadow = true;
    m.add(eave);

    // Rain gutter + vertical downspouts
    const eGutter = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 10.0, 8), pipeMat);
    eGutter.rotation.x = Math.PI / 2;
    eGutter.position.set(4.62, 2.72, 0);
    m.add(eGutter);
    addDownspout(m, 3.68, -4.68, 2.8, 0);
    addDownspout(m, 3.68, 4.68, 2.8, 0);

    addWindow(m, 2.4, 1.55, 3.63, 1.4, -1.8, Math.PI / 2, true, 0.25);
    addWindow(m, 2.4, 1.55, 3.63, 1.4, 2.1, Math.PI / 2, true, 0.45);
    addWindow(m, 2.8, 1.15, 3.53, 4.35, 0, Math.PI / 2, true, 0.22);
    addACUnit(m, 3.65, 0.85, -3.9, Math.PI / 2);

    // Ground Contact AO strip along street frontage
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 0.9), aoStripMat);
    ao.rotation.x = -Math.PI / 2;
    ao.rotation.z = -Math.PI / 2;
    ao.position.set(4.02, 0.02, 0);
    m.add(ao);

    m.position.set(-8.1, gy, 14.5);
    group.add(m);
    addCollider(-11.8, -4.3, 9.6, 19.4, null, "machiya_w");
    addPottedPlant(-4.2, gy, 16.5, "#cc5460");
    addPottedPlant(-4.15, gy, 17.2, "#f0c869");
  }

  // Community bulletin board + red cylindrical postbox
  {
    const gy = getGroundHeight(-4.0, 8.2);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 1.95), new THREE.MeshStandardMaterial({ map: makeCommunityBoardTex(), roughness: 0.72 }));
    board.position.set(-4.3, gy + 1.55, 8.0);
    board.castShadow = true;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.25, 0.1), darkWoodMat);
    p1.position.set(-4.3, gy + 1.12, 7.15);
    const p2 = p1.clone();
    p2.position.z = 8.85;
    const pbRoof = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 2.2), kawaraMat);
    pbRoof.position.set(-4.3, gy + 2.28, 8.0);
    group.add(board, p1, p2, pbRoof);
    addRadialAO(group, -4.3, gy + 0.015, 7.15, 0.2);
    addRadialAO(group, -4.3, gy + 0.015, 8.85, 0.2);

    const postbox = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.28, 12), redBoxMat);
    postbox.position.set(-3.95, gy + 0.64, 5.9);
    postbox.castShadow = true;
    const pbCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), redBoxMat);
    pbCap.position.set(-3.95, gy + 1.28, 5.9);
    group.add(postbox, pbCap);
    addRadialAO(group, -3.95, gy + 0.018, 5.9, 0.42);
    addCollider(-4.4, -3.6, 5.5, 6.3, null, "postbox");
  }

  // --------------------------------------------------------------
  // 2. Hashimoto General Store (はしもと商店, x=-8.4, z=25.5)
  // --------------------------------------------------------------
  {
    const s = new THREE.Group();
    const gy = getGroundHeight(-8.4, 25.5);
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.6, 10.2), cedarMat);
    body.position.y = 2.8;
    body.castShadow = true;
    body.receiveShadow = true;
    s.add(body);
    addGableRoof(s, 7.2, 10.2, 1.8, 5.6, kawaraMat, 0.5, ridgeMat);

    // Front teal-corrugated awning + painted green gutter & downspout
    const greenPipeMat = new THREE.MeshStandardMaterial({ color: "#508e80", roughness: 0.48, metalness: 0.2 });
    const awn = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 10.4), makeMaterial("corrugated", 1, 6, { roughness: 0.52, metalness: 0.3 }));
    awn.position.set(4.15, 2.82, 0);
    awn.rotation.z = -0.22;
    awn.castShadow = true;
    s.add(awn);
    const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 10.5, 8), greenPipeMat);
    gutter.rotation.x = Math.PI / 2;
    gutter.position.set(4.85, 2.66, 0);
    s.add(gutter);
    addDownspout(s, 3.68, 4.9, 2.7, 0, greenPipeMat);
    addDownspout(s, 3.68, -4.9, 2.7, 0, greenPipeMat);

    const shopSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.68, 4.4),
      new THREE.MeshStandardMaterial({
        map: makeSignTexture({ bg: "#2e241b", border: "#9c8364", borderW: 8, w: 640, h: 120, lines: [{ text: "はしもと商店", size: 70, color: "#efe8d5" }] }),
        roughness: 0.72,
      })
    );
    shopSign.position.set(3.66, 3.65, -0.4);
    s.add(shopSign);

    addWindow(s, 3.2, 1.8, 3.63, 1.35, -1.6, Math.PI / 2, true, 0.18);
    const bMat = makeMaterial("cedar", 1, 0.4, { color: "#80664c", roughness: 0.8 });
    [-0.14, 0, 0.14].forEach((bx) => {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 1.85), bMat);
      slat.position.set(4.02 + bx, 0.44, -0.6);
      slat.castShadow = true;
      s.add(slat);
    });
    [[-0.14, -1.35], [0.14, -1.35], [-0.14, 0.15], [0.14, 0.15]].forEach(([bx, bz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), darkWoodMat);
      leg.position.set(4.02 + bx, 0.21, bz);
      s.add(leg);
    });
    addRadialAO(s, 4.02, 0.02, -0.6, 0.36, 1.05);

    const tabako = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.34, 0.56),
      new THREE.MeshStandardMaterial({ map: makeSignTexture({ bg: "#9e2d2b", border: "#f5efe6", borderW: 10, w: 256, h: 160, lines: [{ text: "たばこ", size: 68, color: "#f8f4ed" }] }) })
    );
    tabako.position.set(3.65, 1.86, 1.45);
    const shio = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.48, 0.42),
      new THREE.MeshStandardMaterial({ map: makeSignTexture({ bg: "#274a75", border: "#f5efe6", borderW: 10, w: 200, h: 240, lines: [{ text: "塩", size: 118, color: "#f8f4ed" }] }) })
    );
    shio.position.set(3.65, 1.36, 1.45);
    s.add(tabako, shio);

    // Pink Rotary Payphone
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.42), darkWoodMat);
    shelf.position.set(3.78, 0.96, 1.45);
    const pMat = new THREE.MeshStandardMaterial({ color: "#d98ca2", roughness: 0.32, metalness: 0.08 });
    const phoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.25), pMat);
    phoneBase.position.set(3.78, 1.06, 1.45);
    const phoneSlope = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.22), pMat);
    phoneSlope.position.set(3.81, 1.13, 1.45);
    phoneSlope.rotation.z = -0.35;
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.015, 16), new THREE.MeshStandardMaterial({ color: "#f6f2eb", roughness: 0.35 }));
    dial.rotation.z = Math.PI / 2 - 0.35;
    dial.position.set(3.9, 1.14, 1.45);
    const handset = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.24, 6, 8), pMat);
    handset.rotation.x = Math.PI / 2;
    handset.position.set(3.76, 1.24, 1.45);
    s.add(shelf, phoneBase, phoneSlope, dial, handset);

    // Glowing White Vending Machine "ひとやすみ" (restrained bloom so cans stay crisp & legible!)
    const vend = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.88, 1.06),
      [
        new THREE.MeshStandardMaterial({ map: makeVendingFrontTex(), emissive: "#9ac2cc", emissiveIntensity: 0.16, roughness: 0.44, metalness: 0.05 }),
        new THREE.MeshStandardMaterial({ color: "#d6dbde", roughness: 0.52 }),
        new THREE.MeshStandardMaterial({ color: "#d6dbde", roughness: 0.52 }),
        new THREE.MeshStandardMaterial({ color: "#2b2f33", roughness: 0.8 }),
        new THREE.MeshStandardMaterial({ color: "#d6dbde", roughness: 0.52 }),
        new THREE.MeshStandardMaterial({ color: "#d6dbde", roughness: 0.52 }),
      ]
    );
    vend.position.set(4.06, 0.94, 3.05);
    vend.castShadow = true;
    vend.receiveShadow = true;
    s.add(vend);
    addRadialAO(s, 4.06, 0.022, 3.05, 0.65, 0.78);
    addRadialAO(s, 3.96, 0.022, 3.92, 0.38, 0.44);

    const vendLight = new THREE.PointLight("#c6e4ea", 0.55, 3.6, 2);
    vendLight.position.set(4.65, 1.45, 3.05);
    s.add(vendLight);

    const crateMat = new THREE.MeshStandardMaterial({ color: "#c9a22e", roughness: 0.65 });
    const bottleMat = new THREE.MeshStandardMaterial({ color: "#4d2e18", roughness: 0.26 });
    [0.16, 0.48].forEach((cy) => {
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.46), crateMat);
      cr.position.set(3.96, cy, 3.92);
      cr.castShadow = true;
      s.add(cr);
      const cav = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.4), new THREE.MeshStandardMaterial({ color: "#261e12" }));
      cav.position.set(3.96, cy + 0.145, 3.92);
      s.add(cav);
      if (cy > 0.3) {
        [-0.1, 0, 0.1].forEach((bz) => {
          [-0.08, 0.08].forEach((bx) => {
            const btl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.12, 8), bottleMat);
            btl.position.set(3.96 + bx, cy + 0.18, 3.92 + bz);
            s.add(btl);
          });
        });
      }
    });

    s.position.set(-8.4, gy, 25.5);
    group.add(s);
    addCollider(-12.0, -4.1, 20.4, 30.6, null, "hashimoto");

    addInteractable({
      id: "vending",
      pos: new THREE.Vector3(-4.1, gy + 1.0, 28.55),
      radius: 2.3,
      label: "Buy cold green tea (¥130)",
      labelJp: "お茶を買う (¥130)",
      action: () => onBuyDrink && onBuyDrink(),
    });
    addPottedPlant(-4.0, gy, 22.8, "#c9382e");
  }

  // --------------------------------------------------------------
  // 3. Sage Two-Story House w/ Balcony Laundry & Red Mailbox (x=+8.6, z=26.2)
  // --------------------------------------------------------------
  {
    const h = new THREE.Group();
    const gy = getGroundHeight(8.6, 26.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.8, 8.8), stuccoSageMat);
    body.position.y = 2.9;
    body.castShadow = true;
    body.receiveShadow = true;
    h.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.34, 9.4), kawaraMat);
    roof.position.y = 5.9;
    roof.castShadow = true;
    h.add(roof);
    addDownspout(h, -3.86, 4.25, 5.8, 0);
    addDownspout(h, -3.86, -4.25, 5.8, 0);

    const fence = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 8.8), blockMat);
    fence.position.set(-4.65, 0.72, 0);
    fence.castShadow = true;
    h.add(fence);
    const mb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.28), redBoxMat);
    mb.position.set(-4.82, 1.32, -1.6);
    h.add(mb);
    // Fence base AO strip
    const fAO = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 0.72), aoStripMat);
    fAO.rotation.x = -Math.PI / 2;
    fAO.rotation.z = Math.PI / 2;
    fAO.position.set(-5.05, 0.02, 0);
    h.add(fAO);

    const balc = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 4.6), darkWoodMat);
    balc.position.set(-4.2, 3.05, -0.4);
    const bRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 4.6), new THREE.MeshStandardMaterial({ color: "#323539", metalness: 0.7 }));
    bRail.position.set(-4.72, 3.55, -0.4);
    h.add(balc, bRail);
    // Horizontal laundry pole + hanging towels clipped with tiny clothespins
    const lPoleMat = new THREE.MeshStandardMaterial({ color: "#bcc2c5", metalness: 0.78, roughness: 0.32 });
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.6, 8), lPoleMat);
    lPole.rotation.x = Math.PI / 2;
    lPole.position.set(-4.76, 4.02, -0.45);
    h.add(lPole);
    [-1.8, 0.9].forEach((pz) => {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.04), lPoleMat);
      brk.position.set(-4.72, 3.96, pz);
      h.add(brk);
    });
    const addClippedTowel = (tx, ty, tz, col, w, ht, ry) => {
      addLaundry(h, tx, ty - 0.03, tz, col, w, ht, ry);
      [-w * 0.32, w * 0.32].forEach((off) => {
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.03), new THREE.MeshStandardMaterial({ color: "#e8e4da", roughness: 0.5 }));
        pin.position.set(tx + (Math.abs(ry) > 0.5 ? 0 : off), ty + 0.01, tz + (Math.abs(ry) > 0.5 ? off : 0));
        h.add(pin);
      });
    };
    addClippedTowel(-4.76, 4.02, -1.35, "#ece8e0", 0.7, 0.95, -Math.PI / 2);
    addClippedTowel(-4.76, 4.02, -0.42, "#ddb6bc", 0.65, 0.88, -Math.PI / 2);
    addClippedTowel(-4.76, 4.02, 0.45, "#e8e4d8", 0.62, 0.8, -Math.PI / 2);

    addWindow(h, 2.2, 1.5, -3.83, 1.5, 1.6, -Math.PI / 2, true, 0.3);
    addWindow(h, 2.8, 1.4, -3.83, 4.2, -0.4, -Math.PI / 2, true, 0.42);
    h.position.set(8.6, gy, 26.2);
    group.add(h);
    addCollider(3.7, 12.6, 21.8, 30.8, null, "sage_house");
  }

  // --------------------------------------------------------------
  // 4. Hanaharuka Corner 3-Story Apartment (花はるか, x=+8.4, z=-8.2)
  // --------------------------------------------------------------
  {
    const a = new THREE.Group();
    const gy = getGroundHeight(8.4, -8.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.8, 8.2, 8.8), concreteMat);
    body.position.y = 4.1;
    body.castShadow = true;
    body.receiveShadow = true;
    a.add(body);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.35, 9.1), makeMaterial("concrete", 3, 2, { color: "#8c8f8a", roughness: 0.88 }));
    roofCap.position.y = 8.32;
    a.add(roofCap);
    addDownspout(a, -3.96, 4.28, 8.2, 0);
    addDownspout(a, -3.96, -4.28, 8.2, 0);

    // Hanaharuka balconies: concrete curb + real steel pipe railings + laundry poles & clothespins (matching f_035.jpg!)
    const hRailMat = new THREE.MeshStandardMaterial({ color: "#3d4349", metalness: 0.74, roughness: 0.4 });
    const hPoleMat = new THREE.MeshStandardMaterial({ color: "#c2c8cc", metalness: 0.78, roughness: 0.3 });
    [3.05, 5.75].forEach((by, idx) => {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 8.2), concreteMat);
      sl.position.set(-4.35, by, 0);
      const pw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 8.2), concreteMat);
      pw.position.set(-4.84, by + 0.44, 0);
      const railW = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 8.2, 8), hRailMat);
      railW.rotation.x = Math.PI / 2;
      railW.position.set(-4.84, by + 1.04, 0);
      a.add(sl, pw, railW);
      for (let rz = -3.8; rz <= 3.81; rz += 1.9) {
        const rp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), hRailMat);
        rp.position.set(-4.84, by + 0.9, rz);
        a.add(rp);
      }
      if (idx === 0) {
        const lpW = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.2, 8), hPoleMat);
        lpW.rotation.x = Math.PI / 2;
        lpW.position.set(-4.98, by + 1.16, 1.15);
        a.add(lpW);
        addLaundry(a, -4.98, by + 1.14, 2.1, "#eeeae2", 0.72, 0.96, -Math.PI / 2);
        addLaundry(a, -4.98, by + 1.14, 1.15, "#e6e3da", 0.65, 0.84, -Math.PI / 2);
        addLaundry(a, -4.98, by + 1.14, 0.25, "#bccfd9", 0.6, 0.8, -Math.PI / 2);
      }
      addWindow(a, 1.9, 1.6, -3.93, by + 1.1, 1.8, -Math.PI / 2, false, 0.36);
      addWindow(a, 1.9, 1.6, -3.93, by + 1.1, -1.8, -Math.PI / 2, false, 0.28);

      const slS = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 1.15), concreteMat);
      slS.position.set(0, by, 4.9);
      const pwS = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.72, 0.16), concreteMat);
      pwS.position.set(0, by + 0.44, 5.4);
      const railS = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 7.6, 8), hRailMat);
      railS.rotation.z = Math.PI / 2;
      railS.position.set(0, by + 1.04, 5.4);
      a.add(slS, pwS, railS);
      for (let rx = -3.4; rx <= 3.41; rx += 1.7) {
        const rp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), hRailMat);
        rp.position.set(rx, by + 0.9, 5.4);
        a.add(rp);
      }
      addWindow(a, 1.9, 1.55, -1.8, by + 1.1, 4.42, 0, false, 0.32);
      addWindow(a, 1.9, 1.55, 1.8, by + 1.1, 4.42, 0, false, 0.44);
      if (idx === 0) {
        const lpS = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 8), hPoleMat);
        lpS.rotation.z = Math.PI / 2;
        lpS.position.set(0.02, by + 1.16, 5.54);
        a.add(lpS);
        addLaundry(a, -0.4, by + 1.14, 5.54, "#eeeae2", 0.72, 0.96, 0);
        addLaundry(a, 0.45, by + 1.14, 5.54, "#cdd9e2", 0.66, 0.85, 0);
      }
    });

    const awnTex = makeStripedAwningTex("#3b6e49", "#f2efe6");
    const awnMat = new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.78, side: THREE.DoubleSide });
    const awnGeoS = new THREE.CylinderGeometry(1.05, 1.05, 7.6, 12, 1, true, 0, Math.PI * 0.52);
    awnGeoS.rotateZ(Math.PI / 2);
    const awnS = new THREE.Mesh(awnGeoS, awnMat);
    awnS.position.set(0, 2.05, 4.42);
    awnS.castShadow = true;
    a.add(awnS);
    const awnGeo = new THREE.CylinderGeometry(1.1, 1.1, 7.6, 12, 1, true, 0, Math.PI * 0.52);
    awnGeo.rotateX(Math.PI / 2);
    awnGeo.rotateZ(Math.PI / 2);
    const awn = new THREE.Mesh(awnGeo, awnMat);
    awn.position.set(-3.95, 2.05, 0.6);
    awn.castShadow = true;
    a.add(awn);

    const hSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.56, 2.8),
      new THREE.MeshStandardMaterial({
        map: makeSignTexture({ bg: "#f4f1ea", border: "#4d6b52", borderW: 8, w: 420, h: 100, lines: [{ text: "花はるか", size: 60, color: "#344a38" }] }),
        roughness: 0.6,
      })
    );
    hSign.position.set(-3.95, 3.35, 2.0);
    a.add(hSign);

    addACUnit(a, -3.98, 6.2, -3.3, -Math.PI / 2);
    addACUnit(a, -3.98, 3.5, -3.3, -Math.PI / 2);
    a.position.set(8.4, gy, -8.2);
    group.add(a);
    addCollider(4.2, 12.6, -12.8, -3.6, null, "hanaharuka");
  }

  // --------------------------------------------------------------
  // 5. Additional Terraced Hillside & Town Background Houses
  // --------------------------------------------------------------
  const addBackgroundHouse = (x, z, w, h, d, ry, wallMat, hasBlueTarp = false) => {
    const gy = getGroundHeight(x, z);
    const hg = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    b.position.y = h * 0.5 - 0.35;
    b.castShadow = true;
    b.receiveShadow = true;
    hg.add(b);
    addGableRoof(hg, w, d, 1.9, h - 0.35, kawaraMat, 0.5, ridgeMat);
    addWindow(hg, 1.8, 1.15, -w * 0.22, h * 0.62, d * 0.5 + 0.03, 0, true, 0.3);
    addWindow(hg, 1.8, 1.15, w * 0.22, h * 0.62, d * 0.5 + 0.03, 0, true, 0.3);
    addWindow(hg, 1.8, 1.15, 0, h * 0.62, -d * 0.5 - 0.03, Math.PI, true, 0.3);
    if (hasBlueTarp) {
      const tarp = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2.4),
        new THREE.MeshStandardMaterial({ color: "#2d68a6", roughness: 0.45, side: THREE.DoubleSide })
      );
      tarp.position.set(0.6, h + 0.58, d * 0.28);
      tarp.rotation.x = -0.62;
      tarp.rotation.z = 0.08;
      hg.add(tarp);
    }
    hg.position.set(x, gy, z);
    hg.rotation.y = ry;
    group.add(hg);
  };

  addBackgroundHouse(14.5, -24.5, 7.2, 5.2, 6.4, -0.15, plasterMat, true);
  addBackgroundHouse(-15.5, -24.0, 6.8, 5.0, 7.4, 0.12, cedarMat, false);
  addBackgroundHouse(17.5, -34.0, 7.5, 4.8, 6.2, -0.25, stuccoSageMat, false);
  addBackgroundHouse(-18.5, -34.5, 6.5, 4.6, 6.0, 0.2, plasterMat, false);
  addBackgroundHouse(19.5, 16.5, 7.6, 5.6, 8.2, 0.0, plasterMat, false);
  addBackgroundHouse(-20.5, 19.5, 7.2, 5.2, 8.4, 0.05, stuccoSageMat, false);
  addBackgroundHouse(21.5, 29.0, 8.0, 5.4, 7.2, 0.0, cedarMat, false);
  addBackgroundHouse(-21.0, 31.0, 6.8, 4.8, 6.6, 0.0, plasterMat, false);
  addBackgroundHouse(26.5, -10.5, 7.0, 5.2, 7.6, 0.08, concreteMat, false);
  addBackgroundHouse(-23.0, -11.0, 7.0, 5.0, 7.0, -0.08, cedarMat, false);

  // --------------------------------------------------------------
  // 6. Harbour Ferry Waiting Shelter (港の待合, x=-10.5, z=32.8)
  // --------------------------------------------------------------
  {
    const sh = new THREE.Group();
    const gy = -0.15;
    const timberMat = makeMaterial("cedar", 1.2, 1.5, { color: "#735439", roughness: 0.8 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 3.6), makeMaterial("granite", 3, 1.5, { color: "#9c705a", roughness: 0.85 }));
    floor.position.y = 0.08;
    floor.receiveShadow = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.8, 0.22), plasterMat);
    backWall.position.set(0, 1.48, -1.68);
    backWall.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.24, 4.6), kawaraMat);
    roof.position.set(0, 3.05, 0.1);
    roof.rotation.x = 0.09;
    roof.castShadow = true;
    sh.add(floor, backWall, roof);

    [-4.0, -1.35, 1.35, 4.0].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 0.16), timberMat);
      p.position.set(px, 1.5, 1.55);
      p.castShadow = true;
      sh.add(p);
      addRadialAO(sh, px, 0.165, 1.55, 0.26);
    });
    const lowP = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.12), makeMaterial("plasterWarm", 1, 1));
    lowP.position.set(2.65, 0.62, 1.55);
    sh.add(lowP);

    const hSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.62, 0.1),
      new THREE.MeshStandardMaterial({
        map: makeSignTexture({ bg: "#f4f1ea", border: "#4d4338", borderW: 6, w: 512, h: 96, lines: [{ text: "港の待合", size: 62, color: "#1d2228" }] }),
        roughness: 0.65,
      })
    );
    hSign.position.set(0, 2.75, 1.88);
    sh.add(hSign);

    const tt = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.08), new THREE.MeshBasicMaterial({ map: makeTimetableTex() }));
    tt.position.set(-1.1, 1.65, -1.55);
    const clk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 18), new THREE.MeshStandardMaterial({ color: "#f6f3ec", roughness: 0.4 }));
    clk.rotation.x = Math.PI / 2;
    clk.position.set(-2.5, 2.15, -1.54);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.44, 0.56), makeMaterial("walnut", 2, 0.6, { color: "#a4896c", roughness: 0.78 }));
    bench.position.set(-0.6, 0.34, -1.1);
    addRadialAO(sh, -0.6, 0.165, -1.1, 1.8, 0.48);
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 18), new THREE.MeshStandardMaterial({ color: "#d65d2a", roughness: 0.5 }));
    buoy.position.set(4.0, 1.48, 1.68);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: "#fff2c6" }));
    lamp.position.set(0, 2.66, 0.1);
    const sLight = new THREE.PointLight("#ffe8b6", 1.2, 7.5, 2);
    sLight.position.set(0, 2.5, 0.2);
    sh.add(tt, clk, bench, buoy, lamp, sLight);

    sh.position.set(-10.5, gy, 32.8);
    group.add(sh);
    addCollider(-14.8, -6.2, 30.8, 32.0, null, "shelter_back");
  }

  // --------------------------------------------------------------
  // 7. Floating Pier, Gangway, Twin Yellow Mooring Pilings & Ferry Boat (はるなぎ丸)
  // --------------------------------------------------------------
  const pierGroup = new THREE.Group();
  const gangMat = new THREE.MeshStandardMaterial({ color: "#788086", roughness: 0.48, metalness: 0.68 });
  const rampLen = Math.hypot(6.2, PROMENADE_Y - (SEA_LEVEL + 0.72));
  const rampPitch = Math.atan2(PROMENADE_Y - (SEA_LEVEL + 0.72), 6.2);
  const rampMidY = (PROMENADE_Y + (SEA_LEVEL + 0.72)) * 0.5;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, rampLen), gangMat);
  ramp.position.set(-15.5, rampMidY, 51.6);
  ramp.rotation.x = rampPitch;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  pierGroup.add(ramp);
  [-1.08, 1.08].forEach((rx) => {
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, rampLen), new THREE.MeshStandardMaterial({ color: "#bcc4c9", metalness: 0.75, roughness: 0.36 }));
    gr.position.set(-15.5 + rx, rampMidY + 0.92, 51.6);
    gr.rotation.x = rampPitch;
    pierGroup.add(gr);
    for (let k = 0; k <= 4; k++) {
      const f = k / 4;
      const pz = 48.6 + f * 6.0;
      const py = PROMENADE_Y * (1 - f) + (SEA_LEVEL + 0.72) * f;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.94, 0.055), new THREE.MeshStandardMaterial({ color: "#b2babf", metalness: 0.7 }));
      post.position.set(-15.5 + rx, py + 0.47, pz);
      pierGroup.add(post);
    }
  });

  const pontoon = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.72, 6.8), concreteMat);
  pontoon.position.set(-15.5, SEA_LEVEL + 0.36, 57.6);
  pontoon.receiveShadow = true;
  pierGroup.add(pontoon);

  [-19.6, -11.4].forEach((px) => {
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 5.2, 14), new THREE.MeshStandardMaterial({ color: "#363b3e", roughness: 0.68, metalness: 0.48 }));
    pile.position.set(px, SEA_LEVEL + 2.4, 54.4);
    pile.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.75, 14), new THREE.MeshStandardMaterial({ color: "#e0b01e", roughness: 0.42 }));
    cap.position.set(px, SEA_LEVEL + 5.36, 54.4);
    pierGroup.add(pile, cap);
  });
  group.add(pierGroup);

  const ferry = new THREE.Group();
  const hullWhite = new THREE.MeshStandardMaterial({ color: "#e6e4dc", roughness: 0.42, metalness: 0.14 });
  const trimDark = new THREE.MeshStandardMaterial({ color: "#2c363e", roughness: 0.56, metalness: 0.5 });
  const railMetal = new THREE.MeshStandardMaterial({ color: "#c2c9cd", roughness: 0.38, metalness: 0.78 });
  const stripeTeal = new THREE.MeshStandardMaterial({ color: "#235c67", roughness: 0.4, metalness: 0.12 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.55, 4.4), hullWhite);
  hull.position.y = 0.78;
  hull.castShadow = true;
  const bowShape = new THREE.Shape();
  bowShape.moveTo(-2.2, 0);
  bowShape.quadraticCurveTo(-2.2, -1.65, 0, -2.55);
  bowShape.quadraticCurveTo(2.2, -1.65, 2.2, 0);
  bowShape.closePath();
  const bowGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 1.58, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  bowGeo.rotateX(Math.PI / 2);
  bowGeo.rotateZ(Math.PI / 2);
  const bow = new THREE.Mesh(bowGeo, hullWhite);
  bow.position.set(-6.1, 1.56, 0);
  const gunwale = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.16, 4.52), trimDark);
  gunwale.position.y = 1.58;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.28, 4.48), stripeTeal);
  stripe.position.y = 1.08;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.1, 3.65), hullWhite);
  cabin.position.set(0.4, 2.58, 0);
  cabin.castShadow = true;
  const cabinRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(7.45, 0.16, 3.9), trimDark);
  cabinRoofTrim.position.set(0.4, 3.68, 0);
  // Upper deck safety railings around cabin roof
  [-1.78, 1.78].forEach((rz) => {
    const rTop = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.045, 0.045), railMetal);
    rTop.position.set(0.4, 4.42, rz);
    const rMid = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.032, 0.032), railMetal);
    rMid.position.set(0.4, 4.08, rz);
    ferry.add(rTop, rMid);
    for (let rx = -3.0; rx <= 3.8; rx += 1.12) {
      const rp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.04), railMetal);
      rp.position.set(rx, 4.05, rz);
      ferry.add(rp);
    }
  });
  [-1.85, 1.85].forEach((wz) => {
    for (let wx = -2.2; wx <= 3.0; wx += 1.25) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.88, 0.06), trimDark);
      wf.position.set(wx, 2.75, wz);
      const wp = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.74), windowGlassMat);
      wp.position.set(wx, 2.75, wz + (wz < 0 ? -0.036 : 0.036));
      if (wz < 0) wp.rotation.y = Math.PI;
      ferry.add(wf, wp);
    }
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.25, 2.95), hullWhite);
  bridge.position.set(1.3, 4.25, 0);
  const bCap = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.14, 3.22), trimDark);
  bCap.position.set(1.3, 4.92, 0);
  const bWin = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.55, 2.45), windowGlassMat);
  bWin.position.set(1.3, 4.42, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 8), railMetal);
  mast.position.set(1.3, 5.85, 0);
  const buoyF = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 14), new THREE.MeshStandardMaterial({ color: "#d65d2a", roughness: 0.5 }));
  buoyF.position.set(3.2, 2.0, -1.88);
  const ferrySign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.42),
    new THREE.MeshBasicMaterial({ map: makeSignTexture({ bg: "rgba(0,0,0,0)", borderW: 0, w: 320, h: 64, lines: [{ text: "はるなぎ丸", size: 42, color: "#1c3842" }] }), transparent: true })
  );
  ferrySign.position.set(-2.6, 1.38, -2.26);
  ferrySign.rotation.y = Math.PI;
  ferry.add(bow, gunwale, cabinRoofTrim, bCap, bWin, buoyF, ferrySign);
  [-3.8, 0, 3.8].forEach((fx) => {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 12), new THREE.MeshStandardMaterial({ color: "#181a1d", roughness: 0.88 }));
    tire.position.set(fx, 0.82, -2.25);
    ferry.add(tire);
  });
  ferry.add(hull, stripe, cabin, bridge, mast);
  ferry.position.set(-15.5, SEA_LEVEL - 0.12, 64.2);
  group.add(ferry);

  const skiff = new THREE.Group();
  const skHull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 2.1), new THREE.MeshStandardMaterial({ color: "#cbc7be", roughness: 0.65 }));
  const skGunwale = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.1, 2.2), trimDark);
  skGunwale.position.y = 0.36;
  const skTarpMat = new THREE.MeshStandardMaterial({ color: "#585f3e", roughness: 0.92 });
  const skTarp = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 4.1, 14, 1, false, 0, Math.PI), skTarpMat);
  skTarp.rotation.z = Math.PI / 2;
  skTarp.position.y = 0.42;
  // Subtle roof support ribs across skiff canvas shelter
  for (let rx = -1.6; rx <= 1.65; rx += 0.8) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.032, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: "#43482e", roughness: 0.9 }));
    rib.rotation.y = Math.PI / 2;
    rib.position.set(rx, 0.42, 0);
    skiff.add(rib);
  }
  skiff.add(skHull, skGunwale, skTarp);
  skiff.position.set(-3.2, SEA_LEVEL + 0.25, 53.0);
  group.add(skiff);

  // --------------------------------------------------------------
  // 8. Concrete Utility Poles + White Ceramic Pin Insulators + Terminated Catenary Wires!
  // --------------------------------------------------------------
  const poleMat = makeMaterial("concrete", 0.5, 4, { color: "#9c9f9e", roughness: 0.84 });
  const hazMat = new THREE.MeshStandardMaterial({ map: makeHazardStripeTex(), roughness: 0.58 });
  const insMat = new THREE.MeshStandardMaterial({ color: "#f0eee9", roughness: 0.18, metalness: 0.08 });
  const insPinMat = new THREE.MeshStandardMaterial({ color: "#3d4247", roughness: 0.5, metalness: 0.75 });
  const wireMat = new THREE.LineBasicMaterial({ color: "#181b1e" });
  const polePositions = [
    [3.55, 29.0],
    [3.55, 21.4],
    [3.55, 7.2],
    [3.55, -5.0],
    [3.55, -16.5],
    [3.55, -28.0],
    [-3.55, 36.2],
    [-16.0, 36.2],
    [12.0, 36.2],
  ];
  const crossArmTips = [];
  polePositions.forEach(([px, pz], idx) => {
    const gy = getGroundHeight(px, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 8.6, 10), poleMat);
    pole.position.set(px, gy + 4.3, pz);
    pole.castShadow = true;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 1.35, 10), hazMat);
    wrap.position.set(px, gy + 0.9, pz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: "#5e646a", metalness: 0.65 }));
    arm.position.set(px, gy + 7.9, pz);
    // Steel crossarm brace struts
    [-0.48, 0.48].forEach((bx) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.68), insPinMat);
      brace.position.set(px + bx * 0.5, gy + 7.66, pz);
      brace.rotation.z = bx > 0 ? 0.68 : -0.68;
      brace.rotation.y = Math.PI / 2;
      group.add(brace);
    });
    // 3 Ceramic white pin insulators atop crossarm (exact physical termination points for wires!)
    const tipRow = [];
    [-0.72, 0.0, 0.72].forEach((ox) => {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 8), insPinMat);
      pin.position.set(px + ox, gy + 7.99, pz);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.075, 12), insMat);
      disc.position.set(px + ox, gy + 8.07, pz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.045, 12), insMat);
      cap.position.set(px + ox, gy + 8.13, pz);
      group.add(pin, disc, cap);
      tipRow.push(new THREE.Vector3(px + ox, gy + 8.13, pz));
    });
    addRadialAO(group, px, gy + 0.02, pz, 0.34);
    if (idx % 2 === 0) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.82, 12), new THREE.MeshStandardMaterial({ color: "#686f74", roughness: 0.52, metalness: 0.58 }));
      tr.position.set(px + 0.35, gy + 6.85, pz);
      group.add(tr);
    }
    if (idx === 1 || idx === 3) {
      const addr = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.58, 0.04),
        new THREE.MeshStandardMaterial({ map: makeSignTexture({ bg: "#294f7a", border: "#e8eef2", borderW: 6, vertical: true, w: 96, h: 320, lines: [{ text: "汐見坂", size: 64, color: "#f6f8fa", vertical: true }] }) })
      );
      addr.position.set(px - 0.14, gy + 2.35, pz + 0.12);
      group.add(addr);
    }
    group.add(pole, wrap, arm);
    crossArmTips.push(tipRow);
  });

  // Main street span (poles 0..5) terminated squarely on ceramic insulator caps
  for (let i = 0; i < 5; i++) {
    for (let strand = 0; strand < 3; strand++) {
      const p0 = crossArmTips[i][strand];
      const p1 = crossArmTips[i + 1][strand];
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y -= 0.48 + strand * 0.05;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(14)), wireMat));
    }
  }
  // Harbour coastal road span (poles 6 <-> 7 and 6 <-> 8) so NO dangling insulator wires!
  [[6, 7], [6, 8]].forEach(([aIdx, bIdx]) => {
    for (let strand = 0; strand < 2; strand++) {
      const p0 = crossArmTips[aIdx][strand * 2];
      const p1 = crossArmTips[bIdx][strand * 2];
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y -= 0.55;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(14)), wireMat));
    }
  });

  scene.add(group);
  return {
    update(t) {
      swayItems.forEach((s) => {
        s.mesh.rotation.z = Math.sin(t * 1.45 + s.phase) * s.amp;
      });
      ferry.position.y = SEA_LEVEL - 0.12 + Math.sin(t * 0.9) * 0.08;
      ferry.rotation.x = Math.sin(t * 0.65 + 0.4) * 0.015;
      ferry.rotation.z = Math.cos(t * 0.72) * 0.012;
      skiff.position.y = SEA_LEVEL + 0.25 + Math.sin(t * 1.15 + 1.2) * 0.065;
      skiff.rotation.z = Math.sin(t * 1.0) * 0.03;
    },
  };
}
