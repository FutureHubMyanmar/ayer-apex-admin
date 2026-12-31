ALTER TABLE "Dashboard" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Dashboard_published_archivedAt_idx" ON "Dashboard"("published", "archivedAt");
