// Real MIT Microsoft Rocketbox GLB Human Loader (EXT_meshopt_compression + KHR_texture_basisu)
// and shared GLB prop loader (EXT_texture_webp + KHR_mesh_quantization) using one cached
// GLTFLoader + KTX2Loader + MeshoptDecoder singleton and SkeletonUtils.clone.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { registerAssetPromise } from "../textures.js";

let _gltfLoader = null;
let _ktx2Loader = null;
const _gltfPromiseCache = new Map();

function getGLTFLoader() {
  if (_gltfLoader) return _gltfLoader;
  _gltfLoader = new GLTFLoader();
  _gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  _ktx2Loader = new KTX2Loader();
  _ktx2Loader.setTranscoderPath("/assets/basis/");
  if (typeof window !== "undefined" && window.__hanamiRenderer) {
    try {
      _ktx2Loader.detectSupport(window.__hanamiRenderer);
    } catch (_) {
      // Fallback gracefully if renderer is unavailable in headless check
    }
  }
  _gltfLoader.setKTX2Loader(_ktx2Loader);
  return _gltfLoader;
}

function registerLoad(p) {
  const safe = p.catch(() => null);
  registerAssetPromise(safe);
  if (typeof window !== "undefined" && typeof window.__hanamiRegisterModelPromise === "function") {
    window.__hanamiRegisterModelPromise(safe);
  }
  return p;
}

function fetchGLTF(url) {
  if (_gltfPromiseCache.has(url)) return _gltfPromiseCache.get(url);
  const loader = getGLTFLoader();
  const p = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf),
      undefined,
      (err) => {
        console.warn(`[GLB] Failed to load ${url}:`, err);
        reject(err);
      }
    );
  });
  registerLoad(p);
  _gltfPromiseCache.set(url, p);
  return p;
}

const MAX_ANISO = 8;

function tuneHumanMaterial(mat) {
  if (!mat) return;
  const name = (mat.name || "").toLowerCase();
  const isOpacity = name.includes("opacity") || name.includes("hair") || name.includes("lash") || mat.alphaTest > 0 || mat.transparent;
  if (mat.map) mat.map.anisotropy = MAX_ANISO;
  if (mat.normalMap) mat.normalMap.anisotropy = MAX_ANISO;
  if (mat.roughnessMap) mat.roughnessMap.anisotropy = MAX_ANISO;

  if (isOpacity) {
    mat.alphaTest = Math.max(mat.alphaTest || 0, 0.36);
    mat.transparent = false;
    mat.depthWrite = true;
    mat.side = THREE.DoubleSide;
    mat.roughness = Math.max(mat.roughness ?? 0.85, 0.82);
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.38;
  } else {
    const isHead = name.includes("head") || name.includes("skin") || name.includes("face");
    // Matte realistic skin & woven fabric — never plastic or blown out under HDRI + ACES
    mat.roughness = Math.max(mat.roughness ?? 0.8, isHead ? 0.78 : 0.88);
    mat.metalness = Math.min(mat.metalness ?? 0, 0.04);
    mat.envMapIntensity = isHead ? 0.45 : 0.50;
  }
  mat.needsUpdate = true;
}

function tunePropMaterial(mat, opts = {}) {
  if (!mat) return;
  const minRough = opts.minRoughness ?? 0.35;
  const envInt = opts.envMapIntensity ?? 0.8;
  const name = (mat.name || "").toLowerCase();
  if (mat.map) mat.map.anisotropy = MAX_ANISO;
  if (mat.normalMap) mat.normalMap.anisotropy = MAX_ANISO;
  if (mat.roughnessMap) mat.roughnessMap.anisotropy = MAX_ANISO;

  const isLeafLike = name.includes("pothos") || name.includes("leaf") || name.includes("foliage") || name.includes("whisker");
  if (mat.transparent || isLeafLike) {
    if (isLeafLike && !name.includes("whisker")) {
      mat.alphaTest = Math.max(mat.alphaTest || 0, 0.28);
      mat.transparent = false;
      mat.depthWrite = true;
      mat.side = THREE.DoubleSide;
    } else if (mat.transparent) {
      mat.side = THREE.DoubleSide;
    }
  }
  if (opts.forceDoubleSide) mat.side = THREE.DoubleSide;
  if (typeof mat.roughness === "number") {
    mat.roughness = Math.max(mat.roughness, minRough);
  }
  mat.envMapIntensity = envInt;
  mat.needsUpdate = true;
}

// Reusable scratch objects for zero-GC per-frame bone animation
const _qDelta = new THREE.Quaternion();
const _qTmpA = new THREE.Quaternion();
const _qTmpB = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _mInv = new THREE.Matrix4();

function setRotAxis(q, axis, rad) {
  return q.setFromAxisAngle(axis, rad);
}

/**
 * Shared loader for normalized non-rigged GLB props (bicycle, cat, kettle, plants).
 * Grounds box.min.y flush at y=0 and centers X/Z cleanly.
 */
export function loadGLBProp(url, opts = {}) {
  const {
    targetHeight = null,
    maxLength = null,
    maxHeight = null,
    rotY = 0,
    castShadow = true,
    receiveShadow = true,
    minRoughness = 0.35,
    envMapIntensity = 0.72,
    centerXZ = true,
    forceDoubleSide = false,
    playAnimation = false,
    animSpeed = 1.0,
    fallback = null,
    onLoaded = null,
  } = opts;

  const root = new THREE.Group();
  let loaded = false;
  let mixer = null;
  const sizeOut = new THREE.Vector3();

  if (fallback) root.add(fallback);

  const ready = fetchGLTF(url)
    .then((gltf) => {
      let hasSkin = false;
      gltf.scene.traverse((o) => {
        if (o.isSkinnedMesh) hasSkin = true;
      });
      const inst = hasSkin ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
      inst.traverse((obj) => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = castShadow;
          obj.receiveShadow = receiveShadow;
          if (obj.isSkinnedMesh) obj.frustumCulled = false;
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => tunePropMaterial(m, { minRoughness, envMapIntensity, forceDoubleSide }));
          } else {
            tunePropMaterial(obj.material, { minRoughness, envMapIntensity, forceDoubleSide });
          }
        }
      });

      if (playAnimation && gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(inst);
        const action = mixer.clipAction(gltf.animations[0]);
        action.play();
        mixer.timeScale = animSpeed;
        mixer.update(0.01);
      }

      const pivot = new THREE.Group();
      pivot.add(inst);
      if (rotY) inst.rotation.y = rotY;
      pivot.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(pivot);
      const rawSize = rawBox.getSize(new THREE.Vector3());

      let scale = 1.0;
      if (targetHeight && rawSize.y > 1e-4) {
        scale = targetHeight / rawSize.y;
      } else if (maxLength) {
        const horiz = Math.max(rawSize.x, rawSize.z, 1e-4);
        scale = maxLength / horiz;
      }
      if (maxHeight && rawSize.y * scale > maxHeight && rawSize.y > 1e-4) {
        scale = maxHeight / rawSize.y;
      }

      pivot.scale.setScalar(scale);
      pivot.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(pivot);
      const center = scaledBox.getCenter(new THREE.Vector3());
      if (centerXZ) {
        pivot.position.x -= center.x;
        pivot.position.z -= center.z;
      }
      pivot.position.y -= scaledBox.min.y;
      pivot.updateMatrixWorld(true);

      scaledBox.getSize(sizeOut);

      if (fallback) root.remove(fallback);
      root.add(pivot);
      loaded = true;
      if (onLoaded) onLoaded({ root, pivot, size: sizeOut.clone() });
      return { root, pivot, size: sizeOut.clone() };
    })
    .catch(() => null);

  return {
    group: root,
    ready,
    isLoaded: () => loaded,
    getSize: () => sizeOut,
    update(dt = 0) {
      if (mixer && dt > 0) mixer.update(dt);
    },
  };
}

// Lightweight fallback silhouette shown ONLY while GLB is loading asynchronously or offline
function makeLoadingPlaceholder(height = 1.68) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: "#4e5358", roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, height * 0.44, 6, 10), mat);
  body.position.y = height * 0.56;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), mat);
  head.position.y = height * 0.91;
  g.add(body, head);
  return g;
}

const TRACKED_BONES = [
  "Bip01",
  "Bip01 Pelvis",
  "Bip01 Spine",
  "Bip01 Spine1",
  "Bip01 Spine2",
  "Bip01 Neck",
  "Bip01 Head",
  "Bip01 L Clavicle",
  "Bip01 L UpperArm",
  "Bip01 L Forearm",
  "Bip01 L Hand",
  "Bip01 R Clavicle",
  "Bip01 R UpperArm",
  "Bip01 R Forearm",
  "Bip01 R Hand",
  "Bip01 L Thigh",
  "Bip01 L Calf",
  "Bip01 L Foot",
  "Bip01 R Thigh",
  "Bip01 R Calf",
  "Bip01 R Foot",
];

// Three.js GLTFLoader sanitizes spaces to underscores via PropertyBinding.sanitizeNodeName
function normalizeBoneName(name) {
  return (name || "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
}

// Exported list for QA / manifest logging
export const ROCKETBOX_BONE_MAP = TRACKED_BONES.slice();

/**
 * Load a rigged MIT Microsoft Rocketbox GLB human, normalize height & floor grounding (y=0),
 * automatically compute rest-pose world axes so A-pose/T-pose arms drop cleanly beside the body,
 * and expose smooth update(dt, t, { walking, speed, lookTargetWorld, reachBike }) animation.
 *
 * Character forward direction: local +Z, Up: +Y, Left: +X, Right: -X.
 */
export function createHumanGLB(modelUrl, opts = {}) {
  const {
    height = 1.68,
    phase = 0,
    armHangDeg = 12.5,
    relaxedElbowDeg = 12.0,
    castShadow = true,
    receiveShadow = true,
    role = "walker",
  } = opts;

  const root = new THREE.Group();
  const wrapper = new THREE.Group();
  const placeholder = makeLoadingPlaceholder(height);
  root.add(placeholder);

  let loaded = false;
  let boneMap = null;
  let baseDropL = -0.62;
  let baseDropR = 0.62;
  let baseGroundY = 0;
  let headYawCurr = 0;
  let headPitchCurr = 0;
  let walkCycle = phase;
  let walkBlend = 0;

  // Exposed legacy-compatible proxy refs so callers never crash before load
  const noopGroup = new THREE.Group();
  const handle = {
    group: root,
    legL: noopGroup,
    legR: noopGroup,
    armL: noopGroup,
    armR: noopGroup,
    torso: noopGroup,
    head: noopGroup,
    ready: null,
    isLoaded: () => loaded,
    boneNames: [],
    getDebugInfo: () => ({
      loaded,
      boneCount: boneMap ? Object.keys(boneMap).length : 0,
      baseDropL: Number(baseDropL.toFixed(3)),
      baseDropR: Number(baseDropR.toFixed(3)),
    }),
    modelUrl,
    update(dt = 0, t = 0, state = {}) {
      if (!loaded || !boneMap) return;
      const walking = !!state.walking;
      const speed = state.speed ?? (walking ? 1.1 : 0);
      const lookTargetWorld = state.lookTargetWorld || null;
      const reachBike = state.reachBike || false; // false | "left" | "right" | true

      const targetBlend = walking ? 1.0 : 0.0;
      const kBlend = dt > 0 ? Math.min(dt * 8.0, 1.0) : 1.0;
      walkBlend += (targetBlend - walkBlend) * kBlend;

      if (walking && dt > 0) {
        walkCycle += dt * (4.1 * Math.max(0.55, speed / 1.05));
      }

      const wSin = Math.sin(walkCycle);
      const wSin2 = Math.sin(walkCycle * 2.0);
      const wCos = Math.cos(walkCycle);
      const wb = walkBlend;

      // Helper: apply rotation delta (specified in character root space: +X left, +Y up, +Z forward)
      // on top of the bone's rest orientation in its parent's current rotated frame.
      const applyDelta = (key, qDelta) => {
        const entry = boneMap[key];
        if (!entry) return;
        _qLocal.copy(entry.invRestWorldQuat).multiply(qDelta).multiply(entry.restWorldQuat);
        entry.bone.quaternion.copy(entry.restQuat).multiply(_qLocal);
      };

      // Subtle vertical bob when walking so planted feet stay grounded (zero floating!)
      const bobY = wb * (-0.016 * Math.abs(wSin) + 0.008 * (1 - Math.abs(wCos)));
      wrapper.position.y = baseGroundY + bobY;

      // Pelvis subtle tilt & yaw counter-twist
      const pelvisYaw = wb * (wSin * 0.075);
      const pelvisRoll = wb * (wCos * 0.025);
      _qDelta.setFromAxisAngle(_axisY, pelvisYaw).multiply(setRotAxis(_qTmpA, _axisZ, pelvisRoll));
      applyDelta("Bip01 Pelvis", _qDelta);

      // Gentle chest breathing + counter-twist opposite pelvis
      const breath = Math.sin(t * 1.85 + phase) * 0.014;
      const spineYaw = -pelvisYaw * 0.72 + (role === "master" || role === "shopkeeper" ? Math.sin(t * 0.7 + phase) * 0.025 : 0);
      const spinePitch = -breath + wb * 0.032 + (reachBike ? 0.08 : 0);
      _qDelta
        .setFromAxisAngle(_axisY, spineYaw)
        .multiply(setRotAxis(_qTmpA, _axisX, spinePitch));
      applyDelta("Bip01 Spine", _qDelta);
      applyDelta("Bip01 Spine1", setRotAxis(_qTmpB, _axisY, -pelvisYaw * 0.48).multiply(setRotAxis(_qTmpA, _axisX, -breath * 0.85)));
      applyDelta("Bip01 Spine2", setRotAxis(_qTmpB, _axisX, breath * 0.45));

      // Relaxed shoulder droop from A-pose/T-pose
      applyDelta("Bip01 L Clavicle", setRotAxis(_qDelta, _axisZ, -0.032));
      applyDelta("Bip01 R Clavicle", setRotAxis(_qDelta, _axisZ, 0.032));

      // Arms: drop cleanly alongside torso from Rocketbox A/T-pose + relaxed elbow bend + swing / reachBike
      const armSwingL = wb * (wSin * 0.28);
      const armSwingR = wb * (-wSin * 0.28);
      const swayIdle = Math.sin(t * 1.2 + phase) * 0.022;
      const elbRad = THREE.MathUtils.degToRad(relaxedElbowDeg);

      // Left arm (model +X side)
      if (reachBike === "left" || reachBike === true) {
        // Reaching left hand forward and slightly out onto near mamachari handlebar grip
        _qDelta
          .setFromAxisAngle(_axisZ, baseDropL + 0.16)
          .multiply(setRotAxis(_qTmpA, _axisX, -0.68))
          .multiply(setRotAxis(_qTmpB, _axisY, 0.12));
        applyDelta("Bip01 L UpperArm", _qDelta);
        applyDelta("Bip01 L Forearm", setRotAxis(_qDelta, _axisX, -0.34).multiply(setRotAxis(_qTmpA, _axisZ, 0.05)));
        applyDelta("Bip01 L Hand", setRotAxis(_qDelta, _axisX, 0.10));
      } else {
        const idlePitchL = role === "master" ? -0.20 : role === "shopkeeper" ? -0.16 : -0.06;
        _qDelta
          .setFromAxisAngle(_axisZ, baseDropL + swayIdle * 0.35)
          .multiply(setRotAxis(_qTmpA, _axisX, idlePitchL + armSwingL));
        applyDelta("Bip01 L UpperArm", _qDelta);
        const elbExtraL = role === "master" ? -0.42 : role === "shopkeeper" ? -0.30 : -elbRad - Math.max(0, -wSin) * wb * 0.18;
        applyDelta("Bip01 L Forearm", setRotAxis(_qDelta, _axisX, elbExtraL));
        applyDelta("Bip01 L Hand", setRotAxis(_qDelta, _axisZ, -0.05));
      }

      // Right arm (model -X side)
      if (reachBike === "right") {
        _qDelta
          .setFromAxisAngle(_axisZ, baseDropR - 0.16)
          .multiply(setRotAxis(_qTmpA, _axisX, -0.68))
          .multiply(setRotAxis(_qTmpB, _axisY, -0.12));
        applyDelta("Bip01 R UpperArm", _qDelta);
        applyDelta("Bip01 R Forearm", setRotAxis(_qDelta, _axisX, -0.34).multiply(setRotAxis(_qTmpA, _axisZ, -0.05)));
        applyDelta("Bip01 R Hand", setRotAxis(_qDelta, _axisX, 0.10));
      } else {
        const idlePitchR = role === "master" ? -0.17 : role === "shopkeeper" ? -0.14 : -0.06;
        _qDelta
          .setFromAxisAngle(_axisZ, baseDropR - swayIdle * 0.35)
          .multiply(setRotAxis(_qTmpA, _axisX, idlePitchR + armSwingR));
        applyDelta("Bip01 R UpperArm", _qDelta);
        const elbExtraR = role === "master" ? -0.38 : role === "shopkeeper" ? -0.28 : -elbRad - Math.max(0, wSin) * wb * 0.18;
        applyDelta("Bip01 R Forearm", setRotAxis(_qDelta, _axisX, elbExtraR));
        applyDelta("Bip01 R Hand", setRotAxis(_qDelta, _axisZ, 0.05));
      }

      // Legs: opposite thigh swing, knee bend backward (+X), ankle counter-tilt
      const strideL = wb * (-wSin * 0.40);
      const strideR = wb * (wSin * 0.40);
      const kneeL = wb * (Math.max(0, wCos * 0.6 + 0.32) * 0.44 + (wSin > 0 ? wSin * 0.24 : 0));
      const kneeR = wb * (Math.max(0, -wCos * 0.6 + 0.32) * 0.44 + (wSin < 0 ? -wSin * 0.24 : 0));
      const footL = -strideL * 0.35 - kneeL * 0.45 + wb * wSin2 * 0.04;
      const footR = -strideR * 0.35 - kneeR * 0.45 - wb * wSin2 * 0.04;

      // Slight forward-swing check: rotX(-theta) swings leg forward (+Z); rotX(+theta) bends calf backward (-Z)
      applyDelta("Bip01 L Thigh", setRotAxis(_qDelta, _axisX, strideL));
      applyDelta("Bip01 L Calf", setRotAxis(_qDelta, _axisX, kneeL));
      applyDelta("Bip01 L Foot", setRotAxis(_qDelta, _axisX, footL));

      applyDelta("Bip01 R Thigh", setRotAxis(_qDelta, _axisX, strideR));
      applyDelta("Bip01 R Calf", setRotAxis(_qDelta, _axisX, kneeR));
      applyDelta("Bip01 R Foot", setRotAxis(_qDelta, _axisX, footR));

      // Head tracking toward lookTargetWorld (clamped ±35° yaw, ±16° pitch)
      let targetYaw = Math.sin(t * 0.48 + phase) * 0.09;
      let targetPitch = Math.sin(t * 0.35 + phase) * 0.025;
      if (lookTargetWorld) {
        root.updateMatrixWorld(true);
        _mInv.copy(root.matrixWorld).invert();
        _vLook.copy(lookTargetWorld).applyMatrix4(_mInv);
        const distXZ = Math.hypot(_vLook.x, _vLook.z);
        if (distXZ > 0.2 && distXZ < 8.5 && _vLook.z > -0.2) {
          const desiredYaw = Math.atan2(_vLook.x, _vLook.z);
          const maxYaw = THREE.MathUtils.degToRad(35);
          targetYaw = THREE.MathUtils.clamp(desiredYaw, -maxYaw, maxYaw);
          const dy = _vLook.y - height * 0.92;
          const maxPitch = THREE.MathUtils.degToRad(16);
          targetPitch = THREE.MathUtils.clamp(-Math.atan2(dy, distXZ), -maxPitch, maxPitch);
        }
      }
      const kLook = dt > 0 ? Math.min(dt * 4.5, 1.0) : 1.0;
      headYawCurr += (targetYaw - headYawCurr) * kLook;
      headPitchCurr += (targetPitch - headPitchCurr) * kLook;
      applyDelta("Bip01 Neck", setRotAxis(_qDelta, _axisY, headYawCurr * 0.32).multiply(setRotAxis(_qTmpA, _axisX, headPitchCurr * 0.3)));
      applyDelta("Bip01 Head", setRotAxis(_qDelta, _axisY, headYawCurr * 0.68).multiply(setRotAxis(_qTmpA, _axisX, headPitchCurr * 0.7)));
    },
  };

  handle.ready = fetchGLTF(modelUrl)
    .then((gltf) => {
      const clone = SkeletonUtils.clone(gltf.scene);
      clone.traverse((obj) => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = castShadow;
          obj.receiveShadow = receiveShadow;
          // SkinnedMesh bind-pose bounding sphere can cull animated/moved characters prematurely
          obj.frustumCulled = false;
          if (Array.isArray(obj.material)) {
            obj.material.forEach(tuneHumanMaterial);
          } else {
            tuneHumanMaterial(obj.material);
          }
        }
      });

      wrapper.add(clone);
      wrapper.updateMatrixWorld(true);

      // Measure raw bounds in model space, scale to target meters, ground feet flush at y = 0
      const rawBox = new THREE.Box3().setFromObject(clone);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const scale = rawSize.y > 0.001 ? height / rawSize.y : 1.0;
      clone.scale.setScalar(scale);
      clone.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(clone);
      clone.position.y -= scaledBox.min.y;
      baseGroundY = 0;

      // Center X from pelvis/bbox so rotations pivot cleanly over the body axis
      const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
      clone.position.x -= scaledCenter.x;
      clone.updateMatrixWorld(true);

      // Record exact rest local & wrapper-space quaternions for every Rocketbox bone
      // (normalize "_" back to " " because GLTFLoader sanitizes spaces in node names!)
      const found = {};
      const wrapperInv = wrapper.getWorldQuaternion(new THREE.Quaternion()).invert();
      const qWorld = new THREE.Quaternion();
      clone.traverse((obj) => {
        const canon = normalizeBoneName(obj.name);
        if (TRACKED_BONES.includes(canon) && !found[canon]) {
          obj.getWorldQuaternion(qWorld);
          const restWorldQuat = wrapperInv.clone().multiply(qWorld);
          found[canon] = {
            bone: obj,
            restQuat: obj.quaternion.clone(),
            restPos: obj.position.clone(),
            restWorldQuat,
            invRestWorldQuat: restWorldQuat.clone().invert(),
          };
        }
      });
      boneMap = found;
      handle.boneNames = Object.keys(found);

      // Expose direct bone proxies if anything peeks at them
      if (found["Bip01 Head"]) handle.head = found["Bip01 Head"].bone;
      if (found["Bip01 Spine"]) handle.torso = found["Bip01 Spine"].bone;

      // Auto-measure A-pose / T-pose upper arm angle so arms ALWAYS drop cleanly beside hips
      const targetHang = THREE.MathUtils.degToRad(armHangDeg);
      if (found["Bip01 L UpperArm"] && found["Bip01 L Forearm"]) {
        found["Bip01 L UpperArm"].bone.getWorldPosition(_vA);
        found["Bip01 L Forearm"].bone.getWorldPosition(_vB);
        _vB.sub(_vA);
        const angleOutL = Math.atan2(_vB.x, -_vB.y);
        baseDropL = -(angleOutL - targetHang);
      }
      if (found["Bip01 R UpperArm"] && found["Bip01 R Forearm"]) {
        found["Bip01 R UpperArm"].bone.getWorldPosition(_vA);
        found["Bip01 R Forearm"].bone.getWorldPosition(_vB);
        _vB.sub(_vA);
        const angleOutR = Math.atan2(-_vB.x, -_vB.y);
        baseDropR = angleOutR - targetHang;
      }

      root.remove(placeholder);
      root.add(wrapper);
      loaded = true;

      // Apply immediate relaxed resting pose so even frame 0 never shows A/T-pose!
      handle.update(0, 0, { walking: false, reachBike: opts.initialReachBike || false });
      return handle;
    })
    .catch(() => null);

  return handle;
}

// Convenience compatibility export in case any legacy caller imports createHumanFigure
export function createHumanFigure(opts = {}) {
  return createHumanGLB(opts.modelUrl || "/assets/models/walker_a.glb", opts);
}
