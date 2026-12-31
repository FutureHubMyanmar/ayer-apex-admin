export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const [{ startBookingCompletionWorker }, { prisma: bookingDb }] = await Promise.all([
      import("./lib/server/booking-completion"), import("./lib/prisma"),
    ]);
    startBookingCompletionWorker(bookingDb);
    const { startMatterReconnectWorker } = await import("./lib/server/aquara/matter-reconnect");
    startMatterReconnectWorker(bookingDb);
    if (process.env.INTEGRATION_HIKCENTRAL_RESIDENT_ORG_ID) {
      const { startResidentDoorWorker } = await import("./lib/server/hikcentral/resident-door");
      const { prisma } = await import("./lib/prisma");
      startResidentDoorWorker(prisma);
    }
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
