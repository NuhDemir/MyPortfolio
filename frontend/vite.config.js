/* eslint-env node */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { compression } from "vite-plugin-compression2";
import { visualizer } from "rollup-plugin-visualizer";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const API_PROXY_TARGET =
  process.env.VITE_API_PROXY_TARGET ?? "http://localhost:5000";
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
      if (item.isEntry || fileName.startsWith("assets/index-")) {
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

export default defineConfig({
  plugins: [
    react({
      babel: {
        // React Compiler (stable, requires React 19.1+): auto-memoizes
        // components at build time, removing most manual useMemo/useCallback.
        plugins: ["babel-plugin-react-compiler"],
      },
    }),
    compression({
      algorithms: ["gzip", "brotliCompress"],
      threshold: 2048,
      skipIfLargerOrEqual: true,
    }),
    emitBuildMetricsPlugin(),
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
    sourcemap: "hidden",
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Rollup's virtual CJS interop helpers must live in react-vendor.
          // If they land in another vendor chunk (e.g. charts-vendor),
          // react-vendor imports that chunk back, creating a circular chunk
          // dependency: charts-vendor then executes before react-vendor has
          // initialized and React's CJS exports are still undefined, crashing
          // with "Cannot set properties of undefined (setting 'Children')".
          if (id.includes("commonjsHelpers")) return "react-vendor";
          if (id.includes("/scheduler/")) return "react-vendor";
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("/react-dom/") || id.includes("/react-router") || /\/node_modules\/react\//.test(id)) {
            return "react-vendor";
          }
          if (id.includes("/motion/") || id.includes("/motion-dom/") || id.includes("/motion-utils/")) {
            return "motion-vendor";
          }
          if (id.includes("/gsap/") || id.includes("/lenis/")) return "scroll-anim-vendor";
          if (id.includes("/three/") || id.includes("/@react-three/")) return "three-vendor";
          if (id.includes("/recharts/") || id.includes("/d3-")) return "charts-vendor";
          if (id.includes("/react-markdown/") || id.includes("/rehype-") || id.includes("/remark-") || id.includes("/unified/")) {
            return "markdown-vendor";
          }
          if (id.includes("/@sentry/") || id.includes("/posthog-js/")) return "telemetry-vendor";
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 1200,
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
});
