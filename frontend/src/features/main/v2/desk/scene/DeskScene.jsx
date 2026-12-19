import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, N8AO, Bloom, Vignette, SMAA } from "@react-three/postprocessing";
import { beatEnvelope } from "../../../v3/scene/sceneContext.js";
import { VIEWS, SCREEN, PLACE, DESK, displayLift } from "../layout.js";
import { useScreenTune } from "../screenTune.js";
import Corner from "./Corner.jsx";
import Models from "./Models.jsx";
import Devices from "./Devices.jsx";
import { BaseLights, AccentLights } from "./Lights.jsx";
import Space from "./Space.jsx";
import Art from "./Art.jsx";
import Books from "./Books.jsx";

/** Synthetic beat (SoundCloud's iframe can't be analysed cross-origin). */
const BeatClock = ({ live }) => {
  useFrame((s) => { live.current.beat = live.current.isPlaying ? beatEnvelope(s.clock.elapsedTime) : 0; }, -1);
  return null;
};

/**
 * Screen stop is computed, not hard-coded: frame the whole display (bezel +
 * chin) so it fills ~60 % of the view height (or ~85 % of the width on narrow
 * screens) and sits centred in the free band between the navbar (top) and the
 * segmented control + dock (bottom).
 */
const FOV = 30;
const BODY_H = SCREEN.h + 0.12;
const BODY_W = SCREEN.w + 0.03;
const SAFE_TOP = 76; // px: home bar (top)
const SAFE_BOTTOM = 120; // px: player dock

const screenPose = (screenY, width, height) => {
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const aspect = width / Math.max(1, height);
  const usable = Math.max(0.35, (height - SAFE_TOP - SAFE_BOTTOM) / height);
  const byHeight = BODY_H / (2 * tan * usable * 0.92);
  const byWidth = BODY_W / (2 * tan * aspect * 0.85);
  const d = Math.max(byHeight, byWidth);
  // Shift the body centre to the middle of the safe band.
  const bandCentrePx = (SAFE_TOP + (height - SAFE_BOTTOM)) / 2;
  const offsetWorld = ((height / 2 - bandCentrePx) / height) * (2 * tan * d);
  const cy = DESK.top + 0.09 + BODY_H / 2 + 0.01 + screenY; // body centre
  const z = PLACE.imac.pos[2] - 0.005;
  const x = PLACE.imac.pos[0];
  const y = cy - offsetWorld;
  return { position: [x, y, z + d], target: [x, y, z] };
};

/** Camera stops with camera-controls' critically damped transitions. */
const Rig = ({ view, reduced, onUserMove }) => {
  const ref = useRef();
  const first = useRef(true);
  const lift = displayLift(useScreenTune());
  const { size } = useThree();
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let v = view === "screen" ? screenPose(lift, size.width, size.height) : VIEWS[view] || VIEWS.overview;
    // Responsive: pull back on narrow/portrait viewports so the subject stays in frame
    const aspect = size.width / Math.max(1, size.height);
    if (view !== "screen" && aspect < 1.45) {
      const k = Math.min(2.1, (1.45 / aspect) ** 0.85);
      v = {
        target: v.target,
        position: v.position.map((p, i) => v.target[i] + (p - v.target[i]) * k),
      };
    }
    if (first.current) {
      // Intro: start wide and high, then glide in.
      first.current = false;
      c.setLookAt(6.2, 4.6, 6.0, ...VIEWS.overview.target, false);
    }
    c.setLookAt(...v.position, ...v.target, !reduced);
  }, [view, reduced, lift, size.width, size.height]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      enabled={view !== "screen"} // screen view = locked, fixed framing
      smoothTime={reduced ? 0.01 : 0.55}
      minDistance={0.45}
      maxDistance={9}
      minPolarAngle={0.35}
      maxPolarAngle={1.45}
      minAzimuthAngle={-0.15}
      maxAzimuthAngle={Math.PI / 2 + 0.1}
      dollySpeed={0.5}
      truckSpeed={0}
      onStart={onUserMove}
    />
  );
};

const SceneContent = ({ night, accent, view, reduced, live, onUserMove, quality, library, trackTitle, ...devices }) => (
  <>
    <color attach="background" args={["#03040a"]} />
    <Space accent={accent} night={night} reduced={reduced} />
    <BeatClock live={live} />
    <Rig view={view} reduced={reduced} onUserMove={onUserMove} />

    <BaseLights night={night} />
    <AccentLights accent={accent} night={night} live={live} />

    <Suspense fallback={null}>
      <Corner night={night} />
      <Models view={view} reduced={reduced} />
      <Books books={library.books} activeKey={library.activeKey} onActivate={library.onActivate} onOpen={library.onOpen} />
      <Art artworkUrl={devices.artworkUrl} title={trackTitle} />
    </Suspense>
    <Devices accent={accent} live={live} view={view} {...devices} />

    <EffectComposer multisampling={0} enableNormalPass={false}>
      {quality === "high" && <N8AO aoRadius={0.35} intensity={2.4} distanceFalloff={0.5} halfRes quality="medium" />}
      <Bloom luminanceThreshold={1} intensity={night ? 0.55 : 0.3} mipmapBlur radius={0.6} />
      <Vignette offset={0.3} darkness={night ? 0.55 : 0.32} />
      <SMAA />
    </EffectComposer>
  </>
);

const DeskScene = ({ active = true, ...props }) => {
  const [dpr, setDpr] = useState(1.5);
  const [quality, setQuality] = useState("high");
  return (
    <Canvas
      className="dk-canvas"
      shadows="soft"
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ fov: FOV, near: 0.05, far: 60, position: [6.2, 4.6, 6.0] }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: props.night ? 1.1 : 1.0 }}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute("role", "img");
        gl.domElement.setAttribute("aria-label", "Nuh Demir'in çalışma köşesi: masa, iMac tarzı bilgisayar, pikap, kahve kupası, raf ve bitki; şarkı kapağının renginde ortam ışıkları");
      }}
    >
      <PerformanceMonitor
        onDecline={() => { setDpr(1); setQuality("low"); }}
        onIncline={() => { setDpr(1.5); setQuality("high"); }}
        flipflops={3}
        onFallback={() => { setDpr(1); setQuality("low"); }}
      />
      <SceneContent quality={quality} {...props} />
    </Canvas>
  );
};

export default DeskScene;
