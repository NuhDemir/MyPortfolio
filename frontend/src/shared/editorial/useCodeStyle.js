import { useMemo } from "react";
import { vscDarkPlus, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useTheme } from "@core";

/**
 * useCodeStyle — Prism theme that follows the site theme: vscDarkPlus on
 * dark, oneLight on light. Backgrounds are stripped so the surrounding
 * surface (a CSS variable) decides the panel colour in both modes.
 */
const strip = (style) => {
  const out = { ...style };
  ['pre[class*="language-"]', 'code[class*="language-"]'].forEach((k) => {
    if (out[k]) out[k] = { ...out[k], background: "transparent", textShadow: "none" };
  });
  return out;
};
const DARK = strip(vscDarkPlus);
const LIGHT = strip(oneLight);

export const useCodeStyle = () => {
  const { theme } = useTheme();
  return useMemo(() => (theme === "dark" ? DARK : LIGHT), [theme]);
};

export default useCodeStyle;
