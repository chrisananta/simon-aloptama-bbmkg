export interface KejadianRow {
  /** Tanggal kejadian, format input date (YYYY-MM-DD). */
  tanggal: string;
  kejadian: string;
  tindakan: string;
  keterangan: string;
}

export interface PermohonanPerbaikanData {
  namaAlat: string;
  tipe: string;
  merk: string;
  rows: KejadianRow[];
  lokasi: string;
  /** Tanggal surat, format input date (YYYY-MM-DD). */
  tanggalSurat: string;
  manajerTeknis: string;
  petugas: string;
}

export const emptyRow = (): KejadianRow => ({ tanggal: '', kejadian: '', tindakan: '', keterangan: '' });

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const parseIso = (iso: string): { y: number; m: number; d: number } | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
};

/** 2026-11-01 -> "1/November/2026" (gaya kolom Tanggal pada tabel kejadian). */
export const formatTanggalKejadian = (iso: string): string => {
  const p = parseIso(iso);
  return p ? `${p.d}/${BULAN[p.m - 1]}/${p.y}` : '';
};

/** 2026-11-01 -> "1/11/2026" (gaya Lokasi, Tgl/Bln/Thn). */
export const formatTanggalSurat = (iso: string): string => {
  const p = parseIso(iso);
  return p ? `${p.d}/${p.m}/${p.y}` : '';
};

/** Baris yang seluruh kolomnya kosong tidak dicetak. */
export const filledRows = (rows: KejadianRow[]): KejadianRow[] =>
  rows.filter((r) => r.tanggal || r.kejadian.trim() || r.tindakan.trim() || r.keterangan.trim());