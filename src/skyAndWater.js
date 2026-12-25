// Real afternoon HDRI sky IBL + crisp sky dome fallback + photoreal Seto Inland Sea GLSL ocean shader,
// hazy layered islands, textured concrete breakwater & red lighthouse beacon.
import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { SEA_LEVEL } from "./config.js";
import { makeMaterial, registerAssetPromise } from "./textures.js";

export const SUN_DIR = new THREE.Vector3(-0.56, 0.52, 0.64).normalize();

export function buildSkyAndWater(scene, renderer, envSize = 256) {
  // 1. Crisp atmospheric Sky Dome fallback (immediately active until real HDRI arrives)
  const skyGeo = new THREE.SphereGeometry(540, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = max(d.y, 0.0);

        // Cool crisp spring-after-rain Setouchi sky
        vec3 horizonCol = vec3(0.76, 0.84, 0.89);
        vec3 zenithCol = vec3(0.22, 0.44, 0.68);
        vec3 sky = mix(horizonCol, zenithCol, pow(h, 0.54));

        float haze = exp(-abs(d.y) * 10.0);
        sky = mix(sky, vec3(0.80, 0.86, 0.90), haze * 0.46);

        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        sky += vec3(1.0, 0.93, 0.80) * pow(sunAmt, 16.0) * 0.22;
        sky += vec3(1.0, 0.96, 0.88) * pow(sunAmt, 420.0) * 0.95;

        if (d.y > 0.025) {
          vec2 uv = d.xz / (d.y + 0.19) * 1.15 + vec2(uTime * 0.008, uTime * 0.003);
          float c1 = fbm(uv * 1.1);
          float c2 = fbm(uv * 2.3 + vec2(4.2, -1.7));
          float cloud = smoothstep(0.50, 0.76, c1 * 0.72 + c2 * 0.34);
          cloud *= smoothstep(0.03, 0.22, d.y);
          vec3 cloudLit = mix(vec3(0.74, 0.79, 0.84), vec3(0.96, 0.95, 0.93), smoothstep(0.45, 0.78, c1 + sunAmt * 0.22));
          sky = mix(sky, cloudLit, cloud * 0.74);
        }
        if (d.y < 0.0) {
          sky = mix(vec3(0.32, 0.46, 0.54), vec3(0.14, 0.28, 0.36), clamp(-d.y * 3.0, 0.0, 1.0));
        }
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Bake initial procedural sky into PMREM immediately so reflections work on frame 0
  const initPmrem = new THREE.PMREMGenerator(renderer);
  initPmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), skyMat.clone()));
  let activeEnvRT = initPmrem.fromScene(envScene, 0.04, 0.1, 100);
  scene.environment = activeEnvRT.texture;
  scene.environmentIntensity = 0.72;
  initPmrem.dispose();

  // Optional sky_panorama.jpg equirectangular fallback while HDR downloads
  const panoLoader = new THREE.TextureLoader();
  let hdrLoaded = false;
  const panoPromise = new Promise((resolve) => {
    panoLoader.load(
      "/assets/textures/sky_panorama.jpg",
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.mapping = THREE.EquirectangularReflectionMapping;
        if (!hdrLoaded) {
          scene.background = tex;
          if ("backgroundIntensity" in scene) scene.backgroundIntensity = 0.82;
          skyMesh.visible = false;
        }
        resolve(true);
      },
      undefined,
      () => resolve(false)
    );
  });
  registerAssetPromise(panoPromise);

  // Real HDRI sky via RGBELoader -> PMREMGenerator for accurate wet puddle, rail & glass IBL!
  const rgbeLoader = new RGBELoader();
  rgbeLoader.setDataType(THREE.HalfFloatType);
  const hdrPromise = new Promise((resolve) => {
    rgbeLoader.load(
      "/assets/hdri/afternoon_sky.hdr",
      (hdrTex) => {
        hdrLoaded = true;
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;

        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const nextRT = pmrem.fromEquirectangular(hdrTex);
        if (activeEnvRT) activeEnvRT.dispose();
        activeEnvRT = nextRT;
        scene.environment = activeEnvRT.texture;
        scene.environmentIntensity = 0.76;

        // Use real HDR sky background at crisp natural exposure (no blown-out white)
        scene.background = hdrTex;
        if ("backgroundIntensity" in scene) scene.backgroundIntensity = 0.74;
        if ("backgroundRotation" in scene) scene.backgroundRotation.set(0, 1.1, 0);
        if ("environmentRotation" in scene) scene.environmentRotation.set(0, 1.1, 0);
        skyMesh.visible = false;

        pmrem.dispose();
        resolve(true);
      },
      undefined,
      () => resolve(false)
    );
  });
  registerAssetPromise(hdrPromise);

  // 2. Photorealistic Seto Inland Sea Ocean Shader (deep Setouchi emerald-blue absorption, crisp Fresnel & glitter)
  const waterGeo = new THREE.PlaneGeometry(1100, 720, 64, 42);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
      uFogColor: { value: new THREE.Color("#c6d4dd") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.085 + uTime * 0.95) * 0.055
                + cos(p.z * 0.14 + uTime * 0.82) * 0.045
                + sin((p.x - p.z) * 0.27 - uTime * 1.25) * 0.022;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      varying vec3 vWorldPos;
      varying float vWave;

      float waveN(vec2 p) {
        float h = 0.0;
        h += sin(p.x * 1.8 + uTime * 1.05) * cos(p.y * 1.4 - uTime * 0.78) * 0.42;
        h += sin(p.x * 3.6 - p.y * 2.9 + uTime * 1.45) * 0.26;
        h += cos(p.x * 7.4 + p.y * 6.3 - uTime * 1.95) * 0.18;
        h += sin(p.x * 14.5 - p.y * 11.2 + uTime * 2.4) * 0.10;
        h += cos(p.x * 26.0 + p.y * 22.0 - uTime * 2.9) * 0.05;
        return h;
      }

      void main() {
        vec2 uv = vWorldPos.xz * 0.28;
        float e = 0.16;
        float hC = waveN(uv);
        float hX = waveN(uv + vec2(e, 0.0));
        float hZ = waveN(uv + vec2(0.0, e));
        vec3 N = normalize(vec3((hC - hX) * 0.36, 1.0, (hC - hZ) * 0.36));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Accurate Schlick Fresnel for seawater (F0 = 0.02)
        float ndv = max(dot(N, V), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 4.5);

        float shoreDist = max(vWorldPos.z - 48.5, 0.0);
        // Deep realistic Setouchi emerald-slate water absorption
        vec3 shallowCol = vec3(0.07, 0.28, 0.31);
        vec3 midCol = vec3(0.05, 0.21, 0.27);
        vec3 deepCol = vec3(0.06, 0.16, 0.24);
        vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.0, 14.0, shoreDist));
        waterCol = mix(waterCol, deepCol, smoothstep(14.0, 95.0, shoreDist));

        // Darker reflection under seawall overhang / pier shadow feel
        float wallShadow = smoothstep(0.0, 5.2, shoreDist);
        waterCol *= mix(0.62, 1.0, wallShadow);

        // Crisp sky bounce reflection modulated by wave slope & view angle
        vec3 R = reflect(-V, N);
        float rUp = max(R.y, 0.0);
        vec3 reflCol = mix(vec3(0.72, 0.80, 0.85), vec3(0.30, 0.50, 0.70), pow(rUp, 0.55));
        float sunRefl = pow(max(dot(R, L), 0.0), 18.0);
        reflCol += vec3(1.0, 0.93, 0.80) * sunRefl * 0.16;

        vec3 col = mix(waterCol, reflCol, clamp(fresnel * 0.88 + 0.08, 0.0, 0.92));

        // Tight dual-lobe Seto Inland Sea afternoon sun glitter
        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0);
        float glitterTight = pow(ndh, 320.0) * 1.45;
        float glitterBroad = pow(ndh, 52.0) * 0.14;
        col += vec3(1.0, 0.96, 0.86) * (glitterTight + glitterBroad);

        // Delicate broken foam ribbon lapping seawall concrete
        float foamNoise = 0.5 + 0.5 * sin(vWorldPos.x * 0.85 + uTime * 1.8) * cos(vWorldPos.x * 1.9 - uTime * 1.3);
        float foamBand = (1.0 - smoothstep(0.0, 1.45, shoreDist)) * smoothstep(0.28, 0.85, foamNoise);
        float foamEdge = (1.0 - smoothstep(0.0, 0.28, shoreDist)) * 0.65;
        float foam = clamp(foamBand * 0.52 + foamEdge, 0.0, 0.68);
        col = mix(col, vec3(0.84, 0.89, 0.90), foam);

        // Subtle atmospheric aerial perspective blending smoothly to sea horizon
        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * 0.0042, 1.38));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.95));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, SEA_LEVEL, 48.5 + 360);
  scene.add(waterMesh);

  // 3. Distant Seto Inland Sea Islands (authentic hazy olive-slate layered silhouettes like Onomichi!)
  const islandGroup = new THREE.Group();
  const islandDefs = [
    { x: -165, z: 320, r: 95, h: 32, col: "#647a74" },
    { x: -45, z: 225, r: 22, h: 9.5, col: "#4c665a" },
    { x: 105, z: 340, r: 118, h: 40, col: "#687f7c" },
    { x: 255, z: 280, r: 85, h: 28, col: "#627876" },
    { x: -290, z: 270, r: 105, h: 36, col: "#6a807e" },
  ];
  islandDefs.forEach((d) => {
    const geo = new THREE.ConeGeometry(d.r, d.h, 22, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      if (y > -d.h * 0.45) {
        const bump = Math.sin(x * 0.07) * Math.cos(z * 0.07) * 0.2;
        pos.setY(i, y + bump * d.h);
      }
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: d.col,
      roughness: 0.96,
      metalness: 0.0,
      fog: true,
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(1.45, 1.0, 0.8);
    m.position.set(d.x, SEA_LEVEL + d.h * 0.36, d.z);
    islandGroup.add(m);
  });
  scene.add(islandGroup);

  // 4. Long Textured Concrete Harbour Breakwater + Red Lighthouse Beacon
  const bwMat = makeMaterial("concrete", 14, 1.2, { roughness: 0.9, bumpScale: 0.03 });
  const bw = new THREE.Mesh(new THREE.BoxGeometry(108, 2.2, 4.2), bwMat);
  bw.position.set(14, SEA_LEVEL + 0.65, 128);
  bw.receiveShadow = true;
  scene.add(bw);
  const bwCap = new THREE.Mesh(
    new THREE.BoxGeometry(108.4, 0.45, 4.6),
    makeMaterial("concrete", 16, 0.6, { color: "#b6b4ad", roughness: 0.88 })
  );
  bwCap.position.set(14, SEA_LEVEL + 1.8, 128);
  scene.add(bwCap);
  const lhBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.25, 6.2, 16),
    new THREE.MeshStandardMaterial({ color: "#b03d31", roughness: 0.62, metalness: 0.08 })
  );
  lhBase.position.set(-37, SEA_LEVEL + 4.9, 128);
  const lhTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: "#edeae2", roughness: 0.52 })
  );
  lhTop.position.set(-37, SEA_LEVEL + 8.3, 128);
  const lhLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 10, 10),
    new THREE.MeshBasicMaterial({ color: "#fff0b8" })
  );
  lhLamp.position.set(-37, SEA_LEVEL + 9.1, 128);
  scene.add(lhBase, lhTop, lhLamp);

  return {
    update(t, fogEnabled = true) {
      skyMat.uniforms.uTime.value = t;
      waterMat.uniforms.uTime.value = t;
      waterMat.uniforms.uFogColor.value.set(fogEnabled ? "#c6d4dd" : "#adc7dc");
    },
  };
}
