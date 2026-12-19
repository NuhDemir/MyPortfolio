import { createContext, useContext, useMemo } from "react";
import * as THREE from "three";
import { Outlines } from "@react-three/drei";

/**
 * Naive toon language: 4-step cel shading + inverted-hull ink outline.
 * Palette is low-saturation and mirrors the --ds-* monochrome tokens,
 * with a few muted accents (plant, wood, pot) for warmth.
 */

export const PALETTES = {
  /* Day: pastel Memphis studio */
  light: {
    ink: "#1b1726",
    desk: "#f6b8c8",
    deskLeg: "#3ec1c9",
    plinth: "#fbf6ec",
    plinthDark: "#ffd23f",
    metal: "#d6d3dc",
    platter: "#b9b4c6",
    rubber: "#26222e",
    speaker: "#2b2735",
    cone: "#4a4458",
    crate: "#ffd23f",
    pot: "#3ec1c9",
    leaf: "#6fbf73",
    mug: "#ff8fab",
    coffee: "#5a3d2b",
    phones: "#7b5cff",
    lamp: "#fbf6ec",
    bulbOff: "#e2dde8",
    led: "#ff3d7f",
    label: "#fbf6ec",
    sleeves: ["#ff8fab", "#3ec1c9", "#ffd23f", "#7b5cff", "#9be3c9", "#ffb36b"],
    acrylic: "#ffffff",
    wall: "#fbefdc",
    wallSide: "#f3e3cc",
    floor: "#e9e0f5",
    trim: "#7b5cff",
    accentA: "#ff8fab",
    accentB: "#3ec1c9",
    accentC: "#ffd23f",
    accentD: "#7b5cff",
    neon: "#ff3d9a",
    fog: "#f6e9d8",
  },
  /* Night: neon bedroom studio */
  dark: {
    ink: "#07060b",
    desk: "#8a4a74",
    deskLeg: "#1f7f88",
    plinth: "#6a6478",
    plinthDark: "#b8902a",
    metal: "#9d98ab",
    platter: "#7a7489",
    rubber: "#16131c",
    speaker: "#1d1a24",
    cone: "#35303f",
    crate: "#b8902a",
    pot: "#1f7f88",
    leaf: "#4f8f55",
    mug: "#b8607a",
    coffee: "#2e1f16",
    phones: "#5a43c2",
    lamp: "#cfc9d8",
    bulbOff: "#fff1c9",
    led: "#ff3d9a",
    label: "#e8e2d6",
    sleeves: ["#b8607a", "#1f7f88", "#b8902a", "#5a43c2", "#4f9a85", "#b8763f"],
    acrylic: "#e0d8ff",
    wall: "#2c2148",
    wallSide: "#241b3c",
    floor: "#1d1830",
    trim: "#ff3d9a",
    accentA: "#b8607a",
    accentB: "#1f9aa3",
    accentC: "#c9a237",
    accentD: "#6f55e0",
    neon: "#ff4fd8",
    fog: "#1f1834",
  },
};

const PaletteContext = createContext(PALETTES.light);
export const PaletteProvider = PaletteContext.Provider;
export const usePalette = () => useContext(PaletteContext);

/** Shared 4-step gradient map (NearestFilter = hard cel bands). */
let gradientMap = null;
export const getGradientMap = () => {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([72, 140, 205, 255]);
  gradientMap = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return gradientMap;
};

export const ToonMat = ({ color, ...rest }) => {
  const map = useMemo(getGradientMap, []);
  return <meshToonMaterial color={color} gradientMap={map} {...rest} />;
};

/** Ink outline; thickness is in world units. */
export const INK = 0.028;
export const Ink = ({ thickness = INK, opacity = 1 }) => {
  const { ink } = usePalette();
  return (
    <Outlines
      thickness={thickness}
      color={ink}
      opacity={opacity}
      transparent={opacity < 1}
      angle={Math.PI}
    />
  );
};
