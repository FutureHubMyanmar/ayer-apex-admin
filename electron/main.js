// Electron main process
// Starts the self-contained Next.js standalone server as a child process,
// then opens a desktop window pointing at it.
//
// The app needs a PostgreSQL database. Configure it in a `.env` file placed in
// either the app's user-data folder (%APPDATA%/Sky Heaven Admin/.env) or next to
// the installed .exe:
//
//   DATABASE_URL="postgresql://user:password@host:5432/skyheaven"

const { app, BrowserWindow, shell, Menu, dialog } = require("electron");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
const os = require("os");
const net = require("net");
const http = require("http");
const { spawn } = require("child_process");

// Simple file logger for diagnosing startup issues in the packaged app.
const logFile = path.join(os.tmpdir(), "sky-heaven-electron.log");
function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(" ")}\n`;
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
    // Installs made before the rename to "Sky Heaven" kept their config here
    path.join(app.getPath("appData"), "Sky Haven Admin", ".env"),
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

// Find a free TCP port on 127.0.0.1
function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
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
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      ...config.env,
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
  // Remove the default application menu bar (File / Edit / View / Window ...)
  Menu.setApplicationMenu(null);

  const iconPath = isDev
    ? path.join(__dirname, "..", "public", "sh.png")
    : path.join(process.resourcesPath, "standalone", "public", "sh.png");

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    title: "Sky Heaven Admin",
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());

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
        `Sky Heaven Admin needs a PostgreSQL database.\n\nCreate this file:\n${envPath}\n\nwith the line:\nDATABASE_URL="postgresql://user:password@localhost:5432/skyheaven"\n\nthen start the app again.`
      );
      app.quit();
      return;
    }
    const port = await getFreePort();
    log("free port=", String(port));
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
