import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Turntable } from "../../../room/scene/furniture/Console.jsx";
import { useSvgTexture } from "../../../v3/scene/svgTextures.js";
import { fabric } from "../../../room/scene/materials.js";
import { PLACE, SCREEN, displayLift } from "../layout.js";
import { useScreenTune } from "../screenTune.js";
import { screenOverlay } from "../screenOverlay.js";

const ALU = { color: "#d7d9de", metalness: 0.85, roughness: 0.32 };
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/* ── iMac-style all-in-one with live HTML on the panel ──────────────────── */
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Static stand-in for the screen when the camera isn't facing it (music app look). */
const screenSVG = (accent, tracks, index, w, h) => {
  const rows = (tracks.length ? tracks : [{ title: "SoundCloud listem" }]).slice(0, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}"/><stop offset=".55" stop-color="#121212"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="#000"/>
    <rect x="8" y="8" width="170" height="${h - 76}" rx="8" fill="#121212"/>
    <rect x="186" y="8" width="${w - 194}" height="${h - 76}" rx="8" fill="url(#g)"/>
    <rect x="206" y="28" width="110" height="110" rx="6" fill="rgba(0,0,0,.35)"/>
    <text x="332" y="104" font-family="-apple-system,Segoe UI,sans-serif" font-size="30" font-weight="800" fill="#fff">Nuh Demir · SoundCloud</text>
    ${rows.map((t, i) => `<text x="206" y="${178 + i * 30}" font-family="-apple-system,Segoe UI,sans-serif" font-size="15" font-weight="${i === index ? 700 : 500}" fill="${i === index ? accent : "#e8e8e8"}">${i + 1}   ${esc(t.title || "").slice(0, 44)}</text>`).join("")}
    <rect x="0" y="${h - 62}" width="${w}" height="62" fill="#000"/>
    <rect x="${w / 2 - 120}" y="${h - 22}" width="240" height="4" rx="2" fill="#4d4d4d"/>
  </svg>`;
};

/**
 * Projects the glass rectangle to canvas pixels every frame and positions the
 * DOM overlay (MusicApp) exactly on top of it. No CSS-3D → browser-independent.
 */
const _c = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const ScreenProjector = ({ glass, active }) => {
  useFrame(({ camera, size }) => {
    const el = screenOverlay.el;
    const m = glass.current;
    if (!el || !m) return;
    if (!active) { el.style.visibility = "hidden"; return; }
    const hw = SCREEN.w / 2;
    const hh = SCREEN.h / 2;
    _c[0].set(-hw, hh, 0.001); _c[1].set(hw, hh, 0.001); _c[2].set(hw, -hh, 0.001); _c[3].set(-hw, -hh, 0.001);
    let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
    for (const v of _c) {
      m.localToWorld(v).project(camera);
      const x = (v.x + 1) / 2 * size.width;
      const y = (1 - v.y) / 2 * size.height;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const w = maxX - minX;
    el.style.visibility = "visible";
    el.style.transform = `translate3d(${minX}px, ${minY}px, 0)`;
    el.style.width = `${w}px`;
    el.style.height = `${maxY - minY}px`;
    if (screenOverlay.inner && screenOverlay.designWidth) {
      screenOverlay.inner.style.transform = `scale(${w / screenOverlay.designWidth})`;
    }
  });
  return null;
};

const IMac = ({ accent, screenProps, onFocus, live: showLive }) => {
  const glow = useRef();
  const W = SCREEN.w + 0.03;
  const H = SCREEN.h + 0.12;
  const pxH = Math.round((SCREEN.px * SCREEN.h) / SCREEN.w);
  const tune = useScreenTune();
  const lift = displayLift(tune);
  const glass = useRef();
  const standH = 0.17 + lift; // stand grows with the lifted display

  const { music } = screenProps;
  const still = useSvgTexture(screenSVG(accent, music.tracks, music.index, SCREEN.px, pxH), SCREEN.px, pxH);

  return (
    <group
      position={PLACE.imac.pos}
      onClick={(e) => { e.stopPropagation(); onFocus?.(); }}
      onDoubleClick={(e) => { e.stopPropagation(); screenProps.onDoubleClick?.(); }}
    >
      {/* Foot + bent stand */}
      <RoundedBox args={[0.15, 0.008, 0.16]} radius={0.004} position={[0, 0.004, 0.02]} castShadow receiveShadow>
        <meshStandardMaterial {...ALU} />
      </RoundedBox>
      <RoundedBox args={[0.13, standH, 0.008]} radius={0.004} position={[0, 0.005 + standH / 2, -0.03]} rotation={[-0.18, 0, 0]} castShadow>
        <meshStandardMaterial {...ALU} />
      </RoundedBox>
      {/* Body: thin slab, coloured back + chin, white bezel */}
      <group position={[0, 0.09 + H / 2 + 0.01 + lift, -0.005]}>
        <RoundedBox args={[W, H, 0.012]} radius={0.01} smoothness={4} castShadow>
          <meshStandardMaterial color="#c9d6e3" metalness={0.6} roughness={0.35} />
        </RoundedBox>
        <mesh position={[0, 0.03, 0.0062]}>
          <planeGeometry args={[W - 0.004, H - 0.064]} />
          <meshStandardMaterial color="#f4f5f7" roughness={0.3} />
        </mesh>
        {/* Panel: black glass under the HTML */}
        <mesh ref={glass} position={[0, 0.03, 0.0065]}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
          <meshStandardMaterial ref={glow} color="#000" emissive="#ffffff" emissiveMap={still} emissiveIntensity={showLive ? 0.05 : 0.9} map={still} roughness={0.15} metalness={0.1} toneMapped={false} />
        </mesh>
        <ScreenProjector glass={glass} active={showLive} />
      </group>
    </group>
  );
};

/* ── Magic-style keyboard + mouse ───────────────────────────────────────── */
const Keyboard = () => {
  const keys = useMemo(() => {
    const out = [];
    for (let r = 0; r < 5; r += 1) for (let c = 0; c < 14; c += 1) out.push([(c - 6.5) * 0.0195, (r - 2) * 0.019]);
    return out;
  }, []);
  return (
    <group position={PLACE.keyboard.pos} rotation={[0, 0, 0]}>
      <RoundedBox args={[0.285, 0.008, 0.115]} radius={0.004} position={[0, 0.004, 0]} rotation={[0.03, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...ALU} />
      </RoundedBox>
      <instancedMesh args={[null, null, keys.length]} position={[0, 0.0095, 0]} ref={(m) => {
        if (!m) return;
        const o = new THREE.Object3D();
        keys.forEach(([x, z], i) => { o.position.set(x, 0, z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.instanceMatrix.needsUpdate = true;
      }}>
        <boxGeometry args={[0.0165, 0.003, 0.016]} />
        <meshStandardMaterial color="#f7f7f8" roughness={0.45} />
      </instancedMesh>
    </group>
  );
};

const Mouse = () => (
  <mesh position={[PLACE.mouse.pos[0], PLACE.mouse.pos[1] + 0.011, PLACE.mouse.pos[2]]} scale={[0.032, 0.012, 0.058]} castShadow>
    <sphereGeometry args={[1, 24, 16]} />
    <meshStandardMaterial color="#f5f5f7" roughness={0.25} />
  </mesh>
);

/* ── HomePod-mini-like speakers: top glows with the accent on the beat ──── */
const Speaker = ({ pos, live, accent }) => {
  const top = useRef();
  const fab = useMemo(() => fabric("#4a4c52", 9), []);
  useFrame((_, dt) => {
    const { isPlaying, beat, reduced } = live.current;
    const target = isPlaying ? 0.6 + (reduced ? 0 : beat * 1.6) : 0.05;
    top.current.emissiveIntensity += (target - top.current.emissiveIntensity) * damp(12, dt);
    top.current.emissive.set(accent);
  });
  return (
    <group position={pos}>
      <mesh position={[0, 0.045, 0]} scale={[1, 0.86, 1]} castShadow>
        <sphereGeometry args={[0.05, 32, 20]} />
        <meshStandardMaterial map={fab} color="#5a5c63" roughness={1} />
      </mesh>
      <mesh position={[0, 0.087, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.026, 32]} />
        <meshStandardMaterial ref={top} color="#202125" emissive={accent} emissiveIntensity={0.05} roughness={0.3} toneMapped={false} />
      </mesh>
    </group>
  );
};

/* ── Ceramic mug with rising steam ──────────────────────────────────────── */
const Mug = ({ live }) => {
  const steam = useRef([]);
  const geos = useMemo(() => [0, 2.1].map((o) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    Array.from({ length: 6 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.3 + o) * 0.008, i * 0.018, Math.cos(i + o) * 0.005)),
  ), 20, 0.0016, 5)), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    steam.current.forEach((s, i) => {
      if (!s) return;
      const c = live.current.reduced ? 0.5 : (t * 0.35 + i * 0.5) % 1;
      s.position.y = 0.1 + c * 0.05;
      s.material.opacity = Math.sin(c * Math.PI) * 0.35;
    });
  });
  return (
    <group position={PLACE.mug.pos}>
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.04, 0.036, 0.09, 32]} />
        <meshStandardMaterial color="#f2efe9" roughness={0.25} />
      </mesh>
      <mesh position={[0.045, 0.048, 0]} castShadow>
        <torusGeometry args={[0.02, 0.006, 10, 20]} />
        <meshStandardMaterial color="#f2efe9" roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.035, 24]} />
        <meshStandardMaterial color="#3d2618" roughness={0.15} />
      </mesh>
      {geos.map((g, i) => (
        <mesh key={i} ref={(n) => { steam.current[i] = n; }} geometry={g} position={[i ? 0.012 : -0.01, 0.1, 0]}>
          <meshBasicMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

const Devices = ({ accent, live, view, commands, artworkUrl, trackCount, screenProps, onFocusScreen, onFocusTurntable }) => (
  <group>
    <IMac accent={accent} screenProps={screenProps} onFocus={onFocusScreen} live={view === "screen"} />
    <Keyboard />
    <Mouse />
    <Mug live={live} />
    <Speaker pos={PLACE.speakerL.pos} live={live} accent={accent} />
    <Speaker pos={PLACE.speakerR.pos} live={live} accent={accent} />
    <group position={PLACE.turntable.pos} rotation={[0, -0.25, 0]} onClick={(e) => { e.stopPropagation(); onFocusTurntable?.(); }}>
      <Turntable live={live} commands={commands} artworkUrl={artworkUrl} trackCount={trackCount} />
    </group>
  </group>
);

export default Devices;
