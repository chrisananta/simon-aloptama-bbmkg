export type LabKlasifikasi = 'PRIMER' | 'KERJA' | 'TRANSFER' | 'CEK';
export type LabStatus = 'BAIK' | 'DALAM_PERBAIKAN' | 'RUSAK';
export type LabRuangLingkup = 'SUHU' | 'KELEMBAPAN' | 'TEKANAN' | 'ANGIN';

export const KLASIFIKASI_OPTIONS: { value: LabKlasifikasi; label: string }[] = [
  { value: 'PRIMER', label: 'Primer' },
  { value: 'KERJA', label: 'Kerja' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'CEK', label: 'Cek' },
];

export const STATUS_OPTIONS: { value: LabStatus; label: string; badge: string }[] = [
  { value: 'BAIK', label: 'Baik', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'DALAM_PERBAIKAN', label: 'Dalam Perbaikan', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'RUSAK', label: 'Rusak', badge: 'bg-red-50 text-red-700 border-red-200' },
];

export const RUANG_LINGKUP_OPTIONS: { value: LabRuangLingkup; label: string }[] = [
  { value: 'SUHU', label: 'Suhu Udara' },
  { value: 'KELEMBAPAN', label: 'Kelembapan Udara' },
  { value: 'TEKANAN', label: 'Tekanan Udara' },
  { value: 'ANGIN', label: 'Angin' },
];

export interface LabStatusLog {
  id: string;
  status: LabStatus;
  tanggal: string;
  catatan?: string | null;
  actor: string;
}

export interface LabEquipment {
  id: string;
  klasifikasi: LabKlasifikasi;
  ruangLingkup: LabRuangLingkup[];
  namaAlat: string;
  merk: string;
  tipe: string;
  nomorSeri: string;
  /** Lokasi alat, mis. "Ruang Kalibrasi Kelembapan Udara (Andbon Dry Cabinet)". */
  lokasi: string;
  /** YYYY-MM-DD, kosong bila belum pernah dikalibrasi. */
  tanggalKalibrasi: string | null;
  intervalKalibrasi: string;
  status: LabStatus;
  /** YYYY-MM-DD: sejak kapan status sekarang berlaku. */
  statusSejak: string;
  catatan?: string | null;
  /** ISO waktu input; dipakai menjaga urutan alat sesuai urutan input. */
  createdAt?: string;
  statusLogs?: LabStatusLog[];
}

export type LabEquipmentInput = Omit<LabEquipment, 'id' | 'statusLogs' | 'createdAt'>;

export const labelOf = <T extends { value: string; label: string }>(opts: T[], value: string) =>
  opts.find((o) => o.value === value)?.label ?? value;

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** 2026-01-23 -> "23 Januari 2026" (gaya kolom Tanggal Terakhir Kalibrasi di MET/04). */
export const formatTanggalPanjang = (iso: string | null | undefined): string => {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : '-';
};