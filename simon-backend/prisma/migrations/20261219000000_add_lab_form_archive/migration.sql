-- Migrasi: arsip dokumen formulir Laboratorium (PDF + Word per tahun).
-- Hanya CREATE TABLE baru; tidak mengubah tabel/enum lama (aman untuk user DB yang bukan owner tabel lama).
CREATE TABLE IF NOT EXISTS "lab_form_archive" (
    "id" TEXT NOT NULL,
    "formCode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "year" INTEGER NOT NULL,
    "createdBy" TEXT NOT NULL DEFAULT 'System',
    "pdf" BYTEA NOT NULL,
    "docx" BYTEA NOT NULL,
    "pdfSize" INTEGER NOT NULL,
    "docxSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lab_form_archive_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "lab_form_archive_year_idx" ON "lab_form_archive"("year");
CREATE INDEX IF NOT EXISTS "lab_form_archive_formCode_idx" ON "lab_form_archive"("formCode");