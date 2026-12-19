import { Environment, Lightformer } from "@react-three/drei";
import { WINDOW, HALF_D } from "../domain/layout.js";

/**
 * Day = soft sky + warm sun through the window side.
 * Night = cool moon fill + practical lamps (lamps live with their furniture).
 * Reflections come from a procedural Lightformer environment (no HDR download).
 */
const Lighting = ({ night }) => (
  <>
    <Environment resolution={128} frames={1}>
      <Lightformer form="rect" intensity={night ? 0.25 : 2.2} color={night ? "#8fa6d6" : "#fff4e2"} position={[WINDOW.x, WINDOW.y, -HALF_D - 1]} scale={[3, 2, 1]} />
      <Lightformer form="rect" intensity={night ? 0.08 : 0.6} color="#ffffff" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 6, 1]} />
      <Lightformer form="ring" intensity={night ? 1.2 : 0.4} color="#ffc98a" position={[2, 1.6, 2.4]} scale={0.6} />
    </Environment>

    <hemisphereLight args={[night ? "#3a4870" : "#eef3ff", night ? "#1b1712" : "#b9a58a", night ? 0.18 : 0.75]} />
    <ambientLight intensity={night ? 0.05 : 0.15} />

    {/* Key light: sun by day, moon by night; the only shadow caster. */}
    <directionalLight
      position={night ? [-2, 6, -7] : [3.5, 7, -6]}
      intensity={night ? 0.35 : 2.6}
      color={night ? "#9fb4e6" : "#ffe6c4"}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0003}
      shadow-normalBias={0.02}
      shadow-radius={6}
      shadow-camera-left={-5}
      shadow-camera-right={5}
      shadow-camera-top={5}
      shadow-camera-bottom={-5}
      shadow-camera-near={0.5}
      shadow-camera-far={20}
    />
    {/* Soft fill from the room side so faces aren't black */}
    <directionalLight position={[2, 3, 6]} intensity={night ? 0.08 : 0.35} color="#fff8ee" />
  </>
);

export default Lighting;
