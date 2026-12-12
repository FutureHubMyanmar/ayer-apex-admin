export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.platform === "win32") {
    const { startVisitorImageWatcher } = await import("./lib/server/visitor-image-watcher");
    startVisitorImageWatcher();
  }
}
