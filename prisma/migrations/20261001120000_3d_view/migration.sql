-- AlterTable
ALTER TABLE "Building" ADD COLUMN     "floorHeight" DOUBLE PRECISION NOT NULL DEFAULT 3,
ADD COLUMN     "layoutCols" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "layoutRows" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN     "modelFileId" TEXT,
ADD COLUMN     "modelScale" DOUBLE PRECISION NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Unit" ADD COLUMN     "layoutD" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "layoutW" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "layoutX" DOUBLE PRECISION,
ADD COLUMN     "layoutY" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "Panorama" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "fileId" TEXT NOT NULL,
    "unitId" TEXT,
    "buildingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Panorama_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Panorama_code_key" ON "Panorama"("code");

-- AddForeignKey
ALTER TABLE "Building" ADD CONSTRAINT "Building_modelFileId_fkey" FOREIGN KEY ("modelFileId") REFERENCES "StoredFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Panorama" ADD CONSTRAINT "Panorama_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "StoredFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Panorama" ADD CONSTRAINT "Panorama_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Panorama" ADD CONSTRAINT "Panorama_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE SET NULL ON UPDATE CASCADE;

