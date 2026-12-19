import * as THREE from "three";

/**
 * discKit — geometry + materials shared by every disc (created once per tier).
 * Physical materials: clear-coated print, iridescent data side, metallic edge,
 * frosted polycarbonate hub, anisotropic specular sheen, and 360° platter
 * playback progress arc (single-draw-call shader, zero GC).
 */
export const DISC = Object.freeze({ radius: 1, hole: 0.115, hub: 0.205, matrix: 0.23, thickness: 0.014 });

const kits = new Map();

export const getDiscKit = (compact = false) => {
  const tier = compact ? "compact" : "full";
  if (kits.has(tier)) return kits.get(tier);

  const { radius, hole, hub, matrix, thickness } = DISC;
  const half = thickness / 2;
  const seg = compact ? 64 : 128;
  const segSub = compact ? 48 : 96;

  const front = new THREE.RingGeometry(hole, radius, seg, 1);
  front.translate(0, 0, half);
  const back = new THREE.RingGeometry(hole, radius, seg, 1);
  back.rotateY(Math.PI);
  back.translate(0, 0, -half);
  const edge = new THREE.CylinderGeometry(radius, radius, thickness, seg, 1, true);
  edge.rotateX(Math.PI / 2);
  const inner = new THREE.CylinderGeometry(hole, hole, thickness, Math.max(32, seg / 2), 1, true);
  inner.rotateX(Math.PI / 2);
  const hubRing = new THREE.RingGeometry(hole, hub, segSub, 1);
  hubRing.translate(0, 0, half + 0.0015);
  const matrixRing = new THREE.RingGeometry(hub, matrix, segSub, 1);
  matrixRing.translate(0, 0, half + 0.001);
  const sheen = new THREE.RingGeometry(matrix, radius * 0.992, segSub, 1);
  sheen.translate(0, 0, half + 0.0022);
  const platter = new THREE.CircleGeometry(radius * 1.045, segSub);
  platter.translate(0, 0, -half - 0.045);
  const rim = new THREE.RingGeometry(radius * 1.038, radius * 1.048, seg);
  rim.translate(0, 0, -half - 0.043);
  const progressArc = new THREE.RingGeometry(radius * 1.056, radius * 1.076, seg);
  progressArc.translate(0, 0, -half - 0.04);
  const shadow = new THREE.PlaneGeometry(radius * 2.85, radius * 2.85);
  shadow.translate(0, 0, -half - 0.12);
  const hit = new THREE.CircleGeometry(radius, 32);

  const built = {
    geo: { front, back, edge, inner, hubRing, matrixRing, sheen, platter, rim, progressArc, shadow, hit },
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
        metalness: 0.05,
        roughness: 0.24,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.34,
        envMapIntensity: 1.25,
        side: THREE.DoubleSide,
      }),
      matrix: new THREE.MeshPhysicalMaterial({ color: "#dfe1e6", metalness: 0.85, roughness: 0.26, clearcoat: 0.75, envMapIntensity: 1.4, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      hit: new THREE.MeshBasicMaterial({ visible: false }),
    },
  };
  kits.set(tier, built);
  return built;
};

/** One front material per disc (its own map). */
export const makeFrontMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    metalness: 0.18,
    roughness: 0.38,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.82,
  });

/** Anisotropic optical CD specular sweep overlay (pure shader, zero textures). */
export const makeSheenMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uAngle: { value: 0 },
      uIntensity: { value: 0.08 },
      uAccent: { value: new THREE.Color("#ff7a45") },
    },
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vPos;
      uniform float uAngle;
      uniform float uIntensity;
      uniform vec3 uAccent;
      void main() {
        float ang = atan(vPos.y, vPos.x);
        float band = pow(max(0.0, cos((ang - uAngle) * 2.0)), 14.0);
        float prism = pow(max(0.0, cos((ang - uAngle + 0.28) * 2.0)), 18.0);
        float r = length(vPos);
        float radialFade = smoothstep(0.24, 0.38, r) * (1.0 - smoothstep(0.88, 1.0, r));
        vec3 col = mix(vec3(1.0), uAccent, 0.38) * band + vec3(0.75, 0.9, 1.0) * prism * 0.45;
        float alpha = (band + prism * 0.45) * radialFade * uIntensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

/** 360° playback progress arc + audio-synced subtle pulse around the focused platter. */
export const makeProgressArcMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uPulse: { value: 0 },
      uColor: { value: new THREE.Color("#ff7a45") },
    },
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vPos;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uPulse;
      uniform vec3 uColor;
      const float PI2 = 6.28318530718;
      void main() {
        // Start at 12 o'clock and sweep clockwise
        float ang = mod(1.57079632679 - atan(vPos.y, vPos.x), PI2) / PI2;
        float active = step(ang, max(0.002, uProgress));
        float headGlow = exp(-abs(ang - uProgress) * 42.0) * step(0.004, uProgress);
        float baseTrack = 0.14 + uPulse * 0.06;
        float alpha = mix(baseTrack, 0.92 + uPulse * 0.08, active) * uOpacity;
        vec3 col = mix(uColor, vec3(1.0), headGlow * 0.75);
        gl_FragColor = vec4(col, alpha + headGlow * 0.35 * uOpacity);
      }
    `,
  });
