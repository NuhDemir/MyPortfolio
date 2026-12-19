import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCursor, useGLTF, useTexture } from "@react-three/drei";
import { PLACE } from "../layout.js";
import { BOARDS, INNER } from "../library.js";

/**
 * Bookshelf renderer — realistic hardcovers from Poly Haven's
 * book_encyclopedia_set_01 (CC0): its 20 real book geometries are templates;
 * every shelf item (library.js) is drawn with the template closest to its
 * thickness, scaled to its height/depth, via InstancedMesh.
 *
 *   resources + lower fillers → original leather + gold foil
 *   blog posts + upper fillers → tintable cloth (normalised cover map) × colour
 *
 * Interaction runs on an invisible box proxy (cheap raycast). Selection is
 * owned by the page (shared with the DOM panel and the ContentCard).
 */
const BOOKS_URL = "/models/desk/books.glb";
const CLOTH_URL = "/models/desk/book_cover_cloth.jpg";
const TPL_H = 0.237; // template height (m)
const TPL_D = 0.163; // template depth: spine at z=0, fore-edge at z=-0.163
const FRONT = 0.03;  // gap between the shelf back and the fore-edge
const PULL = 0.085;  // how far the active book slides out
const LEATHER_TINTS = ["#ffffff", "#f1e3d3", "#d9c9bd", "#e8dccb"];

/* ── Templates: one {cover, paper, t} per book node in the GLB ──────────── */
const useTemplates = () => {
  const { scene } = useGLTF(BOOKS_URL, false, true);
  return useMemo(() => {
    const out = [];
    scene.children.forEach((node) => {
      let cover = null;
      let paper = null;
      node.traverse((o) => {
        if (!o.isMesh) return;
        if (/paper/i.test(o.material.name)) paper = o; else cover = o;
      });
      if (!cover || !paper) return;
      cover.geometry.computeBoundingBox();
      const bb = cover.geometry.boundingBox;
      out.push({ cover: cover.geometry, paper: paper.geometry, coverMat: cover.material, paperMat: paper.material, t: bb.max.x - bb.min.x });
    });
    return out.sort((a, b) => a.t - b.t);
  }, [scene]);
};

const nearest = (tpls, t) => {
  let best = 0;
  let bd = Infinity;
  tpls.forEach((tp, i) => { const d = Math.abs(tp.t - t); if (d < bd) { bd = d; best = i; } });
  return best;
};

/* ── Spine title decal (only for real content) ──────────────────────────── */
const titleTexture = (title, ink) => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const g = c.getContext("2d");
  g.save();
  g.translate(42, 470);
  g.rotate(-Math.PI / 2);
  g.font = "600 27px Georgia, 'Times New Roman', serif";
  g.fillStyle = ink;
  const t = title.length > 28 ? `${title.slice(0, 27)}…` : title;
  g.fillText(t, 0, 0, 430);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

const luminance = (hex) => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

/* ── Instance math ──────────────────────────────────────────────────────── */
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

const composeBook = (b, tpl, pull, target) => {
  _p.set(b.x, BOARDS[b.board], FRONT + b.d + pull);
  _s.set(b.t / tpl.t, b.h / TPL_H, b.d / TPL_D);
  return target.compose(_p, _q, _s);
};
const composeProxy = (b, pull, target) => {
  _p.set(b.x, BOARDS[b.board] + b.h / 2, FRONT + b.d / 2 + pull);
  _s.set(b.t, b.h, b.d);
  return target.compose(_p, _q, _s);
};

const Books = ({ books, activeKey, onActivate, onOpen }) => {
  const tpls = useTemplates();
  const clothMap = useTexture(CLOTH_URL);

  /** Materials: leather (as authored) and cloth (normalised map, tinted per instance). */
  const mats = useMemo(() => {
    if (!tpls.length) return null;
    const src = tpls[0].coverMat.map;
    clothMap.colorSpace = THREE.SRGBColorSpace;
    clothMap.flipY = src ? src.flipY : false; // match glTF UV convention
    clothMap.anisotropy = 8;
    const leather = tpls[0].coverMat.clone();
    const cloth = tpls[0].coverMat.clone();
    cloth.map = clothMap;
    cloth.roughness = 0.95;
    const paper = tpls[0].paperMat.clone();
    return { leather, cloth, paper };
  }, [tpls, clothMap]);

  /** Buckets: one instanced draw per (template × cover variant). */
  const buckets = useMemo(() => {
    if (!tpls.length) return [];
    const map = new Map();
    books.forEach((b) => {
      const ti = nearest(tpls, b.t);
      const variant = b.kind === "resource" ? "leather" : "cloth";
      const key = `${ti}:${variant}`;
      if (!map.has(key)) map.set(key, { key, ti, variant, books: [] });
      map.get(key).books.push(b);
    });
    return [...map.values()];
  }, [books, tpls]);

  const coverRefs = useRef({});
  const paperRefs = useRef({});
  const proxy = useRef();
  const offsets = useRef(new Map()); // key → current pull
  const decals = useRef({});
  const hoverKey = useRef(null);
  useCursor(!!activeKey && books.some((b) => b.key === activeKey && !b.filler));

  // Initial matrices + colours whenever the layout changes.
  useEffect(() => {
    buckets.forEach((bk) => {
      const tpl = tpls[bk.ti];
      const cover = coverRefs.current[bk.key];
      const paper = paperRefs.current[bk.key];
      if (!cover || !paper) return;
      bk.books.forEach((b, i) => {
        composeBook(b, tpl, 0, _m);
        cover.setMatrixAt(i, _m);
        paper.setMatrixAt(i, _m);
        cover.setColorAt(i, _c.set(bk.variant === "cloth" ? b.color : LEATHER_TINTS[b.seed % LEATHER_TINTS.length]));
      });
      cover.instanceMatrix.needsUpdate = true;
      paper.instanceMatrix.needsUpdate = true;
      if (cover.instanceColor) cover.instanceColor.needsUpdate = true;
      cover.computeBoundingSphere();
      paper.computeBoundingSphere();
    });
    if (proxy.current) {
      books.forEach((b, i) => { composeProxy(b, 0, _m); proxy.current.setMatrixAt(i, _m); });
      proxy.current.instanceMatrix.needsUpdate = true;
      proxy.current.computeBoundingSphere();
    }
    offsets.current = new Map();
  }, [buckets, books, tpls]);

  // Slide the active book out / others back (only touches books that move).
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-14 * dt);
    buckets.forEach((bk) => {
      const tpl = tpls[bk.ti];
      const cover = coverRefs.current[bk.key];
      const paper = paperRefs.current[bk.key];
      if (!cover || !paper) return;
      let dirty = false;
      bk.books.forEach((b, i) => {
        const cur = offsets.current.get(b.key) || 0;
        const target = b.key === activeKey ? PULL : 0;
        if (cur === target) return;
        const next = Math.abs(target - cur) < 0.0005 ? target : cur + (target - cur) * k;
        offsets.current.set(b.key, next);
        composeBook(b, tpl, next, _m);
        cover.setMatrixAt(i, _m);
        paper.setMatrixAt(i, _m);
        const decal = decals.current[b.key];
        if (decal) decal.position.z = FRONT + b.d + 0.0025 + next;
        dirty = true;
      });
      if (dirty) {
        cover.instanceMatrix.needsUpdate = true;
        paper.instanceMatrix.needsUpdate = true;
      }
    });
  });

  const titleTex = useMemo(() => {
    const out = {};
    books.forEach((b) => {
      if (b.filler || !b.title) return;
      const ink = b.kind === "resource" ? "#e4c271" : luminance(b.color) > 0.45 ? "#1d1b18" : "#f4ead8";
      out[b.key] = titleTexture(b.title, ink);
    });
    return out;
  }, [books]);
  useEffect(() => () => Object.values(titleTex).forEach((t) => t.dispose()), [titleTex]);

  const bookAt = (e) => (e.instanceId != null ? books[e.instanceId] : null);
  const handlers = {
    onPointerMove: (e) => {
      if (e.pointerType !== "mouse") return;
      const b = bookAt(e);
      const key = b && !b.filler ? b.key : null;
      if (key === hoverKey.current) return;
      if (hoverKey.current) onActivate(null, hoverKey.current);
      hoverKey.current = key;
      if (key) { e.stopPropagation(); onActivate(key); }
    },
    onPointerOut: () => {
      if (hoverKey.current) onActivate(null, hoverKey.current);
      hoverKey.current = null;
    },
    onClick: (e) => {
      const b = bookAt(e);
      if (!b || b.filler) return;
      e.stopPropagation();
      if (e.delta > 6) return;
      if (e.pointerType !== "mouse" && activeKey !== b.key) { onActivate(b.key); return; } // touch: preview first
      onOpen(b.href);
    },
  };

  const { pos, rot } = PLACE.shelf;
  if (!mats) return null;

  return (
    <group position={pos} rotation={[0, rot, 0]}>
      {buckets.map((bk) => {
        const tpl = tpls[bk.ti];
        return (
          <group key={bk.key}>
            <instancedMesh
              ref={(n) => { coverRefs.current[bk.key] = n; }}
              args={[tpl.cover, bk.variant === "leather" ? mats.leather : mats.cloth, bk.books.length]}
              castShadow
              receiveShadow
              raycast={() => null}
            />
            <instancedMesh
              ref={(n) => { paperRefs.current[bk.key] = n; }}
              args={[tpl.paper, mats.paper, bk.books.length]}
              receiveShadow
              raycast={() => null}
            />
          </group>
        );
      })}

      {/* Invisible hit proxies (one unit box per book) */}
      <instancedMesh ref={proxy} args={[null, null, books.length]} {...handlers}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial visible={false} />
      </instancedMesh>

      {/* Spine titles */}
      {books.filter((b) => titleTex[b.key]).map((b) => (
        <mesh
          key={b.key}
          ref={(n) => { decals.current[b.key] = n; }}
          position={[b.x, BOARDS[b.board] + b.h * 0.5, FRONT + b.d + 0.0025]}
          raycast={() => null}
        >
          <planeGeometry args={[b.t * 0.62, b.h * 0.7]} />
          <meshStandardMaterial map={titleTex[b.key]} transparent depthWrite={false} roughness={0.4} metalness={b.kind === "resource" ? 0.6 : 0} />
        </mesh>
      ))}

      {/* Bookends */}
      {[...new Set(books.map((b) => b.board))].map((bd) => (
        <group key={bd} position={[INNER - 0.08, BOARDS[bd], 0.12]}>
          <mesh position={[0, 0.07, 0]} castShadow>
            <boxGeometry args={[0.012, 0.14, 0.12]} />
            <meshStandardMaterial color="#2b2b2e" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.04, 0.004, 0]} castShadow>
            <boxGeometry args={[0.08, 0.008, 0.12]} />
            <meshStandardMaterial color="#2b2b2e" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

useGLTF.preload(BOOKS_URL, false, true);

export default Books;
