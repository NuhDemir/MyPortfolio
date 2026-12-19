import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { beatEnvelope } from "../../v3/scene/sceneContext.js";
import { roomActions, useRoomStore } from "../application/roomStore.js";
import Interactable from "./Interactable.jsx";
import Shell from "./Shell.jsx";
import Lighting from "./Lighting.jsx";
import Effects from "./Effects.jsx";
import CameraRig from "./CameraRig.jsx";
import Player from "./player/Player.jsx";
import Desk from "./furniture/Desk.jsx";
import Console from "./furniture/Console.jsx";
import Bookshelf from "./furniture/Bookshelf.jsx";
import Piano from "./furniture/Piano.jsx";
import { Corkboard, Mailbox, Armchair, FloorLamp, SideTable, Plant } from "./furniture/WallPieces.jsx";
import { fabric, rug } from "./materials.js";
import { PLACEMENTS } from "../domain/layout.js";
import { SunShaft, Dust, Curtains, WallClock } from "./Atmosphere.jsx";
import Cat from "./Cat.jsx";

/** Synthetic beat (the SoundCloud iframe can't be analysed cross-origin). */
const BeatClock = ({ live }) => {
  useFrame((state) => {
    live.current.beat = live.current.isPlaying ? beatEnvelope(state.clock.elapsedTime) : 0;
  }, -1);
  return null;
};

/** Signals the HUD loader once shaders are compiled and a frame is on screen. */
const ReadySignal = () => {
  const sent = useRef(0);
  useFrame(() => {
    sent.current += 1;
    if (sent.current === 3) roomActions.sceneReady();
  });
  return null;
};

const Rug = () => {
  const map = useMemo(rug, []);
  const { pos, size } = PLACEMENTS.rug;
  return (
    <mesh position={[pos[0], 0.004, pos[2]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
};

const RoomContent = ({ night, reduced, live, commands, artworkUrl, trackCount, projects, posts, onToggleTheme }) => {
  const quality = useRoomStore((s) => s.quality);
  const chairFabric = useMemo(() => fabric("#cfd3c8", 5), []);

  return (
    <>
      <color attach="background" args={[night ? "#24202b" : "#f1e8d6"]} />
      <BeatClock live={live} />
      <ReadySignal />
      <fog attach="fog" args={[night ? "#24202b" : "#f1e8d6", 14, 30]} />
      <CameraRig live={live} />
      <Lighting night={night} />

      <Shell night={night} />
      <Rug />

      <Interactable id="projects">
        <Desk projects={projects} night={night} onToggleTheme={onToggleTheme} />
      </Interactable>
      <Interactable id="music">
        <Console live={live} commands={commands} artworkUrl={artworkUrl} trackCount={trackCount} />
      </Interactable>
      <Interactable id="about"><Corkboard /></Interactable>
      <Interactable id="piano"><Piano /></Interactable>
      <Interactable id="blog"><Bookshelf posts={posts} /></Interactable>
      <Interactable id="contact"><Mailbox /></Interactable>

      <Curtains live={live} />
      <WallClock />
      <SunShaft night={night} />
      <Dust night={night} live={live} />
      <Cat live={live} />

      <Armchair fabricMap={chairFabric} />
      <FloorLamp night={night} />
      <SideTable />
      <Plant />

      <Player live={live} />
      <Effects quality={quality} night={night} reduced={reduced} />
    </>
  );
};

const RoomCanvas = ({ active = true, ...props }) => {
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      className="rm-canvas"
      shadows="soft"
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 36, near: 0.05, far: 60, position: [5, 5, 8] }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: props.night ? 1.05 : 1 }}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute("role", "img");
        gl.domElement.setAttribute("aria-label", "Nuh Demir'in 3D çalışma odası: pikaplı konsol, masa ve bilgisayar, kitaplık, piyano, mantar pano ve posta kutusu");
      }}
    >
      <PerformanceMonitor
        onDecline={() => { setDpr(1); roomActions.setQuality("low"); }}
        onIncline={() => { setDpr(1.5); roomActions.setQuality("high"); }}
        flipflops={3}
        onFallback={() => { setDpr(1); roomActions.setQuality("low"); }}
      />
      <RoomContent {...props} />
    </Canvas>
  );
};

export default RoomCanvas;
