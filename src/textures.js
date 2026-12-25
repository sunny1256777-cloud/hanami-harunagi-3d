// High-resolution real CC0 Poly Haven PBR texture loader & authentic Japanese signage generator.
import * as THREE from "three";

const pendingAssetPromises = [];
let _assetTotal = 0;
let _assetDone = 0;
let _progressCb = null;
export function setAssetProgressListener(cb) {
  _progressCb = cb;
  if (_progressCb) _progressCb(_assetDone, _assetTotal);
}
export function registerAssetPromise(p) {
  if (p && typeof p.then === "function") {
    pendingAssetPromises.push(p);
    _assetTotal++;
    if (_progressCb) _progressCb(_assetDone, _assetTotal);
    const mark = () => {
      _assetDone++;
      if (_progressCb) _progressCb(_assetDone, _assetTotal);
    };
    p.then(mark, mark);
  }
  return p;
}
export function whenAssetsLoaded() {
  return Promise.resolve()
    .then(() => Promise.allSettled(pendingAssetPromises.slice()))
    .then(() => {
      if (typeof window === "undefined" || !window.__hanamiModelsPromise) return true;
      return typeof window.__hanamiModelsPromise === "function"
        ? window.__hanamiModelsPromise()
        : window.__hanamiModelsPromise;
    })
    .then(() => Promise.allSettled(pendingAssetPromises.slice()))
    .then(() => true);
}

const MAX_ANISO = 8;
const texLoader = new THREE.TextureLoader();
const baseTexCache = new Map();
const realTexPromiseCache = new Map();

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

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function toTex(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = MAX_ANISO;
  return t;
}

export function makeClampTex(canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = MAX_ANISO;
  return t;
}

function configureTexture(tex, rx = 1, ry = 1, srgb = true, clamp = false) {
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = MAX_ANISO;
  tex.needsUpdate = true;
  return tex;
}

function fetchBaseTexture(path, srgb = true, fallbackPath = null) {
  const cacheKey = `${path}|${srgb ? 1 : 0}`;
  if (realTexPromiseCache.has(cacheKey)) return realTexPromiseCache.get(cacheKey);

  const p = new Promise((resolve, reject) => {
    texLoader.load(
      path,
      (tex) => {
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = MAX_ANISO;
        resolve(tex);
      },
      undefined,
      () => {
        if (fallbackPath && fallbackPath !== path) {
          texLoader.load(
            fallbackPath,
            (fbTex) => {
              fbTex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
              fbTex.anisotropy = MAX_ANISO;
              resolve(fbTex);
            },
            undefined,
            (err) => reject(err)
          );
        } else {
          reject(new Error(`Failed to load texture: ${path}`));
        }
      }
    );
  });

  // Never let an unhandled rejection abort whenAssetsLoaded()
  const safeP = p.catch(() => null);
  registerAssetPromise(safeP);
  realTexPromiseCache.set(cacheKey, p);
  return p;
}

/**
 * Load a real image texture with repeat wrapping, anisotropy=8, and correct colorspace.
 * Returns a THREE.Texture synchronously (updates seamlessly on load).
 */
export function loadRealTexture(path, rx = 1, ry = 1, srgb = true, fallbackPath = null) {
  const tex = new THREE.Texture();
  configureTexture(tex, rx, ry, srgb, false);
  fetchBaseTexture(path, srgb, fallbackPath)
    .then((loaded) => {
      if (!loaded) return;
      tex.image = loaded.image;
      configureTexture(tex, rx, ry, srgb, false);
    })
    .catch(() => {});
  return tex;
}

const cache = new Map();

// Real 1K CC0 Poly Haven PBR triples + custom DSLR assets
const REAL_PBR_MAP = {
  asphalt: { prefix: "asphalt", placeholder: "#41464d", tint: "#cfd4da", normalScale: 0.78, roughScale: 1.0 },
  concrete: { prefix: "concrete", placeholder: "#a09c93", normalScale: 0.65, roughScale: 1.0 },
  plaster: { prefix: "plaster", placeholder: "#dad4c7", normalScale: 0.55, roughScale: 1.0 },
  plasterWarm: { prefix: "plaster", placeholder: "#d9c5a2", tint: "#eddcb8", normalScale: 0.55, roughScale: 1.0 },
  stuccoSage: { prefix: "plaster", placeholder: "#b6bfb0", tint: "#cad4c2", normalScale: 0.55, roughScale: 1.0 },
  cedar: { prefix: "cedar", placeholder: "#5c4330", normalScale: 0.85, roughScale: 1.0 },
  walnut: { prefix: "walnut", placeholder: "#5a3d28", normalScale: 0.8, roughScale: 0.92 },
  granite: { prefix: "granite", placeholder: "#c4c8cc", tint: "#c8d0d6", normalScale: 0.62, roughScale: 0.95 },
  ballast: { prefix: "ballast", placeholder: "#545049", normalScale: 1.05, roughScale: 1.0 },
  grass: { prefix: "grass", placeholder: "#466230", tint: "#6f8a52", normalScale: 0.9, roughScale: 1.0 },
  block: { prefix: "block", placeholder: "#726e65", tint: "#cfccc4", normalScale: 0.95, roughScale: 1.0 },
  bark: { prefix: "bark", placeholder: "#4a3b30", normalScale: 1.15, roughScale: 1.0 },
  kawara: { prefix: "kawara", fallback: "kawara_ph", placeholder: "#2f353d", tint: "#c6ccd4", normalScale: 1.2, roughScale: 0.82 },
  ishigaki: { prefix: "ishi", fallback: "ishi_ph", placeholder: "#868075", normalScale: 1.3, roughScale: 1.0 },
};

export function getPBRSet(name, rx = 1, ry = 1) {
  const key = `${name}:${rx}:${ry}`;
  if (cache.has(key)) return cache.get(key);

  let base = cache.get(`base:${name}`);
  if (!base) {
    if (name === "subway") base = buildSubwayTile();
    else if (name === "corrugated") base = buildCorrugated();
    else if (name === "asphalt") base = buildAsphalt();
    else if (name === "ishigaki") base = buildIshigaki();
    else if (name === "kawara") base = buildKawara();
    else if (name === "cedar") base = buildCedar();
    else if (name === "plaster") base = buildPlaster();
    else if (name === "concrete") base = buildConcrete();
    else if (name === "block") base = buildBlockWall();
    else if (name === "granite") base = buildGraniteTile();
    else if (name === "walnut") base = buildWalnut();
    else if (name === "ballast") base = buildBallast();
    else if (name === "grass") base = buildGrass();
    else if (name === "plasterWarm") base = buildPlaster("#d7c5a1", "#bfa880");
    else if (name === "stuccoSage") base = buildPlaster("#b6beb0", "#959d8f");
    else base = buildConcrete();
    cache.set(`base:${name}`, base);
  }

  const out = {
    map: toTex(base.map, rx, ry, true),
    roughnessMap: base.rough ? toTex(base.rough, rx, ry, false) : null,
    bumpMap: base.bump ? toTex(base.bump, rx, ry, false) : null,
  };
  cache.set(key, out);
  return out;
}

export function makeMaterial(name, rx = 1, ry = 1, extra = {}) {
  const spec = REAL_PBR_MAP[name];
  if (spec) {
    const cleanExtra = { ...extra };
    const requestedBump = cleanExtra.bumpScale;
    const requestedNormalScale = cleanExtra.normalScale;
    const requestedRough = cleanExtra.roughness;
    const requestedColor = cleanExtra.color;
    const skipRoughnessMap = !!cleanExtra.skipRoughnessMap;
    delete cleanExtra.bumpScale;
    delete cleanExtra.normalScale;
    delete cleanExtra.skipRoughnessMap;

    const mat = new THREE.MeshStandardMaterial({
      color: requestedColor ?? spec.placeholder,
      roughness: requestedRough !== undefined ? requestedRough : 0.85,
      metalness: cleanExtra.metalness ?? 0.0,
      ...cleanExtra,
    });

    const nScale =
      requestedNormalScale instanceof THREE.Vector2
        ? requestedNormalScale.x
        : typeof requestedNormalScale === "number"
          ? requestedNormalScale
          : requestedBump !== undefined
            ? Math.max(0.25, Math.min(1.5, requestedBump * 16))
            : spec.normalScale;

    const diffPath = `/assets/textures/${spec.prefix}_diff.jpg`;
    const norPath = `/assets/textures/${spec.prefix}_nor.jpg`;
    const roughPath = `/assets/textures/${spec.prefix}_rough.jpg`;
    const fbDiff = spec.fallback ? `/assets/textures/${spec.fallback}_diff.jpg` : null;
    const fbNor = spec.fallback ? `/assets/textures/${spec.fallback}_nor.jpg` : null;
    const fbRough = spec.fallback ? `/assets/textures/${spec.fallback}_rough.jpg` : null;

    fetchBaseTexture(diffPath, true, fbDiff)
      .then((loaded) => {
        if (!loaded) return;
        const mapTex = loaded.clone();
        configureTexture(mapTex, rx, ry, true, false);
        mat.map = mapTex;
        if (requestedColor !== undefined) {
          mat.color.set(requestedColor);
        } else if (spec.tint) {
          mat.color.set(spec.tint);
        } else {
          mat.color.setHex(0xffffff);
        }
        mat.needsUpdate = true;
      })
      .catch(() => {
        // Fallback procedural Canvas2D texture if real JPG missing
        const pbr = getPBRSet(name, rx, ry);
        mat.map = pbr.map;
        mat.color.setHex(0xffffff);
        if (pbr.roughnessMap) mat.roughnessMap = pbr.roughnessMap;
        if (pbr.bumpMap) {
          mat.bumpMap = pbr.bumpMap;
          mat.bumpScale = requestedBump ?? 0.035;
        }
        mat.needsUpdate = true;
      });

    fetchBaseTexture(norPath, false, fbNor)
      .then((loaded) => {
        if (!loaded) return;
        const norTex = loaded.clone();
        configureTexture(norTex, rx, ry, false, false);
        mat.normalMap = norTex;
        mat.normalScale = requestedNormalScale instanceof THREE.Vector2
          ? requestedNormalScale
          : new THREE.Vector2(nScale, nScale);
        mat.needsUpdate = true;
      })
      .catch(() => {});

    if (!skipRoughnessMap) {
      fetchBaseTexture(roughPath, false, fbRough)
        .then((loaded) => {
          if (!loaded) return;
          const roughTex = loaded.clone();
          configureTexture(roughTex, rx, ry, false, false);
          mat.roughnessMap = roughTex;
          // Let the real Poly Haven roughness map drive dynamic range instead of double-multiplying low defaults
          if (requestedRough !== undefined && requestedRough < 0.72) {
            mat.roughness = Math.max(0.75, spec.roughScale);
          } else {
            mat.roughness = spec.roughScale;
          }
          mat.needsUpdate = true;
        })
        .catch(() => {});
    }

    return mat;
  }

  // Procedural crisp PBR materials (subway beveled tiles, corrugated steel)
  const pbr = getPBRSet(name, rx, ry);
  const params = {
    map: pbr.map,
    bumpScale: extra.bumpScale ?? 0.035,
    roughness: extra.roughness ?? (pbr.roughnessMap ? 1.0 : 0.78),
    metalness: extra.metalness ?? 0.0,
    ...extra,
  };
  if (pbr.roughnessMap) params.roughnessMap = pbr.roughnessMap;
  if (pbr.bumpMap) params.bumpMap = pbr.bumpMap;
  return new THREE.MeshStandardMaterial(params);
}

// DSLR alpha-cutout botanical branch textures (sakura blossoms & broadleaf greenery)
const botanicalCache = new Map();
export function getBotanicalTex(type = "sakura") {
  const key = type === "sakura" ? "sakura" : "leaf";
  if (botanicalCache.has(key)) return botanicalCache.get(key);

  const path = key === "sakura" ? "/assets/textures/sakura_branch.png" : "/assets/textures/foliage_branch.png";
  const fallbackCanvas = makeLeafBlossomCanvas(key);
  const tex = new THREE.CanvasTexture(fallbackCanvas);
  configureTexture(tex, 1, 1, true, true);

  fetchBaseTexture(path, true, null)
    .then((loaded) => {
      if (!loaded) return;
      tex.image = loaded.image;
      configureTexture(tex, 1, 1, true, true);
    })
    .catch(() => {});

  botanicalCache.set(key, tex);
  return tex;
}

// Soft feathered Contact AO shadow alpha texture ("radial" for NPCs/cat/props, "strip" for walls/curbs/counters)
const aoCache = new Map();
export function makeContactAOTex(mode = "radial") {
  const key = mode === "strip" ? "strip" : "radial";
  if (aoCache.has(key)) return aoCache.get(key);

  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  if (key === "strip") {
    // Dark along one edge (y=0) fading smoothly out toward y=256 and feathered at ends
    const gy = ctx.createLinearGradient(0, 0, 0, 256);
    gy.addColorStop(0.0, "rgba(10,12,16,0.72)");
    gy.addColorStop(0.32, "rgba(10,12,16,0.38)");
    gy.addColorStop(0.68, "rgba(10,12,16,0.12)");
    gy.addColorStop(1.0, "rgba(10,12,16,0.0)");
    ctx.fillStyle = gy;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle edge feathering on left/right so strips overlap smoothly without seams
    ctx.globalCompositeOperation = "destination-in";
    const gx = ctx.createLinearGradient(0, 0, 256, 0);
    gx.addColorStop(0.0, "rgba(255,255,255,0.0)");
    gx.addColorStop(0.08, "rgba(255,255,255,1.0)");
    gx.addColorStop(0.92, "rgba(255,255,255,1.0)");
    gx.addColorStop(1.0, "rgba(255,255,255,0.0)");
    ctx.fillStyle = gx;
    ctx.fillRect(0, 0, 256, 256);
  } else {
    // Soft radial disc grounding shadow
    const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    g.addColorStop(0.0, "rgba(8,10,14,0.68)");
    g.addColorStop(0.45, "rgba(8,10,14,0.36)");
    g.addColorStop(0.78, "rgba(8,10,14,0.10)");
    g.addColorStop(1.0, "rgba(8,10,14,0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }

  const tex = makeClampTex(c, true);
  aoCache.set(key, tex);
  return tex;
}

// Organic wet puddle alpha mask & gentle ripple normal map for post-rain asphalt reflections
let puddleAlphaTex = null;
let puddleNormalTex = null;
export function makePuddleTextures() {
  if (!puddleAlphaTex) {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    const blobs = [
      [128, 128, 76, 60, 0.2],
      [92, 118, 56, 44, -0.35],
      [162, 138, 60, 40, 0.45],
      [128, 160, 50, 32, -0.1],
      [148, 102, 42, 34, 0.28],
    ];
    blobs.forEach(([x, y, rx, ry, rot]) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0.0, "rgba(255,255,255,0.72)");
      g.addColorStop(0.42, "rgba(255,255,255,0.48)");
      g.addColorStop(0.75, "rgba(255,255,255,0.16)");
      g.addColorStop(1.0, "rgba(255,255,255,0.0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    puddleAlphaTex = makeClampTex(c, false);
  }
  if (!puddleNormalTex) {
    const S = 256;
    const [c, ctx] = makeCanvas(S, S);
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = (x / S) * Math.PI * 2;
        const v = (y / S) * Math.PI * 2;
        const dx = Math.cos(u * 3 + Math.sin(v * 2) * 0.6) * 0.08 + Math.cos(u * 7 - v * 5) * 0.035;
        const dy = Math.sin(v * 3 + Math.cos(u * 2) * 0.6) * 0.08 + Math.sin(u * 5 + v * 6) * 0.035;
        const idx = (y * S + x) * 4;
        d[idx] = Math.round(128 + dx * 127);
        d[idx + 1] = Math.round(128 + dy * 127);
        d[idx + 2] = 255;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    puddleNormalTex = toTex(c, 2, 2, false);
  }
  return { alphaMap: puddleAlphaTex, normalMap: puddleNormalTex };
}

function buildAsphalt() {
  const S = 512;
  const rnd = mulberry32(101);
  const [mc, m] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);

  m.fillStyle = "#595e66";
  m.fillRect(0, 0, S, S);
  r.fillStyle = "#d8d8d8";
  r.fillRect(0, 0, S, S);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, S, S);

  for (let i = 0; i < 16000; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const v = 64 + Math.floor(rnd() * 68);
    const sz = rnd() < 0.85 ? 1.4 : 2.6;
    m.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    m.fillRect(x, y, sz, sz);
    const bv = 95 + Math.floor(rnd() * 75);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, sz, sz);
  }
  for (let i = 0; i < 9; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const rad = 45 + rnd() * 90;
    const gm = m.createRadialGradient(x, y, 5, x, y, rad);
    gm.addColorStop(0, "rgba(38,43,50,0.34)");
    gm.addColorStop(1, "rgba(38,43,50,0)");
    m.fillStyle = gm;
    m.beginPath();
    m.arc(x, y, rad, 0, Math.PI * 2);
    m.fill();

    const gr = r.createRadialGradient(x, y, 5, x, y, rad);
    gr.addColorStop(0, "rgba(48,48,48,0.85)");
    gr.addColorStop(1, "rgba(48,48,48,0)");
    r.fillStyle = gr;
    r.beginPath();
    r.arc(x, y, rad, 0, Math.PI * 2);
    r.fill();
  }
  m.strokeStyle = "rgba(32,34,38,0.52)";
  b.strokeStyle = "rgba(24,24,24,0.8)";
  for (let c = 0; c < 4; c++) {
    let x = rnd() * S;
    let y = rnd() * S;
    m.lineWidth = 1.2 + rnd() * 1.1;
    b.lineWidth = 2.0;
    m.beginPath();
    b.beginPath();
    m.moveTo(x, y);
    b.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rnd() - 0.45) * 42;
      y += (rnd() - 0.45) * 42;
      m.lineTo(x, y);
      b.lineTo(x, y);
    }
    m.stroke();
    b.stroke();
  }
  return { map: mc, rough: rc, bump: bc };
}

function buildIshigaki() {
  const S = 512;
  const rnd = mulberry32(202);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);

  m.fillStyle = "#3f3b32";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#181818";
  b.fillRect(0, 0, S, S);
  r.fillStyle = "#ececec";
  r.fillRect(0, 0, S, S);

  const rows = 5;
  const rowH = S / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 4 + (row % 2);
    const colW = S / cols;
    const offset = (row % 2) * colW * 0.45;
    for (let col = -1; col <= cols; col++) {
      const cx = col * colW + colW * 0.5 + offset + (rnd() - 0.5) * 14;
      const cy = row * rowH + rowH * 0.5 + (rnd() - 0.5) * 10;
      const rx = colW * (0.43 + rnd() * 0.08);
      const ry = rowH * (0.42 + rnd() * 0.09);

      const tone = 132 + Math.floor(rnd() * 44);
      const warm = Math.floor(rnd() * 14) - 4;
      const g = m.createRadialGradient(cx - rx * 0.25, cy - ry * 0.25, 4, cx, cy, Math.max(rx, ry));
      g.addColorStop(0, `rgb(${tone + 26 + warm},${tone + 20 + warm * 0.6},${tone + 8})`);
      g.addColorStop(0.75, `rgb(${tone + warm},${tone - 4 + warm * 0.5},${tone - 14})`);
      g.addColorStop(1, `rgb(${tone - 36},${tone - 40},${tone - 48})`);

      const pts = [];
      const sides = 8;
      for (let k = 0; k < sides; k++) {
        const ang = (k / sides) * Math.PI * 2;
        const radScale = 0.88 + rnd() * 0.16;
        pts.push([cx + Math.cos(ang) * rx * radScale, cy + Math.sin(ang) * ry * radScale]);
      }

      const drawPoly = (ctx) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < sides; k++) {
          const p = pts[k];
          const pn = pts[(k + 1) % sides];
          ctx.quadraticCurveTo(p[0], p[1], (p[0] + pn[0]) * 0.5, (p[1] + pn[1]) * 0.5);
        }
        ctx.closePath();
      };

      drawPoly(m);
      m.fillStyle = g;
      m.fill();
      m.strokeStyle = "rgba(42,38,32,0.7)";
      m.lineWidth = 4;
      m.stroke();

      const gb = b.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      gb.addColorStop(0, "#ffffff");
      gb.addColorStop(0.8, "#c2c2c2");
      gb.addColorStop(1, "#303030");
      drawPoly(b);
      b.fillStyle = gb;
      b.fill();

      drawPoly(r);
      const rv = 175 + Math.floor(rnd() * 45);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fill();
    }
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildKawara() {
  const S = 512;
  const rnd = mulberry32(303);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  m.fillStyle = "#3f464e";
  m.fillRect(0, 0, S, S);
  r.fillStyle = "#767676";
  r.fillRect(0, 0, S, S);
  const cols = 10, rows = 8, cw = S / cols, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * cw, py = y * rh, shade = (rnd() - 0.5) * 14;
      const grad = m.createLinearGradient(px, 0, px + cw, 0);
      grad.addColorStop(0, `rgb(${44 + shade},${49 + shade},${56 + shade})`);
      grad.addColorStop(0.28, `rgb(${84 + shade},${92 + shade},${101 + shade})`);
      grad.addColorStop(0.68, `rgb(${68 + shade},${74 + shade},${82 + shade})`);
      grad.addColorStop(1, `rgb(${36 + shade},${40 + shade},${46 + shade})`);
      m.fillStyle = grad;
      m.fillRect(px, py, cw, rh);
      m.fillStyle = "rgba(18,20,24,0.62)";
      m.fillRect(px, py + rh - 6, cw, 6);
      const bg = b.createLinearGradient(px, 0, px + cw, 0);
      bg.addColorStop(0, "#242424");
      bg.addColorStop(0.32, "#e8e8e8");
      bg.addColorStop(0.7, "#b0b0b0");
      bg.addColorStop(1, "#181818");
      b.fillStyle = bg;
      b.fillRect(px, py, cw, rh);
    }
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildCedar() {
  const S = 512;
  const rnd = mulberry32(404);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  const planks = 12, pw = S / planks;
  for (let i = 0; i < planks; i++) {
    const px = i * pw;
    const baseR = 72 + Math.floor(rnd() * 24), baseG = 56 + Math.floor(rnd() * 18), baseB = 42 + Math.floor(rnd() * 14);
    m.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    m.fillRect(px, 0, pw, S);
    for (let g = 0; g < 26; g++) {
      const gx = px + rnd() * pw, d = (rnd() - 0.5) * 18;
      m.fillStyle = `rgba(${baseR + d},${baseG + d},${baseB + d},0.45)`;
      m.fillRect(gx, 0, 1 + rnd() * 2, S);
    }
    m.fillStyle = "#211912";
    m.fillRect(px, 0, 3, S);
    b.fillStyle = "#a8a8a8";
    b.fillRect(px + 3, 0, pw - 3, S);
    b.fillStyle = "#1a1a1a";
    b.fillRect(px, 0, 3, S);
    r.fillStyle = "#c8c8c8";
    r.fillRect(px, 0, pw, S);
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildPlaster(colorA = "#dcd7ca", colorB = "#c2bba9") {
  const S = 512;
  const rnd = mulberry32(505);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  const g = m.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, colorB);
  g.addColorStop(0.14, colorA);
  g.addColorStop(0.84, colorA);
  g.addColorStop(1, colorB);
  m.fillStyle = g;
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#888888";
  b.fillRect(0, 0, S, S);
  r.fillStyle = "#dadada";
  r.fillRect(0, 0, S, S);
  for (let i = 0; i < 4000; i++) {
    const x = rnd() * S, y = rnd() * S, alpha = 0.04 + rnd() * 0.06;
    m.fillStyle = rnd() > 0.5 ? `rgba(255,252,245,${alpha})` : `rgba(80,76,68,${alpha})`;
    m.fillRect(x, y, 4 + rnd() * 8, 4 + rnd() * 8);
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildConcrete() {
  const S = 512;
  const rnd = mulberry32(606);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  m.fillStyle = "#ada99f";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#888888";
  b.fillRect(0, 0, S, S);
  r.fillStyle = "#d4d4d4";
  r.fillRect(0, 0, S, S);
  for (let i = 0; i < 6000; i++) {
    const x = rnd() * S, y = rnd() * S, v = 135 + Math.floor(rnd() * 68);
    m.fillStyle = `rgba(${v},${v - 2},${v - 6},0.22)`;
    m.fillRect(x, y, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildBlockWall() {
  const S = 512;
  const rnd = mulberry32(707);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  m.fillStyle = "#767268";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#303030";
  b.fillRect(0, 0, S, S);
  const rows = 8, cols = 4, rh = S / rows, cw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const px = c * cw + off, py = r * rh, v = 154 + Math.floor((rnd() - 0.5) * 26);
      m.fillStyle = `rgb(${v},${v - 4},${v - 11})`;
      m.fillRect(px + 3, py + 3, cw - 6, rh - 6);
      b.fillStyle = "#d0d0d0";
      b.fillRect(px + 3, py + 3, cw - 6, rh - 6);
    }
  }
  return { map: mc, bump: bc, rough: null };
}

function buildGraniteTile() {
  const S = 512;
  const rnd = mulberry32(808);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  m.fillStyle = "#62605b";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#282828";
  b.fillRect(0, 0, S, S);
  r.fillStyle = "#989898";
  r.fillRect(0, 0, S, S);
  const n = 4, sz = S / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const alt = (x + y) % 2 === 0;
      const base = alt ? 186 : 158;
      const jitter = Math.floor((rnd() - 0.5) * 14);
      m.fillStyle = `rgb(${base + jitter},${base - 2 + jitter},${base - 7 + jitter})`;
      m.fillRect(x * sz + 3, y * sz + 3, sz - 6, sz - 6);
      b.fillStyle = "#d4d4d4";
      b.fillRect(x * sz + 3, y * sz + 3, sz - 6, sz - 6);
      const rv = alt ? 140 : 165;
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(x * sz + 3, y * sz + 3, sz - 6, sz - 6);
    }
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildSubwayTile() {
  const S = 512;
  const rnd = mulberry32(855);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);

  // Realistic aged mortar grout
  m.fillStyle = "#7a7367";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#181818";
  b.fillRect(0, 0, S, S);
  r.fillStyle = "#ececec";
  r.fillRect(0, 0, S, S);

  const rows = 12;
  const cols = 6;
  const rh = S / rows;
  const cw = S / cols;
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * cw * 0.5;
    for (let x = -1; x <= cols; x++) {
      const px = x * cw + off;
      const py = y * rh;
      const j = Math.floor((rnd() - 0.5) * 10);
      // Glazed ivory tile with subtle bevel highlight & bottom lip shadow
      const g = m.createLinearGradient(px, py + 2, px, py + rh - 2);
      g.addColorStop(0, `rgb(${241 + j},${236 + j},${222 + j})`);
      g.addColorStop(0.18, `rgb(${232 + j},${225 + j},${208 + j})`);
      g.addColorStop(0.84, `rgb(${224 + j},${216 + j},${198 + j})`);
      g.addColorStop(1, `rgb(${198 + j},${191 + j},${176 + j})`);
      m.fillStyle = g;
      m.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);

      // Subtle glossy highlight strip
      m.fillStyle = "rgba(255,255,255,0.42)";
      m.fillRect(px + 4, py + 3.5, cw - 8, 3);
      // Beveled bump map
      const bg = b.createLinearGradient(px, py + 2, px, py + rh - 2);
      bg.addColorStop(0, "#909090");
      bg.addColorStop(0.16, "#f5f5f5");
      bg.addColorStop(0.84, "#ededed");
      bg.addColorStop(1, "#707070");
      b.fillStyle = bg;
      b.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);

      const rv = 42 + Math.floor(rnd() * 18);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);
    }
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildWalnut() {
  const S = 512;
  const rnd = mulberry32(909);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  m.fillStyle = "#5d3e28";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#909090";
  b.fillRect(0, 0, S, S);
  r.fillStyle = "#767676";
  r.fillRect(0, 0, S, S);
  const planks = 6, ph = S / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * ph, tone = (rnd() - 0.5) * 20;
    m.fillStyle = `rgb(${94 + tone},${63 + tone * 0.7},${40 + tone * 0.5})`;
    m.fillRect(0, py, S, ph);
    for (let i = 0; i < 40; i++) {
      const gy = py + rnd() * ph;
      m.fillStyle = `rgba(42,24,12,${0.12 + rnd() * 0.16})`;
      m.fillRect(0, gy, S, 1 + rnd() * 2.5);
    }
    m.fillStyle = "#2b1a0e";
    m.fillRect(0, py, S, 2);
  }
  return { map: mc, bump: bc, rough: rc };
}

function buildBallast() {
  const S = 512;
  const rnd = mulberry32(1111);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  m.fillStyle = "#4d4b46";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#404040";
  b.fillRect(0, 0, S, S);
  for (let i = 0; i < 4800; i++) {
    const x = rnd() * S, y = rnd() * S, w = 3 + rnd() * 8, h = 3 + rnd() * 7;
    const v = 64 + Math.floor(rnd() * 98), warm = Math.floor(rnd() * 14) - 6;
    m.fillStyle = `rgb(${v + warm},${v - 2 + warm * 0.5},${v - 6})`;
    m.fillRect(x, y, w, h);
    const bv = 100 + Math.floor(rnd() * 145);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, w, h);
  }
  return { map: mc, bump: bc, rough: null };
}

function buildGrass() {
  const S = 512;
  const rnd = mulberry32(1212);
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  m.fillStyle = "#4f6838";
  m.fillRect(0, 0, S, S);
  b.fillStyle = "#787878";
  b.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S, y = rnd() * S;
    const g = 92 + Math.floor(rnd() * 68), rr = 64 + Math.floor(rnd() * 44), bb = 38 + Math.floor(rnd() * 28);
    m.fillStyle = `rgba(${rr},${g},${bb},0.48)`;
    m.fillRect(x, y, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  return { map: mc, bump: bc, rough: null };
}

function buildCorrugated() {
  const S = 256;
  const [mc, m] = makeCanvas(S, S);
  const [bc, b] = makeCanvas(S, S);
  const [rc, r] = makeCanvas(S, S);
  for (let x = 0; x < S; x++) {
    const s = Math.sin((x / S) * Math.PI * 24) * 0.5 + 0.5;
    const v = 78 + s * 54;
    m.fillStyle = `rgb(${v * 0.68},${v * 0.94},${v * 0.9})`;
    m.fillRect(x, 0, 1, S);
    const bv = Math.floor(s * 255);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, 0, 1, S);
    const rv = Math.floor(96 + (1 - s) * 60);
    r.fillStyle = `rgb(${rv},${rv},${rv})`;
    r.fillRect(x, 0, 1, S);
  }
  return { map: mc, bump: bc, rough: rc };
}

// ==========================================
// Signage, Road Decals & Illustrated Canvases
// ==========================================

export function makeGrateTex() {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = "#9aa0a3";
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = "#62676b";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 248);
  ctx.fillStyle = "#363a3e";
  for (let y = 20; y < 236; y += 22) {
    ctx.fillRect(16, y, 42, 10);
    ctx.fillRect(70, y, 42, 10);
  }
  return makeClampTex(c, true);
}

export function makeRoadStencil(text, color = "#e0b63f", w = 512, h = 512, fontSize = 260, vertical = false) {
  const [c, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${fontSize}px "Yu Gothic UI","Noto Sans JP",sans-serif`;
  if (vertical) {
    const chars = [...text];
    const step = (h * 0.78) / chars.length;
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, w / 2, h * 0.14 + step * (idx + 0.5));
    });
  } else {
    ctx.fillText(text, w / 2, h / 2);
  }
  const rnd = mulberry32(text.length * 733 + 17);
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.18 + rnd() * 0.45})`;
    ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 2 + rnd() * 8);
  }
  return makeClampTex(c, true);
}

export function makeManholeTexture() {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = "#34363a";
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = "#5c6066";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 238, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 198, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 118, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(S / 2 + Math.cos(a) * 124, S / 2 + Math.sin(a) * 124);
    ctx.lineTo(S / 2 + Math.cos(a) * 192, S / 2 + Math.sin(a) * 192);
    ctx.strokeStyle = i % 2 === 0 ? "#52565c" : "#26282b";
    ctx.lineWidth = 8;
    ctx.stroke();
  }
  ctx.fillStyle = "#666b70";
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(S / 2 + Math.cos(a) * 44, S / 2 + Math.sin(a) * 44);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#34363a";
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 16, 0, Math.PI * 2);
  ctx.fill();
  return makeClampTex(c, true);
}

export function makeSignTexture({
  bg = "#f5f1e8",
  fg = "#1d2228",
  border = "#2e353d",
  borderW = 10,
  lines = [],
  w = 512,
  h = 256,
  vertical = false,
  font = '"Yu Mincho","Noto Serif JP",serif',
  accent = null,
}) {
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (borderW > 0) {
    ctx.strokeStyle = border;
    ctx.lineWidth = borderW;
    ctx.strokeRect(borderW / 2, borderW / 2, w - borderW, h - borderW);
  }
  if (accent) {
    ctx.fillStyle = accent.color;
    ctx.fillRect(accent.x ?? 0, accent.y ?? 0, accent.w ?? w, accent.h ?? 40);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((ln) => {
    ctx.fillStyle = ln.color || fg;
    ctx.font = `${ln.weight || "bold"} ${ln.size || 64}px ${ln.font || font}`;
    if (ln.vertical ?? vertical) {
      const chars = [...ln.text];
      const cx = ln.x ?? w / 2;
      const top = ln.top ?? h * 0.14;
      const avail = ln.h ?? h * 0.76;
      const step = avail / Math.max(chars.length, 1);
      chars.forEach((ch, i) => ctx.fillText(ch, cx, top + step * (i + 0.5)));
    } else {
      ctx.fillText(ln.text, ln.x ?? w / 2, ln.y ?? h / 2);
    }
  });
  return makeClampTex(c, true);
}

export function makeWarningDiamondTex() {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#e8b624";
  ctx.fillRect(-165, -165, 330, 330);
  ctx.strokeStyle = "#181a1d";
  ctx.lineWidth = 18;
  ctx.strokeRect(-148, -148, 296, 296);
  ctx.restore();
  ctx.fillStyle = "#181a1d";
  ctx.fillRect(190, 210, 132, 92);
  ctx.fillStyle = "#e8b624";
  ctx.fillRect(206, 226, 40, 34);
  ctx.fillRect(266, 226, 40, 34);
  ctx.fillStyle = "#181a1d";
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#181a1d";
  ctx.beginPath();
  ctx.moveTo(222, 210);
  ctx.lineTo(256, 165);
  ctx.lineTo(290, 210);
  ctx.moveTo(205, 165);
  ctx.lineTo(307, 165);
  ctx.stroke();
  ctx.fillRect(160, 314, 192, 12);
  return makeClampTex(c, true);
}

export function makeHazardStripeTex() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = "#e2b21c";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#181a1d";
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i - 128 + 32, 256);
    ctx.lineTo(i - 128, 256);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle weathering grime
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(0,0,0,0.08)");
  g.addColorStop(0.5, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(25,22,18,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return toTex(c, 1, 2, true);
}

export function makeStripedAwningTex(colorA = "#3d6e4a", colorB = "#f2efe6") {
  const [c, ctx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? colorA : colorB;
    ctx.fillRect(x, 0, 32, 256);
  }
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(0,0,0,0.22)");
  g.addColorStop(0.6, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return toTex(c, 2, 1, true);
}

// Photorealistic shaded vending machine front (aluminum cans, PET bottles, LED shelves, condensation)
export function makeVendingFrontTex() {
  const W = 512;
  const H = 840;
  const [c, ctx] = makeCanvas(W, H);
  // Subtle brushed white-enamel cabinet gradient
  const cab = ctx.createLinearGradient(0, 0, W, 0);
  cab.addColorStop(0, "#d7dce0");
  cab.addColorStop(0.08, "#edf1f2");
  cab.addColorStop(0.92, "#e5eaec");
  cab.addColorStop(1, "#cfd5d8");
  ctx.fillStyle = cab;
  ctx.fillRect(0, 0, W, H);

  // Subtle top brand bar ("◎ ひとやすみ")
  const barG = ctx.createLinearGradient(0, 24, 0, 82);
  barG.addColorStop(0, "#245d61");
  barG.addColorStop(1, "#1b494c");
  ctx.fillStyle = barG;
  ctx.fillRect(26, 24, W - 52, 58);
  ctx.fillStyle = "#eaf6f6";
  ctx.font = 'bold 28px "Yu Gothic UI",sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("◎ ひとやすみ", 48, 53);

  // Deep recessed glass display cavity
  const cavX = 28, cavY = 94, cavW = W - 56, cavH = 368;
  const backG = ctx.createLinearGradient(0, cavY, 0, cavY + cavH);
  backG.addColorStop(0, "#1c2428");
  backG.addColorStop(0.08, "#2c373c");
  backG.addColorStop(1, "#1d2529");
  ctx.fillStyle = backG;
  ctx.fillRect(cavX, cavY, cavW, cavH);

  // 3 shelves of shaded cans & PET bottles with cold condensation highlights & price tags
  const drinks = [
    ["#2f7a38", "#65b554", true],  // ryokucha PET
    ["#b82e24", "#e35a4b", true],  // red tea / cola
    ["#df7e24", "#f2b05a", true],  // mikan orange
    ["#1e4d8c", "#4b80bf", true],  // pocari blue
    ["#caa83a", "#e8cf68", false], // milk tea can
    ["#3d2415", "#7a4e32", false], // boss coffee
    ["#568c3a", "#92c46c", true],  // jasmine tea
    ["#226b75", "#51a2ad", true],  // soda water
    ["#d19b32", "#ecc86b", false], // corn soup
    ["#b0342e", "#d4655c", false], // cocoa/roast
  ];

  for (let row = 0; row < 3; row++) {
    const sy = cavY + 10 + row * 120;
    // Recessed cool white LED light strip illuminating shelf ceiling
    const led = ctx.createLinearGradient(0, sy, 0, sy + 28);
    led.addColorStop(0, "rgba(225,248,255,0.68)");
    led.addColorStop(1, "rgba(225,248,255,0)");
    ctx.fillStyle = led;
    ctx.fillRect(cavX + 4, sy, cavW - 8, 28);

    // Metallic aluminum shelf lip with shadow below
    const shelfG = ctx.createLinearGradient(0, sy + 78, 0, sy + 94);
    shelfG.addColorStop(0, "#cfd6d9");
    shelfG.addColorStop(0.5, "#8f989c");
    shelfG.addColorStop(1, "#4e5659");
    ctx.fillStyle = shelfG;
    ctx.fillRect(cavX + 4, sy + 78, cavW - 8, 16);

    for (let col = 0; col < 10; col++) {
      const dx = cavX + 14 + col * 43.2;
      const [darkC, litC, isPet] = drinks[(row * 6 + col) % drinks.length];
      const itemW = isPet ? 28 : 26;
      const itemH = isPet ? 66 : 48;
      const iy = sy + 78 - itemH;

      // Ground contact shadow on shelf
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(dx + itemW * 0.5, sy + 79, itemW * 0.52, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cylindrical shaded drink body
      const dg = ctx.createLinearGradient(dx, 0, dx + itemW, 0);
      dg.addColorStop(0.0, darkC);
      dg.addColorStop(0.28, litC);
      dg.addColorStop(0.52, "#f6fbfd");
      dg.addColorStop(0.7, litC);
      dg.addColorStop(1.0, "#14181a");
      ctx.fillStyle = dg;
      ctx.fillRect(dx, iy + (isPet ? 12 : 4), itemW, itemH - (isPet ? 12 : 4));

      // Label band in middle
      ctx.fillStyle = "rgba(252,250,245,0.82)";
      ctx.fillRect(dx + 1, iy + itemH * 0.36, itemW - 2, itemH * 0.24);
      ctx.fillStyle = darkC;
      ctx.fillRect(dx + 4, iy + itemH * 0.44, itemW - 8, 3);

      // Bottle shoulder + cap OR aluminum can rim
      if (isPet) {
        ctx.fillStyle = litC;
        ctx.beginPath();
        ctx.moveTo(dx, iy + 12);
        ctx.quadraticCurveTo(dx + itemW * 0.5, iy + 2, dx + itemW, iy + 12);
        ctx.fill();
        ctx.fillStyle = col % 2 === 0 ? "#f2f4f5" : darkC;
        ctx.fillRect(dx + 8, iy, itemW - 16, 6);
      } else {
        ctx.fillStyle = "#c9d0d4";
        ctx.fillRect(dx, iy + 2, itemW, 3);
      }

      // Cold/Hot button bar + ¥130 badge
      const isHot = row === 2 && col >= 7;
      ctx.fillStyle = isHot ? "#c9382e" : "#2266a3";
      ctx.fillRect(dx, sy + 96, itemW, 13);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isHot ? "あたたかい" : "¥130", dx + itemW * 0.5, sy + 103);
    }
  }

  // Diagonal front glass glare + subtle edge frame shadow
  ctx.save();
  ctx.beginPath();
  ctx.rect(cavX, cavY, cavW, cavH);
  ctx.clip();
  const glare = ctx.createLinearGradient(cavX, cavY, cavX + cavW * 0.7, cavY + cavH);
  glare.addColorStop(0.0, "rgba(255,255,255,0.16)");
  glare.addColorStop(0.28, "rgba(255,255,255,0.03)");
  glare.addColorStop(0.45, "rgba(255,255,255,0.11)");
  glare.addColorStop(0.65, "rgba(255,255,255,0.0)");
  ctx.fillStyle = glare;
  ctx.fillRect(cavX, cavY, cavW, cavH);
  ctx.restore();
  ctx.strokeStyle = "#8d969c";
  ctx.lineWidth = 4;
  ctx.strokeRect(cavX, cavY, cavW, cavH);

  // Coin/Bill bezel + glowing digital display
  ctx.fillStyle = "#22272c";
  ctx.fillRect(284, 474, 198, 78);
  ctx.strokeStyle = "#525a60";
  ctx.lineWidth = 2;
  ctx.strokeRect(284, 474, 198, 78);
  ctx.fillStyle = "#101417";
  ctx.fillRect(298, 488, 72, 22);
  ctx.fillStyle = "#86f5b0";
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "right";
  ctx.fillText("130", 364, 500);
  // Bill feeder
  ctx.fillStyle = "#3c444a";
  ctx.fillRect(298, 520, 82, 16);
  ctx.fillStyle = "#0e1215";
  ctx.fillRect(306, 525, 66, 6);
  // Coin slot + metallic return lever
  ctx.fillStyle = "#b0b8bd";
  ctx.beginPath();
  ctx.arc(428, 504, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#161a1e";
  ctx.fillRect(426, 495, 4, 18);
  ctx.fillStyle = "#181d22";
  ctx.fillRect(452, 496, 18, 28);

  // Seto Inland Sea bottom vinyl panel
  const seaGrad = ctx.createLinearGradient(0, 566, 0, 742);
  seaGrad.addColorStop(0, "#cde0ea");
  seaGrad.addColorStop(0.48, "#6ea2b6");
  seaGrad.addColorStop(1, "#225266");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(28, 566, W - 56, 174);
  ctx.fillStyle = "#8ca6ae";
  ctx.beginPath();
  ctx.moveTo(28, 650);
  ctx.quadraticCurveTo(180, 610, 320, 655);
  ctx.quadraticCurveTo(420, 625, W - 28, 650);
  ctx.lineTo(W - 28, 668);
  ctx.lineTo(28, 668);
  ctx.fill();
  ctx.fillStyle = "#eef7f8";
  ctx.font = 'bold 20px "Yu Mincho",serif';
  ctx.textAlign = "left";
  ctx.fillText("春凪町 · 瀬戸内の風", 46, 712);

  // Recessed pickup bin with flap shadow
  const binG = ctx.createLinearGradient(0, 752, 0, 816);
  binG.addColorStop(0, "#0d1012");
  binG.addColorStop(0.55, "#1f2429");
  binG.addColorStop(1, "#2f363d");
  ctx.fillStyle = binG;
  ctx.fillRect(68, 752, W - 136, 66);
  ctx.strokeStyle = "#8a9298";
  ctx.lineWidth = 3;
  ctx.strokeRect(68, 752, W - 136, 66);
  return makeClampTex(c, true);
}

export function makeMapBoardTex() {
  const [c, ctx] = makeCanvas(512, 640);
  ctx.fillStyle = "#f2ecdf";
  ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = "#4d4234";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 624);
  ctx.fillStyle = "#2b4257";
  ctx.fillRect(16, 16, 480, 72);
  ctx.fillStyle = "#f6f2e8";
  ctx.font = 'bold 34px "Yu Mincho",serif';
  ctx.textAlign = "center";
  ctx.fillText("春凪町 案内図", 256, 62);
  ctx.fillStyle = "#a3c6d2";
  ctx.fillRect(28, 455, 456, 150);
  ctx.fillStyle = "#b9cfa4";
  ctx.fillRect(28, 102, 456, 150);
  ctx.strokeStyle = "#3c3f44";
  ctx.lineWidth = 6;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(28, 330);
  ctx.lineTo(484, 330);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#e2dac7";
  ctx.fillRect(236, 125, 40, 330);
  const spots = [
    ["展望台 ★", 256, 150],
    ["喫茶 汐音", 160, 260],
    ["春凪踏切", 256, 330],
    ["つばめ文具", 355, 395],
    ["港の待合", 185, 445],
  ];
  ctx.font = 'bold 20px "Yu Gothic UI",sans-serif';
  spots.forEach(([lbl, x, y]) => {
    ctx.fillStyle = "#c04b4b";
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#222";
    ctx.fillText(lbl, x, y - 16);
  });
  return makeClampTex(c, true);
}

export function makeTimetableTex() {
  const [c, ctx] = makeCanvas(512, 320);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = "#2e5e4e";
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = "#f9f7f2";
  ctx.font = 'bold 26px "Yu Gothic UI",sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("春凪港 時刻表 · Ferry Timetable", 20, 36);
  ctx.fillStyle = "#24292e";
  ctx.font = "18px monospace";
  const rows = [
    "07  15  45",
    "08  10  30  55",
    "09  20  50",
    "11  00  35",
    "13  15  45",
    "15  05  35",
    "17  10  40",
    "18  20  55",
  ];
  rows.forEach((r, i) => {
    if (i % 2 === 0) {
      ctx.fillStyle = "#e6e2d8";
      ctx.fillRect(16, 68 + i * 29, 480, 26);
    }
    ctx.fillStyle = "#24292e";
    ctx.fillText(r, 32, 87 + i * 29);
  });
  return makeClampTex(c, true);
}

export function makeCommunityBoardTex() {
  const [c, ctx] = makeCanvas(512, 340);
  ctx.fillStyle = "#2f5742";
  ctx.fillRect(0, 0, 512, 340);
  const posters = [
    { x: 24, y: 24, w: 140, h: 190, bg: "#f7ecec", t: "花まつり", sub: "4月5日〜" },
    { x: 184, y: 28, w: 130, h: 140, bg: "#f5f1e2", t: "港の朝市", sub: "毎週日曜" },
    { x: 334, y: 22, w: 150, h: 205, bg: "#e8f0f2", t: "春凪電鉄", sub: "春の記念切符" },
    { x: 184, y: 186, w: 130, h: 120, bg: "#f6efe4", t: "迷い猫", sub: "三毛猫" },
    { x: 32, y: 230, w: 128, h: 86, bg: "#efeae0", t: "喫茶 汐音", sub: "珈琲と厚切り" },
  ];
  posters.forEach((p) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = "#b5aba0";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#c0526a";
    ctx.fillRect(p.x, p.y, p.w, 26);
    ctx.fillStyle = "#222";
    ctx.textAlign = "center";
    ctx.font = 'bold 20px "Yu Mincho",serif';
    ctx.fillText(p.t, p.x + p.w / 2, p.y + p.h * 0.52);
    ctx.font = '14px "Yu Gothic UI",sans-serif';
    ctx.fillStyle = "#555";
    ctx.fillText(p.sub, p.x + p.w / 2, p.y + p.h * 0.74);
  });
  return makeClampTex(c, true);
}

export const POSTCARD_DEFS = [
  { id: "ferry", title: "Spring Seto Inland Sea", jp: "春の瀬戸内", price: 150, desc: "A printed harbour view with the ferry passing beneath cherry blossoms." },
  { id: "swallow", title: "Swallow & Lighthouse", jp: "つばめと灯台", price: 150, desc: "Woodblock print of a swift circling the breakwater beacon at dawn." },
  { id: "tram", title: "Green Railcar at Crossing", jp: "春凪踏切", price: 150, desc: "Local railcar #22 sliding past the striped yellow crossing gate." },
  { id: "steps", title: "Shiomi-zaka Steps", jp: "汐見坂の猫", price: 180, desc: "Quiet stone stairs above the harbour rooftops with a resting calico cat." },
  { id: "cafe", title: "Kissa Shione Afternoon", jp: "喫茶 汐音", price: 180, desc: "Warm pour-over coffee beside a rain-washed cedar window." },
  { id: "harbour", title: "Calm Tide Promenade", jp: "港の朝", price: 150, desc: "Granite tiles, gentle ripples, and drifting petals along the seawall." },
];

export function makePostcardTex(id, back = false) {
  const W = 512;
  const H = 340;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = "#f4efe2";
  ctx.fillRect(0, 0, W, H);

  if (back) {
    ctx.strokeStyle = "#d0c8b8";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.fillStyle = "#b95d54";
    ctx.font = 'bold 18px "Yu Mincho",serif';
    ctx.textAlign = "center";
    ctx.fillText("郵 便 は が き", W / 2, 48);
    ctx.strokeStyle = "#8a8275";
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 58, 72);
    ctx.beginPath();
    ctx.moveTo(W / 2, 74);
    ctx.lineTo(W / 2, H - 38);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + 28, 128 + i * 44);
      ctx.lineTo(W - 36, 128 + i * 44);
      ctx.stroke();
    }
    ctx.fillStyle = "#6e695f";
    ctx.font = '14px "Yu Mincho",serif';
    ctx.textAlign = "left";
    ctx.fillText("春凪町 · つばめ文具", 42, H - 36);
    return makeClampTex(c, true);
  }

  const bx = 18, by = 18, bw = W - 36, bh = H - 62;
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();

  if (id === "swallow") {
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, "#eef0ea");
    g.addColorStop(1, "#cfd9d9");
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#d99aa3";
    ctx.beginPath();
    ctx.arc(195, 165, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3f7b82";
    ctx.fillRect(bx, 228, bw, 70);
    ctx.fillStyle = "#f7f5f0";
    ctx.fillRect(360, 120, 32, 110);
    ctx.fillStyle = "#a83c32";
    ctx.fillRect(360, 148, 32, 20);
    ctx.fillRect(360, 188, 32, 20);
    ctx.beginPath();
    ctx.moveTo(354, 120);
    ctx.lineTo(376, 98);
    ctx.lineTo(398, 120);
    ctx.fill();
    ctx.fillStyle = "#1d2228";
    ctx.beginPath();
    ctx.moveTo(155, 168);
    ctx.quadraticCurveTo(210, 122, 265, 146);
    ctx.quadraticCurveTo(215, 152, 195, 188);
    ctx.quadraticCurveTo(218, 196, 250, 210);
    ctx.quadraticCurveTo(185, 200, 155, 168);
    ctx.fill();
  } else if (id === "tram") {
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, "#8eb5cc");
    g.addColorStop(1, "#dce8ec");
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#6e8f65";
    ctx.beginPath();
    ctx.moveTo(bx, 180);
    ctx.quadraticCurveTo(220, 115, W, 175);
    ctx.lineTo(W, by + bh);
    ctx.lineTo(bx, by + bh);
    ctx.fill();
    ctx.fillStyle = "#eee8d5";
    ctx.fillRect(92, 118, 340, 108);
    ctx.fillStyle = "#34784d";
    ctx.fillRect(92, 172, 340, 54);
    ctx.fillStyle = "#5c7585";
    for (let x = 114; x < 410; x += 62) {
      ctx.fillRect(x, 134, 44, 30);
    }
    ctx.fillStyle = "#e8bc24";
    ctx.fillRect(60, 110, 12, 160);
    ctx.fillStyle = "#f2b8c6";
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc(40 + i * 24, 45 + Math.sin(i) * 18, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "cafe") {
    ctx.fillStyle = "#4d3828";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#cfe0ea";
    ctx.fillRect(65, 42, 195, 138);
    ctx.fillStyle = "#e9e0cf";
    ctx.beginPath();
    ctx.arc(335, 195, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5d351d";
    ctx.beginPath();
    ctx.ellipse(335, 190, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7a5337";
    ctx.fillRect(bx, 224, bw, 60);
  } else {
    const g = ctx.createLinearGradient(0, by, 0, 150);
    g.addColorStop(0, "#8eb4cb");
    g.addColorStop(1, "#e7dfd2");
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#7b988d";
    ctx.beginPath();
    ctx.moveTo(260, 128);
    ctx.quadraticCurveTo(335, 84, 412, 128);
    ctx.fill();
    const sg = ctx.createLinearGradient(0, 128, 0, by + bh);
    sg.addColorStop(0, "#75a6b5");
    sg.addColorStop(1, "#376d7c");
    ctx.fillStyle = sg;
    ctx.fillRect(bx, 128, bw, 160);
    ctx.fillStyle = "#faf8f2";
    ctx.fillRect(240, 146, 62, 18);
    ctx.fillStyle = "#2b6070";
    ctx.fillRect(236, 160, 70, 6);
    const colors = ["#545b63", "#6a4c3e", "#dcd5c4", "#707a72"];
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(bx + i * 40, 200 + (i % 3) * 14, 38, 86);
    }
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(240,185,200,0.92)" : "rgba(252,226,232,0.92)";
      ctx.beginPath();
      ctx.arc(bx + (i * 19) % 210, by + (i * 13) % 88, 16 + (i % 5) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const def = POSTCARD_DEFS.find((p) => p.id === id) || POSTCARD_DEFS[0];
  ctx.fillStyle = "#36322d";
  ctx.font = '18px "Yu Mincho",serif';
  ctx.textAlign = "left";
  ctx.fillText(def.jp, 22, H - 20);
  ctx.fillStyle = "#b94c4c";
  ctx.fillRect(W - 36, H - 32, 16, 18);

  const tex = makeClampTex(c, true);

  // Draw photorealistic ferry postcard photo into the frame for "ferry"
  if (id === "ferry") {
    const p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        const scale = Math.max(bw / img.width, bh / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, bx + (bw - dw) * 0.5, by + (bh - dh) * 0.5, dw, dh);
        ctx.restore();
        tex.needsUpdate = true;
        resolve(true);
      };
      img.onerror = () => resolve(false);
      img.src = "/assets/textures/postcard_ferry.jpg";
    });
    registerAssetPromise(p);
  }

  return tex;
}

export function makeNotebookCoverTex() {
  const [c, ctx] = makeCanvas(320, 420);
  ctx.fillStyle = "#253a54";
  ctx.fillRect(0, 0, 320, 420);
  ctx.fillStyle = "#f2f0e8";
  ctx.fillRect(92, 210, 136, 44);
  ctx.fillStyle = "#253a54";
  ctx.font = 'bold 20px "Yu Mincho",serif';
  ctx.textAlign = "center";
  ctx.fillText("つばめ手帳", 160, 238);
  ctx.fillStyle = "#d9bc6b";
  [
    [130, 128, 0.25],
    [194, 152, -0.3],
  ].forEach(([x, y, rot]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(0, -18, 26, -6);
    ctx.quadraticCurveTo(2, -2, -2, 18);
    ctx.quadraticCurveTo(-8, 4, -24, 0);
    ctx.fill();
    ctx.restore();
  });
  return makeClampTex(c, true);
}

function makeLeafBlossomCanvas(type = "sakura") {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);
  const rnd = mulberry32(type === "sakura" ? 42 : 77);
  if (type === "sakura") {
    for (let i = 0; i < 11; i++) {
      const bx = 28 + rnd() * 72;
      const by = 28 + rnd() * 72;
      const r = 13 + rnd() * 11;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + rnd() * 0.4;
        ctx.save();
        ctx.translate(bx + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55);
        ctx.rotate(a);
        const shade = rnd();
        ctx.fillStyle = shade > 0.65 ? "rgba(255,244,247,0.95)" : shade > 0.25 ? "rgba(246,214,224,0.94)" : "rgba(232,182,199,0.92)";
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.56, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "rgba(196,118,136,0.9)";
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 18; i++) {
      const lx = 26 + rnd() * 76;
      const ly = 26 + rnd() * 76;
      const a = rnd() * Math.PI * 2;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a);
      const gr = 90 + Math.floor(rnd() * 64);
      const rr = 52 + Math.floor(rnd() * 44);
      const bb = 36 + Math.floor(rnd() * 26);
      ctx.fillStyle = `rgba(${rr},${gr},${bb},0.96)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16 + rnd() * 10, 8 + rnd() * 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  return c;
}

export function makeLeafBlossomTex(type = "sakura") {
  return makeClampTex(makeLeafBlossomCanvas(type), true);
}
