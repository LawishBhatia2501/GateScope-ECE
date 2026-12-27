import { defineConfig } from "@playwright/test";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
mkdirSync(".cache", { recursive: true });
const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
const baseURL = "http://127.0.0.1:8766";
export default defineConfig({
  testDir: "tests",
  reporter: "list",
  workers: 1,
  timeout: 24000,
  use: {
    baseURL,
    viewport: { width: 1410, height: 1040 },
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    },
  },
  webServer: {
    command: python + " -m uvicorn backend.app:app --port 8766",
    url: baseURL,
    env: {
      GATE_DB: path.resolve(".cache", "browser-" + Date.now() + ".sqlite"),
    },
  },
});
