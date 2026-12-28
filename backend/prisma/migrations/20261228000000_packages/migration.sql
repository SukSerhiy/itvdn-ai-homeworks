-- CreateTable
CREATE TABLE "Package" (
    "name" TEXT NOT NULL,
    "description" TEXT,
    "latest" TEXT,
    "homepage" TEXT,
    "repository" TEXT,
    "created" TIMESTAMPTZ,
    "fetchedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Package_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "PackageVersion" (
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "published" TIMESTAMPTZ,
    "license" TEXT,
    "deprecated" TEXT,
    "dependencies" JSONB,

    CONSTRAINT "PackageVersion_pkey" PRIMARY KEY ("name","version")
);

-- AddForeignKey
ALTER TABLE "PackageVersion" ADD CONSTRAINT "PackageVersion_name_fkey" FOREIGN KEY ("name") REFERENCES "Package"("name") ON DELETE CASCADE ON UPDATE CASCADE;

