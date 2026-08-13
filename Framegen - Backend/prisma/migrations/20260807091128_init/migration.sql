-- CreateTable
CREATE TABLE "Frame" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "paperSize" TEXT NOT NULL,
    "orientation" TEXT NOT NULL,
    "photoSlots" TEXT NOT NULL,
    "hasBranding" BOOLEAN NOT NULL DEFAULT true,
    "extraTitle" TEXT,
    "subtext" TEXT,
    "stylePreset" TEXT,
    "promptDescription" TEXT,
    "imageUrl" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
