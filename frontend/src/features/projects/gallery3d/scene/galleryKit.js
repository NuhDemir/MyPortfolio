import * as THREE from "three";
import { CARD } from "../domain/galleryLayout.js";

/**
 * galleryKit — photorealistic Diasec Architectural Glass Monolith hardware.
 *
 * Real Diasec museum mount construction (NO black iPad bezel, NO wireframes):
 *   1. Brushed CNC anodized titanium-aluminum sub-frame recessed *behind* the
 *      print with a procedural brushed-metal bump/roughness map.
 *   2. Full-bleed edge-to-edge 16:10 archival print core mounted flush.
 *   3. Physical 3D beveled crystal acrylic block (`ExtrudeGeometry`) sitting
 *      in front of the print — catches crisp studio highlights along its
 *      polished chamfered edges as the plate glides, tilts, or flips 180°.
 *   4. Four machined aluminum corner mounting bosses on the rear dossier plate.
 *   5. Soft radial contact-shadow plane & gallery floor spotlight pool.
 */

const roundedRectShape = (w, h, r) => {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw, hh);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
};

const createBrushedMetalMap = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 1) {
    const shade = 116 + Math.round((Math.sin(y * 1.7) * 0.5 + (Math.random() - 0.5)) * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
};

const createShadowMap = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(128, 64, 6, 128, 64, 122);
  g.addColorStop(0, "rgba(0, 0, 0, 0.56)");
  g.addColorStop(0.42, "rgba(0, 0, 0, 0.24)");
  g.addColorStop(0.78, "rgba(0, 0, 0, 0.05)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
};

const createSpotPoolMap = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, "rgba(255, 255, 255, 0.34)");
  g.addColorStop(0.48, "rgba(255, 255, 255, 0.11)");
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
};

let kit = null;

export const getGalleryKit = () => {
  if (kit) return kit;

  const { width, height, radius } = CARD;
  const metalMap = createBrushedMetalMap();
  const shadowMap = createShadowMap();
  const spotPoolMap = createSpotPoolMap();

  // 1. Rear CNC brushed anodized titanium sub-frame (spans z: -0.056 .. 0.000 when placed at -0.028)
  const subBevel = 0.008;
  const chassisShape = roundedRectShape(width - 0.036, height - 0.036, Math.max(0.02, radius - 0.01));
  const chassis = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: subBevel,
    bevelThickness: subBevel,
    curveSegments: 14,
  });
  chassis.center();

  // 2. Physical 3D beveled crystal acrylic block sitting cleanly in front of the print
  //    (total thickness = 0.018 + 2*0.008 = 0.034; placed at z = +0.024 → spans +0.007 .. +0.041)
  const acrylicShape = roundedRectShape(width, height, radius);
  const acrylicSlab = new THREE.ExtrudeGeometry(acrylicShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.01,
    bevelThickness: 0.008,
    curveSegments: 16,
  });
  acrylicSlab.center();

  // 3. Full-bleed edge-to-edge archival print core
  const frontArt = new THREE.PlaneGeometry(width - 0.018, height - 0.018, 1, 1);

  // 4. Back laser-engraved architectural dossier plate (facing -Z)
  const backPlate = new THREE.PlaneGeometry(width - 0.072, height - 0.072, 1, 1);
  backPlate.rotateY(Math.PI);

  // 5. Four machined aluminum rear wall-mount bosses
  const bossGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.016, 18);
  bossGeo.rotateX(Math.PI / 2);

  // 6. Grounded radial contact shadow beneath each monolith
  const shadowGeo = new THREE.PlaneGeometry(width * 1.28, 1.05);
  shadowGeo.rotateX(-Math.PI / 2);

  // 7. Gallery floor spotlight pool
  const spotPoolGeo = new THREE.PlaneGeometry(11.5, 6.8);
  spotPoolGeo.rotateX(-Math.PI / 2);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2b2e35"),
    metalness: 0.88,
    roughness: 0.34,
    roughnessMap: metalMap,
    bumpMap: metalMap,
    bumpScale: 0.0025,
    envMapIntensity: 1.35,
  });

  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#f8fbff"),
    transparent: true,
    opacity: 0.1,
    roughness: 0.04,
    metalness: 0.02,
    ior: 1.49,
    reflectivity: 0.96,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.9,
    depthWrite: false,
  });

  const bossMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#a2a8b4"),
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.5,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });

  kit = {
    chassis,
    acrylicSlab,
    frontArt,
    backPlate,
    bossGeo,
    shadowGeo,
    spotPoolGeo,
    chassisMat,
    acrylicMat,
    bossMat,
    shadowMat,
    spotPoolMap,
    metalMap,
  };
  return kit;
};
