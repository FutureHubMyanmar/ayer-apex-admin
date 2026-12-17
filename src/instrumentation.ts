export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.EMAIL_ENABLED === "true" && process.env.EMAIL_WORKER_ENABLED !== "false") {
      const [{ startRequestEmailWorker }, { prisma }] = await Promise.all([
        import("./lib/server/request-email"), import("./lib/prisma"),
      ]);
      await startRequestEmailWorker(prisma);
      const { startMaintenanceEmailWorker } = await import("./lib/server/maintenance-email");
      await startMaintenanceEmailWorker(prisma);
    }
    if (process.env.PUSH_WORKER_ENABLED !== "false") {
      const [{ startTaskPushWorker }, { prisma }] = await Promise.all([
        import("./lib/server/task-push-worker"), import("./lib/prisma"),
      ]);
      startTaskPushWorker(prisma);
    }
    const provisionVisitorQr = process.env.INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED === "true" ||
      process.env.INTEGRATION_HIKCENTRAL_VISITOR_ENABLED === "true";
    const [{ restoreLegacyGuestInvites }, { prisma }] = await Promise.all([
      import("./lib/server/mobile-invites"), import("./lib/prisma"),
    ]);
    await restoreLegacyGuestInvites(prisma, provisionVisitorQr).catch(error => {
      console.error("[MobileInvites] Could not restore older guest invitations:", error);
    });
    if (provisionVisitorQr) {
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
