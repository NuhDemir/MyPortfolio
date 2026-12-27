import js from "@eslint/js";

const nodeGlobals = Object.fromEntries(
  ["process", "console", "Buffer", "URL", "URLSearchParams", "fetch", "AbortController", "AbortSignal", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "performance", "structuredClone"].map((name) => [name, "readonly"]),
);
const jestGlobals = Object.fromEntries(["describe", "it", "expect", "beforeEach", "afterEach", "beforeAll", "afterAll"].map((name) => [name, "readonly"]));

export default [
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: { ecmaVersion: 2025, sourceType: "module", globals: nodeGlobals },
    rules: { "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }] },
  },
  { files: ["tests/**/*.js"], languageOptions: { globals: jestGlobals } },
];
