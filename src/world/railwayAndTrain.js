// Harunagi Electric Railway (春凪電鉄), crossing signals & booms (春凪踏切),
// west tunnel portal, catenary wires, Contact AO, and detailed local green-cream railcar #22
// with darker metallic bogies, windshield wiper blades, and curved roof fairing.
import * as THREE from "three";
import { addCollider } from "../config.js";
import {
  makeMaterial,
  makeHazardStripeTex,
  makeSignTexture,
  makeWarningDiamondTex,
  makeContactAOTex,
} from "../textures.js";

export function buildRailwayAndTrain(scene) {
  const group = new THREE.Group();

  const aoRadialMat = new THREE.MeshBasicMaterial({
    map: makeContactAOTex("radial"),
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const addAO = (x, y, z, rx, rz = rx) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), aoRadialMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.renderOrder = 1;
    group.add(m);
  };

  // 1. Crushed ballast bed (real 1K PBR)
  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(190, 0.22, 4.4),
    makeMaterial("ballast", 42, 1.5, { roughness: 0.96, normalScale: 1.05 })
  );
  ballast.position.set(0, -0.09, 0);
  ballast.receiveShadow = true;
  group.add(ballast);

  // Concrete crossing road apron with faint post-rain damp sheen
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.12, 5.2),
    makeMaterial("concrete", 2, 2, { roughness: 0.56, metalness: 0.08, normalScale: 0.7 })
  );
  apron.position.set(0, -0.03, 0);
  apron.receiveShadow = true;
  group.add(apron);

  // Instanced creosote-weathered timber sleepers (real cedar PBR tint)
  const sleeperGeo = new THREE.BoxGeometry(0.24, 0.13, 2.2);
  const sleeperMat = makeMaterial("cedar", 1, 0.3, { color: "#423428", roughness: 0.95 });
  const count = 240;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const sx = -84 + i * 0.7;
    if (Math.abs(sx) < 2.8) {
      dummy.position.set(sx, -10, 0);
    } else {
      dummy.position.set(sx, 0.022, 0);
      dummy.rotation.y = Math.sin(i * 1.7) * 0.012;
    }
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.receiveShadow = true;
  group.add(sleepers);

  // Twin steel rails catching real HDRI sky reflections!
  const railMat = new THREE.MeshStandardMaterial({ color: "#8c9298", metalness: 0.92, roughness: 0.22 });
  const clipMat = new THREE.MeshStandardMaterial({ color: "#2d2a27", metalness: 0.65, roughness: 0.68 });
  [-0.58, 0.58].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(190, 0.12, 0.085), railMat);
    rail.position.set(0, 0.08, rz);
    rail.castShadow = true;
    group.add(rail);
    // Subtle dark base tie-plate shadow strip under rail
    const tieStrip = new THREE.Mesh(new THREE.BoxGeometry(190, 0.025, 0.16), clipMat);
    tieStrip.position.set(0, 0.025, rz);
    group.add(tieStrip);
  });

  // Trackside white steel safety fences
  const fenceMat = new THREE.MeshStandardMaterial({ color: "#c9cfd2", roughness: 0.48, metalness: 0.52 });
  const addFence = (x0, x1, z) => {
    const w = x1 - x0;
    [0.52, 0.92].forEach((ry) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.055), fenceMat);
      b.position.set((x0 + x1) * 0.5, ry, z);
      group.add(b);
    });
    for (let x = x0; x <= x1 + 0.01; x += 2.2) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), fenceMat);
      p.position.set(x, 0.5, z);
      group.add(p);
    }
    addCollider(x0, x1, z - 0.18, z + 0.18, null, "track_fence");
  };
  addFence(-42, -3.5, 2.7);
  addFence(3.5, 42, 2.7);
  addFence(-42, -3.5, -2.7);
  addFence(3.5, 42, -2.7);

  // Overhead catenary steel H-beam masts
  const mastMat = new THREE.MeshStandardMaterial({ color: "#656b71", metalness: 0.72, roughness: 0.48 });
  const wireMat = new THREE.LineBasicMaterial({ color: "#1c2024" });
  const wirePoints = [];
  const wireTopPoints = [];
  for (let mx = -40; mx <= 40; mx += 16) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.8, 0.24), mastMat);
    pole.position.set(mx, 3.4, -2.55);
    pole.castShadow = true;
    group.add(pole);
    addAO(mx, 0.02, -2.55, 0.36);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.4), mastMat);
    arm.position.set(mx, 5.45, -1.0);
    group.add(arm);
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.5), mastMat);
    diag.position.set(mx, 5.85, -1.35);
    diag.rotation.x = 0.44;
    group.add(diag);
    wirePoints.push(new THREE.Vector3(mx, 4.95, 0));
    wireTopPoints.push(new THREE.Vector3(mx, 5.45, 0));
  }
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePoints), wireMat));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wireTopPoints), wireMat));

  // West Railway Tunnel Portal
  const tunMat = makeMaterial("concrete", 3, 2, { roughness: 0.9 });
  const tunFrame = new THREE.Group();
  const topBlock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.2, 10.6), tunMat);
  topBlock.position.set(0, 5.8, 0);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 3.0), tunMat);
  leftWall.position.set(0, 2.0, -3.7);
  const rightWall = leftWall.clone();
  rightWall.position.set(0, 2.0, 3.7);
  const darkHole = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ color: "#090b0d" }));
  darkHole.rotation.y = Math.PI / 2;
  darkHole.position.set(-1.35, 2.0, 0);
  tunFrame.add(topBlock, leftWall, rightWall, darkHole);
  tunFrame.position.set(-40.5, 0, 0);
  group.add(tunFrame);

  // Small blue-slate railway depot shed
  const shed = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 4.4, 5.6),
    new THREE.MeshStandardMaterial({ color: "#485c6c", roughness: 0.62, metalness: 0.34 })
  );
  shed.position.set(-16.5, 2.2, 5.9);
  shed.castShadow = true;
  shed.receiveShadow = true;
  group.add(shed);
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 6.2), new THREE.MeshStandardMaterial({ color: "#32383e", roughness: 0.72 }));
  shedRoof.position.set(-16.5, 4.45, 5.9);
  group.add(shedRoof);
  const shedSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.65),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture({ bg: "#2e4860", fg: "#f2f0ea", borderW: 4, border: "#a5b8c8", lines: [{ text: "春凪 保線区", size: 68, color: "#f2f0ea" }] }),
    })
  );
  shedSign.position.set(-16.5, 3.55, 8.72);
  group.add(shedSign);

  // ==============================================================
  // 2. Harunagi Crossing Signals, Relay Cabinets & Animated Boom Gates
  // ==============================================================
  const hazMat = new THREE.MeshStandardMaterial({ map: makeHazardStripeTex(), roughness: 0.54 });
  const lampMats = [];
  const arrowMats = [];
  const booms = [];

  const addCrossingPost = (x, z, facingSign) => {
    const cg = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 4.6, 10), hazMat);
    pole.position.y = 2.3;
    pole.castShadow = true;
    cg.add(pole);

    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.05), hazMat);
    arm1.position.set(0, 3.85, 0.14 * facingSign);
    arm1.rotation.z = Math.PI / 4;
    const arm2 = arm1.clone();
    arm2.rotation.z = -Math.PI / 4;
    cg.add(arm1, arm2);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.36, 0.24), new THREE.MeshStandardMaterial({ color: "#191c1f", roughness: 0.52 }));
    box.position.set(0, 3.15, 0.18 * facingSign);
    cg.add(box);
    [-0.24, 0.24].forEach((lx) => {
      const lm = new THREE.MeshStandardMaterial({
        color: "#4a1212",
        emissive: new THREE.Color("#ff2418"),
        emissiveIntensity: 0.0,
        roughness: 0.2,
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), lm);
      disc.position.set(lx, 3.15, 0.31 * facingSign);
      if (facingSign < 0) disc.rotation.y = Math.PI;
      cg.add(disc);
      lampMats.push(lm);
    });

    const dirBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.14), new THREE.MeshStandardMaterial({ color: "#16191c", roughness: 0.58 }));
    dirBox.position.set(0, 2.72, 0.16 * facingSign);
    cg.add(dirBox);
    const am = new THREE.MeshStandardMaterial({
      color: "#3d1212",
      emissive: new THREE.Color("#ff3a28"),
      emissiveIntensity: 0.0,
    });
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 3), am);
    arrow.position.set(0.16, 2.72, 0.24 * facingSign);
    arrow.rotation.z = -Math.PI / 2;
    cg.add(arrow);
    arrowMats.push(am);

    const np = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.34, 0.04),
      new THREE.MeshStandardMaterial({
        map: makeSignTexture({ bg: "#f4f1ea", fg: "#181c20", border: "#262b30", borderW: 12, lines: [{ text: "春凪踏切", size: 92, color: "#1c1f24" }] }),
        roughness: 0.65,
      })
    );
    np.position.set(0, 2.26, 0.13 * facingSign);
    cg.add(np);

    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.14), new THREE.MeshStandardMaterial({ color: "#a82f25", roughness: 0.48 }));
    btn.position.set(0.24 * facingSign, 1.52, 0.1 * facingSign);
    cg.add(btn);

    // Yellow trackside relay cabinet with door seam, latch & grounded Contact AO
    const relay = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.42), new THREE.MeshStandardMaterial({ color: "#dead20", roughness: 0.48, metalness: 0.18 }));
    relay.position.set(0.68 * facingSign, 1.24, 0);
    relay.castShadow = true;
    const relayLatch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: "#2c3035", metalness: 0.8, roughness: 0.35 }));
    relayLatch.position.set(0.84 * facingSign, 1.22, 0.22 * facingSign);
    const relayRoof = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.48), new THREE.MeshStandardMaterial({ color: "#c2941a", roughness: 0.55, metalness: 0.2 }));
    relayRoof.position.set(0.68 * facingSign, 1.61, 0);
    const relayPed = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.88, 0.34), hazMat);
    relayPed.position.set(0.68 * facingSign, 0.44, 0);
    cg.add(relay, relayLatch, relayRoof, relayPed);

    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), new THREE.MeshStandardMaterial({ color: "#c9cdd0", roughness: 0.42, metalness: 0.55 }));
    horn.position.set(0, 4.62, 0.12 * facingSign);
    cg.add(horn);

    const pivot = new THREE.Group();
    pivot.position.set(0.05 * facingSign, 1.05, 0.18 * facingSign);
    const armLen = 5.2;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, armLen, 8), hazMat);
    bar.rotation.z = facingSign > 0 ? Math.PI / 2 : -Math.PI / 2;
    bar.position.x = facingSign > 0 ? armLen * 0.5 : -armLen * 0.5;
    bar.castShadow = true;
    pivot.add(bar);
    pivot.rotation.z = facingSign > 0 ? Math.PI * 0.48 : -Math.PI * 0.48;
    cg.add(pivot);
    booms.push({ pivot, sign: facingSign });

    cg.position.set(x, 0, z);
    group.add(cg);

    // Contact AO beneath crossing pole & yellow relay cabinet
    addAO(x, 0.032, z, 0.34);
    addAO(x + 0.68 * facingSign, 0.032, z, 0.48, 0.4);
    addCollider(x - 0.3, x + 0.3, z - 0.3, z + 0.3, null, "crossing_post");
  };

  addCrossingPost(-3.1, 3.0, 1);
  addCrossingPost(3.1, -3.0, -1);

  const warnPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), fenceMat);
  warnPole.position.set(-4.2, 1.45, 3.45);
  group.add(warnPole);
  const diamond = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({ map: makeWarningDiamondTex(), transparent: true, side: THREE.DoubleSide })
  );
  diamond.position.set(-4.2, 2.55, 3.5);
  group.add(diamond);
  const notice = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.92, 0.04),
    new THREE.MeshStandardMaterial({
      map: makeSignTexture({
        bg: "#f4f1ea",
        border: "#222528",
        borderW: 6,
        w: 380,
        h: 520,
        accent: { color: "#222528", h: 72 },
        lines: [
          { text: "踏切をわたる前に", size: 36, y: 36, color: "#f6f2e8" },
          { text: "止まる", size: 44, y: 145, color: "#1c2024" },
          { text: "右と左を見る", size: 40, y: 230, color: "#1c2024" },
          { text: "音を聞く", size: 40, y: 315, color: "#1c2024" },
          { text: "警報が鳴ったら", size: 32, y: 410, color: "#b6342a" },
          { text: "わたらない", size: 42, y: 465, color: "#b6342a" },
        ],
      }),
      roughness: 0.65,
    })
  );
  notice.position.set(-4.2, 1.42, 3.5);
  group.add(notice);

  // ==============================================================
  // 3. Detailed Local Green & Cream Electric Railcar #22 (春凪電鉄)
  // ==============================================================
  const train = new THREE.Group();
  const bodyCream = new THREE.MeshStandardMaterial({ color: "#e5dec7", roughness: 0.3, metalness: 0.16 });
  const bodyGreen = new THREE.MeshStandardMaterial({ color: "#296941", roughness: 0.32, metalness: 0.18 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#8e928f", roughness: 0.62, metalness: 0.36 });
  const bogieMetal = new THREE.MeshStandardMaterial({ color: "#1d2024", roughness: 0.48, metalness: 0.86 });
  const steelWheelMat = new THREE.MeshStandardMaterial({ color: "#4e5358", roughness: 0.32, metalness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#98b4c4",
    transparent: true,
    opacity: 0.4,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 0.9,
  });

  const carLen = 18.0;
  const carW = 2.68;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.22, carW), makeMaterial("walnut", 4, 1, { color: "#6e543c", roughness: 0.82 }));
  floor.position.y = 0.85;
  train.add(floor);

  const lowerSide = new THREE.Mesh(new THREE.BoxGeometry(carLen, 1.02, carW), bodyGreen);
  lowerSide.position.y = 1.38;
  lowerSide.castShadow = true;
  lowerSide.receiveShadow = true;
  train.add(lowerSide);

  [-0.95, 0.95].forEach((sz) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(carLen - 3.6, 0.42, 0.52), new THREE.MeshStandardMaterial({ color: "#526378", roughness: 0.88 }));
    seat.position.set(0, 1.18, sz);
    train.add(seat);
  });

  [-carW * 0.5 + 0.04, carW * 0.5 - 0.04].forEach((sz) => {
    const winBot = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.18, 0.08), bodyCream);
    winBot.position.set(0, 1.98, sz);
    const winTop = new THREE.Mesh(new THREE.BoxGeometry(carLen, 0.42, 0.08), bodyCream);
    winTop.position.set(0, 3.06, sz);
    train.add(winBot, winTop);

    for (let px = -8.4; px <= 8.41; px += 2.1) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.88, 0.09), bodyCream);
      mul.position.set(px, 2.48, sz);
      train.add(mul);
    }

    [-5.2, 5.2].forEach((dx) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.12, 0.08), bodyGreen);
      door.position.set(dx, 1.92, sz * 0.99);
      const doorTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.0, 0.085), bodyCream);
      doorTop.position.set(dx, 2.46, sz * 0.99);
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.12, 0.1), bogieMetal);
      seam.position.set(dx, 1.92, sz * 0.99);
      train.add(door, doorTop, seam);
      const dec = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.16),
        new THREE.MeshBasicMaterial({ map: makeSignTexture({ bg: "#f4f1ea", borderW: 4, border: "#2f7449", w: 128, h: 48, lines: [{ text: "出口", size: 28, color: "#202428" }] }) })
      );
      dec.position.set(dx + 0.95, 1.72, sz + Math.sign(sz) * 0.048);
      if (sz < 0) dec.rotation.y = Math.PI;
      train.add(dec);
    });

    const gl = new THREE.Mesh(new THREE.PlaneGeometry(carLen - 0.6, 0.82), glassMat);
    gl.position.set(0, 2.46, sz + Math.sign(sz) * 0.02);
    if (sz < 0) gl.rotation.y = Math.PI;
    train.add(gl);

    const numTex = makeSignTexture({ bg: "rgba(0,0,0,0)", borderW: 0, w: 128, h: 64, lines: [{ text: "22", size: 48, color: "#1a3322" }] });
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.28), new THREE.MeshBasicMaterial({ map: numTex, transparent: true }));
    num.position.set(7.4, 1.56, sz + Math.sign(sz) * 0.045);
    if (sz < 0) num.rotation.y = Math.PI;
    train.add(num);
  });

  for (let gx = -6.5; gx <= 6.5; gx += 1.3) {
    [-0.55, 0.55].forEach((gz) => {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 10), new THREE.MeshStandardMaterial({ color: "#e6e0d2" }));
      strap.position.set(gx, 2.66, gz);
      train.add(strap);
    });
  }

  // Front/Rear cab end caps + windshield wipers + headlights + skirt
  [-1, 1].forEach((end) => {
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.42, carW), bodyCream);
    face.position.set(end * (carLen * 0.5 - 0.16), 2.1, 0);
    const faceGreen = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.04, carW + 0.02), bodyGreen);
    faceGreen.position.set(end * (carLen * 0.5 - 0.16), 1.38, 0);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 2.1), glassMat);
    ws.position.set(end * (carLen * 0.5 + 0.01), 2.46, 0);

    // Twin windshield wiper blades
    [-0.52, 0.52].forEach((wz) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.48, 0.022), bogieMetal);
      arm.position.set(end * (carLen * 0.5 + 0.06), 2.28, wz);
      arm.rotation.x = 0.22 * end;
      train.add(arm);
    });

    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: "#fff8d6", emissive: "#ffeaa0", emissiveIntensity: end > 0 ? 1.6 : 0.2 })
    );
    hl.rotation.z = Math.PI / 2;
    hl.position.set(end * (carLen * 0.5 + 0.02), 3.06, 0);
    // Cab end curved forehead fairing above windshield
    const fairing = new THREE.Mesh(
      new THREE.CylinderGeometry(carW * 0.49, carW * 0.49, 0.36, 12, 1, false, 0, Math.PI),
      roofMat
    );
    fairing.rotation.z = Math.PI / 2;
    fairing.rotation.y = Math.PI / 2;
    fairing.scale.set(1.0, 1.0, 0.28);
    fairing.position.set(end * (carLen * 0.5 - 0.18), 3.32, 0);
    train.add(face, faceGreen, ws, hl, fairing);
  });

  // Curved barrel roof fairing + AC pods + diamond pantograph
  const roofCurve = new THREE.Mesh(
    new THREE.CylinderGeometry(carW * 0.52, carW * 0.52, carLen + 0.12, 16, 1, false, 0, Math.PI),
    roofMat
  );
  roofCurve.rotation.z = Math.PI / 2;
  roofCurve.scale.set(0.28, 1.0, 1.0);
  roofCurve.position.y = 3.28;
  roofCurve.castShadow = true;
  train.add(roofCurve);

  [-3.8, 3.8].forEach((ax) => {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.32, 1.45), new THREE.MeshStandardMaterial({ color: "#b6bab9", roughness: 0.52, metalness: 0.28 }));
    ac.position.set(ax, 3.74, 0);
    train.add(ac);
  });
  const panto = new THREE.Group();
  panto.position.set(0, 3.6, 0);
  const pBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 1.55), bogieMetal);
  pBar.position.y = 1.32;
  [-0.55, 0.55].forEach((pz) => {
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.05), bogieMetal);
    l1.position.set(-0.22, 0.42, pz);
    l1.rotation.z = -0.45;
    const l2 = l1.clone();
    l2.position.set(0.22, 0.88, pz);
    l2.rotation.z = 0.45;
    panto.add(l1, l2);
  });
  panto.add(pBar);
  train.add(panto);

  // Underbody equipment boxes + darker realistic metallic wheel bogies
  [-2.2, 0, 2.2].forEach((ux) => {
    const ub = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 1.85), new THREE.MeshStandardMaterial({ color: "#50565b", roughness: 0.58, metalness: 0.62 }));
    ub.position.set(ux, 0.56, 0);
    train.add(ub);
  });
  [-6.2, 6.2].forEach((bx) => {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.8), bogieMetal);
    bogie.position.set(bx, 0.42, 0);
    train.add(bogie);
    [-0.78, 0.78].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.36, 16), steelWheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(bx + wx, 0.42, 0);
      train.add(wheel);
      // Dark axlebox side journal
      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.88), bogieMetal);
      hub.position.set(bx + wx, 0.42, 0);
      train.add(hub);
    });
  });

  train.position.set(-72, 0.05, 0);
  group.add(train);
  scene.add(group);

  // Full 7-state crossing FSM per extracted master prompt:
  // clear -> warning -> lowering -> secured -> passing -> clearing -> raising
  // Tracks player & NPC occupancy so train holds upstream & keeps exit clear if occupied!
  let cycleTimer = 8.0;
  let gateAngleT = 0; // 0 = raised/open, 1 = lowered/closed
  let trainX = -76;
  let phase = "clear"; // clear | warning | lowering | secured | passing | clearing | raising
  let flashAccum = 0;
  let trackOccupied = false;
  const gateCollidersActive = () => phase === "lowering" || phase === "secured" || phase === "passing" || phase === "clearing";

  // Dynamic crossing gate colliders synchronized with boom state
  addCollider(-2.95, 2.95, 2.85, 3.15, gateCollidersActive, "crossing_gate_south");
  addCollider(-2.95, 2.95, -3.15, -2.85, gateCollidersActive, "crossing_gate_north");

  function setForceTrainAt(xPos) {
    phase = "passing";
    trainX = xPos;
    gateAngleT = 1.0;
    train.position.x = trainX;
    train.visible = trainX > -72 && trainX < 72;
  }

  return {
    train,
    isGateClosed: () => phase !== "clear" || gateAngleT > 0.2,
    isPassing: () => phase === "passing",
    isSecured: () => phase === "secured" || phase === "passing",
    isOccupied: () => trackOccupied,
    getPhase: () => phase,
    setForceTrainAt,
    triggerSoon: () => {
      if (phase === "clear") cycleTimer = 29.5;
    },
    update(dt, t, playerPos = null, npcPositions = null) {
      // Check track zone occupancy (x in [-4.0, +4.0], z in [-2.65, +2.65])
      trackOccupied = false;
      if (playerPos && Math.abs(playerPos.x) < 4.0 && Math.abs(playerPos.z) < 2.65) {
        trackOccupied = true;
      }
      if (!trackOccupied && Array.isArray(npcPositions)) {
        for (let i = 0; i < npcPositions.length; i++) {
          const p = npcPositions[i];
          if (p && Math.abs(p.x) < 4.0 && Math.abs(p.z) < 2.65) {
            trackOccupied = true;
            break;
          }
        }
      }

      cycleTimer += dt;
      if (phase === "clear") {
        if (cycleTimer > 28.0) {
          phase = "warning";
          cycleTimer = 0;
          trainX = -76;
        }
      } else if (phase === "warning") {
        // Lamps & bell warn pedestrians before booms descend
        if (cycleTimer > 1.8) {
          phase = "lowering";
          cycleTimer = 0;
        }
      } else if (phase === "lowering") {
        gateAngleT = Math.min(1, gateAngleT + dt * 0.65);
        if (gateAngleT >= 0.995) {
          gateAngleT = 1;
          phase = "secured";
          cycleTimer = 0;
        }
      } else if (phase === "secured") {
        // Hold train upstream safely if a player or NPC is still standing on the tracks!
        if (!trackOccupied && cycleTimer > 1.6) {
          phase = "passing";
          cycleTimer = 0;
          trainX = -68;
        }
      } else if (phase === "passing") {
        // Keep exit clear / moderate hold only if someone steps onto upstream track before train reaches crossing
        const upstream = trainX < -16;
        if (!(upstream && trackOccupied)) {
          trainX += 11.5 * dt;
        }
        if (trainX > 72) {
          phase = "clearing";
          cycleTimer = 0;
        }
      } else if (phase === "clearing") {
        if (cycleTimer > 1.4) {
          phase = "raising";
          cycleTimer = 0;
        }
      } else if (phase === "raising") {
        gateAngleT = Math.max(0, gateAngleT - dt * 0.58);
        if (gateAngleT <= 0.005) {
          gateAngleT = 0;
          phase = "clear";
          cycleTimer = 0;
        }
      }

      // Smooth ease-in-out boom arm rotation (identical sync on north & south booms)
      const easedGate = gateAngleT * gateAngleT * (3 - 2 * gateAngleT);
      booms.forEach(({ pivot, sign }) => {
        const upAng = sign > 0 ? Math.PI * 0.48 : -Math.PI * 0.48;
        pivot.rotation.z = upAng * (1 - easedGate);
      });

      // Alternating twin red warning lamps + direction arrows
      flashAccum += dt;
      const blink = Math.floor(flashAccum * 2.5) % 2;
      const lightsActive = phase !== "clear";
      if (lightsActive) {
        lampMats.forEach((m, i) => {
          m.emissiveIntensity = i % 2 === blink ? 2.6 : 0.08;
        });
        arrowMats.forEach((m) => {
          m.emissiveIntensity = phase === "passing" || phase === "secured" ? 1.85 : 1.25;
        });
      } else {
        lampMats.forEach((m) => (m.emissiveIntensity = 0));
        arrowMats.forEach((m) => (m.emissiveIntensity = 0));
      }

      train.position.x = trainX;
      train.position.y = 0.05 + (phase === "passing" ? Math.sin(t * 18) * 0.012 : 0);
      train.visible = trainX > -72 && trainX < 72;
    },
  };
}
