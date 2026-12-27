import { defineConfig, devices } from "@playwright/test";

/** Derlenmiş siteyi açar: `npm run build && npm run test:e2e`. API gerekmez, yanıtlar taklit edilir. */
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: "line",
  use: { baseURL: "http://localhost:4188", channel: process.env.CI ? undefined : "chrome" },
  webServer: { command: "npx vite preview --port 4188 --strictPort", port: 4188, reuseExistingServer: false },
  projects: [{ name: "masaüstü", use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" } }, { name: "mobil", use: { ...devices["Pixel 7"], channel: process.env.CI ? undefined : "chrome" } }],
});
