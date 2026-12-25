// Continuous sloped terrain, roads, harbour promenade, retaining walls, stairs,
// Tenbōdai overlook, feathered Contact AO strips, and wet after-rain sky-reflecting puddles.
import * as THREE from "three";
import {
  getGroundHeight,
  getRoadHeight,
  addCollider,
  OVERLOOK_Y,
  PROMENADE_Y,
  SEA_LEVEL,
} from "../config.js";
import {
  makeMaterial,
  makeRoadStencil,
  makeManholeTexture,
  makeSignTexture,
  makeHazardStripeTex,
  makeMapBoardTex,
  makeContactAOTex,
  makePuddleTextures,
  makeGrateTex,
} from "../textures.js";

export function buildTerrainAndRoads(scene) {
  const group = new THREE.Group();

  // Shared Contact AO strip & radial materials
  const aoStripMat = new THREE.MeshBasicMaterial({
    map: makeContactAOTex("strip"),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const aoRadialMat = new THREE.MeshBasicMaterial({
    map: makeContactAOTex("radial"),
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  // Helper: lay a feathered AO strip running along Z, dark edge at xDark, fading toward +xDir
  const addSlopeAOStrip = (xDark, xDir, width, z0, z1, segs = 28, yOff = 0.056) => {
    const g = new THREE.PlaneGeometry(width, z1 - z0, 1, segs);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    const midZ = (z0 + z1) * 0.5;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i); // -width/2 .. +width/2
      const t = (lx + width * 0.5) / width; // 0 = dark edge, 1 = faded edge
      const wz = p.getZ(i) + midZ;
      const wx = xDark + xDir * (t * width);
      p.setXYZ(i, wx, getRoadHeight(wz) + yOff, wz);
      // Map texture v=1 (top/dark y=0 in canvas) to t=0, v=0 (faded bottom) to t=1
      uv.setXY(i, (wz - z0) / (z1 - z0), 1.0 - t);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, aoStripMat);
    m.renderOrder = 1;
    group.add(m);
  };

  // Helper: flat horizontal AO strip along X
  const addFlatAOStripX = (x0, x1, zDark, zDir, width, y, opacity = 0.58) => {
    const g = new THREE.PlaneGeometry(x1 - x0, width, 1, 1);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    // Canvas y=0 (dark) corresponds to v=1 (-width/2 in rotated PlaneGeometry)
    const mat = opacity === 0.58 ? aoStripMat : aoStripMat.clone();
    if (opacity !== 0.58) mat.opacity = opacity;
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) * 0.5, y, zDark + zDir * width * 0.5);
    if (zDir < 0) {
      m.rotation.y = Math.PI;
    }
    uv.needsUpdate = true;
    m.renderOrder = 1;
    group.add(m);
  };

  const addRadialAO = (x, y, z, rx, rz = rx) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), aoRadialMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.renderOrder = 1;
    group.add(m);
  };

  // 1. Continuous terrain mesh
  const segX = 82;
  const segZ = 98;
  const minX = -68, maxX = 68;
  const minZ = -96, maxZ = 48.5;
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + cx;
    const wz = pos.getZ(i) + cz;
    let wy = getGroundHeight(wx, wz);

    if (Math.abs(wx) < 4.2 && wz > -34.2 && wz < 35.0) wy -= 0.35;
    if (Math.abs(wx) < 3.0 && wz <= -33.5 && wz >= -49.5) wy -= 0.65;
    if (wz > 33.4 && wz < 48.8) wy -= 0.45;
    if (Math.abs(wz) < 3.4) wy -= 0.16;
    if (wx > -14.2 && wx < -3.6 && wz > -18.5 && wz < -7.8) wy -= 0.9;
    if (wx > 3.2 && wx < 13.6 && wz > 10.2 && wz < 22.0) wy -= 0.9;
    if (wx > -13.8 && wx < -3.6 && wz > 19.2 && wz < 31.6) wy -= 0.45;
    if (Math.hypot(wx, wz + 55.5) < 13.0) wy -= 1.05;

    pos.setXYZ(i, wx, wy, wz);
  }
  geo.computeVertexNormals();
  const terrainMat = makeMaterial("grass", 24, 26, { roughness: 0.95, normalScale: 0.9 });
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Main Street Shiomi-zaka (汐見坂)
  const roadMat = makeMaterial("asphalt", 2.0, 18.0, {
    roughness: 0.88,
    normalScale: 0.72,
    metalness: 0.05,
  });
  const roadW = 5.4;
  const roadZ0 = -33.6, roadZ1 = 35.0, roadSegs = 68;
  const rGeo = new THREE.PlaneGeometry(roadW, roadZ1 - roadZ0, 4, roadSegs);
  rGeo.rotateX(-Math.PI / 2);
  const rPos = rGeo.attributes.position;
  const rMidZ = (roadZ0 + roadZ1) * 0.5;
  for (let i = 0; i < rPos.count; i++) {
    const lx = rPos.getX(i);
    const wz = rPos.getZ(i) + rMidZ;
    let wy = getRoadHeight(wz) + 0.025;
    if (Math.abs(wz) < 2.9) wy = -0.04;
    rPos.setXYZ(i, lx, wy, wz);
  }
  rGeo.computeVertexNormals();
  const mainRoad = new THREE.Mesh(rGeo, roadMat);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  const curbMat = makeMaterial("concrete", 1.2, 16, { roughness: 0.86, normalScale: 0.6 });
  const gutterMat = makeMaterial("concrete", 1.0, 20, { color: "#858886", roughness: 0.9, normalScale: 0.72 });
  const grateMat = new THREE.MeshStandardMaterial({
    map: makeGrateTex(),
    roughness: 0.64,
    metalness: 0.32,
  });
  const sideLineMat = new THREE.MeshBasicMaterial({ color: "#ebe7df", transparent: true, opacity: 0.86 });

  [-1, 1].forEach((side) => {
    // Wider recessed roadside concrete gutter channel strip between asphalt & sidewalk curb
    const gtGeo = new THREE.PlaneGeometry(0.46, roadZ1 - roadZ0, 1, roadSegs);
    gtGeo.rotateX(-Math.PI / 2);
    const gp = gtGeo.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const wx = gp.getX(i) + side * (roadW * 0.5 + 0.08);
      const wz = gp.getZ(i) + rMidZ;
      let wy = getRoadHeight(wz) + 0.032;
      if (Math.abs(wz) < 3.1) wy = -0.22;
      gp.setXYZ(i, wx, wy, wz);
    }
    gtGeo.computeVertexNormals();
    const gt = new THREE.Mesh(gtGeo, gutterMat);
    gt.receiveShadow = true;
    group.add(gt);

    const swGeo = new THREE.PlaneGeometry(1.45, roadZ1 - roadZ0, 1, roadSegs);
    swGeo.rotateX(-Math.PI / 2);
    const sp = swGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const wx = sp.getX(i) + side * (roadW * 0.5 + 0.82);
      const wz = sp.getZ(i) + rMidZ;
      sp.setXYZ(i, wx, getRoadHeight(wz) + 0.048, wz);
    }
    swGeo.computeVertexNormals();
    const sw = new THREE.Mesh(swGeo, curbMat);
    sw.receiveShadow = true;
    group.add(sw);

    const lineGeo = new THREE.PlaneGeometry(0.11, roadZ1 - roadZ0, 1, roadSegs);
    lineGeo.rotateX(-Math.PI / 2);
    const lp = lineGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const wx = lp.getX(i) + side * (roadW * 0.5 - 0.16);
      const wz = lp.getZ(i) + rMidZ;
      let wy = getRoadHeight(wz) + 0.036;
      if (Math.abs(wz) < 3.4) wy = -0.3;
      lp.setXYZ(i, wx, wy, wz);
    }
    lineGeo.computeVertexNormals();
    group.add(new THREE.Mesh(lineGeo, sideLineMat));

    // Sidewalk curb gutter AO strips (south & north of crossing)
    addSlopeAOStrip(side * (roadW * 0.5 - 0.02), -side, 0.72, 4.2, 34.4, 20, 0.040);
    addSlopeAOStrip(side * (roadW * 0.5 - 0.02), -side, 0.65, -33.2, -4.2, 20, 0.040);

    // Building-edge AO strips along outer edge of sidewalks
    addSlopeAOStrip(side * (roadW * 0.5 + 1.38), -side, 0.85, 4.5, 31.8, 16, 0.056);
    addSlopeAOStrip(side * (roadW * 0.5 + 1.38), -side, 0.75, -32.6, -5.0, 16, 0.056);

    for (let gz = -22; gz <= 31; gz += 5.8) {
      if (Math.abs(gz) < 4.5) continue;
      // Flush drain grates seated cleanly along the concrete gutter channel
      const g = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.72), grateMat);
      g.rotation.x = -Math.PI / 2;
      g.position.set(side * (roadW * 0.5 + 0.08), getRoadHeight(gz) + 0.036, gz);
      g.receiveShadow = true;
      group.add(g);
    }
  });

  // Road stencils: yellow "30" & white "止まれ"
  const tex30 = makeRoadStencil("30", "#e2b83e", 512, 512, 270, false);
  const m30 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.5),
    new THREE.MeshBasicMaterial({ map: tex30, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  m30.rotation.x = -Math.PI / 2;
  m30.position.set(0, getRoadHeight(18.5) + 0.036, 18.5);
  group.add(m30);

  const texStop = makeRoadStencil("止まれ", "#edeae2", 256, 512, 130, true);
  const mStopS = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 2.8),
    new THREE.MeshBasicMaterial({ map: texStop, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  mStopS.rotation.x = -Math.PI / 2;
  mStopS.position.set(0.0, 0.036, 9.2);
  group.add(mStopS);

  const stopBarS = new THREE.Mesh(new THREE.PlaneGeometry(roadW - 0.6, 0.28), new THREE.MeshBasicMaterial({ color: "#edeae2", transparent: true, opacity: 0.88, depthWrite: false }));
  stopBarS.rotation.x = -Math.PI / 2;
  stopBarS.position.set(0, 0.036, 5.2);
  group.add(stopBarS);

  const mStopN = mStopS.clone();
  mStopN.rotation.z = Math.PI;
  mStopN.position.set(0, getRoadHeight(-8.5) + 0.042, -8.5);
  mStopN.rotation.x = -Math.PI / 2 + Math.atan2(getRoadHeight(-10) - getRoadHeight(-7), 3.0);
  group.add(mStopN);

  const stopBarN = stopBarS.clone();
  stopBarN.position.set(0, getRoadHeight(-5.0) + 0.042, -5.0);
  group.add(stopBarN);

  // Sakura manhole covers
  const manholeMat = new THREE.MeshStandardMaterial({
    map: makeManholeTexture(),
    roughness: 0.48,
    metalness: 0.62,
  });
  [
    [1.15, 22.8],
    [-0.75, 13.8],
    [0.85, 37.8],
    [-0.9, -11.5],
  ].forEach(([mx, mz]) => {
    const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.024, 20), manholeMat);
    mh.position.set(mx, getRoadHeight(mz) + 0.032, mz);
    mh.receiveShadow = true;
    group.add(mh);
  });

  // Glossy morning-after-rain wet puddle decals blended subtly into real asphalt
  const puddleTex = makePuddleTextures();
  const puddleMat = new THREE.MeshStandardMaterial({
    color: "#363c42",
    alphaMap: puddleTex.alphaMap,
    normalMap: puddleTex.normalMap,
    normalScale: new THREE.Vector2(0.035, 0.035),
    roughness: 0.12,
    metalness: 0.12,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });

  const addPuddle = (x, z, sx, sz, ry, customY = null) => {
    const y = customY !== null ? customY : getRoadHeight(z) + 0.039;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = ry;
    m.position.set(x, y, z);
    m.renderOrder = 2;
    group.add(m);
  };
  // Near "30" road stencil
  addPuddle(-1.25, 19.6, 2.35, 3.1, 0.35);
  addPuddle(1.42, 16.4, 1.9, 2.6, -0.5);
  // Crossing apron puddles
  addPuddle(1.05, 4.35, 2.2, 1.85, 0.18, 0.039);
  addPuddle(-1.35, 2.55, 1.75, 1.45, -0.42, 0.034);
  // Near vending machine gutter
  addPuddle(-1.95, 27.6, 1.95, 2.4, 0.22);
  // Harbour coastal road puddles
  addPuddle(2.6, 36.8, 3.2, 2.1, 0.12, -0.112);
  addPuddle(-6.8, 38.6, 2.8, 1.95, -0.25, -0.112);
  addPuddle(12.2, 39.1, 2.5, 1.7, 0.4, -0.112);

  // 3. Harbour Coastal Road
  const coastalRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 7.8),
    makeMaterial("asphalt", 18, 2.2, { roughness: 0.86, metalness: 0.06, normalScale: 0.7 })
  );
  coastalRoad.rotation.x = -Math.PI / 2;
  coastalRoad.position.set(0, -0.13, 37.8);
  coastalRoad.receiveShadow = true;
  group.add(coastalRoad);

  [-3.2, 3.2].forEach((dz) => {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(108, 0.12), sideLineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(0, -0.118, 37.8 + dz);
    group.add(l);
  });
  for (let dx = -44; dx <= 44; dx += 4.2) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.11), sideLineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(dx, -0.117, 37.8);
    group.add(dash);
  }

  // 4. Granite Harbour Promenade & Seawall (large cool pale-grey slabs matching f_074.jpg)
  const granMat = makeMaterial("granite", 5.5, 1.15, { color: "#d4d8dc", roughness: 0.78, normalScale: 0.55 });
  const promDeck = new THREE.Mesh(new THREE.BoxGeometry(112, 0.56, 7.6), granMat);
  promDeck.position.set(0, PROMENADE_Y - 0.28, 44.9);
  promDeck.receiveShadow = true;
  group.add(promDeck);

  const seawallMat = makeMaterial("concrete", 16, 1.5, { roughness: 0.88, normalScale: 0.68 });
  const seawall = new THREE.Mesh(new THREE.BoxGeometry(112, PROMENADE_Y - SEA_LEVEL + 1.8, 1.2), seawallMat);
  seawall.position.set(0, (PROMENADE_Y + SEA_LEVEL - 1.8) * 0.5, 48.1);
  seawall.receiveShadow = true;
  group.add(seawall);

  const paraMat = makeMaterial("concrete", 6, 1, { roughness: 0.86 });
  const addParapet = (x0, x1) => {
    const w = x1 - x0;
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.92, 0.42), paraMat);
    p.position.set((x0 + x1) * 0.5, PROMENADE_Y + 0.46, 41.45);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, 0.12, 0.52),
      makeMaterial("concrete", 6, 0.4, { color: "#bebbb2", roughness: 0.78 })
    );
    cap.position.set((x0 + x1) * 0.5, PROMENADE_Y + 0.96, 41.45);
    group.add(cap);
    // Contact AO strip along both sides of harbour parapet
    addFlatAOStripX(x0, x1, 41.66, 1, 0.68, PROMENADE_Y + 0.012, 0.58);
    addFlatAOStripX(x0, x1, 41.22, -1, 0.62, -0.114, 0.55);
    addCollider(x0, x1, 41.1, 41.8, null, "parapet");
  };
  addParapet(-50, -3.4);
  addParapet(3.4, 50);

  const hazMat = new THREE.MeshStandardMaterial({ map: makeHazardStripeTex(), roughness: 0.65 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: "#22262b", roughness: 0.42, metalness: 0.82 });
  for (let bx = -38; bx <= 38; bx += 5.2) {
    if (bx > -19.2 && bx < -11.8) continue;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.34), hazMat);
    curb.position.set(bx, PROMENADE_Y + 0.1, 48.38);
    curb.castShadow = true;
    group.add(curb);
    if (Math.abs(bx) % 10.4 < 5.3) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.1, 10), bollardMat);
      base.position.set(bx + 2.1, PROMENADE_Y + 0.05, 48.05);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.44, 10), bollardMat);
      post.position.set(bx + 2.1, PROMENADE_Y + 0.3, 48.05);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.09, 10), bollardMat);
      cap.position.set(bx + 2.1, PROMENADE_Y + 0.54, 48.05);
      post.castShadow = true;
      group.add(base, post, cap);
      addRadialAO(bx + 2.1, PROMENADE_Y + 0.012, 48.05, 0.42);
    }
  }

  // 5. Stone Retaining Walls (ishigaki) + concrete weep-hole pipes + coping overhangs + flat Cat Wall!
  const ishiMat = makeMaterial("ishigaki", 3.5, 1.3, { roughness: 0.9, normalScale: 1.35 });
  const capMat = makeMaterial("concrete", 3, 0.5, { color: "#c2bdb2", roughness: 0.86 });
  const weepMat = new THREE.MeshStandardMaterial({ color: "#5c6062", roughness: 0.7, metalness: 0.25 });
  const weepHoleMat = new THREE.MeshBasicMaterial({ color: "#141618" });
  const addWeepHoles = (wallX, wallYBottom, wallZ, length, faceSideX) => {
    const num = Math.max(2, Math.floor(length / 2.2));
    for (let i = 0; i < num; i++) {
      const wz = wallZ - length * 0.36 + (i / Math.max(num - 1, 1)) * (length * 0.72);
      const wy = wallYBottom + 0.52;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), weepMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(wallX + faceSideX * 0.52, wy, wz);
      const bore = new THREE.Mesh(new THREE.CircleGeometry(0.044, 10), weepHoleMat);
      bore.rotation.y = faceSideX > 0 ? Math.PI / 2 : -Math.PI / 2;
      bore.position.set(wallX + faceSideX * 0.595, wy, wz);
      group.add(pipe, bore);
    }
  };
  const addIshigakiWall = (x, z, w, h, d, ry = 0) => {
    const gy = getGroundHeight(x, z);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ishiMat);
    wall.position.set(x, gy + h * 0.42, z);
    wall.rotation.y = ry;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    // Pronounced beveled coping overhang lip casting crisp shadow onto boulders
    const c = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.16, d + 0.2), capMat);
    c.position.set(wall.position.x, wall.position.y + h * 0.5 + 0.08, wall.position.z);
    c.rotation.y = ry;
    c.castShadow = true;
    c.receiveShadow = true;
    group.add(c);
    const faceDir = x > 0 ? -1 : 1;
    addWeepHoles(x, wall.position.y - h * 0.5, z, d, faceDir);
  };
  addIshigakiWall(4.3, -17.8, 1.0, 2.3, 9.2);
  addIshigakiWall(4.4, -26.8, 1.1, 2.6, 8.0);
  addIshigakiWall(-4.2, -20.6, 1.0, 1.9, 5.2);

  // Clean Cat Wall: push slightly deeper into hillside & flat-topped chamfered coping with zero terrain triangle poke!
  const catWallYBase = 2.65;
  const catWallH = 1.92;
  const catWall = new THREE.Mesh(new THREE.BoxGeometry(1.18, catWallH, 5.2), ishiMat);
  catWall.position.set(-5.1, catWallYBase + catWallH * 0.5, -26.2);
  catWall.castShadow = true;
  catWall.receiveShadow = true;
  group.add(catWall);
  const catWallCap = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 5.38), capMat);
  catWallCap.position.set(-5.1, catWallYBase + catWallH + 0.09, -26.2);
  catWallCap.castShadow = true;
  catWallCap.receiveShadow = true;
  group.add(catWallCap);
  addWeepHoles(-5.1, catWallYBase + 0.15, -26.2, 5.2, 1);
  // Subtle rounded cap border along the north tip of catWallCap (hides sharp corner cutoff cleanly)
  const capTrim = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 5.4), new THREE.MeshStandardMaterial({ color: "#9c988e", roughness: 0.9 }));
  capTrim.position.set(-5.1, catWallYBase + catWallH + 0.01, -26.2);
  group.add(capTrim);
  const catSeatY = catWallCap.position.y + 0.09;
  addCollider(-5.8, -4.4, -28.9, -23.5, null, "cat_wall");

  // White steel roadside guardrails up Shiomi-zaka
  const railMat = new THREE.MeshStandardMaterial({ color: "#dce0e2", roughness: 0.42, metalness: 0.55 });
  const addSlopeRail = (side, z0, z1) => {
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const z = z0 + ((z1 - z0) * i) / steps;
      const y = getRoadHeight(z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 6), railMat);
      post.position.set(side * 3.15, y + 0.46, z);
      group.add(post);
      if (i < steps) {
        const zn = z0 + ((z1 - z0) * (i + 1)) / steps;
        const yn = getRoadHeight(zn);
        const len = Math.hypot(zn - z, yn - y);
        const pitch = Math.atan2(yn - y, zn - z);
        [0.45, 0.85].forEach((rh) => {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, len + 0.04), railMat);
          bar.position.set(side * 3.15, (y + yn) * 0.5 + rh, (z + zn) * 0.5);
          bar.rotation.x = -pitch;
          group.add(bar);
        });
      }
    }
  };
  addSlopeRail(1, -14.2, -33.0);
  addSlopeRail(-1, -18.2, -33.0);

  // Directional Signpost (← 展望台)
  const signPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 2.55, 8),
    new THREE.MeshStandardMaterial({ color: "#bfc4c7", metalness: 0.58, roughness: 0.44 })
  );
  signPost.position.set(3.15, getRoadHeight(-29.2) + 1.28, -29.2);
  signPost.castShadow = true;
  group.add(signPost);
  const arrowTex = makeSignTexture({
    bg: "#f4f1ea",
    fg: "#2d3238",
    border: "#b8453d",
    borderW: 8,
    w: 512,
    h: 128,
    lines: [{ text: "← 展望台 Overlook", size: 46, color: "#1d2228" }],
  });
  const arrowSign = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.04), new THREE.MeshStandardMaterial({ map: arrowTex, roughness: 0.6 }));
  arrowSign.position.set(2.8, getRoadHeight(-29.2) + 2.2, -29.2);
  group.add(arrowSign);

  // 6. Granite Hillside Stairway leading cleanly up to Tenbōdai Overlook
  const stairSteps = 26;
  const stepMat = makeMaterial("granite", 1.5, 0.5, { roughness: 0.86 });
  const stairStartZ = -34.0;
  const stairEndZ = -45.4;
  const stairLen = stairStartZ - stairEndZ;
  const stairStartY = getRoadHeight(stairStartZ);
  for (let i = 0; i < stairSteps; i++) {
    const t = i / (stairSteps - 1);
    const sz = stairStartZ - t * stairLen;
    const sy = stairStartY + t * (OVERLOOK_Y - stairStartY);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 0.62), stepMat);
    tread.position.set(0, sy - 0.21, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);
  }
  [-2.38, 2.38].forEach((cxOff) => {
    const len = Math.hypot(stairLen, OVERLOOK_Y - stairStartY);
    const ang = Math.atan2(OVERLOOK_Y - stairStartY, stairLen);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, len), capMat);
    cheek.position.set(cxOff, (stairStartY + OVERLOOK_Y) * 0.5 - 0.16, (stairStartZ + stairEndZ) * 0.5);
    cheek.rotation.x = ang;
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    group.add(cheek);

    const hRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 8), railMat);
    hRail.rotation.x = Math.PI / 2 - ang;
    hRail.position.set(cxOff, (stairStartY + OVERLOOK_Y) * 0.5 + 0.62, (stairStartZ + stairEndZ) * 0.5);
    group.add(hRail);
    addCollider(cxOff - 0.25, cxOff + 0.25, stairEndZ, stairStartZ, null, "stair_wall");
  });

  // 7. Tenbōdai Overlook Terrace (展望台 — large cool pale-grey granite slabs!)
  const ovDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(11.0, 12.2, 2.4, 40),
    makeMaterial("granite", 2.2, 2.2, { color: "#d2d6da", roughness: 0.78, normalScale: 0.52 })
  );
  ovDeck.position.set(0, OVERLOOK_Y - 1.2, -55.5);
  ovDeck.receiveShadow = true;
  group.add(ovDeck);

  const woodRailMat = new THREE.MeshStandardMaterial({ color: "#806c56", roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: "#3d434a", metalness: 0.78, roughness: 0.4 });
  const rArc = 10.4;
  const arcSegs = 24;
  for (let i = 0; i <= arcSegs; i++) {
    const ang = -0.15 + (i / arcSegs) * (Math.PI + 0.3);
    const px = Math.cos(ang) * rArc;
    const pz = -55.5 + Math.sin(ang) * rArc;
    if (pz > -46.8 && Math.abs(px) < 2.65) continue;

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 0.08), steelMat);
    post.position.set(px, OVERLOOK_Y + 0.54, pz);
    post.castShadow = true;
    group.add(post);
    addRadialAO(px, OVERLOOK_Y + 0.012, pz, 0.16);

    if (i < arcSegs) {
      const angN = -0.15 + ((i + 1) / arcSegs) * (Math.PI + 0.3);
      const nx = Math.cos(angN) * rArc;
      const nz = -55.5 + Math.sin(angN) * rArc;
      if ((pz > -46.8 && Math.abs(px) < 2.65) || (nz > -46.8 && Math.abs(nx) < 2.65)) continue;
      const len = Math.hypot(nx - px, nz - pz);
      const yaw = Math.atan2(nx - px, nz - pz);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, len + 0.08), woodRailMat);
      topBar.position.set((px + nx) * 0.5, OVERLOOK_Y + 1.08, (pz + nz) * 0.5);
      topBar.rotation.y = yaw;
      topBar.castShadow = true;
      group.add(topBar);
      [0.24, 0.44, 0.64, 0.84].forEach((cy) => {
        const wire = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, len + 0.02), steelMat);
        wire.position.set((px + nx) * 0.5, OVERLOOK_Y + cy, (pz + nz) * 0.5);
        wire.rotation.y = yaw;
        group.add(wire);
      });
      addCollider(Math.min(px, nx) - 0.15, Math.max(px, nx) + 0.15, Math.min(pz, nz) - 0.15, Math.max(pz, nz) + 0.15, null, "ov_rail");
    }
  }

  // Carved "展望台" granite monument + Contact AO
  const monGeo = new THREE.DodecahedronGeometry(0.68, 1);
  monGeo.scale(0.9, 1.85, 0.55);
  const mon = new THREE.Mesh(monGeo, makeMaterial("granite", 1.2, 1.2, { color: "#aba69c", roughness: 0.9 }));
  mon.position.set(-4.8, OVERLOOK_Y + 0.72, -49.5);
  mon.castShadow = true;
  group.add(mon);
  addRadialAO(-4.8, OVERLOOK_Y + 0.014, -49.5, 0.82, 0.52);
  const monLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 1.05),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture({
        bg: "rgba(0,0,0,0)",
        borderW: 0,
        vertical: true,
        w: 200,
        h: 420,
        lines: [{ text: "展望台", size: 96, color: "#1c1f22", vertical: true }],
      }),
      transparent: true,
    })
  );
  monLabel.position.set(-4.8, OVERLOOK_Y + 0.85, -49.1);
  group.add(monLabel);

  // Town Map Signboard + Contact AO
  const mapBoard = new THREE.Group();
  const mbPostL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.2, 0.11), woodRailMat);
  const mbPostR = mbPostL.clone();
  mbPostL.position.set(-0.62, 1.1, 0);
  mbPostR.position.set(0.62, 1.1, 0);
  const mbRoof = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: "#3d454d", roughness: 0.7 }));
  mbRoof.position.set(0, 2.24, 0);
  const mbPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 1.42, 0.08),
    new THREE.MeshStandardMaterial({ map: makeMapBoardTex(), roughness: 0.55 })
  );
  mbPanel.position.set(0, 1.38, 0);
  mbPanel.castShadow = true;
  const mbAO = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.85), aoRadialMat);
  mbAO.rotation.x = -Math.PI / 2;
  mbAO.position.set(0, 0.014, 0);
  mapBoard.add(mbPostL, mbPostR, mbRoof, mbPanel, mbAO);
  mapBoard.position.set(-6.4, OVERLOOK_Y, -52.2);
  mapBoard.rotation.y = 0.6;
  group.add(mapBoard);

  // 2 Ornate cast-iron & wood park benches + Contact AO
  const addBench = (bx, bz, ry) => {
    const b = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: "#25292d", metalness: 0.78, roughness: 0.44 });
    const slatMat = makeMaterial("cedar", 1.2, 0.4, { color: "#9c8266", roughness: 0.76 });
    [-0.75, 0.75].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.5), legMat);
      leg.position.set(lx, 0.23, 0);
      leg.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), legMat);
      back.position.set(lx, 0.64, -0.22);
      back.rotation.x = -0.18;
      b.add(leg, back);
    });
    for (let s = 0; s < 4; s++) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.045, 0.095), slatMat);
      seat.position.set(0, 0.47, -0.18 + s * 0.12);
      seat.castShadow = true;
      b.add(seat);
    }
    for (let s = 0; s < 3; s++) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.04), slatMat);
      bk.position.set(0, 0.62 + s * 0.13, -0.22 - s * 0.025);
      bk.rotation.x = -0.18;
      bk.castShadow = true;
      b.add(bk);
    }
    const bAO = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.96), aoRadialMat);
    bAO.rotation.x = -Math.PI / 2;
    bAO.position.set(0, 0.014, 0);
    b.add(bAO);
    b.position.set(bx, OVERLOOK_Y, bz);
    b.rotation.y = ry;
    group.add(b);
  };
  addBench(4.8, -51.5, -0.35);
  addBench(2.4, -50.2, -0.12);

  // Coin-operated binoculars + Contact AO
  const bino = new THREE.Group();
  const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12), steelMat);
  const bPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.32, 10), new THREE.MeshStandardMaterial({ color: "#76897f", roughness: 0.46, metalness: 0.55 }));
  bPole.position.y = 0.66;
  const bHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.46), new THREE.MeshStandardMaterial({ color: "#5e7068", roughness: 0.38, metalness: 0.65 }));
  bHead.position.y = 1.36;
  bino.add(bBase, bPole, bHead);
  bino.position.set(6.4, OVERLOOK_Y, -49.2);
  bino.rotation.y = 0.15;
  group.add(bino);
  addRadialAO(6.4, OVERLOOK_Y + 0.014, -49.2, 0.36);

  // 8. Japanese coastal cypress / pine skyline silhouettes along the hillside behind the slope (matching f_033.jpg!)
  const pineTrunkMat = makeMaterial("bark", 1, 2, { color: "#4a3c30", roughness: 0.94 });
  const pineDarkMat = new THREE.MeshStandardMaterial({ color: "#2d4528", roughness: 0.94 });
  const pineMidMat = new THREE.MeshStandardMaterial({ color: "#3d5932", roughness: 0.92 });
  const pinePositions = [
    [-16, -64, 1.25], [-11, -67, 1.4], [-6, -65, 1.1], [5.5, -66, 1.35], [11.5, -63, 1.15], [16.5, -66, 1.45],
    [-21, -56, 1.2], [22, -54, 1.3], [-24, -46, 1.1], [23, -44, 1.15], [-3, -72, 1.5], [2.5, -71, 1.25],
    [-13.5, -52, 0.95], [13.5, -50, 1.0],
  ];
  pinePositions.forEach(([px, pz, sc], idx) => {
    const gy = getGroundHeight(px, pz);
    const pg = new THREE.Group();
    const h = 7.4 * sc;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.24 * sc, h * 0.52, 8), pineTrunkMat);
    trunk.position.y = h * 0.24;
    trunk.castShadow = true;
    pg.add(trunk);
    // Layered organic flattened disc-crown tiers (NOT raw sharp cones!)
    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const rad = (2.1 - f * 1.15) * sc * (0.9 + ((idx + t) % 3) * 0.1);
      const tierY = h * (0.34 + f * 0.52);
      const mat = t % 2 === 0 ? pineDarkMat : pineMidMat;
      const main = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 7), mat);
      main.scale.set(1.18, 0.44, 1.08);
      main.position.set(Math.sin(idx * 2.1 + t) * 0.28 * sc, tierY, Math.cos(idx * 1.7 + t) * 0.22 * sc);
      main.castShadow = true;
      pg.add(main);
      const side = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.65, 8, 6), mat);
      side.scale.set(1.22, 0.42, 1.0);
      side.position.set((t % 2 === 0 ? 1 : -1) * rad * 0.55, tierY - 0.12 * sc, Math.sin(t + idx) * 0.25 * sc);
      pg.add(side);
    }
    pg.position.set(px, gy - 0.25, pz);
    group.add(pg);
  });

  scene.add(group);
  return { catSeatY, catSeatPos: new THREE.Vector3(-5.1, catSeatY, -26.2) };
}
