// Enterable Kissa Shione (喫茶 汐音) & Tsubame Stationery (つばめ文具) with
// REAL MIT Microsoft Rocketbox GLB humans (master.glb & shopkeeper.glb), CC0 teapot (kettle.glb),
// CC-BY potted pothos & tabletop plants (plant.glb & potted_plant.glb),
// upgraded casement window greenery view + siphon lamps, beveled walnut counter lip,
// expanded corked amber coffee bean jars, and brass/walnut cash tray (tsurisen)!
import * as THREE from "three";
import { addCollider, addInteractable } from "../config.js";
import {
  makeMaterial,
  makeSignTexture,
  POSTCARD_DEFS,
  makePostcardTex,
  makeNotebookCoverTex,
  makeContactAOTex,
  makeClampTex,
} from "../textures.js";
import { createHumanGLB, loadGLBProp } from "./humanBuilder.js";

function makeChalkboardMenuTex() {
  const c = document.createElement("canvas");
  c.width = 360;
  c.height = 460;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1d2320";
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = `rgba(220,224,218,${(i % 7) * 0.005})`;
    ctx.fillRect((i * 53) % 360, (i * 97) % 460, 14, 6);
  }
  ctx.strokeStyle = "rgba(232,226,210,0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 324, 424);

  ctx.textAlign = "center";
  ctx.fillStyle = "#f2ebd8";
  ctx.font = 'bold 34px "Yu Mincho","Noto Serif JP",serif';
  ctx.fillText("本日のおすすめ", 180, 68);
  ctx.strokeStyle = "rgba(218,176,104,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 94);
  ctx.lineTo(314, 94);
  ctx.stroke();

  const items = [
    ["ブレンド珈琲", "¥550"],
    ["厚切りトースト", "¥350"],
    ["瀬戸内レモンソーダ", "¥450"],
    ["バタークッキー", "¥180"],
    ["水出し珈琲", "¥580"],
  ];
  ctx.font = '22px "Yu Gothic UI","Noto Sans JP",sans-serif';
  items.forEach(([name, price], i) => {
    const yy = 148 + i * 54;
    ctx.textAlign = "left";
    ctx.fillStyle = i === 0 ? "#f2d699" : "#e8e3d6";
    ctx.fillText(name, 36, yy);
    ctx.textAlign = "right";
    ctx.fillStyle = "#dcd5c4";
    ctx.fillText(price, 324, yy);
  });

  ctx.textAlign = "center";
  ctx.font = '16px "Yu Mincho",serif';
  ctx.fillStyle = "rgba(230,224,208,0.7)";
  ctx.fillText("— 喫茶 汐音 —", 180, 418);
  return makeClampTex(c, true);
}

// Painterly sunlit Setouchi hillside view behind Kissa Shione's walnut casement window (inspired by f_024.jpg)
function makeGreeneryBackingTex() {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 320;
  const ctx = c.getContext("2d");
  // Crisp sky gradient peaking through trees
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, "#b9d7ee");
  g.addColorStop(0.38, "#d9eaf0");
  g.addColorStop(0.75, "#e6eef0");
  g.addColorStop(1, "#6f8a58");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 320);

  // Soft distant teal-green gable eaves & sage balcony hint on right (matches Onomichi lane backdrop)
  ctx.fillStyle = "#dfe3da";
  ctx.fillRect(0, 120, 92, 160);
  ctx.fillStyle = "#5c686e";
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(106, 152);
  ctx.lineTo(0, 152);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#cfd6d0";
  ctx.fillRect(496, 86, 144, 190);
  ctx.fillStyle = "#598c7c";
  ctx.fillRect(492, 152, 86, 46);
  ctx.strokeStyle = "#467063";
  ctx.lineWidth = 3;
  for (let rx = 498; rx < 576; rx += 10) {
    ctx.beginPath();
    ctx.moveTo(rx, 152);
    ctx.lineTo(rx, 198);
    ctx.stroke();
  }

  // Layered crisp foliage massing (broadleaf canopy silhouettes rather than soft bokeh dots)
  const rng = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const ridgeBanks = [
    ["#2f4a28", 88, 260, 118, 72],
    ["#35532c", 220, 238, 134, 82],
    ["#314e2a", 358, 230, 148, 86],
    ["#3b5930", 495, 250, 128, 74],
  ];
  ridgeBanks.forEach(([col, bx, by, rx, ry]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  for (let i = 0; i < 260; i++) {
    const bx = rng(i + 1) * 620 + 10;
    const band = Math.sin(bx * 0.0115) * 24 + 178;
    const by = band + (rng(i + 301) - 0.35) * 145;
    const len = 7 + rng(i + 601) * 11;
    const wid = 3.2 + rng(i + 901) * 4.5;
    const rot = (rng(i + 1201) - 0.5) * 2.8;
    const tone = i % 4;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.fillStyle =
      tone === 0 ? "#4c7235" :
      tone === 1 ? "#678d43" :
      tone === 2 ? "#7fa152" :
                   "#345229";
    ctx.beginPath();
    ctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Crisp sakura blossom sprigs peeking from upper left
  for (let i = 0; i < 34; i++) {
    const bx = 18 + rng(i + 1500) * 195;
    const by = 22 + rng(i + 1700) * 90;
    const r = 3.5 + rng(i + 1900) * 4.2;
    ctx.fillStyle = i % 2 === 0 ? "#f7dce4" : "#fff1f4";
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 1.25, r * 0.85, rng(i + 2100) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return makeClampTex(c, true);
}

function makeBulbPoolTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, "rgba(255,244,210,0.88)");
  g.addColorStop(0.28, "rgba(255,222,160,0.34)");
  g.addColorStop(0.68, "rgba(255,198,125,0.08)");
  g.addColorStop(1, "rgba(255,190,115,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return makeClampTex(c, true);
}

function makeWallClockTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#efe8da";
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2d2219";
  ctx.lineWidth = 10;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = "#2c241e";
    ctx.lineWidth = i % 3 === 0 ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    ctx.stroke();
  }
  ctx.strokeStyle = "#1d1814";
  ctx.lineCap = "round";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.cos(-0.35) * 58, 128 + Math.sin(-0.35) * 58);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 86, 128);
  ctx.stroke();
  ctx.fillStyle = "#8a683a";
  ctx.beginPath();
  ctx.arc(128, 128, 7, 0, Math.PI * 2);
  ctx.fill();
  return makeClampTex(c, true);
}

export function buildInteriors(scene, callbacks) {
  const { onOpenCafe, onInspectPostcard, onInspectNotebook, onTalkOwner } = callbacks;
  const group = new THREE.Group();

  const aoTex = makeContactAOTex("radial");
  const aoStripTex = makeContactAOTex("strip");
  const bulbPoolTex = makeBulbPoolTex();
  const makeAOStrip = (w, d, opacity = 0.56, mode = "radial") => {
    const mat = new THREE.MeshBasicMaterial({
      map: mode === "strip" ? aoStripTex : aoTex,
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
  const makeGlowSprite = (size, opacity = 0.55) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: bulbPoolTex,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sp.scale.set(size, size, 1);
    return sp;
  };

  const plasterMat = makeMaterial("plaster", 2, 1.5, { roughness: 0.96 });
  const warmPlasterMat = makeMaterial("plasterWarm", 2, 1.5, { roughness: 0.96 });
  const cedarMat = makeMaterial("cedar", 3, 1.5, { roughness: 0.92, normalScale: new THREE.Vector2(1.0, 1.0) });
  const walnutMat = makeMaterial("walnut", 3, 3, { roughness: 0.88, envMapIntensity: 0.18, skipRoughnessMap: true, normalScale: new THREE.Vector2(0.8, 0.8) });
  const subwayMat = makeMaterial("subway", 4, 2, { roughness: 0.36, bumpScale: 0.025 });
  const kawaraMat = makeMaterial("kawara", 4, 2, { roughness: 0.88, metalness: 0.06 });

  const darkWood = new THREE.MeshStandardMaterial({ color: "#38251a", roughness: 0.80 });
  const medWood = new THREE.MeshStandardMaterial({ color: "#5e3d26", roughness: 0.72 });
  const creamTrim = new THREE.MeshStandardMaterial({ color: "#ede6d6", roughness: 0.64 });
  const celadonMat = new THREE.MeshStandardMaterial({ color: "#9eb0a2", roughness: 0.42 });
  const shigarakiMat = new THREE.MeshStandardMaterial({ color: "#543b2d", roughness: 0.76 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: "#cce2eb", transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.15 });
  const amberGlassMat = new THREE.MeshPhysicalMaterial({ color: "#4e2a12", transparent: true, opacity: 0.84, roughness: 0.14, metalness: 0.08 });
  const beanFillMat = new THREE.MeshStandardMaterial({ color: "#2b1910", roughness: 0.95 });
  const kraftMat = new THREE.MeshStandardMaterial({ color: "#a48257", roughness: 0.95 });
  const corkMat = new THREE.MeshStandardMaterial({ color: "#8e6c4b", roughness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({ color: "#c49e52", metalness: 0.84, roughness: 0.28 });
  const coinSilverMat = new THREE.MeshStandardMaterial({ color: "#c8cdd0", metalness: 0.90, roughness: 0.24 });
  const steelMat = new THREE.MeshStandardMaterial({ color: "#cfd6db", metalness: 0.92, roughness: 0.24 });

  const makeCupSaucer = (cupMat = creamTrim) => {
    const cg = new THREE.Group();
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.048, 0.014, 14), creamTrim);
    const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.06, 14), cupMat);
    cp.position.y = 0.036;
    const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 10, Math.PI), cupMat);
    hdl.rotation.z = -Math.PI / 2;
    hdl.position.set(0.044, 0.038, 0);
    cg.add(sc, cp, hdl);
    return cg;
  };
  const makeBeanJar = (h = 0.19, labelTone = "#efe8d8") => {
    const jg = new THREE.Group();
    const beans = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, h * 0.72, 14), beanFillMat);
    beans.position.y = h * 0.36;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, h, 16), amberGlassMat);
    jar.position.y = h * 0.5;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 6, 16), amberGlassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = h - 0.002;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.038, 14), corkMat);
    lid.position.y = h + 0.018;
    const lblMat = new THREE.MeshStandardMaterial({ color: labelTone, roughness: 0.88 });
    const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.0635, 0.0635, h * 0.34, 14, 1, true, -0.78, 1.56), lblMat);
    lbl.position.y = h * 0.52;
    lbl.rotation.y = Math.PI / 2;
    jg.add(beans, jar, rim, lid, lbl);
    return jg;
  };
  const makeKraftBag = (h = 0.24) => {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.082, h, 0.132), kraftMat);
    body.position.y = h * 0.5;
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.028, 0.134), kraftMat);
    fold.position.y = h + 0.008;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.01, 0.138), darkWood);
    tie.position.y = h - 0.01;
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.082), creamTrim);
    tag.rotation.y = Math.PI / 2;
    tag.position.set(0.042, h * 0.52, 0);
    bg.add(body, fold, tie, tag);
    return bg;
  };
  // Delicate glass siphon coffee brewer (seen on Kissa Shione windowsill in f_024.jpg)
  const makeSiphonBrewer = () => {
    const sg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.014, 12), darkWood);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), steelMat);
    stand.position.set(-0.025, 0.11, 0);
    const bulbLow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), glassMat);
    bulbLow.position.set(0.01, 0.075, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), glassMat);
    stem.position.set(0.01, 0.13, 0);
    const bulbUp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.085, 12), glassMat);
    bulbUp.position.set(0.01, 0.185, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, 0.012), darkWood);
    arm.position.set(0.048, 0.155, 0);
    sg.add(base, stand, bulbLow, stem, bulbUp, arm);
    return sg;
  };
  // Japanese counter cash tray (tsurisen tray with subtle rim & yen coins)
  const makeCashTray = () => {
    const tg = new THREE.Group();
    const trayMat = new THREE.MeshStandardMaterial({ color: "#3d2e22", roughness: 0.45, metalness: 0.18 });
    const rimMat = new THREE.MeshStandardMaterial({ color: "#9c7c48", roughness: 0.35, metalness: 0.72 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.23), trayMat);
    base.position.y = 0.006;
    const lipN = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.02, 0.012), rimMat);
    lipN.position.set(0, 0.014, -0.112);
    const lipS = lipN.clone();
    lipS.position.z = 0.112;
    const lipW = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.232), rimMat);
    lipW.position.set(-0.078, 0.014, 0);
    const lipE = lipW.clone();
    lipE.position.x = 0.078;
    const felt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.136, 0.202),
      new THREE.MeshStandardMaterial({ color: "#2b4236", roughness: 0.96 })
    );
    felt.rotation.x = -Math.PI / 2;
    felt.position.y = 0.013;
    const coin500 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 14), brassMat);
    coin500.position.set(-0.018, 0.016, 0.025);
    const coin100 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.003, 14), coinSilverMat);
    coin100.position.set(0.02, 0.016, -0.022);
    const coin100b = coin100.clone();
    coin100b.position.set(0.028, 0.016, 0.008);
    tg.add(base, lipN, lipS, lipW, lipE, felt, coin500, coin100, coin100b);
    return tg;
  };

  // ==============================================================
  // 1. KISSA SHIONE (喫茶 汐音) — Hero Coffee House
  // ==============================================================
  const cafe = new THREE.Group();
  const cY = 1.65;
  const cW = 8.4;
  const cD = 8.0;
  const cH = 3.55;

  const cFloorMat = makeMaterial("walnut", 6, 6, { roughness: 0.88, envMapIntensity: 0.16, skipRoughnessMap: true, color: "#8e7358", normalScale: new THREE.Vector2(0.5, 0.5) });
  const cFloor = new THREE.Mesh(new THREE.BoxGeometry(cW - 0.1, 1.9, cD - 0.1), cFloorMat);
  cFloor.position.y = -0.9; // Top surface strictly y = +0.05
  cFloor.receiveShadow = true;
  cafe.add(cFloor);

  const cCeil = new THREE.Mesh(new THREE.BoxGeometry(cW + 0.2, 0.18, cD + 0.2), plasterMat);
  cCeil.position.y = cH;
  cafe.add(cCeil);
  [-2.0, 0, 2.0].forEach((bz) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(cW, 0.16, 0.18), darkWood);
    beam.position.set(0, cH - 0.12, bz);
    cafe.add(beam);
  });
  const cRoofL = new THREE.Mesh(new THREE.BoxGeometry(cW + 1.8, 0.22, cD * 0.62), kawaraMat);
  cRoofL.position.set(0.2, cH + 0.8, -cD * 0.26);
  cRoofL.rotation.x = 0.28;
  cRoofL.castShadow = true;
  const cRoofR = cRoofL.clone();
  cRoofR.position.z = cD * 0.26;
  cRoofR.rotation.x = -0.28;
  cafe.add(cRoofL, cRoofR);

  const addWall = (w, h, d, lx, ly, lz, mat, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = cast;
    m.receiveShadow = true;
    cafe.add(m);
    return m;
  };
  addWall(0.24, cH, cD, -4.2, cH * 0.5, 0, plasterMat);
  addWall(0.08, 1.95, cD - 0.4, -4.05, 1.72, 0, subwayMat, false);

  // Upgraded recessed kitchen casement window at z = 0.35 with sunlit coastal greenery view + siphons!
  const kWinZ = 0.35;
  const kWinW = 2.08;
  const kWinTex = makeGreeneryBackingTex();
  const kWinBacking = new THREE.Mesh(
    new THREE.PlaneGeometry(kWinW - 0.08, 1.12),
    new THREE.MeshStandardMaterial({
      map: kWinTex,
      emissive: "#d8e6dc",
      emissiveMap: kWinTex,
      emissiveIntensity: 0.42,
      roughness: 1.0,
    })
  );
  kWinBacking.rotation.y = Math.PI / 2;
  kWinBacking.position.set(-4.005, 2.08, kWinZ);
  cafe.add(kWinBacking);
  const kWinGlass = new THREE.Mesh(new THREE.PlaneGeometry(kWinW - 0.08, 1.12), glassMat);
  kWinGlass.rotation.y = Math.PI / 2;
  kWinGlass.position.set(-3.93, 2.08, kWinZ);
  cafe.add(kWinGlass);
  const kwTop = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.09, kWinW + 0.16), darkWood);
  kwTop.position.set(-3.95, 2.67, kWinZ);
  const kwBot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, kWinW + 0.24), medWood);
  kwBot.position.set(-3.89, 1.49, kWinZ);
  const kwJL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.22, 0.09), darkWood);
  kwJL.position.set(-3.95, 2.08, kWinZ - kWinW * 0.5);
  const kwJR = kwJL.clone();
  kwJR.position.z = kWinZ + kWinW * 0.5;
  const kwMul = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.14, 0.065), darkWood);
  kwMul.position.set(-3.93, 2.08, kWinZ);
  // Subtle diagonal walnut corbel brackets supporting top shelf trim above window
  [-0.95, 0.95].forEach((bz) => {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.045), darkWood);
    brace.position.set(-3.87, 2.75, kWinZ + bz);
    brace.rotation.z = 0.55;
    cafe.add(brace);
  });
  // Pair of siphon brewers + real CC-BY tabletop potted plant on broad kitchen windowsill!
  const siphon1 = makeSiphonBrewer();
  siphon1.position.set(-3.84, 1.535, kWinZ + 0.62);
  const siphon2 = makeSiphonBrewer();
  siphon2.position.set(-3.84, 1.535, kWinZ + 0.36);
  const winPlantFallback = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.044, 0.1, 10), shigarakiMat);
  winPlantFallback.position.y = 0.05;
  const winPlant = loadGLBProp("/assets/models/potted_plant.glb", {
    targetHeight: 0.34,
    minRoughness: 0.72,
    envMapIntensity: 0.5,
    fallback: winPlantFallback,
  });
  winPlant.group.position.set(-3.84, 1.53, kWinZ - 0.68);
  cafe.add(kwTop, kwBot, kwJL, kwJR, kwMul, siphon1, siphon2, winPlant.group);

  addWall(cW, cH, 0.24, 0, cH * 0.5, -4.0, plasterMat);
  addWall(cW, 1.05, 0.3, 0, 0.52, -4.0, cedarMat);
  addWall(cW, cH, 0.24, 0, cH * 0.5, 4.0, plasterMat);
  addWall(cW, 1.05, 0.3, 0, 0.52, 4.0, cedarMat);

  // Front facade walls
  addWall(0.24, cH, 1.0, 4.2, cH * 0.5, -3.5, plasterMat);
  addWall(0.24, cH, 1.1, 4.2, cH * 0.5, 0.15, plasterMat);
  addWall(0.24, cH, 2.0, 4.2, cH * 0.5, 3.0, plasterMat);
  addWall(0.24, 1.15, 1.32, 4.2, 2.98, 1.35, plasterMat);
  addWall(0.24, 1.1, 2.6, 4.2, 0.55, -1.7, cedarMat);
  addWall(0.24, 1.05, 2.6, 4.2, 3.02, -1.7, plasterMat);
  addWall(0.3, 1.05, 1.02, 4.2, 0.52, -3.5, cedarMat);
  addWall(0.3, 1.05, 1.12, 4.2, 0.52, 0.15, cedarMat);
  addWall(0.3, 1.05, 2.02, 4.2, 0.52, 3.0, cedarMat);

  // Front window with sheer lace curtain
  const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.55), glassMat);
  fGlass.rotation.y = Math.PI / 2;
  fGlass.position.set(4.2, 1.85, -1.7);
  cafe.add(fGlass);
  const fCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 0.62),
    new THREE.MeshStandardMaterial({ color: "#eee8db", roughness: 0.96, side: THREE.DoubleSide })
  );
  fCurtain.rotation.y = Math.PI / 2;
  fCurtain.position.set(4.06, 1.4, -1.7);
  cafe.add(fCurtain);

  // Open Glass Wall Display Showcase
  const dispGroup = new THREE.Group();
  dispGroup.position.set(4.52, 1.5, -1.75);
  const dFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 1.52), darkWood);
  dFrameTop.position.y = 0.44;
  const dFrameBot = dFrameTop.clone();
  dFrameBot.position.y = -0.44;
  const dBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 1.5), darkWood);
  dBack.position.x = -0.17;
  const dShelf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 1.44), glassMat);
  const dSideL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.92, 0.05), darkWood);
  dSideL.position.z = -0.74;
  const dSideR = dSideL.clone();
  dSideR.position.z = 0.74;
  const dLightBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 1.32), new THREE.MeshBasicMaterial({ color: "#fff1cf" }));
  dLightBar.position.set(0.04, 0.395, 0);
  const dGlassFront = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.82), glassMat);
  dGlassFront.rotation.y = Math.PI / 2;
  dGlassFront.position.set(0.18, 0, 0);
  const sampToast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.22), new THREE.MeshStandardMaterial({ color: "#c99f57", roughness: 0.85 }));
  sampToast.position.set(0.02, -0.32, 0.0);
  const sampCup = makeCupSaucer(creamTrim);
  sampCup.position.set(0.02, 0.022, -0.34);
  const sampCup2 = makeCupSaucer(celadonMat);
  sampCup2.position.set(0.02, 0.022, 0.05);
  const sampJar = makeBeanJar(0.19);
  sampJar.position.set(0.02, 0.022, 0.44);
  const sampSoda = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.14, 10), new THREE.MeshStandardMaterial({ color: "#88c97a", transparent: true, opacity: 0.88 }));
  sampSoda.position.set(0.02, -0.3, 0.36);
  const sampPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.018, 16), creamTrim);
  sampPlate.position.set(0.02, -0.4, -0.38);
  const sampCupLow = makeCupSaucer(shigarakiMat);
  sampCupLow.position.set(0.02, -0.39, -0.38);
  dispGroup.add(dFrameTop, dFrameBot, dBack, dShelf, dSideL, dSideR, dLightBar, dGlassFront, sampToast, sampCup, sampCup2, sampJar, sampSoda, sampPlate, sampCupLow);
  cafe.add(dispGroup);

  const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), new THREE.MeshBasicMaterial({ color: "#fff1c6" }));
  sconce.position.set(4.42, 2.52, 0.78);
  const sconceGlow = makeGlowSprite(0.92, 0.45);
  sconceGlow.position.set(4.46, 2.52, 0.78);
  const matGreen = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 1.05), new THREE.MeshStandardMaterial({ color: "#3d594c", roughness: 0.96 }));
  matGreen.position.set(4.62, 0.04, 1.35);
  const aSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.95, 0.56),
    new THREE.MeshStandardMaterial({
      map: makeSignTexture({
        bg: "#f0ebdf",
        border: "#284539",
        borderW: 12,
        w: 280,
        h: 440,
        vertical: true,
        lines: [
          { text: "珈琲", size: 88, color: "#1f332a", top: 68, h: 205, vertical: true },
          { text: "喫茶 汐音", size: 38, color: "#2b473a", y: 365, vertical: false },
        ],
      }),
      roughness: 0.72,
    })
  );
  aSign.position.set(4.78, 0.62, 0.15);
  aSign.castShadow = true;
  const aSignAO = makeAOStrip(0.55, 0.78, 0.52);
  aSignAO.position.set(4.78, 0.055, 0.15);
  const fwTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 2.68), darkWood);
  fwTop.position.set(4.2, 2.58, -1.7);
  const fwBot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 2.74), darkWood);
  fwBot.position.set(4.24, 1.1, -1.7);
  const fwMul = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.06), darkWood);
  fwMul.position.set(4.2, 1.84, -1.7);
  cafe.add(sconce, sconceGlow, matGreen, aSign, aSignAO, fwTop, fwBot, fwMul);

  // Real CC-BY pothos plant inside Kissa Shione beside sunny front window
  const cafePlant = loadGLBProp("/assets/models/plant.glb", {
    targetHeight: 0.92,
    minRoughness: 0.68,
    envMapIntensity: 0.45,
  });
  cafePlant.group.position.set(3.48, 0.05, -3.15);
  cafe.add(cafePlant.group);

  // Animated sliding door with 営業中 sign
  const cafeDoor = new THREE.Group();
  const cdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.38, 1.28), darkWood);
  cdFrame.position.y = 1.19;
  const cdGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.05), glassMat);
  cdGlass.rotation.y = Math.PI / 2;
  cdGlass.position.set(0.055, 1.55, 0);
  const cdOpen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.16),
    new THREE.MeshBasicMaterial({ map: makeSignTexture({ bg: "#264236", borderW: 4, border: "#efe9dc", w: 160, h: 80, lines: [{ text: "営業中", size: 38, color: "#f4f0e5" }] }) })
  );
  cdOpen.rotation.y = Math.PI / 2;
  cdOpen.position.set(0.062, 1.48, 0);
  const cdHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.04), brassMat);
  cdHandle.position.set(0.08, 1.15, -0.44);
  cafeDoor.add(cdFrame, cdGlass, cdOpen, cdHandle);
  cafeDoor.position.set(4.2, 0.04, 1.35);
  cafe.add(cafeDoor);

  // Interior Warm Walnut Counter with BEVELED bullnose edge + trim apron + brass footrail + Contact AO
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 5.4), darkWood);
  counter.position.set(-1.35, 0.54, 0);
  counter.castShadow = true;
  counter.receiveShadow = true;
  const cTopMat = makeMaterial("walnut", 1.5, 4, { roughness: 0.58, envMapIntensity: 0.28, skipRoughnessMap: true, color: "#8c6d52", normalScale: new THREE.Vector2(0.35, 0.35) });
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.072, 5.6), cTopMat);
  counterTop.position.set(-1.35, 1.084, 0);
  counterTop.receiveShadow = true;
  // Rounded bullnose bevel lip along front & side edges of counter
  const bullnoseFront = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 5.6, 12), cTopMat);
  bullnoseFront.rotation.x = Math.PI / 2;
  bullnoseFront.position.set(-0.91, 1.084, 0);
  const bevelUnder = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.042, 5.52), medWood);
  bevelUnder.position.set(-1.35, 1.032, 0);
  const footRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 5.2, 8), brassMat);
  footRail.rotation.x = Math.PI / 2;
  footRail.position.set(-0.88, 0.2, 0);
  const counterAO = makeAOStrip(1.25, 5.85, 0.64);
  counterAO.position.set(-1.35, 0.058, 0);
  const backBaseAO = makeAOStrip(1.15, 6.6, 0.66);
  backBaseAO.position.set(-3.62, 0.058, -0.25);
  const sideWallAO1 = makeAOStrip(8.0, 0.72, 0.44, "strip");
  sideWallAO1.position.set(0, 0.057, -3.52);
  const sideWallAO2 = makeAOStrip(8.0, 0.72, 0.44, "strip");
  sideWallAO2.rotation.z = Math.PI;
  sideWallAO2.position.set(0, 0.057, 3.52);
  cafe.add(counter, counterTop, bullnoseFront, bevelUnder, footRail, counterAO, backBaseAO, sideWallAO1, sideWallAO2);

  // Counter-top props: bean jars, kraft bag, cups, AND brass/walnut cash tray (tsurisen)!
  const cJar1 = makeBeanJar(0.185, "#efe7d6");
  cJar1.position.set(-1.52, 1.12, -1.28);
  const cJar2 = makeBeanJar(0.148, "#e6d8be");
  cJar2.position.set(-1.5, 1.12, -1.06);
  const cBag1 = makeKraftBag(0.24);
  cBag1.position.set(-1.54, 1.12, -1.52);
  cBag1.rotation.y = 0.25;
  const cCup1 = makeCupSaucer(creamTrim);
  cCup1.position.set(-1.46, 1.12, 1.56);
  const cCup2 = makeCupSaucer(celadonMat);
  cCup2.position.set(-1.44, 1.12, 1.82);
  const cashTray = makeCashTray();
  cashTray.position.set(-1.16, 1.12, -1.62);
  cashTray.rotation.y = 0.08;
  cafe.add(cJar1, cJar2, cBag1, cCup1, cCup2, cashTray);

  const stoolMat = new THREE.MeshStandardMaterial({ color: "#365c47", roughness: 0.9 });
  [-1.0, 0.55].forEach((sz) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.68, 12), darkWood);
    leg.position.set(-0.35, 0.36, sz);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 18), stoolMat);
    pad.position.set(-0.35, 0.74, sz);
    pad.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 16), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-0.35, 0.24, sz);
    const sAO = makeAOStrip(0.68, 0.68, 0.62);
    sAO.position.set(-0.35, 0.058, sz);
    cafe.add(leg, pad, rim, sAO);
  });

  // Back Kitchen Counter, Stove, Hood, Retro 2-Door Fridge + real CC0 teapot (kettle.glb)!
  const backCnt = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 6.2), darkWood);
  backCnt.position.set(-3.65, 0.48, -0.3);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 6.3), walnutMat);
  backTop.position.set(-3.64, 0.95, -0.3);
  const stove = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.88), new THREE.MeshStandardMaterial({ color: "#d4cec0", roughness: 0.48 }));
  stove.position.set(-3.55, 1.02, -1.26);
  [-1.49, -1.03].forEach((bz) => {
    const burner = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), new THREE.MeshStandardMaterial({ color: "#222" }));
    burner.rotation.x = Math.PI / 2;
    burner.position.set(-3.55, 1.09, bz);
    cafe.add(burner);
  });
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.52, 4), steelMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.set(-3.55, 2.38, -1.26);
  const hoodFlue = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 0.28), steelMat);
  hoodFlue.position.set(-3.68, 3.05, -1.26);
  // Real CC0 teapot accent seated on stove/back counter (keeps animated pour-over gooseneck kettle intact!)
  const accentKettle = loadGLBProp("/assets/models/kettle.glb", {
    targetHeight: 0.21,
    rotY: 0.6,
    minRoughness: 0.28,
    envMapIntensity: 0.92,
  });
  accentKettle.group.position.set(-3.54, 0.975, 2.18);
  cafe.add(accentKettle.group);

  const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.9, 0.82), new THREE.MeshStandardMaterial({ color: "#e4ddcc", roughness: 0.38 }));
  fridge.position.set(-3.55, 0.98, -3.28);
  const fridgeAO = makeAOStrip(1.06, 1.12, 0.72);
  fridgeAO.position.set(-3.52, 0.059, -3.28);
  const fSeam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.83), new THREE.MeshStandardMaterial({ color: "#857f72" }));
  fSeam.position.set(-3.55, 1.38, -3.28);
  const fHand1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.03), steelMat);
  fHand1.position.set(-3.14, 1.56, -2.94);
  const fHand2 = fHand1.clone();
  fHand2.position.y = 1.12;
  cafe.add(backCnt, backTop, stove, hood, hoodFlue, fridge, fridgeAO, fSeam, fHand1, fHand2);

  // Framed Chalkboard Menu (`本日のおすすめ`) shifted clear of range hood & fridge facing +X
  const menuFrame = new THREE.Group();
  menuFrame.position.set(-3.98, 1.90, -2.44);
  menuFrame.scale.setScalar(0.86);
  const mBorder = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.02, 0.8), darkWood);
  const mFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.92),
    new THREE.MeshStandardMaterial({ map: makeChalkboardMenuTex(), roughness: 0.94 })
  );
  mFace.rotation.y = Math.PI / 2;
  mFace.position.x = 0.03;
  menuFrame.add(mBorder, mFace);
  cafe.add(menuFrame);

  const wallClock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.055, 22),
    [darkWood, new THREE.MeshStandardMaterial({ map: makeWallClockTex(), roughness: 0.55 }), darkWood]
  );
  wallClock.rotation.z = -Math.PI / 2;
  wallClock.position.set(-3.98, 2.86, 2.35);
  cafe.add(wallClock);

  // Expanded Back Wall Walnut Shelves with 8 corked amber coffee bean jars + kraft bags + ceramic cups!
  const sh1Y = 1.66;
  const sh2Y = 2.18;
  [sh1Y, sh2Y].forEach((sy, sIdx) => {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 2.15), medWood);
    sh.position.set(-3.86, sy, 2.52);
    cafe.add(sh);
    if (sIdx === 0) {
      // 4 corked amber bean jars + 2 ceramic cup/saucers on lower shelf
      [0.19, 0.175, 0.20, 0.18].forEach((jh, ji) => {
        const j = makeBeanJar(jh, ji % 2 === 0 ? "#efe7d6" : "#e3d6be");
        j.position.set(-3.84, sy + 0.024, 1.66 + ji * 0.25);
        cafe.add(j);
      });
      [creamTrim, celadonMat, shigarakiMat].forEach((mat, ci) => {
        const cPair = makeCupSaucer(mat);
        cPair.position.set(-3.84, sy + 0.024, 2.74 + ci * 0.30);
        cafe.add(cPair);
      });
    } else {
      // 4 corked amber bean jars + 3 kraft coffee bags on upper shelf
      [0.21, 0.19, 0.22, 0.18].forEach((jh, ji) => {
        const j = makeBeanJar(jh, ji % 2 === 0 ? "#e8dcc4" : "#f0e8da");
        j.position.set(-3.84, sy + 0.024, 1.66 + ji * 0.24);
        cafe.add(j);
      });
      const b1 = makeKraftBag(0.27);
      b1.position.set(-3.84, sy + 0.024, 2.72);
      const b2 = makeKraftBag(0.24);
      b2.position.set(-3.84, sy + 0.024, 2.98);
      b2.rotation.y = -0.14;
      const b3 = makeKraftBag(0.26);
      b3.position.set(-3.84, sy + 0.024, 3.24);
      cafe.add(b1, b2, b3);
    }
  });
  const shelfGlow = makeGlowSprite(0.95, 0.30);
  shelfGlow.position.set(-3.70, 2.04, 2.38);
  cafe.add(shelfGlow);

  // Vintage Brass/Walnut Cash Register
  const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.44), walnutMat);
  regBase.position.set(-1.35, 1.18, -2.05);
  const regBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.36), new THREE.MeshStandardMaterial({ color: "#543524", roughness: 0.44, metalness: 0.22 }));
  regBody.position.set(-1.4, 1.36, -2.05);
  const regKeys = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.26), brassMat);
  regKeys.position.set(-1.21, 1.3, -2.05);
  regKeys.rotation.z = -0.5;
  const regDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.24), creamTrim);
  regDisplay.position.set(-1.4, 1.54, -2.05);
  cafe.add(regBase, regBody, regKeys, regDisplay);

  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 1.05), creamTrim);
  acUnit.position.set(-3.88, 3.04, -2.28);
  const grinder = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.38, 12), new THREE.MeshStandardMaterial({ color: "#6f2928", roughness: 0.42 }));
  grinder.position.set(-3.55, 1.16, 1.65);
  cafe.add(acUnit, grinder);

  // Twin enamel pendant lamps
  [-1.25, 1.15].forEach((lz) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.95, 6), darkWood);
    cord.position.set(-1.35, 3.05, lz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.09, 12), brassMat);
    cap.position.set(-1.35, 2.62, lz);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.24, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: "#e6dfd2", side: THREE.DoubleSide, roughness: 0.42, emissive: "#ffdca0", emissiveIntensity: 0.18 })
    );
    shade.position.set(-1.35, 2.52, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff0c4" }));
    bulb.position.set(-1.35, 2.44, lz);
    const glow = makeGlowSprite(0.95, 0.26);
    glow.position.set(-1.35, 2.38, lz);
    const pl = new THREE.PointLight("#ffdca0", 2.0, 10.5, 1.45);
    pl.position.set(-1.35, 2.32, lz);
    cafe.add(cord, cap, shade, bulb, glow, pl);
  });

  // REAL MIT Microsoft Rocketbox GLB Kissa Shione Master (master.glb) behind counter, flush on walnut floor y=0.05
  const owner = createHumanGLB("/assets/models/master.glb", {
    height: 1.72,
    phase: 0.4,
    role: "master",
    armHangDeg: 11.5,
  });
  const ownerAO = makeAOStrip(0.76, 0.76, 0.54);
  ownerAO.position.set(0, 0.015, 0);
  owner.group.add(ownerAO);
  owner.group.position.set(-2.42, 0.05, -0.18);
  owner.group.rotation.y = Math.PI / 2; // Faces +X toward counter & guest
  cafe.add(owner.group);

  // Pour-Over Brewing Props (animated brushed steel S-spout gooseneck kettle — spout tip aligned cleanly over dripper!)
  const brewStation = new THREE.Group();
  brewStation.position.set(-1.32, 1.12, 0.28);
  const carafe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.092, 0.16, 22),
    new THREE.MeshPhysicalMaterial({ color: "#d8ecf0", transparent: true, opacity: 0.46, roughness: 0.06, metalness: 0.12 })
  );
  carafe.position.y = 0.08;
  const carafeMatAO = makeAOStrip(0.28, 0.28, 0.48);
  carafeMatAO.position.set(0, 0.004, 0);
  const dripperMat = creamTrim.clone();
  dripperMat.side = THREE.DoubleSide;
  const dripper = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.032, 0.11, 22, 1, true), dripperMat);
  dripper.position.y = 0.21;
  const paperFilter = new THREE.Mesh(
    new THREE.ConeGeometry(0.088, 0.10, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: "#ece3cd", side: THREE.DoubleSide, roughness: 0.94 })
  );
  paperFilter.rotation.x = Math.PI;
  paperFilter.position.y = 0.22;
  paperFilter.visible = false;
  const grounds = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.032, 0.045, 18),
    new THREE.MeshStandardMaterial({ color: "#382012", roughness: 0.96 })
  );
  grounds.position.y = 0.205;
  grounds.visible = false;
  const coffeeLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.088, 0.01, 18),
    new THREE.MeshStandardMaterial({ color: "#261006", roughness: 0.14 })
  );
  coffeeLiquid.position.y = 0.01;
  coffeeLiquid.visible = false;

  const kettle = new THREE.Group();
  const kPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.092, 0.002),
    new THREE.Vector2(0.098, 0.038),
    new THREE.Vector2(0.088, 0.115),
    new THREE.Vector2(0.072, 0.175),
    new THREE.Vector2(0.066, 0.188),
  ];
  const kBody = new THREE.Mesh(new THREE.LatheGeometry(kPts, 24), steelMat);
  const kRim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.005, 8, 22), steelMat);
  kRim.rotation.x = Math.PI / 2;
  kRim.position.y = 0.188;
  const kLid = new THREE.Mesh(new THREE.SphereGeometry(0.064, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), steelMat);
  kLid.scale.set(1.0, 0.55, 1.0);
  kLid.position.y = 0.178;
  const kKnobStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.022, 8), steelMat);
  kKnobStem.position.y = 0.215;
  const kKnob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), walnutMat);
  kKnob.scale.set(1.0, 0.72, 1.0);
  kKnob.position.y = 0.23;

  const sCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.02, 10), steelMat);
  sCollar.rotation.z = -Math.PI * 0.42;
  sCollar.position.set(0.088, 0.042, 0);
  // Tighter spout tip ending right over the dripper center when tilted (-0.72 rad)
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.084, 0.042, 0),
    new THREE.Vector3(0.132, 0.082, 0),
    new THREE.Vector3(0.142, 0.145, 0),
    new THREE.Vector3(0.168, 0.188, 0),
    new THREE.Vector3(0.194, 0.198, 0),
  ]);
  const kSpout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 18, 0.0086, 10, false), steelMat);
  const kLip = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0096, 0.014, 10), steelMat);
  kLip.rotation.z = -Math.PI * 0.42;
  kLip.position.set(0.198, 0.198, 0);

  const hdlCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.072, 0.162, 0),
    new THREE.Vector3(-0.145, 0.168, 0),
    new THREE.Vector3(-0.16, 0.105, 0),
    new THREE.Vector3(-0.092, 0.046, 0),
  ]);
  const kHandle = new THREE.Mesh(new THREE.TubeGeometry(hdlCurve, 12, 0.012, 8, false), walnutMat);
  const kBracket = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.028), steelMat);
  kBracket.position.set(-0.076, 0.16, 0);
  const kAO = makeAOStrip(0.28, 0.28, 0.45);
  kAO.position.set(0, 0.004, 0);
  kettle.add(kBody, kRim, kLid, kKnobStem, kKnob, sCollar, kSpout, kLip, kHandle, kBracket, kAO);
  kettle.position.set(-0.22, 0.0, 0.35);

  const waterStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0068, 0.145, 8),
    new THREE.MeshBasicMaterial({ color: "#eef8ff", transparent: true, opacity: 0.78 })
  );
  waterStream.position.set(0.0, 0.285, 0.0);
  waterStream.visible = false;
  brewStation.add(carafe, carafeMatAO, dripper, paperFilter, grounds, coffeeLiquid, kettle, waterStream);
  cafe.add(brewStation);

  const servedCup = new THREE.Group();
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.018, 16), creamTrim);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.07, 16), creamTrim);
  cup.position.y = 0.04;
  servedCup.add(saucer, cup);
  servedCup.position.set(-1.12, 1.13, -0.35);
  servedCup.visible = false;
  cafe.add(servedCup);

  const cafePos = new THREE.Vector3(-8.4, cY, -13.0);
  cafe.position.copy(cafePos);
  group.add(cafe);

  // Convex orange traffic mirror outside cafe uphill corner
  const mirrorPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.8, 8), new THREE.MeshStandardMaterial({ color: "#7f4d2b", roughness: 0.68 }));
  mirrorPole.position.set(-3.75, cY + 1.4, -17.3);
  const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 20), new THREE.MeshStandardMaterial({ color: "#c95f22", roughness: 0.52 }));
  mirrorRim.position.set(-3.75, cY + 2.65, -17.28);
  const mirrorDisc = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 14, 12, 0, Math.PI * 2, 0, 0.65),
    new THREE.MeshStandardMaterial({ color: "#cfd8dc", metalness: 0.95, roughness: 0.08 })
  );
  mirrorDisc.rotation.x = Math.PI / 2;
  mirrorDisc.position.set(-3.75, cY + 2.65, -17.42);
  group.add(mirrorPole, mirrorRim, mirrorDisc);

  let cafeDoorOpen = false;
  let cafeDoorT = 0;
  addCollider(-12.9, -12.3, -17.2, -8.8, null, "cafe_w");
  addCollider(-12.8, -4.0, -17.2, -16.8, null, "cafe_n");
  addCollider(-12.8, -4.0, -9.2, -8.8, null, "cafe_s");
  addCollider(-4.4, -4.0, -17.0, -12.3, null, "cafe_front_n");
  addCollider(-4.4, -4.0, -10.95, -8.8, null, "cafe_front_s");
  addCollider(-4.4, -4.0, -12.3, -10.95, () => !cafeDoorOpen, "cafe_door_closed");
  addCollider(-10.2, -9.25, -15.8, -10.2, null, "cafe_counter");

  addInteractable({
    id: "cafe_door",
    pos: new THREE.Vector3(-4.2, cY + 1.2, -11.65),
    radius: 2.35,
    label: () => (cafeDoorOpen ? "Close door" : "Open Kissa Shione door"),
    labelJp: () => (cafeDoorOpen ? "戸を閉める" : "喫茶 汐音に入る"),
    action: () => {
      cafeDoorOpen = !cafeDoorOpen;
      callbacks.onDoorSound && callbacks.onDoorSound();
    },
  });
  addInteractable({
    id: "cafe_counter",
    pos: new THREE.Vector3(-9.1, cY + 1.1, -13.0),
    radius: 2.45,
    label: "Order at Kissa Shione",
    labelJp: "お品書きを見る",
    action: () => {
      onTalkOwner && onTalkOwner();
      onOpenCafe && onOpenCafe();
    },
  });

  // ==============================================================
  // 2. TSUBAME STATIONERY (つばめ文具) — Postcard Shop
  // ==============================================================
  const shop = new THREE.Group();
  const sY = -0.02;
  const sW = 7.6;
  const sD = 8.4;
  const sH = 3.45;

  // Matte muted walnut floor (zero HDRI glare streaks) — top surface strictly y = +0.08
  const sFloorMat = makeMaterial("walnut", 6, 6, { roughness: 0.92, envMapIntensity: 0.12, skipRoughnessMap: true, color: "#8d745d", normalScale: new THREE.Vector2(0.4, 0.4) });
  const sFloor = new THREE.Mesh(new THREE.BoxGeometry(sW - 0.1, 0.56, sD - 0.1), sFloorMat);
  sFloor.position.y = -0.2;
  sFloor.receiveShadow = true;
  shop.add(sFloor);

  const sCeil = new THREE.Mesh(new THREE.BoxGeometry(sW + 0.2, 0.16, sD + 0.2), warmPlasterMat);
  sCeil.position.y = sH;
  shop.add(sCeil);
  for (let rz = -3.0; rz <= 3.0; rz += 1.5) {
    const rft = new THREE.Mesh(new THREE.BoxGeometry(sW, 0.14, 0.14), darkWood);
    rft.position.set(0, sH - 0.12, rz);
    shop.add(rft);
  }
  const sRoofL = new THREE.Mesh(new THREE.BoxGeometry(sW + 1.4, 0.22, sD * 0.62), kawaraMat);
  sRoofL.position.set(0, sH + 0.76, -sD * 0.26);
  sRoofL.rotation.x = 0.27;
  sRoofL.castShadow = true;
  const sRoofR = sRoofL.clone();
  sRoofR.position.z = sD * 0.26;
  sRoofR.rotation.x = -0.27;
  shop.add(sRoofL, sRoofR);

  const addSWall = (w, h, d, lx, ly, lz, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = true;
    m.receiveShadow = true;
    shop.add(m);
  };
  addSWall(0.24, sH, sD, 3.8, sH * 0.5, 0, warmPlasterMat);
  addSWall(sW, sH, 0.24, 0, sH * 0.5, -4.2, warmPlasterMat);
  addSWall(sW, sH, 0.24, 0, sH * 0.5, 4.2, warmPlasterMat);
  addSWall(0.24, sH, 2.2, -3.8, sH * 0.5, -3.1, cedarMat);
  addSWall(0.24, sH, 0.72, -3.8, sH * 0.5, -0.24, cedarMat);
  addSWall(0.24, sH, 0.85, -3.8, sH * 0.5, 3.78, cedarMat);
  addSWall(0.24, 1.05, 1.45, -3.8, 2.92, -1.3, cedarMat);
  addSWall(0.24, 0.82, 3.35, -3.8, 0.41, 1.75, cedarMat);
  addSWall(0.24, 0.72, 3.35, -3.8, 3.08, 1.75, cedarMat);

  const sWin = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.92), glassMat);
  sWin.rotation.y = -Math.PI / 2;
  sWin.position.set(-3.8, 1.78, 1.75);
  const swTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 3.42), darkWood);
  swTop.position.set(-3.8, 2.74, 1.75);
  const swBot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 3.48), darkWood);
  swBot.position.set(-3.84, 0.82, 1.75);
  const swMul = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.94, 0.06), darkWood);
  swMul.position.set(-3.8, 1.78, 1.75);
  shop.add(sWin, swTop, swBot, swMul);

  // Real CC-BY pothos floor plant inside Tsubame Stationery corner
  const shopPlant = loadGLBProp("/assets/models/plant.glb", {
    targetHeight: 0.88,
    minRoughness: 0.68,
    envMapIntensity: 0.45,
  });
  shopPlant.group.position.set(-2.95, 0.08, 3.35);
  shop.add(shopPlant.group);

  // Exterior rain chain (kusari-doi) into terracotta basin
  const chainMat = new THREE.MeshStandardMaterial({ color: "#3b312a", metalness: 0.72, roughness: 0.48 });
  for (let i = 0; i < 12; i++) {
    const cupLink = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 6), chainMat);
    cupLink.rotation.x = Math.PI;
    cupLink.position.set(-4.38, 2.85 - i * 0.21, 4.15);
    shop.add(cupLink);
  }
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.34, 12), new THREE.MeshStandardMaterial({ color: "#824933", roughness: 0.88 }));
  basin.position.set(-4.38, 0.22, 4.15);
  const basinAO = makeAOStrip(0.72, 0.72, 0.58);
  basinAO.position.set(-4.38, 0.052, 4.15);
  shop.add(basin, basinAO);

  const sSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.72, 0.26),
    new THREE.MeshStandardMaterial({ map: makeSignTexture({ bg: "#efeae0", border: "#24374d", borderW: 8, vertical: true, w: 120, h: 320, lines: [{ text: "営業中", size: 68, color: "#1a2533", vertical: true }] }) })
  );
  sSign.position.set(-3.98, 1.75, -0.32);
  shop.add(sSign);

  const shopDoor = new THREE.Group();
  const sdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.4, 1.4), darkWood);
  sdFrame.position.y = 1.2;
  const sdGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.25), glassMat);
  sdGlass.rotation.y = -Math.PI / 2;
  sdGlass.position.set(-0.055, 1.48, 0);
  shopDoor.add(sdFrame, sdGlass);
  shopDoor.position.set(-3.8, 0.08, -1.3);
  shop.add(shopDoor);

  const sLamp1 = new THREE.PointLight("#ffe2b4", 2.0, 11.5, 1.38);
  sLamp1.position.set(0.2, 2.65, 0.4);
  const sLamp2 = new THREE.PointLight("#ffebd0", 1.25, 9.5, 1.45);
  sLamp2.position.set(-1.5, 2.75, -2.0);
  const sShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.18, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: "#e5dfd2", side: THREE.DoubleSide, roughness: 0.42, emissive: "#ffe0a8", emissiveIntensity: 0.2 })
  );
  sShade.position.set(0.2, 2.86, 0.4);
  const sBulbGlow = makeGlowSprite(0.95, 0.28);
  sBulbGlow.position.set(0.2, 2.74, 0.4);
  shop.add(sLamp1, sLamp2, sShade, sBulbGlow);

  // Detailed Apothecary Drawer Cabinet + Contact AO strip
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.25, 3.6), darkWood);
  cabinet.position.set(3.25, 1.2, -1.4);
  const cabAO = makeAOStrip(1.08, 3.98, 0.66);
  cabAO.position.set(3.22, 0.088, -1.4);
  shop.add(cabinet, cabAO);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      const drw = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.48), medWood);
      drw.position.set(2.93, 0.48 + r * 0.37, -2.85 + c * 0.56);
      const pull = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 8), brassMat);
      pull.rotation.y = Math.PI / 2;
      pull.position.set(2.9, 0.48 + r * 0.37, -2.85 + c * 0.56);
      shop.add(drw, pull);
    }
  }

  // Swallow Notebook Wall Rack
  const nbRack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 0.18), darkWood);
  nbRack.position.set(-0.4, 1.5, -3.95);
  const nbAO = makeAOStrip(2.85, 0.6, 0.55);
  nbAO.position.set(-0.4, 0.088, -3.86);
  shop.add(nbRack, nbAO);
  const nbTex = makeNotebookCoverTex();
  for (let i = 0; i < 4; i++) {
    const nb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.04), new THREE.MeshStandardMaterial({ map: nbTex, roughness: 0.68 }));
    nb.position.set(-1.15 + i * 0.5, 1.75, -3.82);
    shop.add(nb);
  }

  // Panelled Wooden Counter + cash tray + stationery envelopes + pen cup + Contact AO
  const sCounterMat = makeMaterial("walnut", 1.5, 3, { roughness: 0.84, envMapIntensity: 0.16, skipRoughnessMap: true, color: "#907054", normalScale: new THREE.Vector2(0.32, 0.32) });
  const sCounter = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.96, 3.2), medWood);
  sCounter.position.set(1.5, 0.56, -1.4);
  const sCntTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 3.3), sCounterMat);
  sCntTop.position.set(1.5, 1.06, -1.4);
  const sCntLip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.3, 10), sCounterMat);
  sCntLip.rotation.x = Math.PI / 2;
  sCntLip.position.set(1.08, 1.06, -1.4);
  const sCntAO = makeAOStrip(1.18, 3.58, 0.64);
  sCntAO.position.set(1.5, 0.088, -1.4);
  const envStack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.3), kraftMat);
  envStack.position.set(1.48, 1.11, -0.55);
  const penCup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.11, 10), shigarakiMat);
  penCup.position.set(1.44, 1.14, -2.35);
  const shopCashTray = makeCashTray();
  shopCashTray.position.set(1.36, 1.09, -1.12);
  shopCashTray.rotation.y = Math.PI / 2;
  shop.add(sCounter, sCntTop, sCntLip, sCntAO, envStack, penCup, shopCashTray);

  // Postcard Display Table with matte walnut finish (zero sky glare)
  const sTableMat = makeMaterial("walnut", 1.5, 3, { roughness: 0.86, envMapIntensity: 0.14, skipRoughnessMap: true, color: "#91745c", normalScale: new THREE.Vector2(0.26, 0.26) });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 3.25), sTableMat);
  tableTop.position.set(-0.85, 0.88, 1.55);
  tableTop.castShadow = true;
  const tableAO = makeAOStrip(1.62, 3.68, 0.54);
  tableAO.position.set(-0.85, 0.086, 1.55);
  shop.add(tableTop, tableAO);
  [[-1.35, 0.05], [-0.35, 0.05], [-1.35, 3.05], [-0.35, 3.05]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), darkWood);
    leg.position.set(lx, 0.48, lz);
    const lAO = makeAOStrip(0.32, 0.32, 0.58);
    lAO.position.set(lx, 0.089, lz);
    shop.add(leg, lAO);
  });

  const shopPos = new THREE.Vector3(8.2, sY, 16.0);
  shop.position.copy(shopPos);
  group.add(shop);

  POSTCARD_DEFS.forEach((pc, i) => {
    const tex = makePostcardTex(pc.id, false);
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = -1.1 + col * 0.5;
    const lz = 0.72 + row * 0.82;
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.015, 0.25),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58 })
    );
    card.position.set(lx, 0.93, lz);
    card.rotation.y = Math.PI * 0.5 + (col === 0 ? 0.08 : -0.06);
    shop.add(card);

    addInteractable({
      id: `pc_${pc.id}`,
      pos: new THREE.Vector3(shopPos.x + lx, sY + 1.0, shopPos.z + lz),
      radius: 1.9,
      label: `Inspect "${pc.title}" (¥${pc.price})`,
      labelJp: `${pc.jp} を見る (¥${pc.price})`,
      action: () => onInspectPostcard && onInspectPostcard(pc),
    });
  });

  addInteractable({
    id: "notebook",
    pos: new THREE.Vector3(shopPos.x - 0.4, sY + 1.4, shopPos.z - 3.6),
    radius: 2.2,
    label: 'Inspect "Tsubame Notebook" (¥480)',
    labelJp: "つばめ手帳 を見る (¥480)",
    action: () => onInspectNotebook && onInspectNotebook(),
  });

  // REAL MIT Microsoft Rocketbox GLB Shopkeeper (shopkeeper.glb) behind counter, flush on floor y=0.08
  const shopkeeper = createHumanGLB("/assets/models/shopkeeper.glb", {
    height: 1.62,
    phase: 1.15,
    role: "shopkeeper",
    armHangDeg: 11.5,
  });
  const skAO = makeAOStrip(0.76, 0.76, 0.54);
  skAO.position.set(0, 0.015, 0);
  shopkeeper.group.add(skAO);
  shopkeeper.group.position.set(2.38, 0.08, -1.4);
  shopkeeper.group.rotation.y = -Math.PI / 2; // Faces -X toward counter & guest
  shop.add(shopkeeper.group);

  let shopDoorOpen = false;
  let shopDoorT = 0;
  addCollider(11.7, 12.3, 11.7, 20.3, null, "shop_e");
  addCollider(4.2, 12.2, 11.7, 12.1, null, "shop_n");
  addCollider(4.2, 12.2, 19.9, 20.3, null, "shop_s");
  addCollider(4.2, 4.6, 11.7, 14.0, null, "shop_front_n");
  addCollider(4.2, 4.6, 15.4, 20.3, null, "shop_front_s");
  addCollider(4.2, 4.6, 14.0, 15.4, () => !shopDoorOpen, "shop_door_closed");
  addCollider(6.8, 7.9, 16.0, 19.1, null, "shop_table");

  addInteractable({
    id: "shop_door",
    pos: new THREE.Vector3(4.4, sY + 1.2, 14.7),
    radius: 2.35,
    label: () => (shopDoorOpen ? "Close door" : "Open Tsubame Stationery"),
    labelJp: () => (shopDoorOpen ? "戸を閉める" : "つばめ文具に入る"),
    action: () => {
      shopDoorOpen = !shopDoorOpen;
      callbacks.onDoorSound && callbacks.onDoorSound();
    },
  });

  scene.add(group);

  return {
    cafeDoorOpen: () => cafeDoorOpen,
    setCafeDoorOpen: (v) => (cafeDoorOpen = v),
    setShopDoorOpen: (v) => (shopDoorOpen = v),
    brewProps: { paperFilter, grounds, coffeeLiquid, kettle, waterStream, servedCup },
    cafeCounterWorldPos: new THREE.Vector3(-9.72, cY + 1.12, -12.72),
    update(dt, t, playerPos) {
      cafeDoorT += ((cafeDoorOpen ? 1 : 0) - cafeDoorT) * Math.min(dt * 4.2, 1);
      cafeDoor.position.z = 1.35 + cafeDoorT * 1.15;
      shopDoorT += ((shopDoorOpen ? 1 : 0) - shopDoorT) * Math.min(dt * 4.2, 1);
      shopDoor.position.z = -1.3 - shopDoorT * 1.15;

      owner.update(dt, t, {
        walking: false,
        lookTargetWorld: playerPos,
      });
      shopkeeper.update(dt, t, {
        walking: false,
        lookTargetWorld: playerPos,
      });
    },
  };
}
