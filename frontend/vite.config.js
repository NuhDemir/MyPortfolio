import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { Buffer } from "node:buffer";
import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { compression } from "vite-plugin-compression2";
import { visualizer } from "rollup-plugin-visualizer";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const API_PROXY_TARGET =
  process.env.VITE_API_PROXY_TARGET ?? "http://localhost:5000";
/** Panel altbilgisi ve hata raporları için sürüm bilgisi. */
const commit = () => {
  if (process.env.COMMIT_REF) return process.env.COMMIT_REF.slice(0, 7); // Netlify
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
};
const ANALYZE = process.env.ANALYZE === "1" || process.env.ANALYZE === "true";

/**
 * Emits a lightweight production bundle manifest (`public/build-metrics.json`
 * + `dist/build-metrics.json`) on every build so the Admin Optimization tab
 * can inspect exact chunk sizes, gzip weights, and heavy bundles live.
 */
const emitBuildMetricsPlugin = () => ({
  name: "emit-build-metrics",
  apply: "build",
  writeBundle(outputOptions, bundle) {
    const chunks = [];
    let totalRawBytes = 0;
    let totalGzipBytes = 0;
    let entryRawBytes = 0;
    let entryGzipBytes = 0;

    for (const [fileName, item] of Object.entries(bundle)) {
      if (fileName.endsWith(".map") || fileName.endsWith(".gz") || fileName.endsWith(".br")) continue;
      const content = item.type === "chunk" ? item.code : item.source;
      if (!content) continue;
      const buf = Buffer.isBuffer(content) ? content : Buffer.from(String(content));
      const rawBytes = buf.byteLength;
      const gzipBytes = zlib.gzipSync(buf, { level: 6 }).byteLength;
      const ext = path.extname(fileName).slice(1).toLowerCase() || "asset";
      if (!["js", "css"].includes(ext)) continue;

      totalRawBytes += rawBytes;
      totalGzipBytes += gzipBytes;
      if (item.isEntry) {
        entryRawBytes += rawBytes;
        entryGzipBytes += gzipBytes;
      }
      chunks.push({
        file: fileName,
        name: item.name || path.basename(fileName),
        type: ext,
        isEntry: Boolean(item.isEntry),
        rawKb: Number((rawBytes / 1024).toFixed(1)),
        gzipKb: Number((gzipBytes / 1024).toFixed(1)),
      });
    }

    chunks.sort((a, b) => b.gzipKb - a.gzipKb);
    const payload = {
      builtAt: new Date().toISOString(),
      chunkCount: chunks.length,
      totalRawKb: Number((totalRawBytes / 1024).toFixed(1)),
      totalGzipKb: Number((totalGzipBytes / 1024).toFixed(1)),
      entryRawKb: Number((entryRawBytes / 1024).toFixed(1)),
      entryGzipKb: Number((entryGzipBytes / 1024).toFixed(1)),
      topChunks: chunks.slice(0, 18),
    };

    const json = JSON.stringify(payload, null, 2);
    const outDir = outputOptions.dir || path.resolve(rootDir, "dist");
    try {
      fs.writeFileSync(path.join(outDir, "build-metrics.json"), json, "utf8");
      fs.writeFileSync(path.resolve(rootDir, "public/build-metrics.json"), json, "utf8");
    } catch {
      /* ignore write errors in read-only environments */
    }
  },
});

/**
 * Ana sayfanın ortadaki plağını JavaScript beklemeden çizer (LCP). Konum hesabı
 * discs/domain/layout.js'teki browsePose(0) ile aynıdır; DiscPoster hazır olunca kalkar.
 */
const homeBootPlugin = () => ({
  name: "home-boot",
  async transformIndexHtml(html) {
    const { PLAYLIST_SNAPSHOT } = await import("./src/shared/data/playlist.js");
    const { LAYOUT } = await import("./src/features/main/discs/domain/layout.js");
    const cover = PLAYLIST_SNAPSHOT[0].artwork_url;
    const script = `(function(){if(location.pathname!=="/")return;var k=Math.max(.55,Math.min(1,4.8231*innerWidth/innerHeight/11)),b=document.getElementById("boot");b.innerHTML='<div style="transform:translate3d(0,calc('+(-${LAYOUT.wheel.apexY}*k)+' * var(--unit)),0) rotateX(${-LAYOUT.browseRot[0]}rad) scale('+${LAYOUT.centerScale}*(k<1?.82+.18*k:1)+')"><img src="${cover}" alt="" width="384" height="384" fetchpriority="high" decoding="sync"></div>';setTimeout(function(){b.remove()},1e4)})();`;
    const style = "#boot{--unit:calc(100dvh / 4.8231);position:fixed;inset:0;overflow:hidden;pointer-events:none;perspective:calc(9*var(--unit))}#boot:empty{display:none}#boot div{position:absolute;top:calc(50% - var(--unit));left:calc(50% - var(--unit));width:calc(2*var(--unit));height:calc(2*var(--unit));border-radius:50%;overflow:hidden;-webkit-mask:radial-gradient(circle closest-side,transparent 11.5%,#000 11.9%);mask:radial-gradient(circle closest-side,transparent 11.5%,#000 11.9%)}#boot div::after{content:'';position:absolute;inset:0;background:radial-gradient(circle closest-side,rgba(225,225,230,.55) 20.5%,rgba(20,20,20,.35) 21% 23%,transparent 23.4%)}#boot img{display:block;width:100%;height:100%;object-fit:cover}#boot:not(:empty)~#root .page-skeleton{visibility:hidden}";
    return html.replace("</head>", () => `<style>${style}</style></head>`).replace('<div id="root">', () => `<div id="boot" aria-hidden="true"></div><script>${script}</script>\n  <div id="root">`);
  },
});

/**
 * Üretim HTML'ine sıkı CSP ekler. Satır içi betiklerin özeti derlemede hesaplanır;
 * bu yüzden 'unsafe-inline' ve 'unsafe-eval' gerekmez.
 */
const cspPlugin = (apiOrigin) => ({
  name: "strict-csp",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html) {
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${crypto.createHash("sha256").update(code).digest("base64")}'`);
      const policy = [
        "default-src 'self'",
        `script-src 'self' ${hashes.join(" ")} https://w.soundcloud.com https://challenges.cloudflare.com https://*.posthog.com`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "media-src 'self' blob: https:",
        "font-src 'self' data:",
        `connect-src 'self' ${apiOrigin} https://*.posthog.com https://*.sentry.io https://res.cloudinary.com https://api.github.com`,
        "worker-src 'self' blob:",
        "frame-src 'self' https://w.soundcloud.com https://www.youtube.com https://www.youtube-nocookie.com https://codesandbox.io https://codepen.io https://challenges.cloudflare.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; ");
      return html.replace(/(<meta charset="UTF-8" \/>)/, `$1\n  <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  },
});

export default defineConfig(({ command, mode }) => ({
  define: {
    "import.meta.env.VITE_COMMIT": JSON.stringify(commit()),
    "import.meta.env.VITE_BUILT_AT": JSON.stringify(command === "build" ? new Date().toISOString() : ""),
  },
  plugins: [
    react({
      babel: {
        // React Compiler (stable, requires React 19.1+): auto-memoizes
        // components at build time, removing most manual useMemo/useCallback.
        plugins: ["babel-plugin-react-compiler"],
      },
    }),
    // FAST=1: yerel deneme derlemesi; sıkıştırılmış kopyalar ve kaynak haritası atlanır
    ...(process.env.FAST ? [] : [compression({ algorithms: ["gzip", "brotliCompress"], threshold: 2048, skipIfLargerOrEqual: true })]),
    emitBuildMetricsPlugin(),
    homeBootPlugin(),
    cspPlugin(new URL(loadEnv(mode, rootDir).VITE_API_BASE_URL?.trim() || "https://nuhdemirdev.onrender.com/api").origin),
    ...(ANALYZE
      ? [
          visualizer({
            filename: "dist/stats.html",
            gzipSize: true,
            brotliSize: true,
            open: false,
          }),
        ]
      : []),
  ],

  publicDir: path.resolve(rootDir, "public"),

  resolve: {
    alias: {
      "@app": path.resolve(rootDir, "src/app"),
      "@core": path.resolve(rootDir, "src/core"),
      "@features": path.resolve(rootDir, "src/features"),
      "@shared": path.resolve(rootDir, "src/shared"),
    },
  },

  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: process.env.FAST ? false : "hidden",
    rollupOptions: {
      output: {
        // Yalnız her sayfanın gerçekten kullandığı çekirdek ayrılır. Gerisini Rollup
        // dinamik import sınırlarına göre böler; elle gruplamak three/recharts/sentry
        // gibi paketleri ana sayfanın önyüklemesine sokuyordu.
        manualChunks(id) {
          if (id.includes("commonjsHelpers")) return "react-vendor";
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return "react-vendor";
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 1200,
  },

  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx}"],
    setupFiles: "./src/test/setup.js",
  },

  server: {
    proxy: {
      "/api": {
        target: API_PROXY_TARGET,
        changeOrigin: true,
        secure: false,
      },
    },
  },
}));
