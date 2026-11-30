// After `next build`, the standalone output does NOT include the static assets
// or the public folder. Copy them next to the standalone server so it can serve
// them when launched from Electron.

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const standaloneDir = path.join(root, ".next", "standalone");

if (!fs.existsSync(standaloneDir)) {
  console.error(
    "[copy-standalone] .next/standalone not found. Run `next build` first."
  );
  process.exit(1);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) {
    console.warn(`[copy-standalone] skip (missing): ${from}`);
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
  console.log(`[copy-standalone] copied ${from} -> ${to}`);
}

// .next/static -> .next/standalone/.next/static
copyDir(
  path.join(root, ".next", "static"),
  path.join(standaloneDir, ".next", "static")
);

// public -> .next/standalone/public
copyDir(path.join(root, "public"), path.join(standaloneDir, "public"));

// Next traces root dotenv files for standalone output. The desktop launcher
// loads runtime settings separately, so the installer must never ship these.
for (const file of fs.readdirSync(standaloneDir)) {
  if (/^\.env(?:\.|$)/i.test(file)) fs.unlinkSync(path.join(standaloneDir, file));
}

console.log("[copy-standalone] done.");
