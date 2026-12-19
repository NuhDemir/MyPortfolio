import * as THREE from "three";

/**
 * discKit — geometry + materials shared by every disc (created once).
 * Physical materials follow the reference build: clear-coated print, an
 * iridescent data side, a metallic edge and a frosted polycarbonate hub.
 */
export const DISC = Object.freeze({ radius: 1, hole: 0.14, hub: 0.26, matrix: 0.3, thickness: 0.014 });

let kit = null;

export const getDiscKit = () => {
  if (kit) return kit;
  const { radius, hole, hub, matrix, thickness } = DISC;
  const half = thickness / 2;

  const front = new THREE.RingGeometry(hole, radius, 128, 1);
  front.translate(0, 0, half);
  const back = new THREE.RingGeometry(hole, radius, 128, 1);
  back.rotateY(Math.PI);
  back.translate(0, 0, -half);
  const edge = new THREE.CylinderGeometry(radius, radius, thickness, 128, 1, true);
  edge.rotateX(Math.PI / 2);
  const inner = new THREE.CylinderGeometry(hole, hole, thickness, 64, 1, true);
  inner.rotateX(Math.PI / 2);
  const hubRing = new THREE.RingGeometry(hole, hub, 96, 1);
  hubRing.translate(0, 0, half + 0.0015);
  const matrixRing = new THREE.RingGeometry(hub, matrix, 96, 1);
  matrixRing.translate(0, 0, half + 0.001);
  const platter = new THREE.CircleGeometry(radius * 1.16, 96);
  platter.translate(0, 0, -half - 0.05);
  const rim = new THREE.RingGeometry(radius * 1.14, radius * 1.16, 128);
  rim.translate(0, 0, -half - 0.048);
  const shadow = new THREE.PlaneGeometry(radius * 3.2, radius * 3.2);
  shadow.translate(0, 0, -half - 0.12);
  const hit = new THREE.CircleGeometry(radius, 32);

  kit = {
    geo: { front, back, edge, inner, hubRing, matrixRing, platter, rim, shadow, hit },
    mat: {
      back: new THREE.MeshPhysicalMaterial({
        color: "#c9ccd4",
        metalness: 1,
        roughness: 0.2,
        clearcoat: 0.35,
        clearcoatRoughness: 0.06,
        iridescence: 1,
        iridescenceIOR: 1.86,
        iridescenceThicknessRange: [140, 620],
        envMapIntensity: 1.5,
      }),
      edge: new THREE.MeshPhysicalMaterial({ color: "#d9dce2", metalness: 1, roughness: 0.18, clearcoat: 0.7, envMapIntensity: 1.8, side: THREE.DoubleSide }),
      hub: new THREE.MeshPhysicalMaterial({
        color: "#eef0f4",
        metalness: 0,
        roughness: 0.32,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.62,
        envMapIntensity: 1.3,
        side: THREE.DoubleSide,
      }),
      matrix: new THREE.MeshPhysicalMaterial({ color: "#dfe1e6", metalness: 0.82, roughness: 0.28, clearcoat: 0.7, envMapIntensity: 1.45, side: THREE.DoubleSide }),
      hit: new THREE.MeshBasicMaterial({ visible: false }),
    },
  };
  return kit;
};

/** One front material per disc (its own map). */
export const makeFrontMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    metalness: 0.28,
    roughness: 0.42,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.85,
  });
