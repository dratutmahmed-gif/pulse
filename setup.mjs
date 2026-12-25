// Раскладывает файлы из корня репозитория по папкам перед сборкой
import { existsSync, mkdirSync, copyFileSync } from "node:fs";
import { dirname } from "node:path";
const files = {
  "main.tsx": "src/main.tsx", "App.tsx": "src/App.tsx", "styles.css": "src/styles.css",
  "vite-env.d.ts": "src/vite-env.d.ts", "supabase.ts": "src/lib/supabase.ts",
  "sw.js": "public/sw.js", "manifest.webmanifest": "public/manifest.webmanifest",
  "pulse-192.png": "public/pulse-192.png", "pulse-512.png": "public/pulse-512.png",
};
for (const [from, to] of Object.entries(files)) {
  if (!existsSync(to) && existsSync(from)) { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); }
}
const missing = Object.values(files).filter(f => f.startsWith("src/") && !existsSync(f)).map(f => f.split("/").pop());
if (missing.length) { console.error("НЕ ЗАГРУЖЕНЫ ФАЙЛЫ: " + missing.join(", ")); process.exit(1); }
