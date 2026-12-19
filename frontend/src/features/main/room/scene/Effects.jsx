import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, N8AO, Bloom, Vignette, DepthOfField } from "@react-three/postprocessing";
import { CrayonEffect } from "./CrayonEffect.js";
import { cameraState } from "./player/cameraState.js";

const PALETTE = {
  day: { ink: "#231c17", paper: "#f1e8d6" },
  night: { ink: "#0d0b10", paper: "#2c2733" },
};

/**
 * Post stack: AO (contact depth) → DOF (focus on what matters) → crayon (art
 * direction, always on) → vignette. Low tier drops AO + DOF only.
 */
const Effects = ({ quality, night, reduced }) => {
  const crayon = useMemo(() => new CrayonEffect(), []);
  const dof = useRef();
  useEffect(() => { crayon.palette = night ? PALETTE.night : PALETTE.day; }, [crayon, night]);
  useEffect(() => { crayon.boil = !reduced; }, [crayon, reduced]);
  useEffect(() => () => crayon.dispose(), [crayon]);

  useFrame(() => {
    if (dof.current?.target) dof.current.target.copy(cameraState.focus);
  });

  const high = quality !== "low";
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {high && <N8AO aoRadius={0.6} intensity={2} distanceFalloff={0.6} halfRes quality="medium" />}
      {high && <DepthOfField ref={dof} target={[0, 1, 0]} worldFocusRange={3.2} bokehScale={3.2} resolutionScale={0.5} />}
      <Bloom luminanceThreshold={1} intensity={night ? 0.4 : 0.06} mipmapBlur radius={0.6} />
      <primitive object={crayon} dispose={null} />
      <Vignette offset={0.3} darkness={0.4} />
    </EffectComposer>
  );
};

export default Effects;
