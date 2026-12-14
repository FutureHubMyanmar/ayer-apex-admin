export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED === "true" ||
        process.env.INTEGRATION_HIKCENTRAL_VISITOR_ENABLED === "true") {
      const [{ startVisitorDoorWorker }, { prisma }] = await Promise.all([
        import("./lib/server/hikcentral/visitor-door"), import("./lib/prisma"),
      ]);
      startVisitorDoorWorker(prisma);
    }
    if (process.platform === "win32") {
      const { startVisitorImageWatcher } = await import("./lib/server/visitor-image-watcher");
      startVisitorImageWatcher();
    }
  }
}
