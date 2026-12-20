import * as THREE from "three";

/**
 * monolithShader — photorealistic optical Diasec print shader.
 *
 * Preserves 100% of the cover artwork's crisp contrast (both bright white
 * and deep dark covers) while adding authentic physical glass behavior:
 *   - Crisp anti-aliased rounded corners matching the beveled acrylic slab
 *   - Subtle 2.5D depth parallax inside the optical acrylic layer
 *   - Clean overhead museum softbox specular catchlight (no muddy smear)
 *   - Physical Fresnel grazing reflection & 1px crystal bevel catchlight
 *   - Gentle atmospheric depth dimming on distant wing plates
 */
const VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform vec2 uParallax;
  uniform float uHover;
  uniform float uDim;
  uniform float uVelocity;
  uniform float uAspect;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    vec2 centeredCoord = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = sdRoundedBox(centeredCoord, vec2(uAspect * 0.5, 0.5), 0.026);
    float mask = 1.0 - smoothstep(-0.004, 0.002, d);
    if (mask < 0.01) discard;

    // Subtle 2.5D zoom & depth parallax behind the crystal acrylic
    float zoom = 1.028 - uHover * 0.016;
    vec2 uv = clamp((vUv - 0.5) / zoom + 0.5 + uParallax * 0.014, 0.003, 0.997);

    vec4 tex = texture2D(uMap, uv);
    vec3 col = tex.rgb;

    // Atmospheric depth softening for distant wing plates
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(luma), uDim * 0.34);
    col *= (1.0 - uDim * 0.28);

    // Physical Fresnel glass reflection at grazing angles only
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.8);

    // Clean overhead studio softbox glint shifting smoothly with pointer/scroll
    vec2 lightShift = vec2(uParallax.x * 0.2 + clamp(uVelocity * 0.12, -0.32, 0.32), uParallax.y * 0.1);
    vec2 glintPos = vUv - vec2(0.32 + lightShift.x, 0.88 + lightShift.y);
    float softbox = exp(-dot(glintPos * vec2(1.15, 3.4), glintPos * vec2(1.15, 3.4)) * 7.2);
    float specular = softbox * (0.04 + uHover * 0.065) * (1.0 - uDim * 0.65);

    // Razor-thin crystal bevel perimeter catchlight
    float innerRim = smoothstep(-0.015, -0.001, d) * (0.13 + uHover * 0.16);

    col += vec3(1.0) * (specular + fresnel * (0.11 + uHover * 0.1));
    col += mix(vec3(1.0), uAccent, 0.35) * innerRim * (1.0 - uDim * 0.55);

    gl_FragColor = vec4(col, mask);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const createMonolithMaterial = (texture, accentHex = "#ff7a45", aspect = 1.586) =>
  new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: true,
    uniforms: {
      uMap: { value: texture },
      uAccent: { value: new THREE.Color(accentHex) },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uDim: { value: 0 },
      uVelocity: { value: 0 },
      uAspect: { value: aspect },
    },
    toneMapped: true,
  });
