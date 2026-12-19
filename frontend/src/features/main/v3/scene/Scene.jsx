import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, PerformanceMonitor } from "@react-three/drei";
import Room from "./Room.jsx";
import { PALETTES, PaletteProvider } from "./toon.jsx";
import { SceneContext, beatEnvelope, damp } from "./sceneContext.js";
import Turntable from "./Turntable.jsx";
import { Desk, Speaker, Crate, Plant, Mug, Headphones, Lamp, Notes } from "./Diorama.jsx";
import { BoxIcon, PencilIcon, SmileIcon, MailIcon, CrateIcon } from "../icons/DoodleIcons.jsx";

const TURNTABLE_POS = [0.2, 0, 0.2];
const LOOK_AT = new THREE.Vector3(0, 0.2, 0);
const CAM_DIR = new THREE.Vector3(6.4, 5.6, 8.4).normalize();
const INTRO_SECONDS = 1.6;

/* ── Beat clock (runs first every frame) ────────────────────────────────── */
const BeatClock = ({ live }) => {
  useFrame((state, dt) => {
    const l = live.current;
    l.beat = l.isPlaying ? beatEnvelope(state.clock.elapsedTime) : 0;
    l.energy += ((l.isPlaying ? 1 : 0) - l.energy) * damp(2, dt);
  }, -1);
  return null;
};

/* ── Camera: responsive distance + intro dolly ──────────────────────────── */
const CameraRig = ({ live }) => {
  const { camera, size } = useThree();
  const intro = useRef(live.current.reduced ? 1 : 0);

  useFrame((_, dt) => {
    if (live.current.skipIntro) intro.current = 1;
    intro.current = Math.min(1, intro.current + dt / INTRO_SECONDS);
    const e = 1 - (1 - intro.current) ** 3; // easeOutCubic

    const { width: w, height: h } = size;
    const aspect = w / Math.max(1, h);
    const wide = aspect >= 1.1 && w > 900; // mirrors the CSS card breakpoint
    const base = wide ? 13 * Math.max(1, (1.5 / aspect) ** 0.5) : 13 * (1.1 / aspect) ** 0.6;
    const dist = base * (1 + (1 - e) * 0.55);
    camera.position.copy(CAM_DIR).multiplyScalar(dist);
    camera.position.y += (1 - e) * 3;
    camera.lookAt(LOOK_AT);

    // Keep the subject clear of the intro card: shift right on desktop, down on mobile.
    if (wide) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else camera.setViewOffset(w, h, 0, -h * 0.17, w, h);
  });
  return null;
};

/* ── Drag-to-rotate with Apple-like spring return + hover parallax ─────── */
const Rig = ({ live, children }) => {
  const ref = useRef();
  const { gl } = useThree();
  const s = useRef({ yaw: 0, vel: 0, drag: null, px: 0, py: 0, tx: 0, ty: 0 });

  useEffect(() => {
    const el = gl.domElement;
    const st = s.current;

    const down = (e) => {
      if (live.current.locked || e.button > 0) return;
      live.current.skipIntro = true;
      st.drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, axis: e.pointerType === "mouse" ? "x" : null, id: e.pointerId };
    };
    const move = (e) => {
      const rect = el.getBoundingClientRect();
      if (e.pointerType === "mouse") {
        st.tx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        st.ty = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      }
      const d = st.drag;
      if (!d || live.current.locked) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.axis && Math.hypot(dx, dy) > 8) d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (d.axis !== "x") return;
      if (!d.captured) { el.setPointerCapture?.(d.id); d.captured = true; el.style.cursor = "grabbing"; }
      // Clamped so the open sides of the room never come into view.
      st.yaw = THREE.MathUtils.clamp(d.yaw + dx * 0.004, -0.5, 0.5);
      st.vel = 0;
    };
    const up = () => {
      if (st.drag?.captured) el.style.cursor = "";
      st.drag = null;
    };
    const leave = () => { st.tx = 0; st.ty = 0; };

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
    };
  }, [gl, live]);

  useFrame((_, dt) => {
    const st = s.current;
    const reduced = live.current.reduced;
    const step = Math.min(dt, 1 / 30);
    if (!st.drag) {
      // critically-under-damped spring back to rest (subtle overshoot)
      const k = reduced ? 120 : 38;
      const c = reduced ? 22 : 7.5;
      st.vel += (-k * st.yaw - c * st.vel) * step;
      st.yaw += st.vel * step;
    }
    const parallax = reduced ? 0 : 1;
    st.px += (st.tx * parallax - st.px) * damp(3, dt);
    st.py += (st.ty * parallax - st.py) * damp(3, dt);
    ref.current.rotation.y = st.yaw + st.px * 0.06;
    ref.current.rotation.x = st.py * 0.02;
  });

  return <group ref={ref}>{children}</group>;
};

/* ── HTML markers (DOM, keyboard-focusable, ≥44px) ──────────────────────── */
const MARKERS = [
  { id: "projects", label: "Projeler", href: "/projects", Icon: BoxIcon, pos: [-4.45, 2.35, -1.0] },
  { id: "about", label: "Hakkımda", href: "/hakkimda", Icon: SmileIcon, pos: [3.45, 2.2, -1.5] },
  { id: "blog", label: "Blog", href: "/blog", Icon: PencilIcon, pos: [2.8, 1.25, 1.45] },
  { id: "contact", label: "İletişim", href: "/iletisim", Icon: MailIcon, pos: [4.25, 0.85, 1.1] },
];

const Markers = ({ actions, playlistLabel }) => (
  <>
    {MARKERS.map(({ id, label, href, Icon, pos }) => (
      <Html key={id} position={pos} center zIndexRange={[20, 0]} wrapperClass="mn3-marker-wrap">
        <a
          className="mn3-marker"
          href={href}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            actions.navigate(href);
          }}
        >
          <span className="mn3-marker__dot"><Icon size={18} /></span>
          <span className="mn3-marker__label">{label}</span>
        </a>
      </Html>
    ))}
    <Html position={[-3.0, 1.95, 1.15]} center zIndexRange={[20, 0]} wrapperClass="mn3-marker-wrap">
      <button type="button" className="mn3-marker" onClick={actions.openPlaylist} aria-haspopup="dialog">
        <span className="mn3-marker__dot"><CrateIcon size={18} /></span>
        <span className="mn3-marker__label">{playlistLabel}</span>
      </button>
    </Html>
  </>
);

/* ═══════════════════════════════════════════════════════════════════════ */
const SceneContent = ({ theme, isPlaying, artworkUrl, trackCount, index, live, actions, playlistLabel }) => {
  const dark = theme === "dark";
  const p = PALETTES[dark ? "dark" : "light"];
  const ctx = useMemo(() => ({ live, actions }), [live, actions]);

  return (
    <SceneContext.Provider value={ctx}>
      <PaletteProvider value={p}>
        <BeatClock live={live} />
        <CameraRig live={live} />

        <color attach="background" args={[p.fog]} />
        <fog attach="fog" args={[p.fog, 26, 52]} />

        <ambientLight intensity={dark ? 0.45 : 0.8} />
        <hemisphereLight args={[dark ? "#9b8cff" : "#ffffff", dark ? "#2a1f3d" : "#f3d9e6", dark ? 0.45 : 0.6]} />
        <directionalLight
          position={[5, 11, 7]}
          intensity={dark ? 0.75 : 2.0}
          color={dark ? "#b7a8ff" : "#fff6ea"}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
          shadow-camera-near={1}
          shadow-camera-far={30}
        />

        <Rig live={live}>
          <Room night={dark} />
          <Desk />
          <Turntable position={TURNTABLE_POS} artworkUrl={artworkUrl} trackCount={trackCount} isPlaying={isPlaying} />
          <Speaker position={[-4.45, 0, -1.0]} rotationY={0.32} phase={0} />
          <Speaker position={[4.55, 0, -1.1]} rotationY={-0.32} phase={1.7} />
          <Crate position={[-3.0, 0, 1.2]} rotationY={0.28} trackCount={trackCount} artworkUrl={artworkUrl} index={index} />
          <Plant position={[3.45, 0, -1.5]} />
          <Mug position={[2.8, 0, 1.45]} />
          <Headphones position={[4.25, 0, 1.1]} rotationY={0.5} />
          <Lamp position={[-2.35, 0, -1.95]} rotationY={-0.7} lit={dark} />
          <Notes origin={[TURNTABLE_POS[0] - 0.45, 0.9, TURNTABLE_POS[2]]} />
          <Markers actions={actions} playlistLabel={playlistLabel} />
        </Rig>
      </PaletteProvider>
    </SceneContext.Provider>
  );
};

const Scene = ({ active = true, ...props }) => {
  const [dpr, setDpr] = useState(1.75);
  return (
    <Canvas
      className="mn3-canvas"
      shadows
      flat
      dpr={dpr}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 30, near: 0.1, far: 90, position: [10, 9, 13] }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        // Markers are real DOM (Html) and stay accessible; only the bitmap is described.
        gl.domElement.setAttribute("role", "img");
        gl.domElement.setAttribute("aria-label", "80'ler tarzı el çizimi müzik odası: plak çalar, hoparlörler, plak kasası, kasetler, synthwave pencere ve neon tabela");
      }}
    >
      {/* Drop resolution on weak GPUs instead of dropping frames */}
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.375))}
        onIncline={() => setDpr((d) => Math.min(1.75, d + 0.25))}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <SceneContent {...props} />
    </Canvas>
  );
};

export default Scene;
