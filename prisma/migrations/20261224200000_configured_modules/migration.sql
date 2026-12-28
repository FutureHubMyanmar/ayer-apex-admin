CREATE TABLE "ConfiguredModule" (
  "id" TEXT PRIMARY KEY, "version" INTEGER NOT NULL DEFAULT 0, "draft" JSONB NOT NULL, "published" JSONB
);
CREATE TABLE "ConfiguredRecord" (
  "id" TEXT PRIMARY KEY, "moduleId" TEXT NOT NULL REFERENCES "ConfiguredModule"("id") ON UPDATE CASCADE,
  "ownerId" TEXT NOT NULL, "department" TEXT, "state" TEXT NOT NULL, "values" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ConfiguredRecord_moduleId_ownerId_idx" ON "ConfiguredRecord"("moduleId","ownerId");
CREATE INDEX "ConfiguredRecord_moduleId_department_idx" ON "ConfiguredRecord"("moduleId","department");
