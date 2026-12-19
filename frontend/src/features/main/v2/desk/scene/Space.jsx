import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Apple HIG Standartlarında Premium Derin Uzay:
 * - Sky: OLED siyahı zemin, kusursuz yumuşaklıkta (anti-aliased) hacimsel bulutsular.
 * - Stars: Retina ekranlara uyumlu, organik asimetrik titreme (twinkle) ve optik parlama.
 * - Sun: Canvas yerine tamamen Shader tabanlı, sonsuz çözünürlüklü volumetrik yıldız.
 */

const SKY_FRAG = /* glsl */ `
uniform vec3 uAccent; 
uniform float uTime;
varying vec3 vDir;

// Daha organik ve yumuşak bir gürültü (noise) fonksiyonu
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; } return v; }

void main() {
  vec3 d = normalize(vDir);
  
  // Apple stili OLED siyahlarına inen derinlik
  vec3 deepSpace = mix(vec3(0.002, 0.003, 0.008), vec3(0.01, 0.015, 0.025), d.y * 0.5 + 0.5);
  
  // Pürüzsüz ve çok hafif Nebula (Aşırı parlaklıktan kaçınıldı)
  float n = fbm(d * 1.8 + vec3(0.0, uTime * 0.002, uTime * 0.001));
  float neb = smoothstep(0.5, 0.9, n) * 0.15; // Görünürlük kısıldı, kalite arttı
  
  vec3 tint = mix(vec3(0.15, 0.25, 0.50), uAccent, 0.5);
  vec3 col = deepSpace + (tint * neb);
  
  gl_FragColor = vec4(col, 1.0);
}`;

const Sky = ({ accent }) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uAccent: { value: new THREE.Color(accent) }, uTime: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: SKY_FRAG,
  }), []); 
  
  const target = useMemo(() => new THREE.Color(), []);
  
  useFrame((s, dt) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uAccent.value.lerp(target.set(accent), 1 - Math.exp(-2.0 * dt)); // Daha pürüzsüz easing
  });
  
  return (
    <mesh material={mat} scale={50} renderOrder={-10} raycast={() => null}>
      <sphereGeometry args={[1, 64, 64]} /> {/* Daha pürüzsüz küre */}
    </mesh>
  );
};

const STAR_VERT = /* glsl */ `
attribute float aSize; attribute float aPhase; attribute vec3 aColor;
uniform float uTime; uniform float uPixelRatio; uniform float uTwinkle;
varying vec3 vColor; varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  
  // Organik Twinkle: İki farklı sinüs dalgası çarpılarak kaotik bir kırılma yaratılır
  float t1 = sin(uTime * 1.2 + aPhase * 100.0);
  float t2 = cos(uTime * 0.8 + aPhase * 40.0);
  float tw = 1.0 - uTwinkle * 0.6 * (0.5 + 0.5 * (t1 * t2));
  
  vAlpha = tw;
  vColor = aColor;
  gl_PointSize = aSize * uPixelRatio * tw;
  gl_Position = projectionMatrix * mv;
}`;

const STAR_FRAG = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p);
  
  // Retina uyumlu keskin nokta ve optik saçılma (bloom)
  float core = 1.0 - smoothstep(0.1, 0.15, r);
  float glow = exp(-r * 8.0) * 0.6;
  
  gl_FragColor = vec4(vColor, (core + glow) * vAlpha);
}`;

const TEMPS = [
  [0.62, 0.72, 1.0], [0.8, 0.86, 1.0], [1.0, 1.0, 1.0], [1.0, 0.96, 0.86], [1.0, 0.86, 0.66], [1.0, 0.72, 0.5],
];
const TEMP_WEIGHTS = [0.05, 0.15, 0.40, 0.25, 0.10, 0.05]; // Beyaz/Sarı ağırlığı artırıldı, renk karmaşası azaltıldı

const pickTemp = (r) => {
  let acc = 0;
  for (let i = 0; i < TEMP_WEIGHTS.length; i++) { acc += TEMP_WEIGHTS[i]; if (r <= acc) return TEMPS[i]; }
  return TEMPS[2];
};

const StarLayer = ({ count, radius, sizeScale, speed, reduced }) => {
  const ref = useRef();
  const dpr = useThree((state) => state.viewport.dpr); // Retina ekranlar için DPR'ı React hook'tan al
  
  const { geo, mat } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r_dist = radius * (0.85 + Math.random() * 0.15);
      pos.set([s * Math.cos(th) * r_dist, u * r_dist, s * Math.sin(th) * r_dist], i * 3);
      
      // Çok az sayıda büyük, geneli toz gibi küçük yıldızlar (Premium görünüm)
      size[i] = (0.4 + 4.0 * Math.pow(Math.random(), 9)) * sizeScale;
      phase[i] = Math.random();
      col.set(pickTemp(Math.random()), i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: dpr }, uTwinkle: { value: 1 } },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
    });
    return { geo: g, mat: m };
  }, [count, radius, sizeScale, dpr]); 

  useFrame((s, dt) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uTwinkle.value = reduced ? 0 : 1;
    if (!reduced) ref.current.rotation.y += speed * dt;
  });

  return <points ref={ref} geometry={geo} material={mat} renderOrder={-9} raycast={() => null} />;
};

// Tamamen Shader Tabanlı, Sonsuz Çözünürlüklü Güneş
const SUN_FRAG = /* glsl */ `
varying vec2 vUv;
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p);
  
  // Keskin merkez ve yumuşak volumetrik korona (hale)
  float core = 1.0 - smoothstep(0.0, 0.08, r);
  float corona = exp(-r * 5.0) * 0.8;
  float glow = exp(-r * 12.0) * 0.4;
  
  vec3 color = vec3(1.0, 0.98, 0.92) * core + 
               vec3(1.0, 0.9, 0.7) * corona + 
               vec3(1.0, 0.6, 0.3) * glow;
               
  gl_FragColor = vec4(color, (core + corona + glow));
}`;

const Sun = () => {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: SUN_FRAG,
  }), []);

  const dir = useMemo(() => new THREE.Vector3(4.5, 6.5, 3.5).normalize().multiplyScalar(30), []);

  return (
    <mesh position={dir} scale={[12, 12, 1]} renderOrder={-8}>
      <planeGeometry args={[1, 1]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};

const Space = ({ accent = "#4a62e0", night = false, reduced = false }) => (
  <group>
    <Sky accent={accent} />
    {/* Uzak ve sık yıldızlar */}
    <StarLayer count={4500} radius={40} sizeScale={1.2} speed={0.002} reduced={reduced} />
    {/* Yakın, belirgin ve daha hızlı hareket eden yıldızlar */}
    <StarLayer count={800} radius={25} sizeScale={2.2} speed={0.005} reduced={reduced} />
    {!night && <Sun />}
  </group>
);

export default Space;