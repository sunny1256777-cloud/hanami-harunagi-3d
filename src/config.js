// Single source of truth for Harunagi-chō (春凪町) elevations, zones, colliders, and quality presets.

export const SEA_LEVEL = -1.65;
export const RAIL_Y = 0.0;
export const PROMENADE_Y = 0.22;
export const HILL_PLAZA_Y = 4.65;
export const OVERLOOK_Y = 10.4;

export const QUALITY_PRESETS = {
  low: {
    dpr: 0.85,
    shadows: true,
    shadowSize: 1024,
    petalCount: 160,
    grassCount: 650,
    treeDetail: 0.72,
    antialias: false,
    envSize: 128,
  },
  medium: {
    dpr: 1.0,
    shadows: true,
    shadowSize: 1024,
    petalCount: 280,
    grassCount: 1200,
    treeDetail: 0.88,
    antialias: true,
    envSize: 256,
  },
  high: {
    dpr: 1.25,
    shadows: true,
    shadowSize: 2048,
    petalCount: 420,
    grassCount: 2200,
    treeDetail: 1.0,
    antialias: true,
    envSize: 256,
  },
  best: {
    dpr: Math.min(window.devicePixelRatio || 1.5, 2.0),
    shadows: true,
    shadowSize: 2048,
    petalCount: 620,
    grassCount: 3400,
    treeDetail: 1.15,
    antialias: true,
    envSize: 512,
  },
};

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Smooth height of the main road Shiomi-zaka (x in [-3.4, +3.4])
export function getRoadHeight(z) {
  if (z >= 3.2) {
    return -0.15 * smoothstep(22, 36, z);
  }
  if (z >= -3.2) return 0.0;
  if (z >= -28.0) {
    const t = (-z - 3.2) / (28.0 - 3.2);
    return HILL_PLAZA_Y * Math.pow(t, 1.08);
  }
  if (z >= -34.0) return HILL_PLAZA_Y;
  if (z >= -49.0) {
    const t = (-z - 34.0) / 15.0;
    return HILL_PLAZA_Y + (OVERLOOK_Y - HILL_PLAZA_Y) * t;
  }
  return OVERLOOK_Y;
}

// Continuous terrain height for any (x, z) in metres
export function getGroundHeight(x, z) {
  if (z > 48.5) {
    return SEA_LEVEL - 2.4;
  }
  if (z > 41.2) {
    const blend = smoothstep(41.2, 41.6, z);
    return -0.15 + (PROMENADE_Y + 0.15) * blend;
  }
  if (z >= 34.0) {
    return -0.15;
  }
  if (z >= -3.4 && z <= 3.4) {
    return 0.0;
  }

  // Exact flat pads for key buildings & yards
  // Kissa Shione (喫茶 汐音)
  if (x >= -13.2 && x <= -3.7 && z >= -17.6 && z <= -8.6) {
    return 1.65;
  }
  // Hanaharuka corner apartment (花はるか)
  if (x >= 3.6 && x <= 14.5 && z >= -13.5 && z <= -3.4) {
    return 0.45;
  }
  // Tsubame Stationery (つばめ文具)
  if (x >= 3.5 && x <= 13.0 && z >= 10.5 && z <= 22.0) {
    return -0.02;
  }
  // Hashimoto General Store (はしもと商店)
  if (x >= -14.0 && x <= -3.5 && z >= 10.5 && z <= 31.0) {
    return -0.02;
  }
  // Overlook circular granite terrace (展望台)
  if (Math.hypot(x - 0.0, z + 55.5) < 10.8) {
    return OVERLOOK_Y;
  }

  // South flat residential plane
  if (z > 3.4) {
    return -0.15 * smoothstep(22, 34, z);
  }

  const roadY = getRoadHeight(z);
  const absX = Math.abs(x);
  if (absX < 3.6 && z >= -50) {
    return roadY;
  }

  let baseHill = roadY;
  if (z < -49) {
    const back = -z - 49;
    baseHill = OVERLOOK_Y + back * 0.42 + Math.sin(x * 0.085) * 1.4 + Math.cos(z * 0.06) * 0.9;
    baseHill = Math.min(baseHill, 34.0);
  } else {
    const side = smoothstep(3.6, 20.0, absX);
    const mound = Math.sin(x * 0.09 + 1.1) * 1.2 + Math.cos(z * 0.11) * 0.7;
    baseHill = roadY + side * (1.6 + mound + Math.max(0, (-z - 10) * 0.08));
  }

  // West railway tunnel hillside mound
  if (x < -28 && z > -26 && z < 16) {
    const tx = smoothstep(-28, -50, x);
    const tz = 1.0 - smoothstep(2, 16, Math.abs(z));
    const cut = smoothstep(3.2, 7.5, Math.abs(z));
    baseHill = Math.max(baseHill, tx * tz * (5.5 + 8.5 * cut));
  }

  return baseHill;
}

// Walkable floor elevation (including pier gangway & stairs)
export function getWalkHeight(x, z) {
  if (z <= -34 && z >= -49 && Math.abs(x) <= 2.6) {
    return getRoadHeight(z);
  }
  if (x >= -19.2 && x <= -11.8 && z > 48.5 && z <= 61.5) {
    if (z <= 54.5) {
      const t = (z - 48.5) / 6.0;
      return PROMENADE_Y * (1 - t) + (-0.95) * t;
    }
    return -0.95;
  }
  return getGroundHeight(x, z);
}

// Human-friendly place name
export function getLocationName(x, z, jp = false) {
  if (x >= -12.8 && x <= -4.4 && z >= -16.8 && z <= -9.2) {
    return jp ? "喫茶 汐音" : "Kissa Shione";
  }
  if (x >= 4.0 && x <= 11.8 && z >= 11.4 && z <= 20.6) {
    return jp ? "つばめ文具" : "Tsubame Stationery";
  }
  if (z <= -48) {
    return jp ? "展望台" : "Tenbōdai overlook";
  }
  if (z <= -33) {
    return jp ? "汐見坂 石段" : "Hillside steps";
  }
  if (z <= -4) {
    return jp ? "汐見坂" : "Shiomi-zaka slope";
  }
  if (z <= 4.5) {
    return jp ? "春凪踏切" : "Harunagi crossing";
  }
  if (z >= 41) {
    return jp ? "春凪港" : "Harbour promenade";
  }
  if (z >= 33) {
    return jp ? "港の待合" : "Harbour waiting house";
  }
  if (x < -2.2 && z > 18) {
    return jp ? "はしもと商店" : "Hashimoto store";
  }
  return jp ? "春凪町 表通り" : "Harunagi main street";
}

// Quick travel spots (keys 1-6 + verification spots)
export const TELEPORT_SPOTS = [
  { id: "street", label: "Main street", pos: [0.1, 0.0, 23.0], yaw: 0.0, pitch: -0.01 },
  { id: "crossing", label: "Harunagi crossing", pos: [-0.8, 0.0, 6.2], yaw: -0.04, pitch: 0.02 },
  { id: "cafe", label: "Kissa Shione", pos: [-2.2, 1.65, -12.8], yaw: 1.56, pitch: -0.01 },
  { id: "postcard", label: "Tsubame Stationery", pos: [2.2, 0.0, 16.0], yaw: -1.57, pitch: -0.02 },
  { id: "overlook", label: "Tenbōdai overlook", pos: [0.2, 10.4, -52.2], yaw: Math.PI, pitch: -0.15 },
  { id: "harbour", label: "Harbour promenade", pos: [3.2, 0.22, 45.2], yaw: 2.02, pitch: -0.03 },
  { id: "cat", label: "Stone wall cat", pos: [-5.6, 3.3, -24.5], yaw: -0.62, pitch: -0.14 },
];

export const colliders = [];
export function addCollider(xMin, xMax, zMin, zMax, activeFn = null, tag = "") {
  colliders.push({ xMin, xMax, zMin, zMax, activeFn, tag });
}

export function resolveCollisions(pos, radius = 0.36) {
  pos.x = clamp(pos.x, -36, 36);
  if (pos.x >= -18.8 && pos.x <= -12.2 && pos.z >= 47.0) {
    pos.z = clamp(pos.z, -61.5, 60.2);
  } else {
    pos.z = clamp(pos.z, -61.5, 47.8);
  }

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.activeFn && !c.activeFn()) continue;
    const nearX = clamp(pos.x, c.xMin, c.xMax);
    const nearZ = clamp(pos.z, c.zMin, c.zMax);
    const dx = pos.x - nearX;
    const dz = pos.z - nearZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = radius - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      } else {
        const dL = Math.abs(pos.x - c.xMin);
        const dR = Math.abs(c.xMax - pos.x);
        const dT = Math.abs(pos.z - c.zMin);
        const dB = Math.abs(c.zMax - pos.z);
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) pos.x = c.xMin - radius;
        else if (m === dR) pos.x = c.xMax + radius;
        else if (m === dT) pos.z = c.zMin - radius;
        else pos.z = c.zMax + radius;
      }
    }
  }
}

export const interactables = [];
export function addInteractable(item) {
  interactables.push(item);
}

export function isOnTracks(z) {
  return z > -2.6 && z < 2.6;
}
