import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const srcDir = path.join(root, "src");
const aliases = {
  "@app": "src/app",
  "@core": "src/core",
  "@features": "src/features",
  "@shared": "src/shared",
};
const exts = [".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".css", ".scss", ".json", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".glsl"];

const walk = (dir, out = []) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else out.push(path.normalize(full));
  }
  return out;
};

const allFiles = walk(srcDir);
const allSet = new Set(allFiles);

const resolveSpec = (fromFile, spec) => {
  let target = spec;
  for (const [alias, rep] of Object.entries(aliases)) {
    if (spec === alias || spec.startsWith(`${alias}/`)) {
      target = path.join(root, rep, spec.slice(alias.length));
      break;
    }
  }
  if (target === spec) {
    if (!spec.startsWith(".")) return null;
    target = path.resolve(path.dirname(fromFile), spec);
  }
  const clean = target.split("?")[0].split("#")[0];
  if (allSet.has(clean)) return clean;
  for (const e of exts) {
    if (allSet.has(clean + e)) return clean + e;
    const idx = path.join(clean, `index${e}`);
    if (allSet.has(idx)) return idx;
  }
  return null;
};

const extractSpecs = (text) => {
  const specs = new Set();
  // Strip block & line comments to prevent false matches
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const patterns = [
    /\b(?:import|export)\s+[\s\S]*?\bfrom\s*["']([^"']+)["']/g,
    /(?:^|[;\n])\s*import\s*["']([^"']+)["']/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /@import\s+(?:url\()?["']([^"']+)["']\)?/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(clean)) !== null) {
      if (m[1]) specs.add(m[1]);
    }
  }
  return [...specs];
};

const visited = new Set();
const pkgUsed = new Set();
const pkgRefs = new Map();
const queue = [path.join(srcDir, "main.jsx")];

while (queue.length) {
  const f = queue.shift();
  if (!f || visited.has(f) || !fs.existsSync(f)) continue;
  visited.add(f);
  const ext = path.extname(f).toLowerCase();
  if (![".js", ".jsx", ".mjs", ".ts", ".tsx", ".css", ".scss"].includes(ext)) continue;

  const text = fs.readFileSync(f, "utf8");
  for (const spec of extractSpecs(text)) {
    const resolved = resolveSpec(f, spec);
    if (resolved) {
      if (!visited.has(resolved)) queue.push(resolved);
    } else if (!spec.startsWith(".") && !spec.startsWith("/") && !spec.startsWith("http") && !spec.startsWith("data:")) {
      const pkg = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
      pkgUsed.add(pkg);
      if (!pkgRefs.has(pkg)) pkgRefs.set(pkg, []);
      pkgRefs.get(pkg).push(path.relative(srcDir, f));
    }
  }
}

const orphans = allFiles
  .filter((f) => !visited.has(f))
  .map((f) => path.relative(srcDir, f).replace(/\\/g, "/"))
  .sort();

const pkgJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const deps = Object.keys(pkgJson.dependencies || {});
const unusedDeps = deps.filter((d) => !pkgUsed.has(d));

const report = {
  totalFiles: allFiles.length,
  reachableFiles: visited.size,
  orphanCount: orphans.length,
  orphans,
  unusedDeps,
  heavyPkgUsage: Object.fromEntries(
    ["styled-components", "@emotion/react", "@emotion/styled", "@mui/material", "@mui/icons-material", "react-icons", "prop-types", "react-helmet-async", "react-console-emulator", "axios-cache-interceptor", "react-hot-toast", "leva", "@react-three/postprocessing", "postprocessing", "@gsap/react"]
      .map((p) => [p, pkgRefs.get(p) || []]),
  ),
};

console.log(JSON.stringify(report, null, 2));
