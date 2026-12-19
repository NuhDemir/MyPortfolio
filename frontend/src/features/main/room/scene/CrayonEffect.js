import { Color, Uniform } from "three";
import { Effect, EffectAttribute, BlendFunction } from "postprocessing";

/**
 * CrayonEffect — non-photorealistic "coloured pencil on paper" look.
 *
 *  1. Wobble:  the whole frame is sampled through low-frequency noise so every
 *              edge looks hand-drawn; the noise re-seeds ~6×/s ("line boil").
 *  2. Ink:     depth discontinuities (silhouettes) + colour gradients (details)
 *              become dark contours, broken up by grain like a waxy crayon.
 *  3. Fill:    directional stroke texture, paper tooth showing through, and
 *              diagonal / cross hatching in the shadows.
 */
const FRAG = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uStrength;
uniform float uLine;
uniform float uBoil;
uniform float uClock;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
  return v;
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float viewDist(vec2 uv) { return -getViewZ(readDepth(uv)); }

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 px = uv * resolution;
  float frame = uBoil * floor(uClock * 6.0);

  // 1. Hand-drawn wobble
  vec2 wob = vec2(fbm(px * 0.015 + frame * 3.1), fbm(px * 0.015 + 17.0 + frame * 1.7)) - 0.5;
  vec2 suv = uv + wob * 3.2 * texelSize;
  vec3 col = texture2D(inputBuffer, suv).rgb;

  // 2. Contours
  vec2 o = texelSize * uLine;
  float d0 = viewDist(suv);
  float dd = abs(viewDist(suv + vec2(o.x, 0.0)) - d0) + abs(viewDist(suv - vec2(o.x, 0.0)) - d0)
           + abs(viewDist(suv + vec2(0.0, o.y)) - d0) + abs(viewDist(suv - vec2(0.0, o.y)) - d0);
  float depthEdge = smoothstep(0.022, 0.08, dd / max(d0, 0.4));
  float lx = luma(texture2D(inputBuffer, suv + vec2(o.x, 0.0)).rgb) - luma(texture2D(inputBuffer, suv - vec2(o.x, 0.0)).rgb);
  float ly = luma(texture2D(inputBuffer, suv + vec2(0.0, o.y)).rgb) - luma(texture2D(inputBuffer, suv - vec2(0.0, o.y)).rgb);
  float colorEdge = smoothstep(0.08, 0.24, length(vec2(lx, ly)));
  float edge = max(depthEdge, colorEdge * 0.55);
  edge *= smoothstep(0.18, 0.45, fbm(px * vec2(0.35, 0.8) + frame)); // waxy breaks

  // 3. Crayon fill
  vec2 sp = mat2(0.82, -0.57, 0.57, 0.82) * px; // ~35° stroke direction
  float strokes = fbm(vec2(sp.x * 0.07, sp.y * 0.85) + frame * 0.37);
  vec3 crayon = col * (0.9 + 0.18 * strokes);
  crayon = mix(vec3(luma(crayon)), crayon, 1.12); // pigment saturation

  float l = luma(col);
  float hatchA = step(0.58, fract((px.x + px.y) / 5.0 + fbm(px * 0.05) * 0.9));
  float hatchB = step(0.62, fract((px.x - px.y) / 6.0 + fbm(px * 0.05 + 3.0) * 0.9));
  float shade = (1.0 - smoothstep(0.16, 0.42, l)) * hatchA * 0.24
              + (1.0 - smoothstep(0.04, 0.2, l)) * hatchB * 0.22;
  crayon *= 1.0 - shade;

  // Paper tooth only shows through light pigment (no "snow" on dark surfaces)
  float tooth = smoothstep(0.62, 0.84, fbm(px * 0.45)) * smoothstep(0.25, 0.75, l);
  crayon = mix(crayon, uPaper, tooth * 0.1);

  crayon = mix(crayon, uInk, clamp(edge, 0.0, 1.0) * 0.92);
  outputColor = vec4(mix(inputColor.rgb, crayon, uStrength), inputColor.a);
}
`;

export class CrayonEffect extends Effect {
  constructor({ ink = "#1f1a17", paper = "#efe6d6", strength = 1, line = 1.6, boil = true } = {}) {
    super("CrayonEffect", FRAG, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map([
        ["uInk", new Uniform(new Color(ink))],
        ["uPaper", new Uniform(new Color(paper))],
        ["uStrength", new Uniform(strength)],
        ["uLine", new Uniform(line)],
        ["uBoil", new Uniform(boil ? 1 : 0)],
        ["uClock", new Uniform(0)],
      ]),
    });
  }

  set palette({ ink, paper }) {
    this.uniforms.get("uInk").value.set(ink);
    this.uniforms.get("uPaper").value.set(paper);
  }

  set boil(on) {
    this.uniforms.get("uBoil").value = on ? 1 : 0;
  }

  update(_renderer, _input, deltaTime) {
    this.uniforms.get("uClock").value += deltaTime;
  }
}
