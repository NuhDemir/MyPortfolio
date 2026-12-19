/** Tiny shadow-casting primitives so furniture files read like a parts list. */

export const Box = ({ size, position, rotation, children, cast = true, ...mat }) => (
  <mesh position={position} rotation={rotation} castShadow={cast} receiveShadow>
    <boxGeometry args={size} />
    {children || <meshStandardMaterial roughness={0.6} {...mat} />}
  </mesh>
);

export const Cyl = ({ r, rb = r, h, position, rotation, seg = 24, children, cast = true, ...mat }) => (
  <mesh position={position} rotation={rotation} castShadow={cast} receiveShadow>
    <cylinderGeometry args={[r, rb, h, seg]} />
    {children || <meshStandardMaterial roughness={0.6} {...mat} />}
  </mesh>
);

