// Organic multi-branched Sakura cherry blossom trees with real DSLR branch cards & PBR bark,
// layered coastal broadleaf forest, swaying grass, drifting petals,
// REAL MIT Microsoft Rocketbox GLB townsfolk NPCs, CC-BY bicycle & cat GLBs, and Contact AO grounding!
import * as THREE from "three";
import { getGroundHeight, getRoadHeight, addInteractable, OVERLOOK_Y, PROMENADE_Y } from "../config.js";
import { makeMaterial, getBotanicalTex, makeContactAOTex } from "../textures.js";
import { createHumanGLB, loadGLBProp } from "./humanBuilder.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Crossed-pair slightly curved branch card geometry for volumetric canopies in 1 InstancedMesh draw
function createClusterCardGeometry(size = 1.0) {
  const mkPlane = (rotY, rotX, tiltZ) => {
    const g = new THREE.PlaneGeometry(size, size, 2, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const arch = -0.14 * size * ((px * px + py * py) / (size * size * 0.5));
      pos.setZ(i, arch);
    }
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rotX, rotY, tiltZ)));
    g.computeVertexNormals();
    return g;
  };
  const g1 = mkPlane(0.0, -0.18, 0.08);
  const g2 = mkPlane(1.18, 0.2, -0.12);
  const p1 = g1.attributes.position.array, p2 = g2.attributes.position.array;
  const n1 = g1.attributes.normal.array, n2 = g2.attributes.normal.array;
  const u1 = g1.attributes.uv.array, u2 = g2.attributes.uv.array;
  const i1 = g1.index.array, i2 = g2.index.array;
  const positions = new Float32Array(p1.length + p2.length);
  positions.set(p1, 0); positions.set(p2, p1.length);
  const normals = new Float32Array(n1.length + n2.length);
  normals.set(n1, 0); normals.set(n2, n1.length);
  const uvs = new Float32Array(u1.length + u2.length);
  uvs.set(u1, 0); uvs.set(u2, u1.length);
  const vOffset = p1.length / 3;
  const indices = new Uint16Array(i1.length + i2.length);
  indices.set(i1, 0);
  for (let k = 0; k < i2.length; k++) indices[i1.length + k] = i2[k] + vOffset;
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  g1.dispose(); g2.dispose();
  return merged;
}

// Refined fallback mamachari (used only while bicycle.glb streams in or if missing)
function buildFallbackBike(makeAOPlane) {
  const bike = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: "#343b42", metalness: 0.76, roughness: 0.36 });
  const fenderMat = new THREE.MeshStandardMaterial({ color: "#526658", metalness: 0.45, roughness: 0.42 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: "#b6bcc0", metalness: 0.86, roughness: 0.24 });
  const tireMat = new THREE.MeshStandardMaterial({ color: "#191b1e", roughness: 0.92 });
  [-0.52, 0.52].forEach((wz) => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 10, 24), tireMat);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.34, wz);
    w.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 8, 20), chromeMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, 0.34, wz);
    const mudguard = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.022, 6, 16, Math.PI * 0.95), fenderMat);
    mudguard.rotation.y = Math.PI / 2;
    mudguard.rotation.z = Math.PI * 0.04;
    mudguard.position.set(0, 0.34, wz);
    for (let sp = 0; sp < 8; sp++) {
      const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.54, 4), chromeMat);
      spk.rotation.x = (sp / 8) * Math.PI;
      spk.position.set(0, 0.34, wz);
      bike.add(spk);
    }
    bike.add(w, rim, mudguard);
  });
  // Chainring, frame, rear pannier rack & handlebars (front faces +Z)
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.015, 16), chromeMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.set(-0.055, 0.32, 0.04);
  const frameDown = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8), fenderMat);
  frameDown.position.set(0, 0.54, 0.18);
  frameDown.rotation.x = -0.72;
  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 8), metalMat);
  seatPost.position.set(0, 0.63, -0.14);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.24), new THREE.MeshStandardMaterial({ color: "#352317", roughness: 0.82 }));
  saddle.position.set(0, 0.94, -0.14);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 8), chromeMat);
  stem.position.set(0, 0.66, 0.44);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8), chromeMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.95, 0.44);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.38), chromeMat);
  rack.position.set(0, 0.72, -0.52);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.22), new THREE.MeshStandardMaterial({ color: "#454d52", wireframe: true }));
  basket.position.set(0, 0.84, 0.58);
  const bodyAO = makeAOPlane(0.42, 1.48, 0.46);
  bodyAO.position.set(0, 0.018, 0);
  bike.add(chainring, frameDown, seatPost, saddle, stem, handle, rack, basket, bodyAO);
  return bike;
}

// Refined fallback loafing Calico Cat (shown only while cat.glb loads or if missing)
function buildFallbackCalicoCat() {
  const cat = new THREE.Group();
  const whiteFur = new THREE.MeshStandardMaterial({ color: "#ebe4d8", roughness: 0.95 });
  const gingerFur = new THREE.MeshStandardMaterial({ color: "#b66b3a", roughness: 0.95 });
  const darkFur = new THREE.MeshStandardMaterial({ color: "#2b2420", roughness: 0.96 });
  const spineCore = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), whiteFur);
  spineCore.scale.set(0.96, 0.78, 1.45);
  spineCore.position.set(0, 0.12, -0.02);
  const patchG = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), gingerFur);
  patchG.scale.set(0.9, 0.6, 1.0);
  patchG.position.set(0.04, 0.175, -0.04);
  const patchD = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), darkFur);
  patchD.position.set(-0.05, 0.16, -0.12);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), whiteFur);
  skull.position.set(0, 0.22, 0.18);
  cat.add(spineCore, patchG, patchD, skull);
  return cat;
}

export function buildFoliageAndLife(scene, quality, catSeatPos, onPetCat) {
  const rnd = mulberry32(9001);
  const group = new THREE.Group();

  const sakuraTex = getBotanicalTex("sakura");
  const leafTex = getBotanicalTex("leaf");
  const aoTex = makeContactAOTex();

  const makeAOPlane = (w, d, opacity = 0.56) => {
    const mat = new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    return m;
  };

  // Real Poly Haven bark PBR triple for all trunks & limbs
  const barkMat = makeMaterial("bark", 1, 3, { bumpScale: 0.06, roughness: 0.94 });

  const sakuraMat = new THREE.MeshStandardMaterial({
    map: sakuraTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
    color: "#ffffff",
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
    color: "#ffffff",
  });

  const blossomCardGeo = createClusterCardGeometry(1.18);
  const leafCardGeo = createClusterCardGeometry(1.65);

  const allSakuraMats = [];
  const allSakuraColors = [];
  const allLeafMats = [];
  const allLeafColors = [];
  const dummy = new THREE.Object3D();

  const sakuraTints = [
    new THREE.Color("#ffffff"),
    new THREE.Color("#fdf4f6"),
    new THREE.Color("#f5e5ea"),
    new THREE.Color("#faf6f0"),
    new THREE.Color("#ecd8df"),
  ];
  const leafTints = [
    new THREE.Color("#b4c4a2"),
    new THREE.Color("#9db089"),
    new THREE.Color("#8a9f7a"),
    new THREE.Color("#c0ccb0"),
    new THREE.Color("#7f9473"),
  ];

  const addSakuraTree = (x, y, z, scale = 1.0, leans = 0) => {
    const t = new THREE.Group();
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.18, 0),
      new THREE.Vector3(leans * 0.22, 1.05 * scale, 0.08 * scale),
      new THREE.Vector3(leans * 0.48, 2.2 * scale, -0.05 * scale),
      new THREE.Vector3(leans * 0.56, 2.65 * scale, 0.02 * scale),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.2 * scale, 10, false), barkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    const crownCap = new THREE.Mesh(new THREE.SphereGeometry(0.195 * scale, 10, 8), barkMat);
    crownCap.scale.set(1.0, 0.72, 1.0);
    crownCap.position.set(leans * 0.56, 2.64 * scale, 0.02 * scale);
    t.add(trunk, crownCap);

    const rootAO = makeAOPlane(2.5 * scale, 2.5 * scale, 0.42);
    rootAO.position.set(0, 0.025, 0);
    t.add(rootAO);

    const limbCount = 6;
    for (let b = 0; b < limbCount; b++) {
      const ang = (b / limbCount) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
      const reach = (2.15 + rnd() * 0.95) * scale;
      const hTip = (3.35 + rnd() * 1.05) * scale;
      const p0 = new THREE.Vector3(leans * 0.52, 2.25 * scale, 0);
      const p1 = new THREE.Vector3(
        leans * 0.58 + Math.cos(ang) * reach * 0.52,
        (2.9 + rnd() * 0.42) * scale,
        Math.sin(ang) * reach * 0.52
      );
      const p2 = new THREE.Vector3(leans * 0.72 + Math.cos(ang) * reach, hTip, Math.sin(ang) * reach);
      const limbGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p1, p2]), 7, 0.072 * scale, 7, false);
      const limb = new THREE.Mesh(limbGeo, barkMat);
      limb.castShadow = true;
      t.add(limb);

      for (let tw = 0; tw < 2; tw++) {
        const tAng = ang + (tw === 0 ? 0.48 : -0.48) + (rnd() - 0.5) * 0.2;
        const tReach = reach * (0.42 + rnd() * 0.18);
        const tp2 = new THREE.Vector3(
          p1.x + Math.cos(tAng) * tReach,
          p1.y + (0.65 + rnd() * 0.55) * scale,
          p1.z + Math.sin(tAng) * tReach
        );
        const twig = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, tp2]), 5, 0.032 * scale, 5, false), barkMat);
        twig.castShadow = true;
        t.add(twig);

        const twigCards = Math.round(9 * quality.treeDetail);
        for (let c = 0; c < twigCards; c++) {
          const blend = 0.25 + rnd() * 0.9;
          dummy.position.set(
            x + THREE.MathUtils.lerp(p1.x, tp2.x, blend) + (rnd() - 0.5) * 1.15 * scale,
            y + THREE.MathUtils.lerp(p1.y, tp2.y, blend) + (rnd() - 0.35) * 0.78 * scale,
            z + THREE.MathUtils.lerp(p1.z, tp2.z, blend) + (rnd() - 0.5) * 1.15 * scale
          );
          dummy.rotation.set((rnd() - 0.5) * 1.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 1.1);
          const s = (0.72 + rnd() * 0.52) * scale;
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          allSakuraMats.push(dummy.matrix.clone());
          allSakuraColors.push(sakuraTints[Math.floor(rnd() * sakuraTints.length)]);
        }
      }

      const cnt = Math.round(14 * quality.treeDetail);
      for (let c = 0; c < cnt; c++) {
        const radial = rnd();
        dummy.position.set(
          x + THREE.MathUtils.lerp(p1.x, p2.x, 0.35 + radial * 0.72) + (rnd() - 0.5) * 1.75 * scale,
          y + THREE.MathUtils.lerp(p1.y, p2.y, 0.35 + radial * 0.72) + (rnd() - 0.38) * 1.05 * scale,
          z + THREE.MathUtils.lerp(p1.z, p2.z, 0.35 + radial * 0.72) + (rnd() - 0.5) * 1.75 * scale
        );
        dummy.rotation.set((rnd() - 0.5) * 1.1, rnd() * Math.PI * 2, (rnd() - 0.5) * 1.0);
        const s = (0.78 + rnd() * 0.56) * scale;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        allSakuraMats.push(dummy.matrix.clone());
        allSakuraColors.push(sakuraTints[Math.floor(rnd() * sakuraTints.length)]);
      }
    }
    const centerCnt = Math.round(24 * quality.treeDetail);
    for (let c = 0; c < centerCnt; c++) {
      const rA = rnd() * Math.PI * 2;
      const rD = Math.sqrt(rnd()) * 2.1 * scale;
      dummy.position.set(
        x + leans * 0.55 + Math.cos(rA) * rD,
        y + (4.05 + (1 - rD / (2.4 * scale)) * 0.95 + (rnd() - 0.4) * 0.55) * scale,
        z + Math.sin(rA) * rD
      );
      dummy.rotation.set((rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9);
      const s = (0.85 + rnd() * 0.55) * scale;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      allSakuraMats.push(dummy.matrix.clone());
      allSakuraColors.push(sakuraTints[Math.floor(rnd() * sakuraTints.length)]);
    }
    t.position.set(x, y, z);
    group.add(t);
  };

  addSakuraTree(2.9, OVERLOOK_Y, -56.4, 1.32, -0.35);
  addSakuraTree(-5.2, getGroundHeight(-5.2, 6.2), 6.2, 1.08, 0.45);
  addSakuraTree(-9.6, getGroundHeight(-9.6, -21.2), -21.2, 1.05, 0.3);
  addSakuraTree(7.4, getGroundHeight(7.4, -22.5), -22.5, 1.12, -0.35);
  addSakuraTree(-5.8, getGroundHeight(-5.8, -33.5), -33.5, 1.08, 0.3);
  addSakuraTree(-4.2, PROMENADE_Y, 45.2, 1.18, -0.55);
  addSakuraTree(14.5, PROMENADE_Y, 45.2, 0.98, -0.2);

  // Broadleaf coastal hillside forest
  for (let i = 0; i < 68; i++) {
    const fx = (rnd() - 0.5) * 102;
    const fz = -24 - rnd() * 60;
    if (Math.abs(fx) < 12.2 && fz > -62) continue;
    if (fx > 3 && fx < 20 && fz > -29 && fz < -2) continue;
    if (fx < -10 && fx > -21 && fz > -39 && fz < -19) continue;
    if (fx > 12 && fx < 24 && fz > -40 && fz < -28) continue;

    const fy = getGroundHeight(fx, fz);
    const sc = 0.95 + rnd() * 0.95;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.24 * sc, 2.6 * sc, 7), barkMat);
    trunk.position.set(fx, fy + 1.1 * sc, fz);
    trunk.castShadow = quality.treeDetail > 0.7;
    group.add(trunk);

    const cnt = Math.round(12 * quality.treeDetail);
    for (let c = 0; c < cnt; c++) {
      const rA = rnd() * Math.PI * 2;
      const rD = Math.sqrt(rnd()) * 1.95 * sc;
      dummy.position.set(
        fx + Math.cos(rA) * rD,
        fy + (2.65 + (1 - rD / (2.3 * sc)) * 1.2 + rnd() * 0.85) * sc,
        fz + Math.sin(rA) * rD
      );
      dummy.rotation.set((rnd() - 0.5) * 1.1, rnd() * Math.PI * 2, (rnd() - 0.5) * 1.1);
      const s = (0.95 + rnd() * 0.45) * sc;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      allLeafMats.push(dummy.matrix.clone());
      allLeafColors.push(leafTints[Math.floor(rnd() * leafTints.length)]);
    }
  }

  if (allSakuraMats.length > 0) {
    const sInst = new THREE.InstancedMesh(blossomCardGeo, sakuraMat, allSakuraMats.length);
    sInst.castShadow = true;
    sInst.receiveShadow = true;
    allSakuraMats.forEach((m, i) => {
      sInst.setMatrixAt(i, m);
      sInst.setColorAt(i, allSakuraColors[i]);
    });
    if (sInst.instanceColor) sInst.instanceColor.needsUpdate = true;
    group.add(sInst);
  }
  if (allLeafMats.length > 0) {
    const lInst = new THREE.InstancedMesh(leafCardGeo, leafMat, allLeafMats.length);
    lInst.castShadow = quality.treeDetail > 0.7;
    lInst.receiveShadow = true;
    allLeafMats.forEach((m, i) => {
      lInst.setMatrixAt(i, m);
      lInst.setColorAt(i, allLeafColors[i]);
    });
    if (lInst.instanceColor) lInst.instanceColor.needsUpdate = true;
    group.add(lInst);
  }

  // Tapered organic 3-blade grass tufts
  const buildGrassTuftGeo = () => {
    const positions = [], normals = [], uvs = [], indices = [];
    const bladeDefs = [
      { angle: 0.0, lean: 0.06, h: 0.26, w: 0.032 },
      { angle: 2.1, lean: 0.09, h: 0.22, w: 0.028 },
      { angle: 4.2, lean: 0.08, h: 0.24, w: 0.028 },
    ];
    let vBase = 0;
    bladeDefs.forEach(({ angle, lean, h, w }) => {
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const px = -sa * w, pz = ca * w;
      positions.push(-px, 0, -pz, px, 0, pz, ca * lean, h, sa * lean);
      normals.push(0, 0.5, 0.85, 0, 0.5, 0.85, 0, 0.7, 0.7);
      uvs.push(0, 0, 1, 0, 0.5, 1);
      indices.push(vBase, vBase + 1, vBase + 2);
      vBase += 3;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };
  const bladeGeo = buildGrassTuftGeo();
  const bladeMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.94, side: THREE.DoubleSide });
  const grassCount = quality.grassCount;
  const grassInst = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  const grassTints = [
    new THREE.Color("#4f6636"),
    new THREE.Color("#5d7240"),
    new THREE.Color("#475a31"),
    new THREE.Color("#697948"),
  ];
  let gi = 0;
  for (let i = 0; i < grassCount * 2.5 && gi < grassCount; i++) {
    const gx = (rnd() - 0.5) * 58;
    const gz = -58 + rnd() * 94;
    if (Math.abs(gx) < 4.5 && gz > -35 && gz < 36) continue;
    if (Math.abs(gz) < 2.1) continue;
    if (gz > 32.0) continue;
    if (gx > -14 && gx < -3.6 && gz > -18.5 && gz < -7.5) continue;
    if (gx > -14 && gx < -3.6 && gz > 9.0 && gz < 31.5) continue;
    if (gx > 3.5 && gx < 14 && gz > 10.0 && gz < 31.5) continue;
    if (Math.hypot(gx, gz + 55.5) < 12.6) continue;
    if (gx > -6.1 && gx < -3.9 && gz > -34 && gz < -21) continue;
    const gy = getGroundHeight(gx, gz);
    dummy.position.set(gx, gy - 0.03, gz);
    dummy.rotation.set(0, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
    const s = 0.72 + rnd() * 0.72;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gi, dummy.matrix);
    grassInst.setColorAt(gi, grassTints[Math.floor(rnd() * grassTints.length)]);
    gi++;
  }
  grassInst.count = gi;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // Fallen sakura petals
  const fallenSpots = [
    [2.9, -56.4, OVERLOOK_Y, 3.8],
    [-5.2, 6.2, getRoadHeight(6.2), 2.8],
    [-9.6, -21.2, getRoadHeight(-21.2), 2.4],
    [7.4, -22.5, getRoadHeight(-22.5), 2.4],
    [-4.2, 45.2, PROMENADE_Y, 3.2],
    [14.5, 45.2, PROMENADE_Y, 2.8],
  ];
  const fPetalGeo = new THREE.PlaneGeometry(0.068, 0.044);
  fPetalGeo.rotateX(-Math.PI / 2);
  const fPetalMat = new THREE.MeshStandardMaterial({ color: "#f2dde3", roughness: 0.9, side: THREE.DoubleSide });
  const fCount = 180;
  const fPetals = new THREE.InstancedMesh(fPetalGeo, fPetalMat, fCount);
  for (let i = 0; i < fCount; i++) {
    const sp = fallenSpots[i % fallenSpots.length];
    const ang = rnd() * Math.PI * 2;
    const rad = 0.4 + rnd() * sp[3];
    const fx = sp[0] + Math.cos(ang) * rad;
    const fz = sp[1] + Math.sin(ang) * rad;
    let fy = sp[2] + 0.022;
    if (sp[1] > -40 && sp[1] < 32 && Math.abs(fx) < 3.6) fy = getRoadHeight(fz) + 0.022;
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    const sc = 0.75 + rnd() * 0.65;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    fPetals.setMatrixAt(i, dummy.matrix);
  }
  group.add(fPetals);

  // Drifting Sakura petals
  const petalCount = quality.petalCount;
  const petalGeo = new THREE.PlaneGeometry(0.064, 0.042);
  const petalMat = new THREE.MeshBasicMaterial({ color: "#f7e3e9", side: THREE.DoubleSide });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalData = [];
  for (let i = 0; i < petalCount; i++) {
    const px = (rnd() - 0.5) * 44;
    const pz = -54 + rnd() * 102;
    const py = getGroundHeight(px, pz) + 0.5 + rnd() * 9.5;
    petalData.push({
      x: px, y: py, z: pz,
      vx: 0.35 + rnd() * 0.45,
      vy: -(0.3 + rnd() * 0.32),
      vz: (rnd() - 0.5) * 0.25,
      phase: rnd() * Math.PI * 2,
      rotSpeed: 1.5 + rnd() * 2.5,
    });
  }
  group.add(petals);

  // ==============================================================
  // REAL MIT MICROSOFT ROCKETBOX GLB TOWNSFOLK WALKERS
  // ==============================================================
  const walkers = [];
  const walkerDefs = [
    { x: -1.55, z: 18.8, zMin: 5.5, zMax: 32.0, dir: -1, speed: 1.12, modelUrl: "/assets/models/walker_a.glb", height: 1.74 },
    { x: 1.65, z: 11.8, zMin: -24.0, zMax: 32.0, dir: 1, speed: 1.02, modelUrl: "/assets/models/walker_c.glb", height: 1.63 },
    { x: -1.4, z: -15.5, zMin: -26.0, zMax: 24.0, dir: 1, speed: 0.96, modelUrl: "/assets/models/walker_b.glb", height: 1.72 },
    { x: 1.45, z: -10.5, zMin: -27.0, zMax: 18.0, dir: -1, speed: 1.08, modelUrl: "/assets/models/walker_c.glb", height: 1.60 },
    { x: -1.1, z: 37.0, axis: "x", xMin: -24.0, xMax: 22.0, dir: 1, speed: 1.05, modelUrl: "/assets/models/walker_a.glb", height: 1.73 },
    { x: 8.5, z: 44.5, axis: "x", xMin: -2.0, xMax: 26.0, dir: -1, speed: 0.88, modelUrl: "/assets/models/walker_b.glb", height: 1.70 },
  ];
  walkerDefs.forEach((d, idx) => {
    const npc = createHumanGLB(d.modelUrl, {
      height: d.height,
      phase: idx * 1.37,
      role: "walker",
    });
    const ao = makeAOPlane(0.76, 0.76, 0.56);
    ao.position.set(0, 0.018, 0);
    npc.group.add(ao);
    group.add(npc.group);
    walkers.push({ ...d, npc, ao, phase: idx * 1.37 });
  });

  // ==============================================================
  // CROSSING CYCLIST WOMAN (cyclist.glb) + REAL BICYCLE (bicycle.glb)
  // Positioned cleanly on right side of approach lane facing crossing gate (-Z).
  // Bicycle sits on her local LEFT (+X -> world inside crossing frame) so BOTH stay
  // squarely framed in 03_crossing_train.png & 16_human_street_closeup.png!
  // ==============================================================
  const cyclistGroup = new THREE.Group();
  const cycNPC = createHumanGLB("/assets/models/cyclist.glb", {
    height: 1.63,
    phase: 0.7,
    role: "cyclist",
    initialReachBike: "left",
  });
  const cycFootAO = makeAOPlane(0.78, 0.78, 0.58);
  cycFootAO.position.set(0, 0.018, 0);
  cycNPC.group.add(cycFootAO);

  const fallbackBike = buildFallbackBike(makeAOPlane);
  const bikeProp = loadGLBProp("/assets/models/bicycle.glb", {
    targetHeight: 1.04,
    rotY: 0,
    minRoughness: 0.42,
    envMapIntensity: 0.78,
    fallback: fallbackBike,
  });
  const bikeHolder = new THREE.Group();
  bikeHolder.add(bikeProp.group);
  // Soft Contact AO beneath bicycle tires & frame grounded flush on asphalt
  const bikeBodyAO = makeAOPlane(0.46, 1.78, 0.48);
  bikeBodyAO.position.set(0, 0.018, 0);
  const bikeTireFAO = makeAOPlane(0.28, 0.54, 0.62);
  bikeTireFAO.position.set(0, 0.02, 0.54);
  const bikeTireRAO = makeAOPlane(0.28, 0.54, 0.62);
  bikeTireRAO.position.set(0, 0.02, -0.54);
  bikeHolder.add(bikeBodyAO, bikeTireFAO, bikeTireRAO);
  bikeHolder.position.set(0.46, 0, 0.02);

  cyclistGroup.add(cycNPC.group, bikeHolder);
  cyclistGroup.position.set(2.12, getRoadHeight(5.45), 5.45);
  cyclistGroup.rotation.y = Math.PI; // Faces crossing gate & train (-Z)
  group.add(cyclistGroup);

  // ==============================================================
  // CALICO CAT (cat.glb) grounded flush on leveled stone retaining wall cap
  // ==============================================================
  const catGroup = new THREE.Group();
  const catAO = makeAOPlane(0.58, 0.46, 0.60);
  catAO.position.set(0, -0.028, 0);
  catGroup.add(catAO);

  const catProp = loadGLBProp("/assets/models/cat.glb", {
    maxLength: 0.50,
    maxHeight: 0.36,
    rotY: 0,
    minRoughness: 0.88,
    envMapIntensity: 0.35,
    playAnimation: true,
    animSpeed: 0.65,
    fallback: buildFallbackCalicoCat(),
  });
  catGroup.add(catProp.group);
  // Lifted +0.036m so paws/haunches sit cleanly flush on stone wall cap during Take 001 grooming animation
  catGroup.position.set(catSeatPos.x, catSeatPos.y + 0.036, catSeatPos.z);
  catGroup.rotation.y = 0.72;
  group.add(catGroup);

  addInteractable({
    id: "calico_cat",
    pos: new THREE.Vector3(catSeatPos.x, catSeatPos.y + 0.24, catSeatPos.z),
    radius: 2.8,
    label: "Pet the calico cat",
    labelJp: "三毛猫をなでる",
    action: () => onPetCat && onPetCat(),
  });

  scene.add(group);

  // Reusable world position array for railway occupancy checks (zero allocations per frame!)
  const _npcPositions = walkers.map((w) => ({ x: w.x, z: w.z }));
  _npcPositions.push({ x: cyclistGroup.position.x, z: cyclistGroup.position.z });

  return {
    petals,
    getNpcPositions() {
      for (let i = 0; i < walkers.length; i++) {
        _npcPositions[i].x = walkers[i].x;
        _npcPositions[i].z = walkers[i].z;
      }
      _npcPositions[walkers.length].x = cyclistGroup.position.x;
      _npcPositions[walkers.length].z = cyclistGroup.position.z;
      return _npcPositions;
    },
    getActorPositions() {
      return {
        walkerA: { x: walkers[0].x, y: walkers[0].npc.group.position.y, z: walkers[0].z, yaw: walkers[0].npc.group.rotation.y },
        cyclist: { x: cyclistGroup.position.x, y: cyclistGroup.position.y, z: cyclistGroup.position.z, yaw: cyclistGroup.rotation.y },
        cat: { x: catGroup.position.x, y: catGroup.position.y, z: catGroup.position.z },
      };
    },
    getHumanDebug() {
      return {
        walkerA: walkers[0].npc.getDebugInfo?.(),
        cyclist: cycNPC.getDebugInfo?.(),
      };
    },
    update(dt, t, playerPos, isGateClosed, petalsEnabled = true) {
      petals.visible = petalsEnabled;
      if (petalsEnabled) {
        for (let i = 0; i < petalCount; i++) {
          const p = petalData[i];
          p.x += (p.vx + Math.sin(t * 0.8 + p.phase) * 0.28) * dt;
          p.y += p.vy * dt;
          p.z += (p.vz + Math.cos(t * 0.65 + p.phase) * 0.2) * dt;
          if (p.y < getGroundHeight(p.x, p.z) + 0.05) {
            p.y = getGroundHeight(p.x, p.z) + 8.5 + (i % 5) * 0.7;
            p.x = ((p.x + 22) % 44) - 22;
          }
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(t * p.rotSpeed + p.phase, t * p.rotSpeed * 0.7, p.phase);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          petals.setMatrixAt(i, dummy.matrix);
        }
        petals.instanceMatrix.needsUpdate = true;
      }

      walkers.forEach((w) => {
        let paused = false;
        const distPlayer = Math.hypot(playerPos.x - w.x, playerPos.z - w.z);
        if (distPlayer < 1.35) paused = true;

        if (!w.axis) {
          if (isGateClosed && ((w.dir < 0 && w.z > 3.6 && w.z < 5.6) || (w.dir > 0 && w.z < -3.6 && w.z > -5.6))) {
            paused = true;
          }
          if (!paused && dt > 0) {
            w.z += w.dir * w.speed * dt;
            if (w.z > w.zMax) w.dir = -1;
            if (w.z < w.zMin) w.dir = 1;
          }
          const hHere = getRoadHeight(w.z);
          const slope = (getRoadHeight(w.z + 0.35) - getRoadHeight(w.z - 0.35)) / 0.7;
          w.npc.group.position.set(w.x, hHere, w.z);
          w.npc.group.rotation.y = w.dir > 0 ? 0 : Math.PI;
          w.ao.rotation.x = -Math.PI / 2 + (w.dir > 0 ? -Math.atan(slope) : Math.atan(slope));
        } else {
          if (!paused && dt > 0) {
            w.x += w.dir * w.speed * dt;
            if (w.x > w.xMax) w.dir = -1;
            if (w.x < w.xMin) w.dir = 1;
          }
          const gy = w.z > 41 ? PROMENADE_Y : -0.15;
          w.npc.group.position.set(w.x, gy, w.z);
          w.npc.group.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }

        w.npc.update(dt, t, {
          walking: !paused,
          speed: w.speed,
          lookTargetWorld: paused ? playerPos : null,
        });
      });

      // Cyclist waits calmly at the crossing with left hand on mamachari handlebar
      cycNPC.update(dt, t, {
        walking: false,
        reachBike: "left",
        lookTargetWorld: isGateClosed ? null : playerPos,
      });

      // Gentle alive cat animation & subtle breathing
      catProp.update(dt);
      if (!catProp.isLoaded()) {
        catProp.group.scale.y = 1.0 + Math.sin(t * 1.8) * 0.022;
      } else {
        catProp.group.scale.y = 1.0;
      }
    },
  };
}
