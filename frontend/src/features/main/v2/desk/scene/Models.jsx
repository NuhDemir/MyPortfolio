import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { PLACE } from "../layout.js";

/** Poly Haven CC0 props (meshopt GLB). Each clone gets shadows enabled. */
const MODELS = ["desk", "shelf", "lamp", "plant", "frame"];

const useShadowedClone = (url) => {
  const { scene } = useGLTF(url, false, true);
  return useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material?.map) o.material.map.anisotropy = 8;
      }
    });
    return clone;
  }, [scene]);
};

const Model = ({ url, pos, rot = 0 }) => {
  const object = useShadowedClone(url);
  return <primitive object={object} position={pos} rotation={[0, rot, 0]} />;
};

/** The chair rolls (damped) to a per-view pose so it never blocks the active shot. */
const Chair = ({ view, reduced }) => {
  const object = useShadowedClone(PLACE.chair.url);
  const ref = useRef();
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const to = PLACE.chairPoses[view] || PLACE.chair;
    const k = reduced ? 1 : 1 - Math.exp(-4 * dt);
    g.position.x += (to.pos[0] - g.position.x) * k;
    g.position.z += (to.pos[2] - g.position.z) * k;
    g.rotation.y += (to.rot - g.rotation.y) * k;
  });
  return (
    <group ref={ref} position={PLACE.chair.pos} rotation={[0, PLACE.chair.rot, 0]}>
      <primitive object={object} />
    </group>
  );
};

const Models = ({ view, reduced }) => (
  <group>
    {MODELS.map((k) => <Model key={k} {...PLACE[k]} />)}
    <Chair view={view} reduced={reduced} />
  </group>
);

[...MODELS, "chair"].forEach((k) => useGLTF.preload(PLACE[k].url, false, true));

export default Models;
