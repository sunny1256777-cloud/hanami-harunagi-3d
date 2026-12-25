// HANAMI (花見) — Harunagi-chō Seto Inland Sea 3D walking experience.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import {
  QUALITY_PRESETS,
  TELEPORT_SPOTS,
  getWalkHeight,
  getLocationName,
  resolveCollisions,
  interactables,
  clamp,
} from "./config.js";
import { buildSkyAndWater, SUN_DIR } from "./skyAndWater.js";
import { buildTerrainAndRoads } from "./world/terrainAndRoads.js";
import { buildRailwayAndTrain } from "./world/railwayAndTrain.js";
import { buildBuildings } from "./world/buildings.js";
import { buildInteriors } from "./world/interiors.js";
import { buildFoliageAndLife } from "./world/foliageAndLife.js";
import { HanamiAudio } from "./audio.js";
import { HanamiInteractions } from "./interactions.js";
import { POSTCARD_DEFS, whenAssetsLoaded, setAssetProgressListener } from "./textures.js";

// Global model loading registry so glb-cast's GLTFLoader promises integrate seamlessly with window.__hanami.whenLoaded
const _modelPromises = [];
export function registerModelPromise(p) {
  if (p && typeof p.then === "function") _modelPromises.push(p);
  return p;
}
window.__hanamiRegisterModelPromise = registerModelPromise;
window.__hanamiModelsPromise = () => Promise.allSettled(_modelPromises.slice());

const settings = {
  quality: "medium",
  fov: 68,
  lookSpeed: 60,
  headBob: 45,
  invertY: false,
  reducedMotion: false,
  brightness: 95,
  fog: true,
  petals: true,
  captions: true,
  subtitles: true,
  jpUI: false,
  showHud: true,
};

const $ = (id) => document.getElementById(id);
const setLoad = (pct, msg) => {
  $("load-bar-fill").style.width = `${pct}%`;
  $("load-status").textContent = msg;
};

const canvas = $("game-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true, // required for crisp 35mm camera photo captures
  powerPreference: "high-performance",
});
window.__hanamiRenderer = renderer;
const qInit = QUALITY_PRESETS[settings.quality];
const shadowSizeFor = (qName) => (qName === "low" ? 1024 : 2048);

renderer.setPixelRatio(qInit.dpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = qInit.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = settings.brightness / 100;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const fogObj = new THREE.FogExp2("#cad8e2", 0.0028);
scene.fog = fogObj;

const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.1, 780);
scene.add(camera);

// Lighting: cinematic afternoon-after-rain contrast matching Seto Inland Sea DSLR frames
const hemi = new THREE.HemisphereLight("#96bcdf", "#4a4337", 0.56);
scene.add(hemi);

const sun = new THREE.DirectionalLight("#fff1d6", 3.65);
sun.position.copy(SUN_DIR).multiplyScalar(78);
sun.castShadow = true;
sun.shadow.mapSize.set(shadowSizeFor(settings.quality), shadowSizeFor(settings.quality));
sun.shadow.camera.near = 14;
sun.shadow.camera.far = 185;
sun.shadow.camera.left = -46;
sun.shadow.camera.right = 46;
sun.shadow.camera.top = 46;
sun.shadow.camera.bottom = -46;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.022;
scene.add(sun);

// Post-processing: subtle UnrealBloomPass + OutputPass (ACESFilmic + sRGB) + gentle filmic grade/vignette
const FilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.055 },
    uSaturation: { value: 1.06 },
    uVignette: { value: 0.16 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle S-curve contrast around mid-grey
      col = (col - 0.5) * uContrast + 0.5;
      col = clamp(col, 0.0, 1.0);

      // Clean saturation balance
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Subtle filmic split: cool deep shadows, gentle sunlit afternoon warmth in highlights
      vec3 coolShadow = vec3(0.96, 0.98, 1.02);
      vec3 warmHigh = vec3(1.02, 1.005, 0.98);
      col *= mix(coolShadow, warmHigh, smoothstep(0.18, 0.85, luma));

      // Delicate optical lens vignette
      vec2 dc = vUv - 0.5;
      float vig = 1.0 - dot(dc, dc) * uVignette * 2.2;
      col *= clamp(vig, 0.78, 1.0);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.09, // subtle restrained bloom so white plaster & vending don't blow out
  0.28, // radius
  0.97  // threshold
);
const outputPass = new OutputPass();
const gradePass = new ShaderPass(FilmicGradeShader);
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);
composer.addPass(gradePass);

// Track real scene draw calls & triangles before post-processing fullscreen quads reset renderer.info
let lastSceneDraws = 0;
let lastSceneTris = 0;
composer.passes.splice(1, 0, {
  enabled: true,
  needsSwap: false,
  clear: false,
  renderToScreen: false,
  setSize() {},
  render() {
    lastSceneDraws = renderer.info.render.calls;
    lastSceneTris = renderer.info.render.triangles;
  },
});

function usePostProcessing() {
  return settings.quality !== "low";
}

function renderScene() {
  if (usePostProcessing()) {
    composer.render();
  } else {
    renderer.render(scene, camera);
    lastSceneDraws = renderer.info.render.calls;
    lastSceneTris = renderer.info.render.triangles;
  }
}

// Build world progressively
setLoad(18, "Loading real afternoon HDRI sky & Seto Inland Sea…");
const skyWater = buildSkyAndWater(scene, renderer, qInit.envSize);

setLoad(38, "Shaping Shiomi-zaka slope, wet puddles & Tenbōdai overlook…");
const terrain = buildTerrainAndRoads(scene);

setLoad(55, "Laying Harunagi Electric Railway & crossing signals…");
const railway = buildRailwayAndTrain(scene);

const audio = new HanamiAudio();

setLoad(70, "Constructing town buildings, vending machine & ferry pier…");
const buildings = buildBuildings(scene, () => {
  if (interactions.wallet < 130) {
    interactions.showToast("Not enough yen.");
    return;
  }
  interactions.wallet -= 130;
  audio.playCoinClink();
  interactions.showToast(`Bought cold green tea from ひとやすみ · Wallet ¥${interactions.wallet.toLocaleString()}`);
});

setLoad(82, "Furnishing Kissa Shione & Tsubame Stationery…");
const interiors = buildInteriors(scene, {
  onOpenCafe: () => interactions.openCafeMenu(),
  onInspectPostcard: (pc) => interactions.inspectPostcard(pc),
  onInspectNotebook: () => interactions.inspectNotebook(),
  onTalkOwner: () => audio.playTone(440, 0.08, "sine", 0.05),
  onDoorSound: () => audio.playDoorSlide(),
});

setLoad(92, "Planting sakura blossoms, strolling townsfolk & calico cat…");
const life = buildFoliageAndLife(scene, qInit, terrain.catSeatPos, () => {
  audio.playMeow();
  interactions.showDialogue("Calico cat", "…mrrp. (blinks slowly in the afternoon sun)");
});

const interactions = new HanamiInteractions({
  scene,
  camera,
  renderer,
  audio,
  interiors,
  settings,
  onModeChange: (m) => {
    mode = m;
    updateHudVisibility();
  },
});

// ---- Player state & camera rig ----
let mode = "title";
let hasStarted = false;
const playerPos = new THREE.Vector3(0.1, 0.0, 23.0);
let yaw = 0.0;
let pitch = 0.02;
const eyeHeight = 1.62;
const keys = new Set();
let isDragging = false;
let lastMouseX = 0, lastMouseY = 0;
let activeInteractable = null;
let bobPhase = 0;

function applyPlayerCamera() {
  const groundY = getWalkHeight(playerPos.x, playerPos.z);
  const bobAmp = settings.reducedMotion ? 0 : (settings.headBob / 100) * 0.045;
  camera.position.set(playerPos.x, groundY + eyeHeight + Math.sin(bobPhase) * bobAmp, playerPos.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

function teleportToSpot(idx) {
  const s = TELEPORT_SPOTS[idx];
  if (!s) return;
  playerPos.set(s.pos[0], s.pos[1], s.pos[2]);
  yaw = s.yaw;
  pitch = s.pitch;
  applyPlayerCamera();
  interactions.showToast(`${s.label}`);
}

function updateHudVisibility() {
  const showWalkHud = mode === "walk";
  $("hud-corner").classList.toggle("hidden", !showWalkHud || !settings.showHud || interactions.cameraMode);
  $("reticle").classList.toggle("hidden", !showWalkHud || interactions.cameraMode);
  $("caption-layer").classList.toggle("hidden", mode === "title");
  if (!showWalkHud) $("interact-prompt").classList.add("hidden");
}

// ---- Title / Menu / Settings UI wiring ----
$("btn-begin").addEventListener("click", () => {
  audio.unlock();
  hasStarted = true;
  $("title-overlay").classList.add("hidden");
  mode = "walk";
  updateHudVisibility();
  canvas.requestPointerLock?.();
});
$("btn-settings").addEventListener("click", () => {
  audio.unlock();
  $("settings-modal").classList.remove("hidden");
});
$("settings-done").addEventListener("click", () => {
  $("settings-modal").classList.add("hidden");
  applySettings();
});
$("btn-controls").addEventListener("click", () => $("controls-modal").classList.remove("hidden"));
$("controls-done").addEventListener("click", () => $("controls-modal").classList.add("hidden"));
$("btn-album-menu").addEventListener("click", () => interactions.openAlbum());

function bindSlider(id, valId, suffix, fn) {
  const el = $(id);
  const vEl = $(valId);
  el.addEventListener("input", () => {
    vEl.textContent = `${el.value}${suffix}`;
    fn(Number(el.value));
  });
}
function bindToggle(id, initial, fn) {
  const el = $(id);
  let on = initial;
  el.addEventListener("click", () => {
    on = !on;
    el.textContent = on ? "On" : "Off";
    el.classList.toggle("on", on);
    fn(on);
  });
}

bindSlider("s-master", "v-master", "%", (v) => { audio.volumes.master = v / 100; audio.applyVolumes(); });
bindSlider("s-ambience", "v-ambience", "%", (v) => { audio.volumes.ambience = v / 100; audio.applyVolumes(); });
bindSlider("s-music", "v-music", "%", (v) => { audio.volumes.music = v / 100; audio.applyVolumes(); });
bindSlider("s-effects", "v-effects", "%", (v) => { audio.volumes.effects = v / 100; audio.applyVolumes(); });
bindSlider("s-fov", "v-fov", "°", (v) => { settings.fov = v; if (!interactions.cameraMode) { camera.fov = v; camera.updateProjectionMatrix(); } });
bindSlider("s-look", "v-look", "%", (v) => (settings.lookSpeed = v));
bindSlider("s-bob", "v-bob", "%", (v) => (settings.headBob = v));
bindSlider("s-bright", "v-bright", "%", (v) => { settings.brightness = v; renderer.toneMappingExposure = v / 100; });

bindToggle("s-jp-ui", false, (v) => { settings.jpUI = v; });
bindToggle("s-captions", true, (v) => { settings.captions = v; });
bindToggle("s-subtitles", true, (v) => { settings.subtitles = v; });
bindToggle("s-show-hud", true, (v) => { settings.showHud = v; updateHudVisibility(); });
bindToggle("s-invert-y", false, (v) => { settings.invertY = v; });
bindToggle("s-reduced", false, (v) => { settings.reducedMotion = v; });
bindToggle("s-fog", true, (v) => { settings.fog = v; scene.fog = v ? fogObj : null; });
bindToggle("s-petals", true, (v) => { settings.petals = v; });

$("s-quality").addEventListener("change", (e) => {
  settings.quality = e.target.value;
  applySettings();
});

function resizeOutputs(dpr) {
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
}

function applySettings() {
  const q = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.medium;
  resizeOutputs(q.dpr);
  const sSize = shadowSizeFor(settings.quality);
  sun.shadow.mapSize.set(sSize, sSize);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  renderer.toneMappingExposure = settings.brightness / 100;
}

// ---- Input Handling ----
window.addEventListener("keydown", (e) => {
  if (document.activeElement?.tagName === "INPUT") return;
  const code = e.code;
  keys.add(code);

  if (code === "Escape") {
    if (interactions.cameraMode) {
      interactions.toggleCameraMode(false);
    } else if (interactions.inspectActive) {
      interactions.closeInspect();
    } else if (interactions.brewActive) {
      interactions.endBrew();
    } else if (!$("settings-modal").classList.contains("hidden")) {
      $("settings-modal").classList.add("hidden");
    } else if (!$("controls-modal").classList.contains("hidden")) {
      $("controls-modal").classList.add("hidden");
    } else if (!$("cafe-modal").classList.contains("hidden")) {
      interactions.closeCafeMenu();
    } else if (!$("album-modal").classList.contains("hidden")) {
      interactions.closeAlbum();
    } else if (mode === "walk") {
      mode = "title";
      $("btn-begin").textContent = "Continue walking";
      $("title-overlay").classList.remove("hidden");
      document.exitPointerLock?.();
      updateHudVisibility();
    }
    return;
  }

  if (mode !== "walk") {
    if (interactions.brewActive && code === "Space") {
      e.preventDefault();
      if (interactions.brewStep === 3) interactions.isPouring = true;
      else interactions.advanceBrewClick();
    }
    return;
  }

  if (code === "KeyE" && activeInteractable) {
    activeInteractable.action();
  } else if (code === "KeyF") {
    interactions.toggleCameraMode();
  } else if (code === "KeyJ") {
    interactions.openAlbum();
  } else if (code === "Space" && interactions.cameraMode) {
    e.preventDefault();
    interactions.snapPhoto();
  } else if (code === "KeyQ" && interactions.cameraMode) {
    interactions.adjustEV(-0.2);
  } else if (code === "KeyZ" && interactions.cameraMode) {
    interactions.adjustEV(0.2);
  } else if (code.startsWith("Digit")) {
    const n = Number(code.slice(5));
    if (n >= 1 && n <= 7) teleportToSpot(n - 1);
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === "Space") interactions.isPouring = false;
});

canvas.addEventListener("mousedown", (e) => {
  if (mode !== "walk") return;
  audio.unlock();
  if (interactions.cameraMode && e.button === 0) {
    interactions.snapPhoto();
    return;
  }
  isDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener("mouseup", () => (isDragging = false));
window.addEventListener("mousemove", (e) => {
  if (mode !== "walk") return;
  const sens = (settings.lookSpeed / 100) * 0.0042;
  const signY = settings.invertY ? 1 : -1;
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * sens;
    pitch = clamp(pitch + e.movementY * sens * signY, -1.05, 1.15);
  } else if (isDragging) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    yaw -= dx * sens * 1.15;
    pitch = clamp(pitch + dy * sens * 1.15 * signY, -1.05, 1.15);
  }
});
window.addEventListener("wheel", (e) => {
  if (interactions.cameraMode) interactions.adjustZoom(e.deltaY);
}, { passive: true });

window.addEventListener("resize", () => {
  const q = QUALITY_PRESETS[settings.quality] || QUALITY_PRESETS.medium;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  resizeOutputs(q.dpr);
});

// ---- Main Update & Render Loop ----
const clock = new THREE.Clock();
let elapsed = 0;

function updateWalk(dt) {
  let fwd = 0, right = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) fwd += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) fwd -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) right += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) right -= 1;

  const moving = fwd !== 0 || right !== 0;
  // Exact extracted prompt movement speeds: Ctrl stroll (1.35 m/s), walk (2.75 m/s), Shift brisk (4.8 m/s)
  const isBrisk = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const isStroll = keys.has("ControlLeft") || keys.has("ControlRight");
  const speed = isBrisk ? 4.8 : isStroll ? 1.35 : 2.75;

  if (moving) {
    const len = Math.hypot(fwd, right);
    fwd /= len;
    right /= len;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    playerPos.x += (-sinY * fwd + cosY * right) * speed * dt;
    playerPos.z += (-cosY * fwd - sinY * right) * speed * dt;
    resolveCollisions(playerPos);
    bobPhase += dt * (speed > 4 ? 11.5 : 7.8);
  } else {
    bobPhase *= 0.9;
  }

  applyPlayerCamera();

  let best = null;
  let bestDist = Infinity;
  const lookDir = new THREE.Vector3();
  camera.getWorldDirection(lookDir);
  for (let i = 0; i < interactables.length; i++) {
    const it = interactables[i];
    const d = camera.position.distanceTo(it.pos);
    if (d < it.radius && d < bestDist) {
      bestDist = d;
      best = it;
    }
  }
  activeInteractable = best;
  const promptEl = $("interact-prompt");
  const retEl = $("reticle");
  if (best && !interactions.cameraMode) {
    const lbl = typeof best.label === "function" ? (settings.jpUI ? best.labelJp() : best.label()) : settings.jpUI ? best.labelJp : best.label;
    $("interact-text").textContent = lbl;
    promptEl.classList.remove("hidden");
    retEl.classList.add("active");
  } else {
    promptEl.classList.add("hidden");
    retEl.classList.remove("active");
  }

  $("location-pill").textContent = getLocationName(playerPos.x, playerPos.z, settings.jpUI);
  return { moving, speed };
}

let loopPaused = false;
function animate() {
  requestAnimationFrame(animate);
  if (loopPaused) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (mode === "title" && !hasStarted) {
    camera.position.set(Math.sin(elapsed * 0.14) * 0.55, 1.72, 23.0);
    camera.lookAt(0, 1.9, -4.0);
  }

  let walkInfo = { moving: false, speed: 0 };
  if (mode === "walk") {
    walkInfo = updateWalk(dt);
  }

  skyWater.update(elapsed, settings.fog);
  railway.update(dt, elapsed, playerPos, typeof life.getNpcPositions === "function" ? life.getNpcPositions() : null);
  buildings.update(elapsed);
  interiors.update(dt, elapsed, camera.position);
  life.update(dt, elapsed, playerPos, railway.isGateClosed(), settings.petals);
  interactions.update(dt, elapsed);

  const surface = playerPos.z < -33 || playerPos.z > 41 ? "granite" : playerPos.x < -4.2 && playerPos.z < -8 ? "wood" : "asphalt";
  audio.update(dt, {
    crossingActive: railway.isGateClosed() && Math.hypot(playerPos.x, playerPos.z) < 28,
    trainPassing: railway.isPassing() && Math.hypot(playerPos.x, playerPos.z) < 34,
    nearSea: playerPos.z > 30,
    moving: walkInfo.moving,
    speed: walkInfo.speed,
    surface,
  });
  const capEl = $("sound-caption");
  if (settings.captions && audio.lastCaption) {
    capEl.textContent = audio.lastCaption;
    capEl.classList.remove("hidden");
  } else {
    capEl.classList.add("hidden");
  }

  renderScene();
}

const getAssetsReady = () =>
  Promise.allSettled([
    whenAssetsLoaded(),
    Promise.resolve().then(() => (window.__hanamiModelsPromise ? window.__hanamiModelsPromise() : true)),
  ]).then(() => true);

// Verification / Automation QA hooks
window.__hanami = {
  get whenLoaded() {
    return getAssetsReady();
  },
  getRailPhase() {
    return railway.getPhase();
  },
  startWalk() {
    hasStarted = true;
    $("title-overlay").classList.add("hidden");
    mode = "walk";
    updateHudVisibility();
  },
  teleport(x, z, yYaw = 0, pPitch = 0, customY = null) {
    playerPos.set(x, 0, z);
    yaw = yYaw;
    pitch = pPitch;
    if (customY !== null) {
      camera.position.set(x, customY, z);
      camera.rotation.order = "YXZ";
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
    } else {
      applyPlayerCamera();
    }
  },
  setTrainAt(xPos) {
    railway.setForceTrainAt(xPos);
  },
  setDoors(cafeOpen, shopOpen) {
    interiors.setCafeDoorOpen(cafeOpen);
    interiors.setShopDoorOpen(shopOpen);
  },
  openCafe() {
    interactions.openCafeMenu();
  },
  lookAtPos(tx, ty, tz) {
    camera.lookAt(tx, ty, tz);
  },
  startBrewStep(step) {
    interactions.closeCafeMenu();
    interactions.startBrew();
    if (step >= 2) interactions.advanceBrewClick();
    if (step >= 3) interactions.advanceBrewClick();
    if (step === 3) {
      interactions.isPouring = true;
      interactions.pourProgress = 0.52;
      const bp = interiors.brewProps;
      bp.kettle.position.set(-0.28, 0.337, 0.0);
      bp.kettle.rotation.z = -0.72;
      bp.waterStream.visible = true;
      bp.coffeeLiquid.visible = true;
      bp.coffeeLiquid.scale.y = 6.2;
      bp.coffeeLiquid.position.y = 0.044;
      $("brew-progress-bar").style.width = "52%";
    }
  },
  inspectCard(idx = 0) {
    interactions.inspectPostcard(POSTCARD_DEFS[idx]);
  },
  openCamera(force = true) {
    interactions.toggleCameraMode(force);
  },
  snap() {
    interactions.snapPhoto();
  },
  openAlbum() {
    interactions.openAlbum();
  },
  openSettings() {
    $("settings-modal").classList.remove("hidden");
  },
  setQuality(qName) {
    settings.quality = qName;
    applySettings();
  },
  setPaused(v) {
    loopPaused = v;
  },
  renderFrame() {
    $("location-pill").textContent = getLocationName(camera.position.x, camera.position.z, settings.jpUI);
    skyWater.update(elapsed, settings.fog);
    railway.update(0, elapsed, playerPos, typeof life.getNpcPositions === "function" ? life.getNpcPositions() : null);
    buildings.update(elapsed);
    interiors.update(0, elapsed, camera.position);
    life.update(0, elapsed, playerPos, railway.isGateClosed(), settings.petals);
    interactions.update(0, elapsed);
    renderScene();
  },
  stats() {
    return {
      mode,
      pos: [camera.position.x, camera.position.y, camera.position.z],
      wallet: interactions.wallet,
      albumCount: interactions.album.length,
      draws: lastSceneDraws || renderer.info.render.calls,
      tris: lastSceneTris || renderer.info.render.triangles,
      railPhase: railway.getPhase(),
      postFx: usePostProcessing(),
      humans: life.getHumanDebug?.(),
    };
  },
};

// Hold loading screen cleanly with live progress until ALL real PBR textures, HDRI & Rocketbox GLB humans finish
// (prevents showing grey capsule placeholders or flat walls on slow internet connections; 60s safety net)
let loadedDone = false;
setAssetProgressListener((done, total) => {
  if (loadedDone || total === 0) return;
  const pct = Math.min(99, Math.round(12 + (done / total) * 86));
  setLoad(pct, `Loading real PBR textures & 3D humans (${done}/${total})…`);
});
const finishLoad = () => {
  if (loadedDone) return;
  loadedDone = true;
  setLoad(100, "Ready.");
  setTimeout(() => {
    $("loading-screen").classList.add("fade-out");
    setTimeout(() => $("loading-screen").classList.add("hidden"), 650);
  }, 220);
};
getAssetsReady().then(finishLoad);
setTimeout(finishLoad, 60000);

animate();
