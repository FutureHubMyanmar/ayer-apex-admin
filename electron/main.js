// Electron main process
// Starts the self-contained Next.js standalone server as a child process,
// then opens a desktop window pointing at it.
//
// The app needs a PostgreSQL database. Configure it in a `.env` file placed in
// either the app's user-data folder (%APPDATA%/Sky Haven Admin/.env) or next to
// the installed .exe:
//
//   DATABASE_URL="postgresql://user:password@host:5432/skyhaven"

const { app, BrowserWindow, shell, Menu, dialog } = require("electron");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const os = require("os");
const net = require("net");
const http = require("http");
const { spawn } = require("child_process");
process.env.TZ = "Asia/Yangon";

// Simple file logger for diagnosing startup issues in the packaged app.
const logFile = path.join(os.tmpdir(), "sky-haven-electron.log");
function log(...args) {
  const timestamp = new Date().toLocaleString("en-GB", { timeZone: "Asia/Yangon", hour12: false });
  const line = `[${timestamp} MMT] ${args.join(" ")}\n`;
  try {
    fs.appendFileSync(logFile, line);
  } catch (_) {}
}

// In a packaged app the standalone server lives under resources/standalone.
// In dev it lives at <projectRoot>/.next/standalone.
const isDev = !app.isPackaged;
const standaloneDir = isDev
  ? path.join(__dirname, "..", ".next", "standalone")
  : path.join(process.resourcesPath, "standalone");
const serverEntry = path.join(standaloneDir, "server.js");

let serverProcess = null;

/** Parses KEY=VALUE lines (quotes optional, # comments) from a .env file. */
function readEnvFile(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return env;
}

/** Loads DB config and a per-install NextAuth secret. */
function loadConfig() {
  const userData = app.getPath("userData");
  const candidates = [
    // Installs made while the app was named "Sky Heaven Admin" kept their config here
    path.join(app.getPath("appData"), "Sky Heaven Admin", ".env"),
    path.join(path.dirname(process.execPath), ".env"),
    path.join(userData, ".env"),
  ];
  if (isDev) candidates.unshift(path.join(__dirname, "..", ".env"));
  const env = Object.assign({}, ...candidates.map(readEnvFile));
  log("config files checked:", candidates.join(" | "));

  // Generate a random session secret once and keep it so logins survive restarts
  const secretFile = path.join(userData, "nextauth-secret");
  if (!env.NEXTAUTH_SECRET) {
    try {
      if (!fs.existsSync(secretFile)) {
        fs.mkdirSync(userData, { recursive: true });
        fs.writeFileSync(secretFile, crypto.randomBytes(32).toString("hex"));
      }
      env.NEXTAUTH_SECRET = fs.readFileSync(secretFile, "utf8").trim();
    } catch (e) {
      log("could not persist secret:", String(e));
      env.NEXTAUTH_SECRET = crypto.randomBytes(32).toString("hex");
    }
  }
  return { env, userData };
}
let mainWindow = null;

/** Port the mobile app connects to; fixed so the address residents type in stays the same. */
const DEFAULT_PORT = 3080;

// Resolves with the port if it can be opened on all network interfaces (port 0 = any free port)
function tryPort(port) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(port, "0.0.0.0", () => {
      const { port: actual } = srv.address();
      srv.close(() => resolve(actual));
    });
  });
}

/** The configured / default port, or any free one if it is already taken. */
async function getPort(preferred) {
  try {
    return await tryPort(preferred);
  } catch (err) {
    log(`port ${preferred} unavailable (${err.code}), using a free port`);
    return tryPort(0);
  }
}

/** Adapters phones can't reach: VPNs, virtual switches, container/VM networks */
const VIRTUAL = /vEthernet|virtual|vmware|vbox|hyper-?v|wsl|docker|loopback|tap|tun|outline|tailscale|zerotier|hamachi|bluetooth/i;

/** Rank: home/office Wi-Fi & LAN ranges first; carrier-grade NAT (100.64/10, used by VPNs) and link-local never. */
function lanRank(ip) {
  const [a, b] = ip.split(".").map(Number);
  if (a === 192 && b === 168) return 0;
  if (a === 10) return 1;
  if (a === 172 && b >= 16 && b <= 31) return 2;
  if ((a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)) return -1;
  return 3;
}

/** LAN addresses (e.g. http://192.168.1.10:3080) that phones on the same Wi-Fi can use, best first. */
function lanUrls(port) {
  return Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => (list || []).map((i) => ({ name, ...i })))
    .filter((i) => i.family === "IPv4" && !i.internal && !VIRTUAL.test(i.name) && lanRank(i.address) >= 0)
    .sort((x, y) => lanRank(x.address) - lanRank(y.address) || (/wi-?fi|wlan|wireless/i.test(y.name) ? 1 : 0) - (/wi-?fi|wlan|wireless/i.test(x.name) ? 1 : 0))
    .map((i) => `http://${i.address}:${port}`);
}

// Poll the server until it responds (or times out)
function waitForServer(port, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const req = http.get(
        { host: "127.0.0.1", port, path: "/", timeout: 2000 },
        (res) => {
          res.destroy();
          resolve();
        }
      );
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error("Next.js server did not start in time"));
        } else {
          setTimeout(tryOnce, 300);
        }
      });
      req.on("timeout", () => {
        req.destroy();
      });
    };
    tryOnce();
  });
}

function startServer(port, config) {
  log("startServer: execPath=", process.execPath);
  log("startServer: serverEntry=", serverEntry, "exists=", fs.existsSync(serverEntry));
  const outFd = fs.openSync(logFile, "a");
  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      // Run the Electron binary as plain Node for the child process
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      TZ: "Asia/Yangon",
      ...config.env,
      PORT: String(port),
      // Listen on the LAN too, so residents' phones can reach the mobile API
      HOSTNAME: "0.0.0.0",
      NEXTAUTH_URL: `http://127.0.0.1:${port}`,
    },
    // Pipe child output into our log file so packaged-app failures are visible.
    stdio: ["ignore", outFd, outFd],
    windowsHide: true,
  });

  serverProcess.on("error", (err) => {
    log("server spawn error:", err && err.stack ? err.stack : String(err));
  });

  serverProcess.on("exit", (code, signal) => {
    log(`server exited code=${code} signal=${signal}`);
  });
}

function createWindow(port) {
  const mobile = lanUrls(port);
  // Remove the default application menu bar (File / Edit / View / Window ...)
  Menu.setApplicationMenu(null);

  const iconPath = isDev
    ? path.join(__dirname, "..", "public", "sh.png")
    : path.join(process.resourcesPath, "standalone", "public", "sh.png");

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    title: mobile.length ? `Sky Haven Admin  —  Mobile app server: ${mobile[0]}` : "Sky Haven Admin",
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());
  // Keep the server address in the title bar (pages would otherwise replace it)
  mainWindow.on("page-title-updated", (e) => e.preventDefault());

  // Open external (http/https) links in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://127.0.0.1")) return { action: "allow" };
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}/`);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    log("app ready. isDev=", String(isDev), "standaloneDir=", standaloneDir);
    const config = loadConfig();
    if (!config.env.DATABASE_URL && !process.env.DATABASE_URL) {
      const envPath = path.join(config.userData, ".env");
      dialog.showErrorBox(
        "Database not configured",
        `Sky Haven Admin needs a PostgreSQL database.\n\nCreate this file:\n${envPath}\n\nwith the line:\nDATABASE_URL="postgresql://user:password@localhost:5432/skyhaven"\n\nthen start the app again.`
      );
      app.quit();
      return;
    }
    const port = await getPort(Number(config.env.PORT || process.env.PORT) || DEFAULT_PORT);
    log("port=", String(port), "mobile urls=", lanUrls(port).join(" "));
    startServer(port, config);
    await waitForServer(port);
    log("server is up, creating window");
    createWindow(port);
  } catch (err) {
    log("Failed to start:", err && err.stack ? err.stack : String(err));
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && mainWindow === null) {
      // Window was closed but app still running (macOS behaviour)
    }
  });
});

function cleanup() {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
    serverProcess = null;
  }
}

app.on("window-all-closed", () => {
  cleanup();
  app.quit();
});

app.on("before-quit", cleanup);
process.on("exit", cleanup);
