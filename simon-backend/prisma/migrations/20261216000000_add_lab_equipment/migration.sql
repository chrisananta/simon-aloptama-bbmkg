-- Migrasi: master peralatan standar Laboratorium (Primer/Kerja/Transfer/Cek) + riwayat status (Baik/Dalam Perbaikan/Rusak).
-- Hanya CREATE TABLE baru; tidak mengubah tabel/enum lama (aman untuk user DB yang bukan owner tabel lama).
CREATE TABLE IF NOT EXISTS "lab_equipment" (
    "id" TEXT NOT NULL,
    "klasifikasi" TEXT NOT NULL,
    "ruangLingkup" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "namaAlat" TEXT NOT NULL,
    "merk" TEXT NOT NULL DEFAULT '',
    "tipe" TEXT NOT NULL DEFAULT '',
    "nomorSeri" TEXT NOT NULL DEFAULT '',
    "tanggalKalibrasi" DATE,
    "intervalKalibrasi" TEXT NOT NULL DEFAULT '1 Tahun',
    "status" TEXT NOT NULL DEFAULT 'BAIK',
    "statusSejak" DATE NOT NULL DEFAULT CURRENT_DATE,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "lab_equipment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "lab_equipment_status_log" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "catatan" TEXT,
    "actor" TEXT NOT NULL DEFAULT 'System',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lab_equipment_status_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "lab_equipment_klasifikasi_idx" ON "lab_equipment"("klasifikasi");
CREATE INDEX IF NOT EXISTS "lab_equipment_status_idx" ON "lab_equipment"("status");
CREATE INDEX IF NOT EXISTS "lab_equipment_status_log_equipmentId_idx" ON "lab_equipment_status_log"("equipmentId");

ALTER TABLE "lab_equipment_status_log"
  ADD CONSTRAINT "lab_equipment_status_log_equipmentId_fkey"
  FOREIGN KEY ("equipmentId") REFERENCES "lab_equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;