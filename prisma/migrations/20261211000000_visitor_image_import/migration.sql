CREATE TABLE IF NOT EXISTS "VisitorImageImport" (
  "path" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL UNIQUE REFERENCES "MaintenanceRequest"("id") ON DELETE CASCADE,
  "fileName" TEXT
);
ALTER TABLE "VisitorImageImport" ADD COLUMN IF NOT EXISTS "fileName" TEXT;
